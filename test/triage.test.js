import test from 'node:test';
import assert from 'node:assert/strict';
import { triageIssue, listDemoScenarios, getDemoContext } from '../src/core/index.js';

test('demo-1 escalates the checkout outage to the Payments lead', () => {
  const proposal = triageIssue(getDemoContext('demo-1'));

  assert.equal(proposal.priority.band, 'Highest');
  for (const label of ['incident', 'payments', 'regression']) {
    assert.ok(proposal.labels.added.includes(label), `Missing label: ${label}`);
  }
  assert.equal(proposal.assignee.proposed?.accountId, 'lead-pay');
  assert.ok(proposal.priority.score >= 75);
});

test('demo-2 escalates the unowned security report to the Identity lead', () => {
  const proposal = triageIssue(getDemoContext('demo-2'));

  assert.ok(['High', 'Highest'].includes(proposal.priority.band));
  for (const label of ['security', 'needs-owner']) {
    assert.ok(proposal.labels.added.includes(label), `Missing label: ${label}`);
  }
  assert.equal(proposal.assignee.proposed?.accountId, 'lead-id');
});

test('demo-3 gives stale cosmetic work a low priority', () => {
  const proposal = triageIssue(getDemoContext('demo-3'));

  assert.ok(['Low', 'Lowest'].includes(proposal.priority.band));
  assert.ok(proposal.labels.added.includes('stale'));
});

test('demo-4 marks the migration blocked and raises its score', () => {
  const proposal = triageIssue(getDemoContext('demo-4'));

  assert.ok(proposal.labels.added.includes('blocked'));
  assert.ok(proposal.priority.score >= 55);
});

test('Done issues retain their priority and receive no added labels', () => {
  const context = getDemoContext('demo-1');
  context.issue.statusCategory = 'done';
  context.issue.status = 'Done';

  const proposal = triageIssue(context);

  assert.equal(proposal.priority.current, context.issue.priority);
  assert.equal(proposal.priority.proposed, proposal.priority.current);
  assert.deepEqual(proposal.labels.added, []);
});

test('every fixture rationale bullet includes a non-empty citation and detail', () => {
  const scenarios = listDemoScenarios();
  assert.ok(scenarios.length > 0);

  for (const { id } of scenarios) {
    const { rationale } = triageIssue(getDemoContext(id));
    assert.ok(rationale.length > 0, `${id} has no rationale`);
    for (const [index, bullet] of rationale.entries()) {
      for (const field of ['citation', 'detail']) {
        assert.equal(typeof bullet[field], 'string', `${id} bullet ${index}: ${field}`);
        assert.ok(bullet[field].trim().length > 0, `${id} bullet ${index}: empty ${field}`);
      }
    }
  }
});

test('demo-1 summarizes blockers, recent comments, and Confluence hits', () => {
  const { contextSummary } = triageIssue(getDemoContext('demo-1'));

  assert.equal(contextSummary.linkedBlockers, 0);
  assert.equal(contextSummary.recentComments, 3);
  assert.equal(contextSummary.confluenceHits, 1);
});
