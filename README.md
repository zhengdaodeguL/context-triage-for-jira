# Context Triage for Jira

An Atlassian Forge app that triages Jira issues from their connected context —
linked issues, recent comments, related issues, and Confluence pages — and
proposes **priority, labels, and assignee** with a **cited rationale** for
every point of score. A human confirms before anything is written.

Built for **Codegeist 2026** (Apps for Software Teams; bonus entries: Best
app with Atlassian MCP, Best Agents Rovo).

Verified deployed app: **2.3.0**. **60/60 tests** pass, including **13/13 bundle
regressions** and locale-equivalence tests with identical scores under Chinese
and English payloads; `forge lint` is clean.

## Surfaces

| Surface | Forge module | What it does |
|---|---|---|
| Jira issue panel | `jira:issuePanel` (UI Kit) | Context summary, proposal card, cited rationale, confirm-and-apply with read-back verification |
| Rovo agent "Context Triage" | `rovo:agent` + `action` | Read-only conversational triage: explains proposals with citations, directs users to the panel to apply |
| MCP server "Context Triage MCP" | `rovo:mcp` | Tools `get-issue-context`, `triage-issue`, `find-related-issues` for any MCP client |

All three share one deterministic triage engine (`src/core/`). No external
LLM calls, no API keys, no secrets: install and go.

The manifest-declared Rovo agent is deployed with the app and exposes
read-only actions. Chat availability depends on the site's Rovo rollout:
the Free demo site has organization Rovo enabled, but no chat and an empty
agent directory. A live Rovo chat demo is unavailable. The MCP OAuth smoke
test passed on 2026-12-08: `tools/list` returned `get-issue-context`,
`triage-issue`, and `find-related-issues`, and live `triage-issue` calls
matched the panel proposals (DEMO-1 100/100, DEMO-3 65/100). The public
demo video shows a live MCP call:
https://www.youtube.com/watch?v=eamj42XkK5Y

## Architecture

```mermaid
flowchart TB
    subgraph Forge["Atlassian Forge app"]
        Panel["jira:issuePanel<br/>UI Kit frontend"]
        Resolver["Resolver<br/>getTriage / applyTriage"]
        Agent["rovo:agent<br/>Context Triage"]
        MCP["rovo:mcp<br/>Context Triage MCP"]
        Actions["action modules (GET)<br/>get-issue-context · triage-issue · find-related-issues"]
        Core["src/core — pure triage engine<br/>normalize · signals · labels · assignee · triage"]
        Data["src/jira — data layer<br/>client · confluence · context"]
    end
    Jira["Jira REST API v3<br/>issue · comments · search · components"]
    Conf["Confluence REST API<br/>CQL search"]
    Panel --> Resolver
    Agent --> Actions
    MCP --> Actions
    Resolver --> Data
    Actions --> Data
    Data --> Core
    Data --> Jira
    Data --> Conf
    Resolver -->|confirmed writes only| Jira
```

**Triage engine (`src/core/`, zero Forge imports).** A proposal is computed
from a normalized `TriageContext`:

- **Score** = type base (Incident 55, Bug 40, Task 25, Story 20, Epic 15)
  + cited signals, clamped to 0–100, banded to Highest/High/Medium/Low/Lowest.
  The base uses the canonical issue type and never the current priority.
- **Signals** (each fires once, each must cite a source): outage / security /
  crash / payments / performance / cosmetic keywords; blocked-by and blocks
  links; due-date pressure; staleness; votes/watchers; comment velocity;
  likely duplicates; unassigned high-severity work.
- **Labels** are proposed from fired signals (max 5 additions, existing
  labels never removed, `triaged` always included).
- **Assignee** ranking: component leads (+30), owners of related Done issues
  (+12 each, cap 36), recent commenters (+6 each, cap 18), reporter (+4 for
  Story/Task). Below a score of 12, no assignee is proposed.
- **Confidence** reflects how many independent signals fired.
- Done issues are never re-triaged.

**Locale-independent scoring** keeps proposals robust across Jira locales.
Jira/Confluence requests force English system fields. Issue types and priorities
are resolved by ID to canonical `untranslatedName` (falling back to `name`), with
metadata cached per invocation. Workflow decisions use status category keys and
resolution presence; priority updates use IDs. User-authored content is preserved.
See the
[locale scoring diagnosis and regression evidence](docs/LOCALE_SCORING.md).

**Human-in-the-loop.** The only write path is the panel's Apply button after
the user selects changes. Writes go through `api.asUser()` (the confirming
user's permissions), then the issue is re-fetched and the verified result is
shown. Agent/MCP actions are GET-only proposals.

**Graceful degradation.** Comments, related search, and Confluence are
best-effort: failures are recorded in `sourcesUnavailable`, surfaced in the
UI, and reflected in lower confidence instead of an error page.

## Live demo project

These panel results were verified on **contexttriage.atlassian.net** at
**2026-12-07 21:20 CST**, using app **2.3.0**. They describe the entrant's
prepared site. Judges can use the [3-minute setup](SUBMISSION.md#testing-instructions-for-judges)
to create their own issues.

These are the final canonical live values, verified after the locale-independent
scoring fix. Chinese and English payloads produce the same scores.

| Live issue | Score / priority / confidence | Labels added | Ownership |
|---|---|---|---|
| DEMO-1 "Checkout returns 500 for all customers" | 100/100; Medium → Highest; high | `incident`, `blocked`, `regression`, `component-payments`, `triaged` | 刘亦达, current Payments component lead, stays; candidate score 42, including +30 for component lead |
| DEMO-3 "Possible auth bypass in password reset" | 65/100; Medium → High; low | `component-identity`, `triaged` | Unassigned → 刘亦达, Identity component lead; candidate score 30 (+30 ownership signal) |
| DEMO-5 "Update onboarding email copy" | 10/100; Low → Lowest; low | `triaged` | No confident assignee proposal |
| DEMO-7 "Migrate billing webhooks" | 81/100; Medium → Highest; high | `incident`, `component-payments`, `triaged` | No ownership claim captured |

DEMO-1 retains its existing `backend`, `checkout`, and `payments` labels.
Its rationale is base 40 (Bug) +25 customer-facing outage +25 outage comment
(cited: "Support confirms the outage: all customers attempting checkout are
receiving error 500 and cannot access payment.") +12 blocked by DEMO-7
+10 regression comment +10 recent activity (2 comments/7d) +0 Confluence
no-match -15 resolved duplicate DEMO-2 ignored, clamped to **100/100**.
Apply was verified: fields updated and summary comment posted. A re-run
remained **100/100** and reported "already matches the proposal", confirming
idempotent field proposals.

DEMO-3 scores base 40 (Bug) +25 security risk = **65/100**, raising Medium to
High with low confidence; the Identity and Payments component leads are the
same site user, 刘亦达. DEMO-5 scores base 25 (Task) -15 cosmetic = **10/100**,
with no urgency signals or confident assignee. DEMO-7 is due **2026-12-08**
("due tomorrow" at capture), blocks DEMO-1 (+18), and cites related DEMO-1
being In Progress / Highest (+8).

Confluence search returned **0 hits on all four issues**: "No Confluence
pages matched this issue in the current search." Missing evidence lowers
confidence; Jira evidence still supports high confidence on DEMO-1 and
DEMO-7. The demo contains no Confluence runbook citations.

Apply writes to these real issues only after a human reviews and confirms the
selected changes. Rovo and MCP remain read-only.

For local/offline exploration, `npm run demo` runs the four bundled fixtures
without Jira access. Those fixtures are used only by the local script and unit
tests; the deployed panel has no demo selector.

## Local development (no Atlassian account needed)

Requires Node.js 24 (matching the Forge runtime).

```bash
npm install
npm test        # 60 tests: triage engine, locale, live-path, and Forge bundle regressions
npm run test:bundle  # bundle and invoke the resolver + actions with stub host responses
npm run demo    # print the four bundled fixture proposals locally/offline
npm run lint    # forge lint — manifest and module validation (needs forge login)
npm run lint:local  # same client-side Forge linters, offline, no login
```

The bundle tests use `@forge/bundler` 7.4.0, matching Forge CLI 16.1.0, and
the real installed `@forge/resolver` and `@forge/api` packages. They require
no credentials or network access. See [the runtime interop diagnosis](docs/RUNTIME_INTEROP.md).

## Deploy to Atlassian Forge

You need an Atlassian account with access to a Jira Cloud site (a free
developer site works) and an API token.

1. Install the Forge CLI and log in:

   ```bash
   npm install -g @forge/cli
   forge login   # Atlassian email + API token (id.atlassian.com → API tokens)
   ```

2. Register the app to get a real app ID (the manifest ships with a
   placeholder ID):

   ```bash
   forge register   # writes the real app.id into manifest.yml
   ```

3. Deploy and install:

   ```bash
   forge deploy
   forge install --environment production   # select your Jira site
   ```

4. Get the installation link for judges: run `forge install` output or use
   the app's distribution link from the
   [Forge developer console](https://developer.atlassian.com/console/myapps/)
   (Distribution → share link). Judges install from that link and grant the
   scopes below.

5. MCP endpoint: after deployment the app's MCP server is reachable at
   `https://mcp.atlassian.com/forge/<appId>` (appId from `manifest.yml`
   `app.id`).

### Scopes

| Scope | Why |
|---|---|
| `read:jira-work` | Issue fields, links, comments, related search |
| `write:jira-work` | Apply user-confirmed priority/labels/assignee/comment |
| `read:jira-user` | Resolve assignee/reporter identities |
| `search:confluence`, `read:page:confluence` | Related runbooks/docs via CQL |

### Environment variables

None. The app needs no secrets and no external services. (Optional future
Forge LLM features would be configured via `forge variables`, never in code.)

## How this meets the Codegeist Forge requirement

The app is built entirely on Atlassian Forge during the Codegeist 2026 event
period: UI Kit issue panel, Forge functions/resolvers, a Forge Rovo agent,
and a native Forge `rovo:mcp` server. All product data flows through Forge's
`requestJira` / `requestConfluence` APIs under the installing user's
permissions, with least-privilege scopes declared in `manifest.yml`. No part
of the app runs outside Forge.

## Project layout

```
manifest.yml            Forge modules, scopes, runtime
src/core/               Pure triage engine + demo fixtures (unit-tested)
src/jira/               Jira/Confluence data layer and context builder
src/resolvers/          Panel resolver (getTriage / applyTriage)
src/actions/            Read-only actions shared by Rovo agent and MCP
src/frontend/           UI Kit issue panel
scripts/demo.mjs        CLI demo of the four scenarios
test/                   node:test suites
docs/BUILD_SPEC.md      Design spec the implementation follows
SUBMISSION.md           Devpost submission draft
VIDEO_SCRIPT.md         Demo video script
```

## Privacy & safety notes

- Issue content is processed in Forge functions under the viewer's
  permissions and is not stored by the app (no Forge storage is used).
- Proposals cite sources so a human can audit every claim before applying.
- The Rovo agent and MCP tools are read-only; they cannot modify issues.
