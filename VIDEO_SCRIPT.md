# Demo Video Script — Context Triage for Jira (<5 minutes)

Target length: 4:30. Record in 1080p, Jira Cloud site with the app installed.
Narration in English (Devpost judging language). Keep the cursor deliberate;
zoom the browser to 110–125% for panel readability.

## Pre-recording checklist

- [ ] App installed on the recording Jira site; Context Triage panel visible
      on an issue.
- [ ] Prepare one live demo issue: a Bug, priority Medium, unassigned, with
      a comment like "Support confirms production checkout is down, error 500
      for all customers" and a "blocks" link to another open issue. Give it a
      Payments component with a component lead set.
- [ ] Rovo chat open in a second tab; MCP client (or the MCP inspector)
      ready with the app's endpoint configured.
- [ ] Terminal ready in the repo for the 20-second test shot.
- [ ] Close notifications; hide bookmarks bar; use a clean browser profile.

## Shot list & narration

### 0:00–0:25 — Hook (talking head or voiceover on backlog)

**Shot:** Jira backlog/board full of Medium-priority issues. Slow scroll.

**Narration:** "Every backlog has an issue that looks Medium in the list but
is actually a production outage — the evidence is buried in its comments and
links. Reading all of that context for every issue takes minutes nobody has.
Context Triage reads it for you — and shows its work."

### 0:25–1:20 — The panel on a live issue

**Shot:** Open the prepared live Bug. Open the Context Triage panel. Pause
on the context summary stats, then the proposal card.

**Narration:** "Here's a bug sitting at Medium, unassigned. Context Triage
pulls the issue, its links, recent comments, related issues, and Confluence
pages, then scores it. The proposal: Highest priority, score 92 out of 100 —
labels `incident`, `payments`, `regression` — and an assignee proposal for
the Payments component lead."

### 1:20–2:00 — Cited rationale

**Shot:** Scroll the rationale list slowly. Hover/highlight two bullets: the
outage comment citation and the blocker link.

**Narration:** "Every point of that score cites its source: plus 25, outage
confirmed in comment 10042 by Support; plus 12, this issue blocks an open
migration; votes and watchers add more. No citation, no points — the
proposal is auditable, and the confidence badge tells you how much evidence
fired."

### 2:00–2:40 — Human-confirmed apply

**Shot:** Tick priority, labels, assignee, and "post summary comment". Click
Apply. Show the success message with verified values; refresh the issue to
show fields changed and the summary comment posted.

**Narration:** "Nothing changes until a human confirms. I select the changes
I accept, optionally post the triage summary as a comment, and apply. The
app writes only those fields, then re-reads the issue to verify — what you
see is the verified result, not a hope."

### 2:40–3:20 — Live demo issues (DEMO-3, DEMO-5, DEMO-7 quick cuts)

**Shot:** Open the live DEMO-3 issue and its Context Triage panel (auth bypass
→ High, `security`, `needs-owner`, assignee Iris), then DEMO-5 (stale cosmetic
→ Low/Lowest, `stale`), then DEMO-7 (blocked + due tomorrow). ~12 seconds each.

**Narration:** "These live Jira issues exercise the same engine: a possible
auth bypass scores High with a security label; a 45-day-old cosmetic task
drops to Low as stale; a migration blocked by the
outage issue is flagged blocked with due-date pressure. Each panel loads real
Jira context, and changes still require human confirmation."

### 3:20–4:00 — Rovo agent

**Shot:** Rovo chat. Invoke Context Triage agent: "Why is DEMO-3 urgent?"
Show the cited answer ending with the direction to the panel.

**Narration:** "The same engine powers a Rovo agent. Ask why an issue is
urgent and it explains with the same citations. The agent is read-only by
design — it proposes, the panel disposes. An agent should never silently
reprioritize your backlog."

### 4:00–4:25 — MCP server

**Shot:** MCP client calling `triage-issue` with `{"issueKey":"DEMO-1"}`;
show the JSON proposal with citations. Briefly show the three tool names.

**Narration:** "And because it's a native Forge MCP server, any MCP client
can call get-issue-context, triage-issue, and find-related-issues — the
same proposals, available to your whole agent toolchain."

### 4:25–4:45 — Tests + close

**Shot:** Terminal: `npm test` green, `npm run demo` output scrolling.
Cut back to the panel on the triaged issue.

**Narration:** "The engine is deterministic, unit-tested code — no API keys,
no external services, Forge only. Context Triage: triage that reads the
whole thread, cites its evidence, and waits for your confirmation. Thanks
for watching."

## Editing notes

- Burn in captions (auto-captions corrected) — judges often watch muted.
- Title card (2s): "Context Triage for Jira — Codegeist 2026".
- End card (3s): installation link + repository URL as text.
- Upload as public YouTube; title: "Context Triage for Jira — Codegeist
  2026 Demo". Put the installation link and repo URL in the description.
- Keep total runtime under 5:00 including cards (hard Codegeist limit).
