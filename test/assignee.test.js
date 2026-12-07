import test from 'node:test';
import assert from 'node:assert/strict';
import { getDemoContext } from '../src/core/index.js';
import { scoreAssignees } from '../src/core/assignee.js';

test('the demo-1 component lead outranks commenters', () => {
  const context = getDemoContext('demo-1');
  const { proposed, candidates } = scoreAssignees(context);

  assert.equal(proposed?.accountId, 'lead-pay');
  const lead = candidates.find(({ accountId }) => accountId === 'lead-pay');
  assert.ok(lead);
  for (const { author } of context.comments) {
    const commenter = candidates.find(({ accountId }) => accountId === author.accountId);
    assert.ok(commenter);
    assert.ok(lead.score > commenter.score);
  }
});

test('a Bug reporter alone is insufficient to propose an assignee', () => {
  const context = getDemoContext('demo-3');
  context.issue.type = 'Bug';
  context.issue.assignee = null;
  context.issue.components = [];
  context.relatedIssues = [];
  context.comments = [];
  assert.ok(context.issue.reporter?.accountId);

  assert.equal(scoreAssignees(context).proposed, null);
});

test('the current assignee is retained when they are the top candidate', () => {
  const context = getDemoContext('demo-1');
  context.issue.assignee = { accountId: 'lead-pay', displayName: 'Priya Payments Lead' };

  const result = scoreAssignees(context);

  assert.deepEqual(result.current, context.issue.assignee);
  assert.deepEqual(result.proposed, result.current);
  assert.equal(result.noChange, true);
});

test('five related Done issues contribute at most 36 assignee points', () => {
  const context = getDemoContext('demo-3');
  const owner = { accountId: 'related-owner', displayName: 'Related Owner' };
  context.issue.type = 'Bug';
  context.issue.reporter = null;
  context.issue.assignee = null;
  context.issue.components = [];
  context.comments = [];
  context.relatedIssues = Array.from({ length: 5 }, (_, index) => ({
    key: `DONE-${index + 1}`,
    summary: 'Completed related work',
    status: 'Done',
    statusCategory: 'done',
    assignee: { ...owner },
    labels: [],
    resolution: 'Done',
  }));

  const { candidates, proposed } = scoreAssignees(context);

  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].accountId, owner.accountId);
  assert.equal(candidates[0].score, 36);
  assert.deepEqual(proposed, owner);
});
