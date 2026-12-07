import test, { before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { getNodeBundler } from '@forge/bundler';

const require = createRequire(import.meta.url);
const appDirectory = fileURLToPath(new URL('..', import.meta.url));
const originalApi = global.api;
let outputDir;
let issue;
let calls;

function response(data) {
  return { ok: true, status: 200, headers: {}, json: async () => data };
}

async function requestJira(path, options = {}) {
  calls.push({ product: 'jira', path, ...options });
  const url = new URL(path, 'https://jira.test');
  if (url.pathname === '/rest/api/3/issue/TEST-1') {
    if (options.method === 'PUT') Object.assign(issue.fields, JSON.parse(options.body).fields);
    return response(structuredClone(issue));
  }
  if (url.pathname === '/rest/api/3/issue/TEST-1/comment') {
    return response({ comments: [{ id: '1', body: 'Checkout remains unavailable.' }] });
  }
  if (url.pathname === '/rest/api/3/project/TEST/components') return response([]);
  if (url.pathname === '/rest/api/3/search/jql') return response({ issues: [] });
  throw new Error(`Unexpected Jira request: ${path}`);
}

async function requestConfluence(path) {
  calls.push({ product: 'confluence', path });
  const url = new URL(path, 'https://confluence.test');
  assert.equal(url.pathname, '/wiki/rest/api/search');
  assert.equal(url.searchParams.get('cql'), 'type=page AND text~"checkout outage"');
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
  issue = {
    key: 'TEST-1',
    fields: {
      summary: 'Checkout outage',
      issuetype: { name: 'Bug' },
      status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
      priority: { name: 'Low' },
      labels: [],
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
    },
  };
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
