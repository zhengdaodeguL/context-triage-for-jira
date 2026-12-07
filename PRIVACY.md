# Privacy Policy — Context Triage for Jira

Last updated: 2026-12-07

Context Triage for Jira is an Atlassian Forge app that helps Jira users triage
issues. It provides a Jira issue panel, a read-only Rovo agent, and an MCP
server that share one deterministic triage engine.

## What data the app accesses

When a user opens the issue panel, asks the Rovo agent, or calls an MCP tool,
the app reads, through Atlassian's Forge APIs and with the invoking user's
permissions:

- Jira issue fields, comments, issue links, and project components for the
  issue being triaged and related issues.
- Jira user information needed to suggest an assignee (for example, display
  names of project members).
- Confluence page search results and page content related to the issue.

The app writes to Jira only when a user explicitly confirms an action in the
issue panel (for example, applying a suggested priority, labels, or assignee,
or adding a triage comment). Writes are performed as the invoking user.

## What data the app stores

The app does not store personal data. It uses no Forge storage, no external
databases, and no third-party services. Issue and page content is processed in
memory during a single request to compute triage recommendations and is not
copied, cached, or retained by the app after the request completes. The app
makes no calls to external AI/LLM providers; triage is computed by
deterministic rules inside the Forge runtime.

## Data sharing

The app does not sell, share, or transfer personal data to any third party.
Data remains within the Atlassian Cloud site where the app is installed and
is governed by Atlassian's own privacy and security terms.

## Permissions

The app requests only the scopes it needs: read and write Jira work items,
read Jira users, and search and read Confluence pages. All reads and writes
run with the invoking user's permissions, so users only ever see data they
already have access to.

## Contact

Questions about this policy: longautian32@gmail.com
