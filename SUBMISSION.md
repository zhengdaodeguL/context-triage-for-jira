# Devpost Submission Draft — Context Triage for Jira

> Draft for the entrant to paste into Devpost after review. Replace bracketed
> placeholders (installation link, video URL) at submission time.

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

2. **Rovo agent ("Context Triage").** Ask Rovo "Triage DEMO-1" or "Why is
   DEMO-3 urgent?" The agent fetches the same connected context, computes
   the same proposal, and explains it with citations. The agent is read-only
   by design: it presents the proposal and directs the user to the panel to
   confirm. It never claims to have changed an issue.

3. **MCP server (Atlassian MCP bonus).** The app exposes a native Forge
   `rovo:mcp` server with three tools — `get-issue-context`, `triage-issue`,
   and `find-related-issues` — so any MCP-compatible client (including Rovo
   and external agent tooling) can pull the same context and proposals.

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
  says so and lowers confidence instead of failing.
- **Pure triage core** (`src/core/`) with zero Forge imports: normalization,
  signal extraction, label proposal, assignee ranking, and the scoring
  engine. It is covered by unit tests (`node --test`); `npm run demo` runs
  four bundled fixtures locally/offline without a live Jira site.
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
- A live DEMO project with a production outage (DEMO-1), auth bypass (DEMO-3),
  stale cosmetic task (DEMO-5), and blocked migration (DEMO-7), all using real
  Jira context across the panel, Rovo, and MCP.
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

## Testing instructions for judges

1. **Install:** open the installation link (https://developer.atlassian.com/console/install/f98044e1-6748-45a2-b8ed-20e89012f136?signature=AYABeNxy%2BgLrxHNDpErSVd7l%2BnsAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FFQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BBKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BBE2Qd04ED%2FFWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM8376A6tCA0NzMAW%2FRLfy%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADImXgbTuXEe5Ly9ltp0XJQw8vtlLzwx1j0ld20uBVJnJILFH8RH48ae0YwjqB0xhRsHptC1kE3OE8IhkGE%2Fu1svKWU%3D&product=confluence&product=jira) and
   install Context Triage on a Jira Cloud site (a free Atlassian developer
   site works). Grant the requested scopes (Jira read/write, Confluence
   search/read).
2. **Live demo project:** on the site with the prepared DEMO project, open
   each real issue below and its **Context Triage** panel:
   - **DEMO-1 "Checkout returns 500 for all customers"** → expect Highest
     priority, labels including `incident` and `payments`, assignee proposal
     "Priya Payments Lead", rationale citing the outage comment, blocker
     link to DEMO-7, votes/watchers, and the Confluence runbook.
   - **DEMO-3 "Possible auth bypass in password reset"** → expect High
     priority with `security` and `needs-owner` labels and assignee proposal
     "Iris Identity Lead".
   - **DEMO-5 "Update onboarding email copy"** → expect Low/Lowest with a
     `stale` label (45 days untouched, cosmetic).
   - **DEMO-7 "Migrate billing webhooks"** → expect `blocked` (blocked by
     DEMO-1) and due-date pressure (due in 24h).
   The panel, Rovo, and MCP all load these issues from Jira. Apply writes to
   real issues only after human confirmation.
3. **Confirm changes:** on a live DEMO issue or another real issue, review
   the proposal, tick the changes you accept (priority / labels / assignee /
   post summary comment), click **Apply**, and confirm the verified result
   matches the issue fields. Try it on a bug whose comments mention an outage,
   or an issue blocked by an open issue, to see the corresponding signals fire.
4. **Rovo agent:** in Rovo chat, invoke the **Context Triage** agent and ask
   "Triage DEMO-1" or "Why is DEMO-3 urgent?" The agent returns the proposal
   with citations and directs you to the panel to apply.
5. **MCP server:** connect an MCP client to the app's Forge MCP endpoint
   [https://mcp.atlassian.com/forge/f98044e1-6748-45a2-b8ed-20e89012f136] and
   call `get-issue-context`, `triage-issue`, and `find-related-issues` with
   `{"issueKey": "DEMO-1"}`.
6. **Local verification (optional):** clone the repository, run
   `npm install`, `npm test` (triage engine and live-path regression tests),
   and `npm run demo` (prints four bundled fixture proposals locally/offline).
   `forge lint` validates the manifest and modules.

## Links

- Installation link: https://developer.atlassian.com/console/install/f98044e1-6748-45a2-b8ed-20e89012f136?signature=AYABeNxy%2BgLrxHNDpErSVd7l%2BnsAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FFQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BBKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BBE2Qd04ED%2FFWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM8376A6tCA0NzMAW%2FRLfy%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADImXgbTuXEe5Ly9ltp0XJQw8vtlLzwx1j0ld20uBVJnJILFH8RH48ae0YwjqB0xhRsHptC1kE3OE8IhkGE%2Fu1svKWU%3D&product=confluence&product=jira
- Demo video (<5 min, YouTube): [INSERT]
- Source repository: https://github.com/zhengdaodeguL/context-triage-for-jira
