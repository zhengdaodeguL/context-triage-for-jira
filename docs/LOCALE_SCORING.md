# Locale-independent scoring, 2026-12-07

Live verification at 21:06 CST found that switching Jira's UI language changed
the same issue's score. The issue response's translated `issuetype.name` was
used directly as a key in `BASE_SCORES`. `缺陷` and `任务` missed the English
Bug/Task keys and received the unknown-type base of 20, instead of 40/25.
This also affected the Bug/Incident missing-owner signal and Story/Task reporter
ownership rule. Priority display names could differ between proposal and apply
verification. English status/resolution-name fallbacks and link direction text
were additional locale-sensitive paths found in the audit.

## Canonicalization

- Every Jira and Confluence request, including writes and search fallbacks,
  sends `Accept-Language: en` and `X-Force-Accept-Language: true`. The latter
  prevents a Jira profile's language from overriding the requested language.
- Issue types are resolved by ID through `/rest/api/3/issuetype/{id}`. Scoring
  uses `untranslatedName`, then the forced-English `name` fallback. Whitespace
  is trimmed; custom types retain their names and the documented default base.
- Priorities are resolved by ID through `/rest/api/3/priority` and use
  `untranslatedName` with the same name fallback. Confirmed writes resolve the
  proposed canonical name back to its ID. IDs are never treated as rank numbers.
  If the target ID cannot be resolved, the write fails before any issue update.
  The live site's priority list omits `untranslatedName`; its forced-English
  names supply the fallback. Its issue-type endpoint returns `untranslatedName`.
- Metadata promises are cached in memory for one invocation, including the
  apply/read-back cycle. A warm worker never shares metadata across viewers,
  sites, or subsequent invocations. Metadata read failures fall back to the
  names on the forced-English issue response.
- Status decisions use only `statusCategory.key` (`new`, `indeterminate`,
  `done`). Any non-null Jira resolution marks a linked/related issue resolved;
  its translated name has no semantic meaning. Completion-based ownership uses
  the `done` category. Status display names may still appear in citations.
- Link types are resolved by ID through `/rest/api/3/issueLinkType`, using its
  forced-English inward/outward descriptions for blocker rules.
- Keyword matching reads only user-authored summary, description and comments;
  duplicate matching reads summaries. No Jira system-field display name enters
  those matchers. User text, labels and component names remain unchanged.

## Deterministic base and DEMO-1 discrepancy

The base depends **only on canonical issue type**, never current priority:
Incident 55, Bug 40, Task 25, Story 20, Epic 15, other 20. The score is the base
plus independent signals, clamped to 0–100. The existing weights are unchanged.
Dates, comments and other issue content can legitimately change the result.

The live DEMO-1 triage comment (ID 10003, created 2026-12-07 21:03:11 +08:00)
contains `Base score 20 for a 缺陷. [type: 缺陷]`. Thus the captured 87 used
the localized unknown-type fallback: 20 + outage 25 + crash 15 + payments 15
+ blocked 12 = 87. An exact canonical `Bug` cannot have base 20 in this engine.
The earlier report of "20 for a Bug" does not reflect the stored rationale.

Correcting that base to 40 gives 107, clamped to **100**. The current live
payload also has three recent comments (+6), making the raw total 113 and the
same final 100. Keeping DEMO-1 at 87 would preserve the bug or change the scoring
model. Current priority is already Highest after the earlier confirmed apply.

## Regression evidence

The original suite passed 42/42 while missing this bug. Before changing source,
all five initial locale regression tests failed: the four paired payload tests
and the test varying Bug's current priority. The paired payloads reproduced:

| Issue shape | Before: Chinese | Before: English | After: either language |
|---|---:|---:|---|
| DEMO-1 checkout outage with blocker | 87 | 100 | 100, Highest |
| DEMO-3 auth bypass | 45 | 65 | 65, High |
| DEMO-5 cosmetic Task | 5 | 10 | 10, Lowest |
| DEMO-7 billing migration | 76 | 81 | 81, Highest |

Tests freeze time at `2026-12-07T13:06:00.000Z`. They assert full proposal
equality, including canonical priority, rationale, labels and ownership, with
Chinese issue type/status/priority payloads versus English payloads. Additional
coverage checks missing-owner/reporter rules, category-based completion and
staleness, non-null localized resolutions, duplicate detection, name fallback,
and preservation of multilingual user text.

The Forge bundle tests exercise the real resolver/actions and API packages with
stubbed host responses. Issue responses omit `untranslatedName`; separate
metadata responses supply it, ensuring the lookup is required. Coverage also
checks localized links, all request headers, priority writes by non-sequential
IDs, per-invocation cache reuse/isolation, legacy search fallback, metadata
failure fallback and refusal to write an unresolved priority.

Validation: `npm test` **60/60 passed**, including **13/13 bundle regressions**;
`forge lint -e production` reported **No issues found**. A read-only replay of
the current live Jira payloads at the capture time also produced 100/65/10/81.
These are automated/replay results; post-deploy browser captures remain a
separate verification step.

## Production release

`forge deploy -e production --non-interactive` successfully deployed **2.3.0**.
The deployment record is **2026-12-07T13:15:43.353Z**, status **Success**.
Post-deploy `forge install list` confirmed both Jira and Confluence installations
on `contexttriage.atlassian.net` are **Up-to-date** (major version 2).
Manifest scopes, app ID, dependencies and scoring weights are unchanged.
No secrets were added to the repository.
