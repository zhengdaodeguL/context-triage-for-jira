import ResolverModule from '@forge/resolver';
import { triageIssue } from '../core/index.js';
import { buildContext } from '../jira/context.js';
import { createMetadataCache, getIssueRaw, applyIssueChanges, addCommentAdf } from '../jira/client.js';
import { canonicalName } from '../core/jira-fields.js';
import { loadTriage as loadTriageWithContext, assertApplyAllowed } from './triage-helpers.js';

// Forge's bundler can expose this CommonJS package as a namespace in ESM apps.
const Resolver = ResolverModule.default ?? ResolverModule;
const resolver = new Resolver();

export { assertApplyAllowed };

export async function loadTriage(request = {}, buildContextFn = buildContext) {
  return loadTriageWithContext(request, buildContextFn);
}

resolver.define('getTriage', (request) => loadTriage(request));

resolver.define('applyTriage', async ({ payload }) => {
  const { issueKey, selection = {}, postComment = false } = payload;
  assertApplyAllowed(issueKey);

  const cache = createMetadataCache();
  const ctx = await buildContext(issueKey, cache);
  const proposal = triageIssue(ctx);
  if (proposal.rationale[0].signal === 'done') throw new Error('Issue is Done; triage changes are not applied');

  const current = ctx.issue;
  const priorityName = selection.priority && proposal.priority.proposed !== current.priority
    ? proposal.priority.proposed : undefined;
  const labels = selection.labels === true && proposal.labels.added.length > 0 ? proposal.labels.proposed : undefined;
  const assigneeAccountId = selection.assignee && proposal.assignee.proposed && !proposal.assignee.noChange
    && proposal.assignee.proposed.accountId !== current.assignee?.accountId
    ? proposal.assignee.proposed.accountId : undefined;
  const hasChanges = priorityName !== undefined || labels !== undefined || assigneeAccountId !== undefined;
  if (!hasChanges && !postComment) throw new Error('No changes selected');
  if (hasChanges) await applyIssueChanges(issueKey, { priorityName, labels, assigneeAccountId }, cache);

  let commentPosted = false;
  if (postComment) {
    const lines = [`Context Triage for ${issueKey}`];
    if (priorityName !== undefined) lines.push(`Priority: ${current.priority ?? 'None'} -> ${priorityName}`);
    if (labels !== undefined) lines.push(`Labels: ${(current.labels ?? []).join(', ') || 'None'} -> ${labels.join(', ') || 'None'}`);
    if (assigneeAccountId !== undefined) {
      lines.push(`Assignee: ${current.assignee?.displayName ?? 'Unassigned'} -> ${proposal.assignee.proposed.displayName ?? assigneeAccountId}`);
    }
    if (!hasChanges) lines.push('No issue field changes selected.');
    lines.push('', 'Rationale:');
    for (const entry of proposal.rationale.slice(0, 5)) {
      lines.push(`- ${entry.detail} [${entry.citation}]`);
    }
    lines.push('', 'Applied via Context Triage after human confirmation.');
    await addCommentAdf(issueKey, lines.join('\n'));
    commentPosted = true;
  }

  const fresh = await getIssueRaw(issueKey, cache);
  const fields = fresh.fields ?? {};
  return {
    applied: { priorityName, labels, assigneeAccountId, commentPosted },
    verified: {
      key: fresh.key,
      priority: canonicalName(fields.priority, null),
      labels: fields.labels ?? [],
      assignee: fields.assignee ? {
        accountId: fields.assignee.accountId,
        displayName: fields.assignee.displayName,
      } : null,
    },
  };
});

export const handler = resolver.getDefinitions();
