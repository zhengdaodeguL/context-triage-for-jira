# Demo Video Script — Context Triage for Jira (<5 minutes)

Target length: **4:40 including cards**, narration at approximately **150
words per minute** with pauses for reading. Record in 1080p; use English
narration and captions. Zoom the browser to 110–125% for panel readability.

Panel evidence: **2.3.0**, **contexttriage.atlassian.net**, captured
**2026-12-07 21:20 CST**. Scores below are the verified live values at capture.
The opening proposal and the re-run both score 100/100; the re-run reports
"already matches the proposal".

## Capture preparation

- Use the verified board, panel, rationale, Apply result, and comment footage
  in the order below. Show the initial 100/100 proposal and the later 100/100
  re-run with "already matches the proposal" as separate workflow moments.
- Keep the DEMO-7 shot tied to the 2026-12-07 recording: its due date is
  2026-12-08, so the narration says "due tomorrow."
- Confluence returned zero hits on all four issues. Show the actual no-match
  message; there are no runbook citations in this recording.
- Rovo chat is absent on this Free site despite organization Rovo being
  enabled; the agent directory is empty. Use the deployment description
  below, with no chat shot. Availability depends on the site's Rovo rollout.
- MCP OAuth smoke test is pending. The MCP shot is **capture after MCP
  verification**. Record its narration only once OAuth and the displayed
  calls succeed; use the actual responses, whose scores may reflect later
  context. Keep consent codes, tokens, and credentials out of the frame.
- Terminal ready with the 60/60 test result. Close notifications and hide
  the bookmarks bar.

## Shot list and English narration

### 0:00–0:20 — Board

**Shot:** Jira board before Apply. Open with a two-second title overlay:
"Context Triage for Jira — Codegeist 2026 · v2.3.0". Move to DEMO-1.

**Narration:** "A Medium issue can hide a production outage. The evidence
is scattered across comments, dependencies, and related work. Context Triage
gathers that context, proposes a priority, labels, and an owner, and shows
the evidence before a person decides what to apply."

### 0:20–0:55 — DEMO-1 panel: 100/100

**Shot:** Open DEMO-1, "Checkout returns 500 for all customers", then its
Context Triage panel. Hold on **100/100**, **Medium → Highest**, **high
confidence**. Show added labels `incident`, `blocked`, `regression`,
`component-payments`, `triaged`; existing labels are `backend`, `checkout`,
`payments`. Ownership stays with 刘亦达, the current Payments component lead;
candidate score **42**, including the **+30** component-lead signal.

**Narration:** "Checkout is failing for all customers, but this issue is
still Medium. The live proposal scores one hundred out of one hundred and
recommends Highest, with high confidence. It adds incident, blocked,
regression, component-payments, and triaged, preserving the existing labels.
The current assignee stays: the Payments component lead. Component ownership
contributes thirty points to the ownership ranking, separate from the
urgency score."

### 0:55–1:40 — Rationale citations

**Shot:** Show the full rationale: **base 40 (Bug)**, **+25 customer-facing
outage**, **+25 outage comment** (cited), **+12 blocked by DEMO-7**,
**+10 regression comment**, **+10 recent activity (2 comments/7d)**,
**+0 Confluence no-match**, **-15 resolved duplicate DEMO-2 ignored**.
The total is clamped to **100/100**. Pause on **Confluence hits: 0** and the message:
"No Confluence pages matched this issue in the current search."

**Narration:** "The Bug base is forty. Customer-facing outage adds twenty-five,
and this cited comment adds twenty-five: 'Support confirms the outage: all
customers attempting checkout are receiving error 500 and cannot access
payment.' Being blocked by DEMO-seven adds twelve. The regression comment
adds ten, and two comments in seven days add ten for recent activity.
Confluence contributes zero: no matching pages were found on any of the four
issues. Ignoring resolved duplicate DEMO-two subtracts fifteen. The total is
capped at one hundred. Every signal has a source you can inspect, and the
Jira evidence supports high confidence."

### 1:40–2:05 — Apply verified

**Shot:** Select priority, labels, and post summary comment. The assignee
already matches. Click Apply; hold on the verified fields and posted summary
comment. Use the captured successful Apply result.

**Narration:** "I review the proposal, accept the priority and label changes,
and choose to post the summary comment. Apply writes the selected fields and
reads the issue back. Here is the verified result, and here is the posted
comment. The Payments lead remains assigned."

### 2:05–2:20 — Board/list after Apply

**Shot:** Return to the board or list to show DEMO-1 at Highest. Show the
confirmed fields and a caption from the verified re-run: **100/100; field
proposals unchanged — "already matches the proposal"**.

**Narration:** "Back in the list, the outage is now Highest. A re-run scores
one hundred and reports that the issue already matches the proposal.
The confirmed field proposals remain unchanged. Applying the fields again
is idempotent."

### 2:20–2:45 — DEMO-3: 65/100 and an assignee proposal

**Shot:** DEMO-3, "Possible auth bypass in password reset": **65/100**,
**Medium → High**, **low confidence**. Show **base 40 (Bug) +25 security risk**.
Highlight **Unassigned → 刘亦达 (Identity component lead)**, candidate **30**
(**+30** ownership signal), and added labels
`component-identity`, `triaged`.

**Narration:** "The possible auth bypass scores sixty-five: the Bug base of
forty plus twenty-five for security risk. It moves from Medium to High, with
low confidence. The proposal assigns the unassigned issue to the Identity
component lead, with thirty ownership points, and adds component-identity
and triaged. The priority rises while confidence reflects the limited evidence."

### 2:45–3:00 — DEMO-5: 10/100

**Shot:** DEMO-5, "Update onboarding email copy": **10/100**, **Low → Lowest**,
**low confidence**, `triaged` as the only added label, and no confident
assignee proposal. Rationale: **base 25 (Task) -15 cosmetic**.

**Narration:** "The onboarding email copy task scores ten: a Task base of
twenty-five minus fifteen for cosmetic work. It drops from Low to Lowest
with low confidence, adds triaged, and has no confident assignee proposal."

### 3:00–3:30 — DEMO-7: 81/100, due tomorrow

**Shot:** DEMO-7, "Migrate billing webhooks": **81/100**, **Medium → Highest**,
**high confidence**, due **2026-12-08**. Show blocking DEMO-1 **+18** and
related DEMO-1 **In Progress / Highest**, **+8**. Added labels: `incident`,
`component-payments`, `triaged`.

**Narration:** "The billing webhook migration is due tomorrow. It scores
eighty-one and moves from Medium to Highest, with high confidence. It
blocks the checkout issue, adding eighteen points, and the related checkout
issue is now In Progress at Highest, adding eight. The proposed labels are
incident, component-payments, and triaged. The deadline and connected work
make the urgency visible."

### 3:30–4:10 — MCP segment: capture after MCP verification

**Shot:** **Pending OAuth smoke test — capture after MCP verification.**
After consent succeeds, show the MCP client's three tools and a successful
`triage-issue` call with `{"issueKey":"DEMO-1"}`. Show the returned citations.
Use an overlay for the Rovo deployment note: "Manifest-declared Rovo agent ·
read-only actions · chat availability depends on site rollout".

**Narration (use after verification):** "The native Forge MCP server exposes
get-issue-context, triage-issue, and find-related-issues. After site OAuth
consent, this client requests a proposal for the checkout issue and receives
its cited evidence. These actions are read-only; changes go through the
panel's confirmation. A manifest-declared Rovo agent is also deployed with
the app and uses these read-only actions. Rovo chat is unavailable on this
Free site, so this recording has no live chat demonstration. Chat
availability depends on the site's Rovo rollout."

### 4:10–4:30 — Tests: 60/60

**Shot:** Terminal test summary: **60 tests, 60 pass, 0 fail**, including
**13/13 bundle regression tests** and locale-equivalence tests (identical
scores under Chinese/English payloads). Overlay **forge lint: clean**,
**v2.3.0**, and **Locale-independent scoring: canonical untranslated type /
priority names + status categories**. Hold the summary for readability.

**Narration:** "Version two point three point zero passes all sixty tests,
including thirteen bundle regressions. Chinese and English payloads produce
identical scores. Canonical untranslated type and priority names, plus status
categories, make scoring locale-independent. Forge lint is clean. The engine
runs on Forge with no external services or API keys."

### 4:30–4:40 — End card

**Shot:** Product name, installation link and repository URL copied exactly
from SUBMISSION.md. Put the full links in the YouTube description; keep the
card readable and hold it through the end.

**Narration:** "Context Triage: connected evidence, clear proposals, and
human confirmation. Install it on your site and try the three-minute setup.
Thanks for watching."

## Editing and upload notes

- Burn in corrected English captions, including the exact live scores and
  the direction of the blocker relationship.
- Use captured panel evidence for the four issues and the successful Apply.
  Keep the MCP segment pending until verification supplies its footage.
- Upload as public YouTube; title: "Context Triage for Jira — Codegeist
  2026 Demo". Copy the unchanged installation link and repository URL from
  SUBMISSION.md into the description.
- Fill the submission's video URL placeholder only after upload.
- Keep the finished runtime under **5:00**, including title and end cards.
