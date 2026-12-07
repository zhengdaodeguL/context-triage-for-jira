import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSignals, getDemoContext } from '../src/core/index.js';
import { proposeLabels } from '../src/core/labels.js';

test('existing labels, including demo-1 backend, are preserved', () => {
  const context = getDemoContext('demo-1');
  const labels = proposeLabels(context, extractSignals(context));

  assert.deepEqual(labels.current, context.issue.labels);
  assert.ok(labels.proposed.includes('backend'));
  for (const label of context.issue.labels) {
    assert.ok(labels.proposed.includes(label), `Removed existing label: ${label}`);
    assert.ok(!labels.added.includes(label), `Re-added existing label: ${label}`);
  }
});

test('eight distinct signal labels are capped at five additions including triaged', () => {
  const context = getDemoContext('demo-3');
  const firedSignals = [
    'security', 'incident', 'blocked', 'payments',
    'regression', 'needs-owner', 'performance', 'stale',
  ].map((label) => ({ label }));

  const { added } = proposeLabels(context, firedSignals);

  assert.equal(added.length, 5);
  assert.equal(new Set(added).size, 5);
  assert.ok(added.includes('triaged'));
});

test('component names become lowercase kebab-case labels when the cap allows', () => {
  const context = getDemoContext('demo-3');
  context.issue.components = [{
    name: 'Payments & Billing',
    leadAccountId: null,
    leadDisplayName: null,
  }];

  const { added } = proposeLabels(context, []);

  assert.ok(added.includes('component-payments-billing'));
  assert.ok(added.includes('triaged'));
});
