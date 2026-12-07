import api, { route } from '@forge/api';
import { canonicalName } from '../core/jira-fields.js';
import { READ_HEADERS, JSON_HEADERS } from './headers.js';

const RELATED_FIELDS = ['summary', 'status', 'assignee', 'labels', 'resolution'];

// Explicit invocation scope: share promises across reads/writes, never users/sites.
export function createMetadataCache() {
  return new Map();
}

function metadata(cache, key, path, fallback) {
  if (!cache.has(key)) {
    cache.set(key, api.asUser().requestJira(path, { headers: READ_HEADERS }).then(async (response) => {
      await requireOk(response, 'Get field metadata');
      return response.json();
    }).catch(() => fallback));
  }
  return cache.get(key);
}

function getPriorities(cache) {
  return metadata(cache, 'priorities', route`/rest/api/3/priority`, []);
}

async function canonicalizeFields(raw, cache) {
  const fields = raw.fields ?? {};
  const typeId = fields.issuetype?.id;
  const links = fields.issuelinks ?? [];
  const [type, priorities, linkTypes] = await Promise.all([
    typeId ? metadata(cache, `issuetype:${typeId}`, route`/rest/api/3/issuetype/${typeId}`, null) : null,
    fields.priority?.id ? getPriorities(cache) : [],
    links.length ? metadata(cache, 'linkTypes', route`/rest/api/3/issueLinkType`, { issueLinkTypes: [] }) : { issueLinkTypes: [] },
  ]);
  const priority = priorities.find((item) => item.id === fields.priority?.id);
  // Older/custom Jira fields may omit untranslatedName; the forced-English name
  // remains the fallback. Never infer priority rank from a tenant-specific ID.
  if (fields.issuetype) fields.issuetype = {
    ...fields.issuetype,
    untranslatedName: canonicalName(type, canonicalName(fields.issuetype, 'Unknown')),
  };
  if (fields.priority) fields.priority = {
    ...fields.priority,
    untranslatedName: canonicalName(priority, canonicalName(fields.priority, null)),
  };
  fields.issuelinks = links.map((link) => ({
    ...link,
    type: linkTypes.issueLinkTypes.find((item) => item.id === link.type?.id) ?? link.type,
  }));
  return raw;
}

async function requireOk(response, operation, includeBody = false) {
  if (response.ok) return;
  const body = includeBody ? await response.text().catch(() => '') : '';
  throw new Error(`${operation} failed with Jira status ${response.status}${body ? `: ${body.slice(0, 500)}` : ''}`);
}

export async function getIssueRaw(issueKey, cache = createMetadataCache()) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,issuetype,status,priority,labels,components,reporter,assignee,created,updated,duedate,issuelinks,votes,watches`,
    { headers: READ_HEADERS },
  );
  await requireOk(response, 'Get issue');
  return canonicalizeFields(await response.json(), cache);
}

export async function getCommentsRaw(issueKey) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}/comment?maxResults=20&orderBy=-created`,
    { headers: READ_HEADERS },
  );
  await requireOk(response, 'Get comments');
  const data = await response.json();
  return data.comments ?? [];
}

export async function searchRelatedRaw(issueKey, projectKey, keywords) {
  if (!keywords.length) return [];
  const text = keywords.join(' ').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const jql = `project = ${projectKey} AND key != ${issueKey} AND text ~ "${text}" ORDER BY updated DESC`;

  try {
    const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ jql, fields: RELATED_FIELDS, maxResults: 8 }),
    });
    await requireOk(response, 'Search related issues');
    const data = await response.json();
    return data.issues ?? [];
  } catch {
    try {
      const response = await api.asUser().requestJira(
        route`/rest/api/3/search?jql=${jql}&fields=${RELATED_FIELDS.join(',')}&maxResults=8`,
        { headers: READ_HEADERS },
      );
      await requireOk(response, 'Search related issues');
      const data = await response.json();
      return data.issues ?? [];
    } catch {
      return [];
    }
  }
}

export async function getComponentLeads(projectKey) {
  try {
    const response = await api.asUser().requestJira(route`/rest/api/3/project/${projectKey}/components`, { headers: READ_HEADERS });
    await requireOk(response, 'Get component leads');
    const components = await response.json();
    return new Map(components.filter((component) => component.lead?.accountId).map((component) => [
      component.name,
      { accountId: component.lead.accountId, displayName: component.lead.displayName },
    ]));
  } catch {
    return new Map();
  }
}

export async function applyIssueChanges(issueKey, { priorityName, labels, assigneeAccountId }, cache = createMetadataCache()) {
  const fields = {};
  if (priorityName !== undefined) {
    const priorities = await getPriorities(cache);
    const priority = priorities.find((item) => canonicalName(item) === priorityName);
    if (!priority?.id) throw new Error(`Cannot resolve Jira priority: ${priorityName}`);
    fields.priority = { id: priority.id };
  }
  if (labels !== undefined) fields.labels = labels;
  if (assigneeAccountId !== undefined) fields.assignee = { accountId: assigneeAccountId };

  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: JSON_HEADERS,
    body: JSON.stringify({ fields }),
  });
  await requireOk(response, 'Apply issue changes', true);
}

export async function addCommentAdf(issueKey, text) {
  const body = {
    version: 1,
    type: 'doc',
    content: text.split(/\r?\n/).map((line) => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  };
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ body }),
  });
  await requireOk(response, 'Add triage comment', true);
}

export function projectKeyFromIssueKey(key) {
  return key.slice(0, key.lastIndexOf('-'));
}
