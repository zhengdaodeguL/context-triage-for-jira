import { canonicalName } from './jira-fields.js';

/**
 * @typedef {Object} TriageIssue
 * @property {string} key
 * @property {string} summary
 * @property {string} descriptionText
 * @property {string} type
 * @property {string} status
 * @property {string} statusCategory Jira category key: new, indeterminate, or done.
 * @property {string|null} priority
 * @property {string[]} labels
 * @property {{name: string, leadAccountId: string|null, leadDisplayName: string|null}[]} components
 * @property {{accountId: string, displayName: string}|null} reporter
 * @property {{accountId: string, displayName: string}|null} assignee
 * @property {string|null} created
 * @property {string|null} updated
 * @property {string|null} dueDate
 * @property {number} votes
 * @property {number} watchers
 * @property {{type: string, direction: 'inward'|'outward', key: string, summary: string, status: string, statusCategory: string}[]} links
 */

/**
 * @typedef {Object} TriageComment
 * @property {string} id
 * @property {{accountId: string, displayName: string}|null} author
 * @property {string|null} created
 * @property {string} text
 */

/**
 * @typedef {Object} TriageContext
 * @property {TriageIssue} issue
 * @property {TriageComment[]} comments
 * @property {{key: string, summary: string, status: string, statusCategory: string, assignee: {accountId: string, displayName: string}|null, labels: string[], resolution: string|null}[]} relatedIssues
 * @property {{title: string, url: string, excerpt: string, lastModified: string|null}[]} confluencePages
 * @property {string[]} sourcesUnavailable
 * @property {string} now Injected ISO timestamp used by all scoring rules.
 */

const BLOCK_TYPES = new Set([
  'paragraph', 'heading', 'blockquote', 'codeBlock', 'bulletList',
  'orderedList', 'listItem', 'table', 'tableRow', 'tableCell',
  'tableHeader', 'rule', 'panel', 'expand', 'nestedExpand', 'mediaSingle',
]);

/** Convert an ADF tree to plain text, retaining block and list boundaries. */
export function adfToText(adf) {
  if (adf == null) return '';
  if (typeof adf === 'string') return adf;

  function render(node) {
    if (node == null) return '';
    if (typeof node === 'string') return node;
    if (node.type === 'hardBreak') return '\n';
    if (typeof node.text === 'string') return node.text;
    if (node.type === 'mention') return node.attrs?.text ?? '';
    if (node.type === 'emoji') return node.attrs?.text ?? node.attrs?.shortName ?? '';
    if (node.type === 'inlineCard') return node.attrs?.url ?? '';

    const children = Array.isArray(node) ? node : array(node.content);
    let result = '';
    let previous = null;
    for (const child of children) {
      const text = render(child);
      if (!text) continue;
      const boundary = BLOCK_TYPES.has(previous?.type) || BLOCK_TYPES.has(child?.type);
      if (result && boundary && !result.endsWith('\n') && !text.startsWith('\n')) {
        result += '\n';
      }
      result += text;
      previous = child;
    }
    return node.type === 'listItem' ? `- ${result.replace(/\n/g, '\n  ')}` : result;
  }

  return render(adf).trim();
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function name(value, fallback = '') {
  return typeof value === 'string' ? value : value?.name ?? fallback;
}

function person(value) {
  if (!value) return null;
  return {
    accountId: value.accountId ?? '',
    displayName: value.displayName ?? value.accountId ?? 'Unknown',
  };
}

function count(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

function category(fields) {
  const value = fields.status?.statusCategory ?? fields.statusCategory;
  return typeof value === 'string' ? value : value?.key ?? '';
}

function relatedIssue(raw) {
  const fields = raw.fields ?? raw;
  return {
    key: raw.key ?? '',
    summary: fields.summary ?? '',
    status: name(fields.status),
    statusCategory: category(fields),
    assignee: person(fields.assignee),
    labels: [...array(fields.labels)],
    resolution: fields.resolution == null ? null : (fields.resolution.id ?? name(fields.resolution)),
  };
}

/**
 * Normalize a Jira REST issue and optional connected context without dependencies.
 * @param {Object} raw
 * @param {Object} [extras]
 * @returns {TriageContext}
 */
export function normalizeIssue(raw, extras = {}) {
  const fields = raw?.fields ?? {};
  const comments = extras.comments ?? fields.comment?.comments ?? [];
  const links = [];

  for (const link of array(fields.issuelinks)) {
    const direction = link.inwardIssue ? 'inward' : 'outward';
    const linked = link.inwardIssue ?? link.outwardIssue;
    if (!linked) continue;
    const linkedFields = linked.fields ?? {};
    links.push({
      type: link.type?.[direction] ?? '',
      direction,
      key: linked.key ?? '',
      summary: linkedFields.summary ?? '',
      status: name(linkedFields.status),
      statusCategory: category(linkedFields),
      resolution: linkedFields.resolution == null ? null : (linkedFields.resolution.id ?? name(linkedFields.resolution)),
    });
  }

  return {
    issue: {
      key: raw?.key ?? '',
      summary: fields.summary ?? '',
      descriptionText: adfToText(fields.description),
      type: canonicalName(fields.issuetype, 'Unknown'),
      status: name(fields.status),
      statusCategory: category(fields),
      priority: canonicalName(fields.priority, null),
      labels: [...array(fields.labels)],
      components: array(fields.components).map((component) => {
        const componentName = component.name ?? '';
        const leads = extras.componentLeads;
        const fallback = leads instanceof Map
          ? leads.get(componentName)
          : leads && Object.hasOwn(leads, componentName) ? leads[componentName] : null;
        const lead = component.lead?.accountId ? component.lead : fallback;
        return {
          name: componentName,
          leadAccountId: lead?.accountId ?? null,
          leadDisplayName: lead?.displayName ?? null,
        };
      }),
      reporter: person(fields.reporter),
      assignee: person(fields.assignee),
      created: fields.created ?? null,
      updated: fields.updated ?? null,
      dueDate: fields.duedate ?? null,
      votes: count(fields.votes?.votes ?? fields.votes),
      watchers: count(fields.watches?.watchCount ?? fields.watchers?.watchCount ?? fields.watchers),
      links,
    },
    comments: array(Array.isArray(comments) ? comments : comments?.comments).map((comment) => ({
      id: String(comment.id ?? ''),
      author: person(comment.author),
      created: comment.created ?? null,
      text: adfToText(comment.body ?? comment.text),
    })),
    relatedIssues: array(extras.relatedIssues).map(relatedIssue),
    confluencePages: array(extras.confluencePages).map((page) => ({
      title: page.title ?? '',
      url: page.url ?? '',
      excerpt: page.excerpt ?? '',
      lastModified: page.lastModified ?? null,
    })),
    sourcesUnavailable: [...array(extras.sourcesUnavailable)],
    now: extras.now instanceof Date ? extras.now.toISOString() : extras.now ?? new Date().toISOString(),
  };
}
