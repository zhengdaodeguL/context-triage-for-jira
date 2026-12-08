# Devpost Submission Draft — Context Triage for Jira

> Draft for the entrant to paste into Devpost after review. The verified
> installation link and the public demo-video URL are filled in below.
> Live panel capture: version 2.3.0, 2026-12-07 21:20 CST,
> contexttriage.atlassian.net.

## Project name

Context Triage for Jira

## Tagline

Triage that reads the whole thread: cited priority, label, and assignee
proposals from linked issues, comments, and Confluence — applied only after a
human confirms.

## Category

- **Primary category: Apps for Software Teams**
- **Bonus categories entered:**
  - Best app with Atlassian MCP
  - Best Agents Rovo

## Inspiration

Every Jira backlog has the same quiet failure: an issue that looks minor in
isolation is actually blocking three others, or a "Medium" bug is quietly a
production outage confirmed in the comments. Triage decisions are usually made
from the title alone because reading the linked issues, the comment thread, the
related duplicates, and the runbook in Confluence takes minutes nobody has.

Context Triage reads that connected context for you and turns it into a
proposal you can audit: a priority with a score breakdown, labels, and an
assignee — every claim cited to the exact comment, link, field, or page it
came from. Nothing changes until a human ticks the boxes and clicks Apply.

## What it does

Context Triage is an Atlassian Forge app with three surfaces sharing one
triage engine:

1. **Jira issue panel (UI Kit).** Open any issue and the panel shows:
   - a context summary (open links, blockers, recent comments, related
     issues, Confluence hits);
   - a proposal card: priority (current → proposed, with a 0–100 score),
     labels to add, and a ranked assignee proposal;
   - the full rationale: every scoring signal with its weight and a citation
     (comment id + author, linked issue key, field value, Confluence page);
   - a confidence level based on how much evidence fired.
   The user selects which changes to accept, optionally posts the triage
   summary as a comment, and clicks Apply. The app writes only the confirmed
   fields and re-reads the issue to verify the result.

2. **Rovo agent ("Context Triage").** Deployed with the app through the
   manifest, with read-only actions for context, triage, and related issues.
   Where Rovo chat and the agent are available, users can request a cited
   proposal and follow the direction to the panel to confirm changes. Chat
   availability depends on the site's Rovo rollout. On this Free demo site,
   organization Rovo is enabled, but chat is absent and the agent directory
   is empty; a live Rovo chat demonstration is unavailable.

3. **MCP server (Atlassian MCP bonus).** The app exposes a native Forge
   `rovo:mcp` server with three tools — `get-issue-context`, `triage-issue`,
   and `find-related-issues` — so any MCP-compatible client (including Rovo
   and external agent tooling) can pull the same context and proposals.
   The OAuth smoke test passed on 2026-12-08: tools/list returned
   get-issue-context, triage-issue, and find-related-issues, and live
   triage-issue calls on the demo site matched the panel proposals
   (DEMO-1 100/100, DEMO-3 65/100).

The triage engine is deterministic, testable code — not a black box. It
scores an issue from a type-based base score plus cited signals: outage /
security / crash / payments / performance keywords, blocker links, due-date
pressure, staleness, votes and watchers, comment velocity, likely duplicates
(shared keywords with open issues), and unassigned high-severity work. Labels
are proposed from fired signals (capped, never removing existing labels).
Assignees are ranked from component leads, owners of related Done issues, and
recent commenters. Every signal must cite its source or it does not count.

## How we built it

- **Atlassian Forge** (Node.js 24 runtime): `jira:issuePanel` with UI Kit
  (native rendering), `rovo:agent` with three read-only `action` modules,
  and a `rovo:mcp` server reusing the same actions as MCP tools.
- **Jira REST API v3** via Forge `api.asUser()`: issue fields, links, votes,
  watchers, comments (ADF converted to text), bounded same-project related
  search (JQL), component leads, and confirmed writes with read-back
  verification.
- **Confluence search** via CQL (`requestConfluence`) for related runbooks
  and docs, treated as best-effort: if Confluence is unavailable the panel
  says so and lowers confidence instead of failing. All four live issues
  returned zero hits: "No Confluence pages matched this issue in the current
  search." Missing evidence lowers confidence; enough Jira evidence can
  still support a high-confidence proposal. No live runbook citations are
  claimed.
- **Pure triage core** (`src/core/`) with zero Forge imports: normalization,
  signal extraction, label proposal, assignee ranking, and the scoring
  engine. It is covered by unit tests (`node --test`); `npm run demo` runs
  four bundled fixtures locally/offline without a live Jira site.
- **Locale-independent scoring:** canonical untranslated issue type and
  priority names, plus status category keys, keep decisions stable across
  Jira locales. Chinese and English payloads produce identical scores;
  locale-equivalence tests cover the core and deployed bundles.
- **No external LLM calls and no API keys.** The app is fully functional with
  platform features only; the Rovo agent's reasoning runs on Atlassian's
  platform, and the scoring engine is local deterministic code.

## How it meets the Codegeist Forge requirement

The entire app runs on Atlassian Forge: the UI is a Forge UI Kit issue panel,
the backend is Forge functions and resolvers, the agent is a Forge Rovo
agent, and the MCP server is a native Forge `rovo:mcp` module. It was built
from scratch during the Codegeist 2026 event period for this submission. All
data access goes through Forge's product APIs (`requestJira`,
`requestConfluence`) under the installing user's permissions, with the
minimum scopes declared in the manifest.

## Challenges we ran into

- **Citations or it didn't happen.** Early scoring drafts produced plausible
  numbers with no provenance. We rebuilt the engine so every point of score
  must cite a concrete source (a comment, a link, a field, a page), which
  made the proposals auditable and the unit tests meaningful.
- **Read-only agent, human-confirmed writes.** Rovo agents invoked from
  automation cannot call non-GET actions, and more importantly we did not
  want an agent silently reprioritizing a backlog. All actions are GET
  proposals; the only write path is the panel's explicit confirmation, with
  read-back verification.
- **Graceful degradation.** Confluence search, related-issue search, and
  comments can each fail independently (permissions, product mix). The
  context builder records unavailable sources and the UI surfaces them
  instead of erroring out.
- **ADF everywhere.** Jira descriptions and comments arrive as Atlassian
  Document Format; keyword signals need faithful plain text, including
  lists and mentions, so we wrote a small ADF-to-text converter with tests.

## Accomplishments we're proud of

- A triage proposal a team lead can verify in ten seconds: score breakdown,
  cited evidence, confidence, and one-click confirmed apply with read-back
  verification.
- Three first-class surfaces (panel, Rovo agent, MCP server) sharing one
  tested engine instead of three divergent implementations.
- Verified live panel proposals for a checkout outage (DEMO-1), possible auth
  bypass (DEMO-3), cosmetic copy task (DEMO-5), and migration blocking the
  outage issue (DEMO-7), plus a confirmed Apply with field read-back and a
  posted summary comment.
- Version 2.3.0 verification: **60/60 tests**, including **13/13 bundle
  regression tests** and locale-equivalence coverage for identical scores
  under Chinese and English payloads, and clean `forge lint`.
- Zero secrets, zero external services, zero LLM keys: install and go.

## What we learned

- Connected context beats title-only triage: blockers, comment velocity, and
  related Done work changed the correct priority in most of our test
  scenarios.
- Deterministic, cited scoring is a better fit for triage than a generative
  guess: it is reproducible, unit-testable, and explainable to the person
  accountable for the backlog.
- Designing for partial context (missing Confluence, restricted comments)
  from the start made the app robust across real-world site configurations.

## What's next for Context Triage

- Bulk triage view for backlog grooming (propose across a filter, confirm in
  batch).
- Team-configurable signal weights and label taxonomies per project.
- Optional Forge LLM summarization of long comment threads, behind the same
  citation rules.
- Duplicate-merge suggestions that link instead of just labeling.

## Built with

- Atlassian Forge (UI Kit, resolvers, Rovo agents, Forge MCP)
- Jira REST API v3, Confluence REST API (CQL search)
- JavaScript (Node.js 24), React (UI Kit)
- node:test for unit tests

## Verified live panel results

Captured on **contexttriage.atlassian.net**, **2026-12-07 21:20 CST**, app
**2.3.0**. These are observed proposals on the entrant's site; judges can
create their own issues using the setup below.

| Issue | Score / priority / confidence | Labels added | Ownership |
|---|---|---|---|
| DEMO-1 "Checkout returns 500 for all customers" | 100/100; Medium → Highest; high | `incident`, `blocked`, `regression`, `component-payments`, `triaged` | Keeps 刘亦达, Payments component lead; candidate score 42, including +30 for component lead |
| DEMO-3 "Possible auth bypass in password reset" | 65/100; Medium → High; low | `component-identity`, `triaged` | Unassigned → 刘亦达, Identity component lead; candidate score 30 (+30 for component lead) |
| DEMO-5 "Update onboarding email copy" | 10/100; Low → Lowest; low | `triaged` | No confident assignee proposal |
| DEMO-7 "Migrate billing webhooks" | 81/100; Medium → Highest; high | `incident`, `component-payments`, `triaged` | No ownership claim captured |

- **DEMO-1:** the existing `backend`, `checkout`, and `payments` labels stay.
  Rationale: base 40 (Bug) +25 customer-facing outage +25 outage comment
  (cited: "Support confirms the outage: all customers attempting checkout
  are receiving error 500 and cannot access payment.") +12 blocked by
  DEMO-7 +10 regression comment +10 recent activity (2 comments/7d)
  +0 Confluence no-match -15 resolved duplicate DEMO-2 ignored. The total
  is clamped to 100/100. Apply was verified: fields updated and the summary
  comment posted. A re-run remained 100/100 and reported "already matches
  the proposal"; field proposals are idempotent.
- **DEMO-3:** base 40 (Bug) +25 security risk = 65/100, raising Medium to
  High with low confidence. The Identity and Payments component leads are
  the same site user, 刘亦达.
- **DEMO-5:** base 25 (Task) -15 cosmetic = 10/100; no urgency signals or
  confident assignee proposal.
- **DEMO-7:** due 2026-12-08, within one day at capture ("due tomorrow" in
  the recording). Its rationale cites blocking DEMO-1 (+18) and related
  DEMO-1 being In Progress / Highest (+8).

All four searches returned **0 Confluence hits** and the no-match message
quoted above. These observations verify the panel flow; the MCP OAuth smoke
test passed on 2026-12-08 (see the MCP server section above), while Rovo
chat remains unavailable on this site.

## Testing instructions for judges

1. **Install:** open the installation link (https://developer.atlassian.com/console/install/f98044e1-6748-45a2-b8ed-20e89012f136?signature=AYABeNxy%2BgLrxHNDpErSVd7l%2BnsAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FFQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BBKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BBE2Qd04ED%2FFWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM8376A6tCA0NzMAW%2FRLfy%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADImXgbTuXEe5Ly9ltp0XJQw8vtlLzwx1j0ld20uBVJnJILFH8RH48ae0YwjqB0xhRsHptC1kE3OE8IhkGE%2Fu1svKWU%3D&product=confluence&product=jira) and
   install Context Triage on a Jira Cloud site (a free Atlassian developer
   site works). Grant the requested scopes (Jira read/write, Confluence
   search/read).
2. **Create a 3-minute demo issue on your site:**
   - In a project, add a **Payments** component and set yourself (or a
     teammate) as its component lead.
   - Create a Bug: summary "Checkout returns 500 for all customers",
     priority Medium, unassigned, component Payments; mention the
     checkout/payment failure in the description.
   - Add a comment: "Support confirms production checkout is down —
     error 500 for all customers."
   - Create a Task "Migrate billing webhooks", link the Bug as
     **blocks** → the Task, and set the Task's due date to tomorrow.
   - Open the Bug and its **Context Triage** panel. Expect the proposal
     to raise priority toward Highest/High with cited outage, payments,
     and blocker signals, labels including `incident` and
     `component-payments`,
     and the Payments component lead as the assignee proposal. The exact
     score depends on votes, watchers, and comment activity on your site;
     every point cites its source, and the confidence badge reflects how
     much evidence fired. Confluence search may return no matching pages;
     the panel reports that missing context honestly.
3. **Confirm changes:** tick the changes you accept (priority / labels /
   assignee / post summary comment), click **Apply**, and confirm the
   verified result matches the issue fields. Try a bug whose comments
   mention an outage, or an issue blocked by an open issue, to see the
   corresponding signals fire. A cosmetic task with no blockers, votes,
   or other urgency signals can fall to Low/Lowest — the engine
   deprioritizes as well as escalates.
4. **Rovo agent (where available):** in Rovo chat, invoke the **Context
   Triage** agent and ask "Why is <your issue key> urgent?" The agent's
   read-only actions provide the proposal with citations and direct you
   to the panel to apply. The agent is deployed with the app and declared
   in the manifest; chat availability depends on your site's Rovo rollout.
   The entrant's Free site has organization Rovo enabled but no chat and
   an empty agent directory, so the video does not show live Rovo chat.
5. **MCP server:** connect an MCP client to the app's Forge MCP endpoint
   [https://mcp.atlassian.com/forge/f98044e1-6748-45a2-b8ed-20e89012f136],
   complete the OAuth consent for your site, and call `get-issue-context`,
   `triage-issue`, and `find-related-issues` with
   `{"issueKey": "<your issue key>"}`. The entrant verified this flow
   end to end on 2026-12-08; the demo video shows a live MCP call.
6. **Local verification (optional):** clone the repository, run
   `npm install`, `npm test` (**60/60 tests**: triage engine, locale-equivalence,
   live-path, and bundle regressions, including **13 bundle tests**), and
   `npm run demo` (prints four bundled fixture proposals locally/offline). `forge lint`
   validates the manifest and modules; it was clean for version **2.3.0**.

The panel footage uses a prepared DEMO project on the entrant's site:
DEMO-1 checkout outage, DEMO-3 auth bypass, DEMO-5 cosmetic copy, and DEMO-7
migration blocking DEMO-1. Your installation does not require those issues.

## Links

- Installation link: https://developer.atlassian.com/console/install/f98044e1-6748-45a2-b8ed-20e89012f136?signature=AYABeNxy%2BgLrxHNDpErSVd7l%2BnsAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FFQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BBKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BBE2Qd04ED%2FFWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM8376A6tCA0NzMAW%2FRLfy%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADImXgbTuXEe5Ly9ltp0XJQw8vtlLzwx1j0ld20uBVJnJILFH8RH48ae0YwjqB0xhRsHptC1kE3OE8IhkGE%2Fu1svKWU%3D&product=confluence&product=jira
- Demo video (<5 min, YouTube): https://www.youtube.com/watch?v=eamj42XkK5Y
- Source repository: https://github.com/zhengdaodeguL/context-triage-for-jira
