import test, { before, beforeEach, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { getNodeBundler } from '@forge/bundler';
import { CAPTURE_TIME, ISSUE_TYPES, PRIORITIES, LINK_TYPES, localeIssue } from './locale-fixtures.js';

const require = createRequire(import.meta.url);
const appDirectory = fileURLToPath(new URL('..', import.meta.url));
const originalApi = global.api;
let outputDir;
let issue;
let calls;
let comments;
let failSearch;
let failMetadata;

function response(data) {
  return { ok: true, status: 200, headers: {}, json: async () => data };
}

async function requestJira(path, options = {}) {
  calls.push({ product: 'jira', path, ...options });
  const url = new URL(path, 'https://jira.test');
  if (url.pathname.startsWith('/rest/api/3/issuetype/')) {
    if (failMetadata) return { ok: false, status: 503 };
    return response(ISSUE_TYPES.find(({ id }) => url.pathname.endsWith(`/${id}`)));
  }
  if (url.pathname === '/rest/api/3/priority') {
    if (failMetadata) return { ok: false, status: 503 };
    return response(PRIORITIES);
  }
  if (url.pathname === '/rest/api/3/issueLinkType') return response({ issueLinkTypes: LINK_TYPES });
  if (url.pathname === `/rest/api/3/issue/${issue.key}`) {
    if (options.method === 'PUT') {
      const fields = JSON.parse(options.body).fields;
      if (fields.priority) fields.priority = PRIORITIES.find(({ id }) => id === fields.priority.id);
      Object.assign(issue.fields, fields);
    }
    return response(structuredClone(issue));
  }
  if (url.pathname === `/rest/api/3/issue/${issue.key}/comment`) {
    return response({ comments });
  }
  if (/^\/rest\/api\/3\/project\/[^/]+\/components$/.test(url.pathname)) return response([]);
  if (url.pathname === '/rest/api/3/search/jql') {
    if (failSearch) return { ok: false, status: 500 };
    return response({ issues: [] });
  }
  if (url.pathname === '/rest/api/3/search') return response({ issues: [] });
  throw new Error(`Unexpected Jira request: ${path}`);
}

async function requestConfluence(path, options = {}) {
  calls.push({ product: 'confluence', path, ...options });
  const url = new URL(path, 'https://confluence.test');
  assert.equal(url.pathname, '/wiki/rest/api/search');
  if (issue.key === 'TEST-1') assert.equal(url.searchParams.get('cql'), 'type=page AND text~"checkout outage"');
  return response({ results: [{ title: 'Checkout runbook', excerpt: '<p>Investigate checkout</p>' }] });
}

before(async () => {
  // Use the same backend bundler as Forge CLI 16.1.0, with the real installed
  // @forge/resolver and @forge/api. Only the host transport is stubbed: API
  // import interop, route creation/validation, and resolver dispatch stay real.
  global.api = {
    asUser: () => ({ requestJira, requestConfluence }),
    asApp: () => ({}),
  };
  const bundler = getNodeBundler(
    { debug() {}, warn(message) { throw new Error(message); } },
    // Runtime wrapper artifacts are not executed when loading the entry bundles.
    {
      getNodeRuntimeWrapper: async () => ({ script: '', version: 'test' }),
      getNodeRuntimeLoader: async () => ({ script: '', version: 'test' }),
    },
    // The manifest uses Forge's default backend bundler (no app.package override).
    { readConfig: async () => ({ app: {} }) },
  );
  ({ outputDir } = await bundler.bundle({
    appDirectory,
    entryPoints: ['resolvers', 'actions'].map((name) => ({
      name,
      path: join(appDirectory, 'src', name, 'index.js'),
    })),
  }));
});

beforeEach(() => {
  calls = [];
  comments = [{ id: '1', body: 'Checkout remains unavailable.' }];
  failSearch = false;
  failMetadata = false;
  issue = {
    key: 'TEST-1',
    fields: {
      summary: 'Checkout outage',
      issuetype: { id: '10014', name: 'Bug' },
      status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
      priority: { id: '18', name: 'Low' },
      labels: [],
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    },
  };
});

afterEach(() => {
  for (const call of calls) {
    assert.equal(call.headers?.['Accept-Language'], 'en', `${call.product} ${call.path}`);
    assert.equal(call.headers?.['X-Force-Accept-Language'], 'true', `${call.product} ${call.path}`);
  }
});

after(async () => {
  if (originalApi === undefined) delete global.api;
  else global.api = originalApi;
  if (outputDir) {
    for (const name of ['resolvers', 'actions']) delete require.cache[join(outputDir, `${name}.cjs`)];
    await rm(outputDir, { recursive: true, force: true });
  }
});

function assertContext(context) {
  assert.equal(context.issue.key, 'TEST-1');
  assert.equal(context.issue.summary, 'Checkout outage');
  assert.equal(context.comments[0].text, 'Checkout remains unavailable.');
  assert.equal(context.confluencePages[0].title, 'Checkout runbook');
  assert.deepEqual(context.sourcesUnavailable, []);
  assert.ok(calls.some(({ path }) => path === '/rest/api/3/search/jql'));
}

test('Forge resolver bundle loads and dispatches getTriage through real API routes', async () => {
  const { handler } = require(join(outputDir, 'resolvers.cjs'));
  const result = await handler({
    call: { functionKey: 'getTriage' },
    context: { extension: { issue: { key: 'TEST-1' } } },
  });
  assertContext(result.context);
  assert.equal(result.proposal.issueKey, 'TEST-1');
});

test('Forge resolver bundle dispatches applyTriage and verifies the saved labels', async () => {
  const { handler } = require(join(outputDir, 'resolvers.cjs'));
  const result = await handler({
    call: {
      functionKey: 'applyTriage',
      payload: { issueKey: 'TEST-1', selection: { labels: true }, postComment: true },
    },
  });
  assert.ok(result.verified.labels.includes('triaged'));
  assert.deepEqual(result.verified.labels, result.applied.labels);
  assert.equal(result.applied.commentPosted, true);
  assert.ok(calls.some(({ method, path }) => method === 'PUT' && path === '/rest/api/3/issue/TEST-1'));
  assert.ok(calls.some(({ method, path }) => method === 'POST' && path.endsWith('/comment')));
});

test('Forge actions bundle invokes getIssueContext with Jira and Confluence context', async () => {
  const { getIssueContext } = require(join(outputDir, 'actions.cjs'));
  assertContext(await getIssueContext({ issueKey: 'TEST-1' }));
});

test('Forge actions bundle invokes triageIssueAction', async () => {
  const { triageIssueAction } = require(join(outputDir, 'actions.cjs'));
  const proposal = await triageIssueAction({ issueKey: 'TEST-1' });
  assert.equal(proposal.issueKey, 'TEST-1');
  assert.ok(proposal.labels.added.includes('triaged'));
  assert.match(proposal.nextStep, /confirm/);
});

test('Forge actions bundle invokes findRelatedIssues', async () => {
  const { findRelatedIssues } = require(join(outputDir, 'actions.cjs'));
  const related = await findRelatedIssues({ issueKey: 'TEST-1' });
  assert.equal(related.issueKey, 'TEST-1');
  assert.equal(related.confluencePages[0].title, 'Checkout runbook');
  assert.deepEqual(related.sourcesUnavailable, []);
});

for (const [key, score] of [['DEMO-1', 100], ['DEMO-3', 65], ['DEMO-5', 10], ['DEMO-7', 81]]) {
  test(`Forge bundle canonicalizes ${key} metadata despite localized issue responses`, async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date(CAPTURE_TIME) });
    const { handler } = require(join(outputDir, 'resolvers.cjs'));
    comments = [];
    const proposals = [];
    for (const language of ['en', 'zh']) {
      issue = localeIssue(key, language, false);
      if (language === 'zh') {
        for (const link of issue.fields.issuelinks) {
          link.type = { id: '10000', name: '阻塞', inward: '被阻塞', outward: '阻塞' };
        }
      }
      const { proposal } = await handler({ call: { functionKey: 'getTriage', payload: { issueKey: key } } });
      assert.equal(proposal.score, score);
      proposals.push(proposal);
    }
    assert.deepEqual(proposals[1], proposals[0]);
    // Warm workers must fetch again on the next invocation, not reuse user/site data.
    assert.equal(calls.filter(({ path }) => path.startsWith('/rest/api/3/issuetype/')).length, 2);
    assert.equal(calls.filter(({ path }) => path === '/rest/api/3/priority').length, 2);
  });
}

test('Forge bundle applies a canonical priority by ID and shares metadata through read-back', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(CAPTURE_TIME) });
  const { handler } = require(join(outputDir, 'resolvers.cjs'));
  issue = localeIssue('DEMO-3', 'zh', false);
  comments = [];
  const result = await handler({ call: {
    functionKey: 'applyTriage',
    payload: { issueKey: issue.key, selection: { priority: true } },
  } });
  assert.equal(result.applied.priorityName, 'High');
  assert.equal(result.verified.priority, 'High');
  const update = calls.find(({ method }) => method === 'PUT');
  assert.deepEqual(JSON.parse(update.body).fields, { priority: { id: '37' } });
  assert.equal(calls.filter(({ path }) => path === '/rest/api/3/priority').length, 1);
  assert.equal(calls.filter(({ path }) => path === '/rest/api/3/issuetype/10014').length, 1);
});

test('Forge bundle forces English on the legacy related-search fallback', async () => {
  failSearch = true;
  const { handler } = require(join(outputDir, 'resolvers.cjs'));
  assertContext((await handler({ call: { functionKey: 'getTriage', payload: { issueKey: issue.key } } })).context);
  assert.ok(calls.some(({ path }) => path.startsWith('/rest/api/3/search?')));
});

test('Forge bundle falls back to English issue names when metadata is unavailable', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(CAPTURE_TIME) });
  failMetadata = true;
  issue = localeIssue('DEMO-3', 'en', false);
  comments = [];
  const { handler } = require(join(outputDir, 'resolvers.cjs'));
  const result = await handler({ call: { functionKey: 'getTriage', payload: { issueKey: issue.key } } });
  assert.equal(result.proposal.score, 65);
  assert.equal(result.proposal.priority.current, 'Medium');
});

test('Forge bundle refuses a priority write when its canonical ID cannot be resolved', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(CAPTURE_TIME) });
  failMetadata = true;
  issue = localeIssue('DEMO-3', 'en', false);
  comments = [];
  const { handler } = require(join(outputDir, 'resolvers.cjs'));
  await assert.rejects(handler({ call: {
    functionKey: 'applyTriage', payload: { issueKey: issue.key, selection: { priority: true } },
  } }), /Cannot resolve Jira priority: High/);
  assert.ok(calls.every(({ method }) => method !== 'PUT'));
});
