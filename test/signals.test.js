import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSignals, getDemoContext } from '../src/core/index.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function minimalContext() {
  const context = getDemoContext('demo-3');
  context.issue.summary = '';
  context.issue.descriptionText = '';
  context.issue.updated = context.now;
  return context;
}

test('the outage keyword group fires once despite multiple matches', () => {
  const context = minimalContext();
  context.issue.summary = 'outage outage site is down';

  const outage = extractSignals(context).filter(({ signal }) => signal === 'outage');

  assert.equal(outage.length, 1);
  assert.equal(outage[0].weight, 25);
});

test('download does not trigger the outage keyword group', () => {
  const context = minimalContext();
  context.issue.summary = 'download the report';

  const outage = extractSignals(context).filter(({ signal }) => signal === 'outage');

  assert.deepEqual(outage, []);
});

for (const { name, offset, weight } of [
  { name: 'one hour overdue', offset: -HOUR, weight: 15 },
  { name: 'due in 24 hours', offset: DAY, weight: 10 },
  { name: 'due in six days', offset: 6 * DAY, weight: 5 },
  { name: 'due in 30 days', offset: 30 * DAY, weight: null },
]) {
  test(`due date: ${name}`, () => {
    const context = minimalContext();
    context.issue.dueDate = new Date(Date.parse(context.now) + offset).toISOString();

    const due = extractSignals(context).filter(({ signal }) => signal === 'due-date');

    if (weight === null) {
      assert.deepEqual(due, []);
    } else {
      assert.equal(due.length, 1);
      assert.equal(due[0].weight, weight);
    }
  });
}

test('a new issue untouched for 31 days loses ten points and is labeled stale', () => {
  const context = minimalContext();
  context.issue.statusCategory = 'new';
  context.issue.updated = new Date(Date.parse(context.now) - 31 * DAY).toISOString();

  const stale = extractSignals(context).filter(({ signal }) => signal === 'staleness');

  assert.equal(stale.length, 1);
  assert.equal(stale[0].weight, -10);
  assert.equal(stale[0].label, 'stale');
});

test('an issue untouched for 15 days loses five points without a stale label', () => {
  const context = minimalContext();
  context.issue.statusCategory = 'new';
  context.issue.updated = new Date(Date.parse(context.now) - 15 * DAY).toISOString();

  const signals = extractSignals(context);
  const stale = signals.filter(({ signal }) => signal === 'staleness');

  assert.equal(stale.length, 1);
  assert.equal(stale[0].weight, -5);
  assert.ok(signals.every(({ label }) => label !== 'stale'));
});

test('five outward blocks links contribute at most 18 points', () => {
  const context = minimalContext();
  context.issue.links = Array.from({ length: 5 }, (_, index) => ({
    type: 'blocks',
    direction: 'outward',
    key: `BLOCKED-${index + 1}`,
    summary: 'Waiting for this issue',
    status: 'To Do',
    statusCategory: 'new',
  }));

  const blocking = extractSignals(context).filter(({ signal }) => signal === 'blocking');

  assert.equal(blocking.length, 1);
  assert.equal(blocking[0].weight, 18);
});
