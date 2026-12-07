# Build Spec — Context Triage for Jira (Codegeist 2026)

## Product
An Atlassian Forge app for Jira (Apps for Software Teams category) that triages an
issue using connected context and proposes priority, labels, and assignee with a
cited rationale. Human-in-the-loop: nothing changes until a human confirms in the UI.

Surfaces (all sharing one core triage engine):
1. `jira:issuePanel` (UI Kit) — shows context summary, proposal, rationale with
   citations, and an explicit "Apply" confirmation flow. Always loads live
   Jira context, including real DEMO project issues; there is no demo selector.
2. `rovo:agent` — conversational triage assistant. Its actions are read-only
   (GET): it proposes, never applies. It directs users to the panel to confirm.
3. `rovo:mcp` — exposes the same three actions as MCP tools for Rovo Studio
   custom agents and MCP-compatible clients:
   `get-issue-context`, `triage-issue`, `find-related-issues`.

## Hard constraints
- JavaScript ESM, Node 24. Forge runtime `nodejs24.x`.
- No secrets anywhere. No external LLM calls. No Forge LLM usage (Codegeist
  provides no credits). All triage intelligence is deterministic, testable code
  in `src/core/` plus the Rovo agent's platform LLM for conversation only.
- `src/core/` must have zero imports from `@forge/*` so it runs under plain
  `node --test` and in `scripts/demo.mjs`.
- Every proposal must carry citations: each rationale bullet names its source
  (issue field, linked issue key, comment id/author, Confluence page title+URL,
  or related issue key). No citation → the signal does not count.
- Graceful degradation: Confluence search, related-issue search, and component
  leads are best-effort. Failures are reported in the context object
  (`sourcesUnavailable`) and never crash triage.

## File layout
```
manifest.yml
package.json
src/
  core/
    normalize.js     # raw Jira/Confluence payloads -> TriageContext
    signals.js       # signal extraction + weights
    triage.js        # score -> priority/labels/assignee/confidence/rationale
    labels.js        # label rules
    assignee.js      # assignee candidate scoring
    fixtures.js      # offline demo and unit-test scenarios (pre-normalized)
    index.js         # public exports: triageIssue(context), listDemoScenarios()
  jira/
    client.js        # @forge/api wrappers: getIssue, getComments, searchIssues, getComponentLeads, applyChanges, addComment
    confluence.js    # CQL search for related pages (best-effort)
    context.js       # buildContext(issueKey) assembling TriageContext from APIs
  resolvers/
    index.js         # @forge/resolver: getTriage, applyTriage
    triage-helpers.js # live context loading and key validation, no Forge imports
  actions/
    index.js         # action handlers: getIssueContext, triageIssueAction, findRelatedIssues
  frontend/
    index.jsx        # UI Kit issue panel
scripts/
  demo.mjs           # runs triage over fixtures, prints proposals
test/
  triage.test.js
  signals.test.js
  assignee.test.js
  labels.test.js
  live-path.test.js
docs/
  BUILD_SPEC.md      # this file
```

## Core data model
```js
TriageContext = {
  issue: {
    key, summary, descriptionText, type, status, statusCategory, // 'new'|'indeterminate'|'done'
    priority, labels: [], components: [{name, leadAccountId?}],
    reporter: {accountId, displayName}, assignee: {accountId, displayName} | null,
    created, updated, dueDate, votes, watchers,
    links: [{type, direction, key, summary, status, statusCategory}],
  },
  comments: [{id, author: {accountId, displayName}, created, text}],
  relatedIssues: [{key, summary, status, statusCategory, assignee, labels, resolution}],
  confluencePages: [{title, url, excerpt, lastModified}],
  sourcesUnavailable: [string],
  now: ISO string   // injected clock for deterministic tests
}

Proposal = {
  issueKey,
  priority: { current, proposed, score /*0-100*/, band },
  labels: { current: [], proposed: [], added: [] },
  assignee: { current, proposed: {accountId, displayName} | null, candidates: [{accountId, displayName, score, reasons: []}] },
  rationale: [{ signal, detail, citation, weight }],
  contextSummary: { linkedOpen, linkedBlockers, recentComments, relatedOpen, confluenceHits },
  confidence: 'high' | 'medium' | 'low',
  citations: [{ source, ref, label }]
}
```

## Scoring model (signals.js + triage.js)
Base score by issue type: Incident 55, Bug 40, Task 25, Story 20, Epic 15, other 20.
Locale-independent scoring canonicalizes issue type and priority names through
Jira's ID-based metadata and `untranslatedName`, falling back to the forced-English
`name`. The base never depends on current priority. Workflow rules use status
category keys and resolution presence; writes use priority IDs. Chinese and
English payloads produce identical scores, verified by locale-equivalence tests. See
[the locale regression report](LOCALE_SCORING.md) for the complete field audit.
Additive signals (each emits a rationale bullet + citation):
- Keyword severity in summary/description/comments (case-insensitive, word-boundary):
  - outage/down/cannot access/unavailable/production down: +25 (cap once)
  - data loss/corruption/security/vulnerability/CVE/breach/auth bypass: +25
  - crash/error 500/timeout/regression: +15
  - payment/checkout/billing broken: +15
  - performance/slow/latency: +8
  - typo/cosmetic/minor wording: -15
- Blocked: any inward "is blocked by" link to an unresolved issue: +12, label `blocked`.
- Blocking others: outward "blocks" links to unresolved issues: +6 each, cap +18.
- Due date: overdue +15; due within 48h +10; within 7d +5.
- Staleness: no update in 30d and statusCategory 'new': -10 and label `stale` candidate;
  no update in 14d: -5. (Stale issues need re-triage, not escalation.)
- Engagement: votes >= 10: +8; watchers >= 10: +5.
- Repeat reports: >= 2 related open issues with overlapping keywords: +8, label `possible-duplicate`.
- Recent activity burst: >= 3 comments in last 72h: +6.
- Missing assignee on a Bug/Incident older than 24h: +5.
Clamp 0..100. Bands: >=75 Highest, >=55 High, >=35 Medium, >=18 Low, else Lowest.
Confidence: high when >= 4 independent signals fired or score in top/bottom band
with >= 3 signals; medium with 2-3 signals; low otherwise. If the issue is Done,
proposal priority = current (no change) and rationale says triage skipped.

## Label rules (labels.js)
Start from existing labels (never remove). Add by rule, cap total additions at 5,
all lowercase kebab-case:
- security keywords → `security`; outage keywords → `incident`; crash/regression → `regression`
- performance keywords → `performance`; payment keywords → `payments`
- blocked link → `blocked`; duplicate signal → `possible-duplicate`
- stale signal → `stale`; no assignee → `needs-owner`
- component name slug → `component-<slug>` for the first component only
- always ensure `triaged` is proposed so teams can filter reviewed issues.

## Assignee scoring (assignee.js)
Candidates from: component leads (+30 each), assignees of related Done issues
(+12 each, cap 36), recent commenters on this issue (+6 each, cap 18),
reporter (+4, only for Stories/Tasks). Exclude the current assignee from
"proposed" unless they are the top candidate (then propose no change).
Propose the top candidate only if score >= 12; otherwise propose null with
rationale "insufficient ownership signal". Each candidate carries reasons with
citations (component name, related issue keys, comment ids).

## Jira data layer (src/jira/)
- `getIssue(key)`: GET /rest/api/3/issue/{key} with fields:
  summary,description,issuetype,status,priority,labels,components,reporter,
  assignee,created,updated,duedate,issuelinks,votes,watches.
  Convert ADF description to plain text (walk content nodes; keep it small).
- `getComments(key)`: GET /rest/api/3/issue/{key}/comment?maxResults=20&orderBy=-created;
  ADF→text; keep latest 8.
- `searchRelated(issue)`: POST /rest/api/3/search/jql (fallback GET /rest/api/3/search)
  JQL: same project, key != current, text ~ top 3 keywords from summary,
  ORDER BY updated DESC, maxResults 8. On any failure return [].
- `getComponentLeads(projectKey)`: GET /rest/api/3/project/{key}/components → name→lead.
- `applyChanges(key, {priorityName, labels, assigneeAccountId})`:
  resolve priorityName through /rest/api/3/priority's untranslatedName/name, then
  PUT /rest/api/3/issue/{key} body {fields:{priority:{id}, labels, assignee:{accountId}}};
  only include fields that changed. Then verify by re-fetching the issue.
- `addComment(key, text)`: POST /rest/api/3/issue/{key}/comment with ADF doc.
- Confluence: GET /wiki/rest/api/search?cql=text~"kw" AND type=page&limit=5 via
  requestConfluence; map to {title, url (base + _links.webui), excerpt, lastModified}.
  Wrap in try/catch; on failure push 'confluence' to sourcesUnavailable.
- All calls use `api.asUser()` for reads the viewer can see; apply uses asUser too
  (the confirming human's permissions govern). Throw errors with Jira status codes.

## Resolver contract (src/resolvers/index.js)
- `getTriage({issueKey})` → { context, proposal }.
  Resolve the key from `payload.issueKey ?? context.extension.issue.key`,
  validate a non-empty string, and always call `buildContext(key)` for live
  Jira context. `loadTriage` exposes this behavior with an injectable context
  builder; the resolver entry point supplies the live builder by default.
- `applyTriage({issueKey, selection, postComment})` → re-fetches issue,
  recomputes the proposal, applies only the selected diffs, optionally posts a
  triage comment summarizing rationale, returns
  { applied: {...}, verified: issueSnapshot }.
  `assertApplyAllowed` validates a non-empty string and accepts any real issue
  key, including `DEMO-*`. Done issues remain protected; selected changes
  require human confirmation and read-back verification.

Fixtures are used only by `scripts/demo.mjs` and unit tests; deployed resolvers
never serve them.

## Action contract (src/actions/index.js)
Handlers receive the action inputs object; return JSON-serializable objects
(strings are fine; objects preferred). All read-only.
- `getIssueContext({issueKey})` → TriageContext (trimmed: cap comments text 500 chars).
- `triageIssueAction({issueKey})` → Proposal plus a `nextStep` string telling the
  agent to direct the user to the Context Triage panel to confirm.
- `findRelatedIssues({issueKey})` → { relatedIssues, confluencePages }.
All actions use `contextForIssue(issueKey, buildContextFn = buildContext)` to
validate a non-empty string and load live context, including `DEMO-*` keys.

## Manifest (manifest.yml)
Modules:
- jira:issuePanel `context-triage-panel`, resource `main`, resolver function
  `resolver`, render native, title "Context Triage", standard issue panel icon URL.
- rovo:agent `context-triage-agent`, name "Context Triage" (<=30 chars),
  prompt: triage assistant; always fetch context first; present priority/labels/
  assignee proposal with citations; never claim to have applied changes; direct
  user to the panel to confirm; if data is missing say what is missing.
  conversationStarters: "Triage DEMO-1", "Why is DEMO-3 urgent?",
  "Find issues related to DEMO-7". actions: the three action keys.
- rovo:mcp `context-triage-mcp`, name "Context Triage MCP", tools: same three actions.
- action modules (GET): get-issue-context (input issueKey string required),
  triage-issue (issueKey), find-related-issues (issueKey). Each with `name`,
  `function`, `description` written for an LLM caller, inputs with title/type/
  required/description.
- function modules: resolver → resolvers/index.handler (handler path
  `resolvers/index.handler`), actions → actions/index.<exportName> per function key
  (use one function key per action handler for clarity).
Resources: main → src/frontend/index.jsx.
Permissions scopes: read:jira-work, write:jira-work, read:jira-user,
read:page:confluence.
app: runtime nodejs24.x, memoryMB 256, architecture arm64,
id: ari:cloud:ecosystem::app/00000000-0000-4000-8000-000000000001 (placeholder,
documented as replace-after-register), rovo: {tag: triage, description, keywords}.

## Frontend (src/frontend/index.jsx)
UI Kit (@forge/react, ForgeReconciler, invoke from @forge/bridge):
- On mount and refresh: invoke getTriage with `{}` for the current live issue.
  Loading / error states and Retry preserve the existing confirmation flow.
- Sections: Context summary (linked open/blockers, recent comments, related
  open, Confluence hits, unavailable sources note); Proposal card (priority
  current → proposed with score, labels added as lozenges, assignee proposal
  with candidate list); Rationale list (signal, detail, citation label);
  Confidence badge.
- Confirmation flow: checkboxes for priority/labels/assignee (pre-checked only
  when changed), optional "post triage comment" checkbox, Apply button disabled
  until at least one change selected; after apply show verified result.
- No demo selector or fixture mode. Real `DEMO-*` issues have the same Apply
  availability as other issues, subject to loading, selection, and Done guards.
- Keep components small; no external CSS; use UI Kit primitives only
  (Text, Heading, Box, Inline, Stack, Button, Checkbox, Lozenge, Badge, SectionMessage).

## Live demo project

Live panel capture: app **2.3.0**, **2026-12-07 21:20 CST**,
**contexttriage.atlassian.net**. Full evidence and judge setup are in
[SUBMISSION.md](../SUBMISSION.md).

- DEMO-1 checkout outage: 100/100, Medium → Highest, high confidence. Adds
  incident/blocked/regression/component-payments/triaged; 刘亦达, current Payments
  component lead, stays (candidate 42, including +30 for component lead).
  Rationale: base 40 (Bug) +25 customer-facing outage +25 outage comment
  (cited: "Support confirms the outage: all customers attempting checkout
  are receiving error 500 and cannot access payment.") +12 blocked by DEMO-7
  +10 regression comment +10 recent activity (2 comments/7d) +0 Confluence
  no-match -15 resolved duplicate DEMO-2 ignored, clamped to 100/100.
  Apply verified with updated fields and a posted summary comment;
  re-run 100/100, "already matches the proposal", with idempotent field proposals.
- DEMO-3 auth bypass: 65/100, Medium → High, low confidence. Adds
  component-identity/triaged; Unassigned → 刘亦达, Identity component lead
  (candidate 30, +30 for component lead). Base 40 (Bug) +25 security risk.
- DEMO-5 cosmetic copy: 10/100, Low → Lowest, low confidence. Adds triaged;
  base 25 (Task) -15 cosmetic; no urgency signals or confident assignee proposal.
- DEMO-7 migration: 81/100, Medium → Highest, high confidence. Adds
  incident/component-payments/triaged; due 2026-12-08 (tomorrow at capture),
  blocking DEMO-1 (+18), related DEMO-1 In Progress / Highest (+8).

Confluence search returned zero hits on all four issues. The manifest-declared
Rovo agent is deployed with read-only actions; chat is unavailable on this Free
site and depends on site rollout. MCP OAuth verification is pending. Apply
writes to issues only after human confirmation. Verification: 60/60 tests,
including 13/13 bundle regressions and locale-equivalence tests proving identical
scores under Chinese and English payloads; `forge lint` clean.

## Fixtures (src/core/fixtures.js)
Used only by the offline `scripts/demo.mjs` (`npm run demo`) and unit tests.
Their keys are local fixture identifiers, separate from the live demo project.
Four offline scenarios use a fixed `now` for determinism: checkout outage,
security risk without an owner, stale cosmetic work, and a blocked migration
with a near deadline. Their links, dates, identities, and expected proposals
are defined in the fixture source and unit tests; they are not live evidence.
Each fixture: full TriageContext. Export listDemoScenarios + getDemoContext(id).

## Tests (node:test)

Current verification: **60/60 tests**, including **13 bundle regressions**.

- locale.test.js: Chinese/English payloads yield identical canonical scores
  (DEMO-1 100, DEMO-3 65, DEMO-5 10, DEMO-7 81); type/priority metadata and
  status categories preserve decisions across locales.
- bundle.test.js: 13 regressions exercise the bundled resolver and actions,
  including locale-equivalence and priority writes through canonical IDs.
- triage.test.js: each fixture yields expected band/labels/assignee; Done issue
  proposes no priority change; citations non-empty for every rationale bullet.
- signals.test.js: keyword caps, due-date windows, staleness with injected now.
- assignee.test.js: component lead wins; weak signal proposes null; current
  assignee top → no change proposed.
- labels.test.js: never removes existing labels; addition cap respected.
- live-path.test.js: actions load live context for DEMO and ordinary Jira keys;
  resolvers score live context and resolve keys from payload or panel context;
  Apply accepts DEMO keys; invalid keys fail before fetching; source guards
  prevent fixture serving and DEMO-prefix checks in deployed paths. Tests import
  resolver helpers without Forge; the entry point exports the same helpers with
  the live context builder wired in.
package.json scripts: "test": "node --test test/", "demo": "node scripts/demo.mjs",
"lint": "forge lint".

## Docs to produce after code works
README.md (overview, Mermaid architecture, local dev: npm install, npm test,
npm run demo, forge lint; deploy: forge register/create app id, forge deploy,
forge install, share installation link; env vars: none required; how the Forge
requirement is met; live demo project and offline fixtures; security/privacy notes).
SUBMISSION.md (Devpost draft). VIDEO_SCRIPT.md (<5 min, shot list, narration).
