import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIssue } from '../src/core/normalize.js';
import { triageIssue } from '../src/core/triage.js';
import { CAPTURE_TIME, PRIORITIES, localeIssue } from './locale-fixtures.js';
import { canonicalName } from '../src/core/jira-fields.js';

for (const [key, score, band] of [
  ['DEMO-1', 100, 'Highest'],
  ['DEMO-3', 65, 'High'],
  ['DEMO-5', 10, 'Lowest'],
  ['DEMO-7', 81, 'Highest'],
]) {
  test(`${key}: English and Chinese payloads yield identical canonical proposals`, () => {
    const english = triageIssue(normalizeIssue(localeIssue(key), { now: CAPTURE_TIME }));
    const chinese = triageIssue(normalizeIssue(localeIssue(key, 'zh'), { now: CAPTURE_TIME }));
    assert.equal(english.score, score);
    assert.equal(english.priority.proposed, band);
    assert.deepEqual(chinese, english);
  });
}

test('Bug base is always 40, independently of current priority', () => {
  for (const priority of PRIORITIES) {
    const issue = localeIssue('DEMO-3', 'zh');
    issue.fields.priority = priority;
    const proposal = triageIssue(normalizeIssue(issue, { now: CAPTURE_TIME }));
    assert.equal(proposal.score, 65);
    assert.equal(proposal.rationale[0].weight, 40);
    assert.equal(proposal.rationale[0].detail, 'Base score 40 for a Bug.');
    assert.equal(proposal.priority.current, priority.untranslatedName);
  }
});

test('missing-owner and reporter ownership rules use canonical issue types', () => {
  for (const key of ['DEMO-3', 'DEMO-5']) {
    const proposals = ['en', 'zh'].map((language) => {
      const raw = localeIssue(key, language);
      raw.fields.created = '2026-12-01T12:00:00.000Z';
      raw.fields.reporter = { accountId: 'reporter', displayName: 'Reporter' };
      return triageIssue(normalizeIssue(raw, { now: CAPTURE_TIME }));
    });
    assert.deepEqual(proposals[1], proposals[0]);
    if (key === 'DEMO-3') {
      assert.equal(proposals[0].score, 70);
      assert.ok(proposals[0].labels.added.includes('needs-owner'));
    } else {
      assert.equal(proposals[0].assignee.candidates[0].score, 4);
    }
  }
});

test('category keys and resolution presence govern blockers, duplicates, and completed ownership', () => {
  const proposals = ['en', 'zh'].map((language) => {
    const raw = localeIssue('DEMO-1', language);
    // A non-null resolution is resolved even if an admin names it "Unresolved".
    raw.fields.issuelinks[0].inwardIssue.fields.resolution = {
      id: '10001', name: language === 'en' ? 'Unresolved' : '未解决',
    };
    const relatedIssues = [0, 1, 2].map((index) => ({
      key: `RELATED-${index}`,
      fields: {
        summary: raw.fields.summary,
        // Deliberately misleading names: category keys alone describe workflow state.
        status: { name: language === 'en' ? 'Done' : '已完成', statusCategory: { key: index === 2 ? 'done' : 'indeterminate' } },
        resolution: index === 2 ? { id: '10002', name: language === 'en' ? 'Fixed' : '已修复' } : null,
        assignee: { accountId: 'owner', displayName: 'Owner' },
      },
    }));
    return triageIssue(normalizeIssue(raw, { now: CAPTURE_TIME, relatedIssues }));
  });
  assert.deepEqual(proposals[1], proposals[0]);
  assert.equal(proposals[0].contextSummary.linkedBlockers, 0);
  assert.equal(proposals[0].contextSummary.relatedOpen, 2);
  assert.ok(proposals[0].rationale.some(({ signal }) => signal === 'duplicate'));
  assert.ok(proposals[0].rationale.every(({ signal }) => signal !== 'blocked'));
  assert.equal(proposals[0].assignee.candidates[0].score, 12);
});

test('Done guard and new-issue staleness use category keys under either language', () => {
  for (const category of ['done', 'new']) {
    const proposals = ['en', 'zh'].map((language) => {
      const raw = localeIssue('DEMO-3', language);
      raw.fields.status.statusCategory.key = category;
      raw.fields.updated = '2026-10-01T12:00:00.000Z';
      return triageIssue(normalizeIssue(raw, { now: CAPTURE_TIME }));
    });
    assert.deepEqual(proposals[1].priority, proposals[0].priority);
    assert.deepEqual(proposals[1].labels, proposals[0].labels);
    if (category === 'done') {
      assert.equal(proposals[0].priority.proposed, 'Medium');
      assert.equal(proposals[0].rationale[0].signal, 'done');
    } else {
      assert.equal(proposals[0].score, 55);
      assert.ok(proposals[0].labels.added.includes('stale'));
    }
  }
});

test('canonical names prefer untranslatedName, trim whitespace, and preserve custom-name fallback', () => {
  assert.equal(canonicalName({ name: '缺陷', untranslatedName: ' Bug ' }), 'Bug');
  assert.equal(canonicalName({ name: 'Bug', untranslatedName: '' }), 'Bug');
  assert.equal(canonicalName(null, 'Unknown'), 'Unknown');
  const raw = localeIssue('DEMO-3');
  raw.fields.issuetype = { id: 'custom', name: 'Customer request' };
  assert.equal(triageIssue(normalizeIssue(raw, { now: CAPTURE_TIME })).rationale[0].weight, 20);
});

test('user-authored multilingual content is unchanged by system-field canonicalization', () => {
  const raw = localeIssue('DEMO-3', 'zh');
  raw.fields.summary = '支付 security 报告';
  raw.fields.description = '用户原文 auth bypass';
  const context = normalizeIssue(raw, {
    now: CAPTURE_TIME,
    comments: [{ id: '1', body: '原文不能翻译' }],
  });
  assert.equal(context.issue.summary, raw.fields.summary);
  assert.equal(context.issue.descriptionText, raw.fields.description);
  assert.equal(context.comments[0].text, '原文不能翻译');
  assert.equal(context.issue.components[0].name, 'Payments 支付');
  assert.equal(triageIssue(context).score, 65);
});
