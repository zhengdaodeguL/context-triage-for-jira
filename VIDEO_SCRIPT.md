# Demo Video Script — Context Triage for Jira (<5 minutes)

Target length: **4:40 including cards**, narration at approximately **150
words per minute** with pauses for reading. Record in 1080p; use English
narration and captions. Zoom the browser to 110–125% for panel readability.

Panel evidence: **2.2.0**, **contexttriage.atlassian.net**, captured
**2026-12-07 20:58 CST**. Scores below are the verified live values at capture.
The opening proposal precedes Apply; the later re-run scores 100/100.

## Capture preparation

- Use the verified board, panel, rationale, Apply result, and comment footage
  in the order below. Preserve the initial 87/100 shot and the later 100/100
  re-run as separate moments in the same workflow.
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
- Terminal ready with the 42/42 test result. Close notifications and hide
  the bookmarks bar.

## Shot list and English narration

### 0:00–0:20 — Board

**Shot:** Jira board before Apply. Open with a two-second title overlay:
"Context Triage for Jira — Codegeist 2026 · v2.2.0". Move to DEMO-1.

**Narration:** "A Medium issue can hide a production outage. The evidence
is scattered across comments, dependencies, and related work. Context Triage
gathers that context, proposes a priority, labels, and an owner, and shows
the evidence before a person decides what to apply."

### 0:20–0:55 — DEMO-1 panel: 87/100

**Shot:** Open DEMO-1, "Checkout returns 500 for all customers", then its
Context Triage panel. Hold on **87/100**, **Medium → Highest**, **high
confidence**. Show added labels `incident`, `blocked`, `regression`,
`component-payments`, `triaged`; existing labels are `backend`, `checkout`,
`payments`. Ownership stays with the current Payments component lead;
candidate score **42**, including the **+30** component-lead signal.

**Narration:** "Checkout is failing for all customers, but this issue is
still Medium. The live proposal scores eighty-seven out of one hundred and
recommends Highest, with high confidence. It adds incident, blocked,
regression, component-payments, and triaged, preserving the existing labels.
The current assignee stays: the Payments component lead. Component ownership
contributes thirty points to the ownership ranking, separate from the
urgency score."

### 0:55–1:40 — Rationale citations

**Shot:** Scroll to the outage comment citation, blocked-by DEMO-7 **+12**,
regression comment, and summary live-impact signal. Show resolved duplicate
DEMO-2 ignored. Pause on **Confluence hits: 0** and the message:
"No Confluence pages matched this issue in the current search."

**Narration:** "The outage evidence comes from this comment: 'Support
confirms the outage: all customers attempting checkout are receiving error
500 and cannot access payment.' Being blocked by DEMO-seven adds twelve
points. The rationale also cites the regression comment and the summary's
live impact. The resolved duplicate is ignored. Each signal has a source
you can inspect. Context gathering also searches Confluence for related
runbooks. This search found no matching pages, as did the other three issues.
Missing evidence lowers confidence; the Jira signals here still support a
high-confidence proposal. There is no runbook citation to show."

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
proposals unchanged**.

**Narration:** "Back in the list, the outage is now Highest. A re-run scores
ninety-three with the updated context, while the confirmed field proposals
remain unchanged. Applying the fields again is idempotent."

### 2:20–2:45 — DEMO-3: 45/100 and an assignee proposal

**Shot:** DEMO-3, "Possible auth bypass in password reset": **45/100**,
**Medium → Medium**, **low confidence**. Highlight **Unassigned → Identity
component lead**, **+30** ownership signal, and added labels
`component-identity`, `triaged`.

**Narration:** "The possible auth bypass scores forty-five and stays Medium,
with low confidence. The summary supplies a security-risk signal, but the
available evidence does not justify raising priority. It does propose the
Identity component lead for this unassigned issue, and adds component-identity
and triaged. Ownership can improve even when priority stays the same."

### 2:45–3:00 — DEMO-5: 5/100

**Shot:** DEMO-5, "Update onboarding email copy": **5/100**, **Low → Lowest**,
**low confidence**, `triaged` as the only added label, and no confident
assignee proposal.

**Narration:** "The onboarding email copy task scores five and drops from Low
to Lowest. No urgency signals fired. It adds triaged, with no confident
assignee proposal. The engine can deprioritize work as well as escalate it."

### 3:00–3:30 — DEMO-7: 76/100, due tomorrow

**Shot:** DEMO-7, "Migrate billing webhooks": **76/100**, **Medium → Highest**,
**high confidence**, due **2026-12-08**. Show blocking DEMO-1 **+18** and
related DEMO-1 **In Progress / Highest**, **+8**. Added labels: `incident`,
`component-payments`, `triaged`.

**Narration:** "The billing webhook migration is due tomorrow. It scores
seventy-six and moves from Medium to Highest, with high confidence. It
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

### 4:10–4:30 — Tests: 42/42

**Shot:** Terminal test summary: **42 tests, 42 pass, 0 fail**, including
**5/5 bundle regression tests**. Overlay the verified **forge lint: clean**
result and deployed app version **2.2.0**. Hold the summary for readability.

**Narration:** "Version two point two point zero passes all forty-two tests,
including five bundle regression tests, and Forge lint is clean. The triage
engine is deterministic and runs on Forge, with no external services or API
keys required."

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
