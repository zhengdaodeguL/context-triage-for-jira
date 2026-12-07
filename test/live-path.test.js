import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { contextForIssue } from '../src/actions/index.js';
import { loadTriage, assertApplyAllowed } from '../src/resolvers/triage-helpers.js';
import { getDemoContext, triageIssue } from '../src/core/index.js';

function liveContext(issueKey, scenarioId = 'demo-3') {
  const context = structuredClone(getDemoContext(scenarioId));
  context.issue.key = issueKey;
  if (scenarioId === 'demo-3') context.issue.summary = 'Live stale cosmetic issue';
  return context;
}

for (const issueKey of ['DEMO-5', 'DEMO-99', 'DEMO-7', 'PROJ-123']) {
  test(`contextForIssue loads live context for ${issueKey}`, async (t) => {
    const context = liveContext(issueKey);
    const mockBuild = t.mock.fn(async () => context);

    const result = await contextForIssue(issueKey, mockBuild);

    assert.equal(mockBuild.mock.callCount(), 1);
    assert.deepEqual(mockBuild.mock.calls[0].arguments, [issueKey]);
    assert.equal(result, context);
    assert.equal(result.issue.key, issueKey);
    assert.equal(result.issue.summary, 'Live stale cosmetic issue');
  });
}

test('contextForIssue rejects non-string and blank keys before loading context', async (t) => {
  await assert.rejects(contextForIssue(''), /non-empty/);
  await assert.rejects(contextForIssue(undefined), /non-empty/);

  const mockBuild = t.mock.fn();
  for (const issueKey of ['', undefined, '   ', null, 123]) {
    await assert.rejects(contextForIssue(issueKey, mockBuild), /non-empty/);
  }
  assert.equal(mockBuild.mock.callCount(), 0);
});

test('loadTriage scores the live DEMO-3 auth bypass context', async (t) => {
  const context = liveContext('DEMO-3', 'demo-2');
  const mockBuild = t.mock.fn(async () => context);

  const result = await loadTriage({ payload: { issueKey: 'DEMO-3' } }, mockBuild);

  assert.equal(mockBuild.mock.callCount(), 1);
  assert.deepEqual(mockBuild.mock.calls[0].arguments, ['DEMO-3']);
  assert.equal(result.context, context);
  assert.equal(result.context.issue.key, 'DEMO-3');
  assert.deepEqual(result.proposal, triageIssue(context));
  assert.ok(['High', 'Highest'].includes(result.proposal.priority.band));
  assert.ok(result.proposal.labels.added.includes('security'));
});

test('loadTriage resolves DEMO-5 from the panel context', async (t) => {
  const context = liveContext('DEMO-5');
  const mockBuild = t.mock.fn(async () => context);

  const result = await loadTriage({ context: { extension: { issue: { key: 'DEMO-5' } } } }, mockBuild);

  assert.equal(mockBuild.mock.callCount(), 1);
  assert.deepEqual(mockBuild.mock.calls[0].arguments, ['DEMO-5']);
  assert.equal(result.context, context);
  assert.equal(result.context.issue.key, 'DEMO-5');
  assert.deepEqual(result.proposal, triageIssue(context));
});

test('loadTriage prefers an explicit key over the panel context', async (t) => {
  const context = liveContext('PROJ-123');
  const mockBuild = t.mock.fn(async () => context);

  const result = await loadTriage({
    payload: { issueKey: 'PROJ-123' },
    context: { extension: { issue: { key: 'DEMO-5' } } },
  }, mockBuild);

  assert.deepEqual(mockBuild.mock.calls[0].arguments, ['PROJ-123']);
  assert.equal(result.context, context);
});

test('loadTriage falls back to the panel context for a null payload key', async (t) => {
  const context = liveContext('DEMO-5');
  const mockBuild = t.mock.fn(async () => context);

  const result = await loadTriage({
    payload: { issueKey: null },
    context: { extension: { issue: { key: 'DEMO-5' } } },
  }, mockBuild);

  assert.deepEqual(mockBuild.mock.calls[0].arguments, ['DEMO-5']);
  assert.equal(result.context, context);
});

test('loadTriage ignores legacy fixture selection and still loads the live issue', async (t) => {
  const context = liveContext('DEMO-3', 'demo-2');
  const mockBuild = t.mock.fn(async () => context);

  const result = await loadTriage({
    payload: { issueKey: 'DEMO-3', demoScenarioId: 'demo-3' },
  }, mockBuild);

  assert.deepEqual(mockBuild.mock.calls[0].arguments, ['DEMO-3']);
  assert.equal(result.context, context);
  assert.ok(['High', 'Highest'].includes(result.proposal.priority.band));
});

test('loadTriage rejects missing or invalid keys before loading context', async (t) => {
  const mockBuild = t.mock.fn();
  for (const request of [
    undefined,
    {},
    { payload: { demoScenarioId: 'demo-1' } },
    ...['', '   ', 123].map((issueKey) => ({
      payload: { issueKey },
      context: { extension: { issue: { key: 'DEMO-5' } } },
    })),
  ]) {
    await assert.rejects(loadTriage(request, mockBuild), /An issue key is required/);
  }
  assert.equal(mockBuild.mock.callCount(), 0);
});

test('assertApplyAllowed accepts real DEMO project keys and other Jira keys', () => {
  for (const issueKey of ['DEMO-1', 'DEMO-5', 'DEMO-7', 'PROJ-123']) {
    assert.equal(assertApplyAllowed(issueKey), issueKey);
  }
});

test('assertApplyAllowed rejects non-string and blank keys', () => {
  for (const issueKey of ['', undefined, '   ', null, 123]) {
    assert.throws(() => assertApplyAllowed(issueKey), /An issue key is required/);
  }
});

test('deployed source paths have no fixture serving or DEMO prefix checks', async () => {
  for (const directory of ['actions', 'resolvers', 'frontend', 'jira']) {
    const root = new URL(`../src/${directory}/`, import.meta.url);
    for (const file of await readdir(root, { recursive: true })) {
      if (!/\.(js|jsx)$/.test(file)) continue;
      const source = await readFile(new URL(file, root), 'utf8');
      for (const forbidden of ['getDemoContext', 'listDemoScenarios', 'getDemoScenarios', 'demoScenarioId']) {
        assert.ok(!source.includes(forbidden), `${directory}/${file} references ${forbidden}`);
      }
      assert.doesNotMatch(source, /startsWith\(\s*['"`]DEMO-/, `${directory}/${file} checks the DEMO prefix`);
    }
  }
});
