import { baseScore, extractSignals } from './signals.js';
import { proposeLabels } from './labels.js';
import { scoreAssignees } from './assignee.js';

export const BANDS = Object.freeze(['Highest', 'High', 'Medium', 'Low', 'Lowest']);

const WEEK = 7 * 24 * 60 * 60 * 1000;

function scoreBand(score) {
  if (score >= 75) return 'Highest';
  if (score >= 55) return 'High';
  if (score >= 35) return 'Medium';
  if (score >= 18) return 'Low';
  return 'Lowest';
}

function isOpen(issue) {
  if (issue.statusCategory === 'done') return false;
  const resolution = typeof issue.resolution === 'string' ? issue.resolution : issue.resolution?.name;
  if (resolution && resolution.toLowerCase() !== 'unresolved') return false;
  return issue.statusCategory ? true : !/^(?:done|closed|resolved)$/i.test(issue.status ?? '');
}

/** Produce a cited triage proposal without changing the supplied context. */
export function triageIssue(context) {
  const issue = context.issue;
  const fired = extractSignals(context);
  const base = baseScore(issue.type);
  const rawScore = base + fired.reduce((total, signal) => total + signal.weight, 0);
  const score = Math.max(0, Math.min(100, rawScore));
  const band = scoreBand(score);
  const openLinks = (issue.links ?? []).filter((link) => link.key && isOpen(link));
  const now = new Date(context.now).getTime();
  const contextSummary = {
    linkedOpen: openLinks.length,
    linkedBlockers: openLinks.filter((link) => link.direction === 'inward'
      && /^is\s+blocked\s+by$/i.test(link.type?.trim() ?? '')).length,
    recentComments: (context.comments ?? []).filter((comment) => {
      if (!comment.created) return false;
      const age = now - new Date(comment.created).getTime();
      return age >= 0 && age <= WEEK;
    }).length,
    relatedOpen: (context.relatedIssues ?? []).filter((related) => related.key
      && related.key !== issue.key && isOpen(related)).length,
    confluenceHits: (context.confluencePages ?? []).length,
  };

  let priority;
  let labels;
  let assignee;
  let rationale;
  let confidence;

  if (issue.statusCategory === 'done') {
    priority = {
      current: issue.priority,
      proposed: issue.priority,
      score,
      band: BANDS.includes(issue.priority) ? issue.priority : band,
    };
    const currentLabels = [...(issue.labels ?? [])];
    labels = { current: currentLabels, proposed: [...currentLabels], added: [] };
    const currentAssignee = issue.assignee ?? null;
    assignee = { current: currentAssignee, proposed: currentAssignee, candidates: [], noChange: true };
    rationale = [{
      signal: 'done',
      detail: 'Issue is Done; triage skipped.',
      citation: `status: ${issue.status} (${issue.statusCategory})`,
      weight: 0,
    }];
    confidence = 'high';
  } else {
    priority = { current: issue.priority, proposed: band, score, band };
    labels = proposeLabels(context, fired);
    assignee = scoreAssignees(context);
    rationale = [
      {
        signal: 'base',
        detail: `Base score ${base} for a ${issue.type}.`,
        citation: `type: ${issue.type}`,
        weight: base,
      },
      ...fired.map(({ signal, detail, citation, weight }) => ({ signal, detail, citation, weight })),
    ];
    if (assignee.proposed === null) {
      rationale.push({
        signal: 'assignee',
        detail: 'Insufficient ownership signal to propose an assignee.',
        citation: 'assignee candidates below threshold',
        weight: 0,
      });
    }
    confidence = fired.length >= 4 || ((score >= 75 || score < 18) && fired.length >= 3)
      ? 'high'
      : fired.length >= 2 ? 'medium' : 'low';
  }

  const citations = rationale.map((entry) => ({
    source: entry.signal,
    ref: entry.citation,
    label: entry.detail,
  }));
  return { issueKey: issue.key, priority, labels, assignee, rationale, contextSummary, confidence, citations, score };
}
