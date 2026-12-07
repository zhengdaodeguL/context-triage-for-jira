import { normalizeIssue } from '../core/index.js';
import { createMetadataCache, getIssueRaw, getCommentsRaw, getComponentLeads, searchRelatedRaw, projectKeyFromIssueKey } from './client.js';
import { searchConfluencePages } from './confluence.js';

const STOP_WORDS = new Set([
  'about', 'after', 'also', 'before', 'been', 'does', 'from', 'have', 'into',
  'please', 'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'when', 'where', 'which', 'will', 'with', 'would', 'your',
]);

export function topKeywords(summary) {
  const words = String(summary ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words.filter((word) => word.length >= 4 && !STOP_WORDS.has(word)))].slice(0, 3);
}

export async function buildContext(issueKey, cache = createMetadataCache()) {
  const raw = await getIssueRaw(issueKey, cache);
  const projectKey = projectKeyFromIssueKey(issueKey);
  const keywords = topKeywords(raw.fields?.summary);
  const sourcesUnavailable = [];
  const [comments, leads, related, confluence] = await Promise.all([
    getCommentsRaw(issueKey).then((items) => items.slice(0, 8)).catch(() => {
      sourcesUnavailable.push('comments');
      return [];
    }),
    getComponentLeads(projectKey),
    searchRelatedRaw(issueKey, projectKey, keywords).catch(() => {
      sourcesUnavailable.push('related-issues');
      return [];
    }),
    searchConfluencePages(keywords),
  ]);
  if (!confluence.ok) sourcesUnavailable.push('confluence');

  return normalizeIssue(raw, {
    comments,
    relatedIssues: related,
    confluencePages: confluence.pages,
    sourcesUnavailable,
    componentLeads: leads,
    now: new Date().toISOString(),
  });
}
