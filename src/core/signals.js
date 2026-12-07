export const BASE_SCORES = Object.freeze({ Incident: 55, Bug: 40, Task: 25, Story: 20, Epic: 15 });

export function baseScore(type) {
  return Object.hasOwn(BASE_SCORES, type) ? BASE_SCORES[type] : 20;
}

export const KEYWORD_SIGNALS = [
  {
    id: 'outage', weight: 25, label: 'incident',
    patterns: [
      /\b(?:outages?|unavailable|cannot\s+access|can['’]t\s+access)\b/i,
      /\b(?:is|went|production|site|service)\s+down\b/i,
    ],
    detail: 'Outage or access failure reported.',
  },
  {
    id: 'security', weight: 25, label: 'security',
    patterns: [
      /\b(?:data\s+loss|corruption|security|vulnerabilit(?:y|ies)|cve|breach(?:es)?|auth\s+bypass)\b/i,
    ],
    detail: 'Security risk or data loss reported.',
  },
  {
    id: 'crash', weight: 15, label: 'regression',
    patterns: [/\b(?:crash(?:es|ed|ing)?|error\s*500|timeouts?|regressions?)\b/i],
    detail: 'Crash, server error, timeout, or regression reported.',
  },
  {
    id: 'payments', weight: 15, label: 'payments',
    patterns: [/\b(?:payments?|checkout|billing)\b/i],
    detail: 'Payment, checkout, or billing functionality affected.',
  },
  {
    id: 'performance', weight: 8, label: 'performance',
    patterns: [/\b(?:performance|slow|latency)\b/i],
    detail: 'Performance degradation reported.',
  },
  {
    id: 'cosmetic', weight: -15,
    patterns: [/\b(?:typos?|cosmetic|minor\s+wording)\b/i],
    detail: 'Cosmetic or wording issue reported.',
  },
];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const STOPWORDS = new Set([
  'about', 'after', 'again', 'also', 'another', 'before', 'being', 'between',
  'both', 'cannot', 'could', 'does', 'doing', 'during', 'each', 'from', 'have',
  'having', 'here', 'into', 'issue', 'issues', 'just', 'more', 'most', 'must',
  'only', 'other', 'over', 'same', 'should', 'some', 'such', 'than', 'that',
  'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through',
  'under', 'using', 'very', 'want', 'were', 'what', 'when', 'where', 'which',
  'while', 'will', 'with', 'without', 'would', 'your', 'been', 'able',
]);

function timestamp(value) {
  return value == null || value === '' ? NaN : new Date(value).getTime();
}

function significantWords(text) {
  return new Set((String(text ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word)));
}

function isOpen(issue) {
  if (issue.statusCategory === 'done') return false;
  const resolution = typeof issue.resolution === 'string' ? issue.resolution : issue.resolution?.name;
  if (resolution && resolution.toLowerCase() !== 'unresolved') return false;
  return issue.statusCategory ? true : !/^(?:done|closed|resolved)$/i.test(issue.status ?? '');
}

function commentCitation(comment, index) {
  const reference = comment.id ? `comment ${comment.id}` : `comments[${index}]`;
  const author = comment.author?.displayName || comment.author?.accountId;
  return author ? `${reference} by ${author}` : reference;
}

/** Extract independent, capped signals; every returned signal cites its source. */
export function extractSignals(context) {
  const issue = context.issue ?? {};
  const comments = context.comments ?? [];
  const now = timestamp(context.now);
  const fired = [];
  const sources = [
    { text: issue.summary ?? '', citation: 'summary' },
    { text: issue.descriptionText ?? '', citation: 'description' },
    ...comments.map((comment, index) => ({
      text: comment.text ?? '', citation: commentCitation(comment, index),
    })),
  ];

  function add(signal, detail, citation, weight, label) {
    if (!citation) return;
    fired.push({ signal, detail, citation, weight, ...(label ? { label } : {}) });
  }

  for (const definition of KEYWORD_SIGNALS) {
    const matches = sources.filter(({ text }) => definition.patterns.some((pattern) => pattern.test(text)));
    if (matches.length) {
      add(definition.id, definition.detail, matches.map(({ citation }) => citation).join('; '),
        definition.weight, definition.label);
    }
  }

  const links = (issue.links ?? []).filter((link) => link.key && isOpen(link));
  const blockers = [...new Set(links.filter((link) => link.direction === 'inward'
    && /^is\s+blocked\s+by$/i.test(link.type?.trim() ?? '')).map((link) => link.key))];
  if (blockers.length) {
    add('blocked', `Blocked by unresolved issue(s): ${blockers.join(', ')}.`, blockers.join(', '), 12, 'blocked');
  }
  const blocking = [...new Set(links.filter((link) => link.direction === 'outward'
    && /^blocks$/i.test(link.type?.trim() ?? '')).map((link) => link.key))];
  if (blocking.length) {
    add('blocking', `Blocks ${blocking.length} unresolved issue(s): ${blocking.join(', ')}.`,
      blocking.join(', '), Math.min(blocking.length * 6, 18));
  }

  const untilDue = timestamp(issue.dueDate) - now;
  const dueCitation = `dueDate: ${issue.dueDate}`;
  if (untilDue < 0) {
    add('due-date', 'Due date has passed.', dueCitation, 15);
  } else if (untilDue <= 48 * HOUR) {
    add('due-date', 'Due within 48 hours.', dueCitation, 10);
  } else if (untilDue <= 7 * DAY) {
    add('due-date', 'Due within seven days.', dueCitation, 5);
  }

  const sinceUpdate = now - timestamp(issue.updated);
  if (sinceUpdate >= 30 * DAY && issue.statusCategory === 'new') {
    add('staleness', 'New issue has not been updated in at least 30 days.',
      `updated: ${issue.updated}; statusCategory: ${issue.statusCategory}`, -10, 'stale');
  } else if (sinceUpdate >= 14 * DAY) {
    add('staleness', 'Issue has not been updated in at least 14 days.', `updated: ${issue.updated}`, -5);
  }

  if (issue.votes >= 10) {
    add('votes', `${issue.votes} votes indicate broad interest.`, `votes: ${issue.votes}`, 8);
  }
  if (issue.watchers >= 10) {
    add('watchers', `${issue.watchers} watchers indicate broad interest.`, `watchers: ${issue.watchers}`, 5);
  }

  const keywords = significantWords(issue.summary);
  const duplicates = [...new Set((context.relatedIssues ?? []).filter((related) => {
    if (!related.key || related.key === issue.key || !isOpen(related)) return false;
    const overlap = [...significantWords(related.summary)].filter((word) => keywords.has(word));
    return overlap.length >= 2;
  }).map((related) => related.key))];
  if (duplicates.length >= 2) {
    add('duplicate', `${duplicates.length} related open issues share at least two significant summary keywords.`,
      `summary; related issues: ${duplicates.join(', ')}`, 8, 'possible-duplicate');
  }

  const seenComments = new Set();
  const recentComments = comments.flatMap((comment, index) => {
    const age = now - timestamp(comment.created);
    if (!(age >= 0 && age <= 72 * HOUR)) return [];
    if (comment.id && seenComments.has(comment.id)) return [];
    if (comment.id) seenComments.add(comment.id);
    return [commentCitation(comment, index)];
  });
  if (recentComments.length >= 3) {
    add('burst', `${recentComments.length} comments in the last 72 hours.`, recentComments.join('; '), 6);
  }

  if (['Bug', 'Incident'].includes(issue.type) && !issue.assignee?.accountId
    && now - timestamp(issue.created) > DAY) {
    add('missing-owner', `${issue.type} is older than 24 hours and has no assignee.`,
      `assignee: unassigned; type: ${issue.type}; created: ${issue.created}`, 5, 'needs-owner');
  }

  return fired;
}
