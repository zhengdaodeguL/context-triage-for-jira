import api, { route } from '@forge/api';

const RELATED_FIELDS = ['summary', 'status', 'assignee', 'labels', 'resolution'];
const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' };

async function requireOk(response, operation, includeBody = false) {
  if (response.ok) return;
  const body = includeBody ? await response.text().catch(() => '') : '';
  throw new Error(`${operation} failed with Jira status ${response.status}${body ? `: ${body.slice(0, 500)}` : ''}`);
}

export async function getIssueRaw(issueKey) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,issuetype,status,priority,labels,components,reporter,assignee,created,updated,duedate,issuelinks,votes,watches`,
  );
  await requireOk(response, 'Get issue');
  return response.json();
}

export async function getCommentsRaw(issueKey) {
  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}/comment?maxResults=20&orderBy=-created`,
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
    const response = await api.asUser().requestJira(route`/rest/api/3/project/${projectKey}/components`);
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

export async function applyIssueChanges(issueKey, { priorityName, labels, assigneeAccountId }) {
  const fields = {};
  if (priorityName !== undefined) fields.priority = { name: priorityName };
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
