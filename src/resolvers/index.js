import Resolver from '@forge/resolver';
import { getDemoContext, listDemoScenarios, triageIssue } from '../core/index.js';
import { buildContext } from '../jira/context.js';
import { getIssueRaw, applyIssueChanges, addCommentAdf } from '../jira/client.js';

const resolver = new Resolver();

function idFromKey(key) {
  return key.toLowerCase();
}

resolver.define('getTriage', async ({ payload = {}, context }) => {
  const key = payload.issueKey ?? context?.extension?.issue?.key;
  let ctx;
  if (payload.demoScenarioId || (typeof key === 'string' && key.startsWith('DEMO-'))) {
    ctx = getDemoContext(payload.demoScenarioId ?? idFromKey(key));
  } else {
    if (typeof key !== 'string' || !key.trim()) throw new Error('An issue key is required');
    ctx = await buildContext(key);
  }
  return { context: ctx, proposal: triageIssue(ctx) };
});

resolver.define('applyTriage', async ({ payload }) => {
  const { issueKey, selection = {}, postComment = false } = payload;
  if (typeof issueKey !== 'string' || !issueKey.trim()) throw new Error('An issue key is required');
  if (issueKey.startsWith('DEMO-')) throw new Error('Demo issues are read-only; changes cannot be applied');

  const ctx = await buildContext(issueKey);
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
  if (hasChanges) await applyIssueChanges(issueKey, { priorityName, labels, assigneeAccountId });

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

  const fresh = await getIssueRaw(issueKey);
  const fields = fresh.fields ?? {};
  return {
    applied: { priorityName, labels, assigneeAccountId, commentPosted },
    verified: {
      key: fresh.key,
      priority: fields.priority?.name ?? null,
      labels: fields.labels ?? [],
      assignee: fields.assignee ? {
        accountId: fields.assignee.accountId,
        displayName: fields.assignee.displayName,
      } : null,
    },
  };
});

resolver.define('getDemoScenarios', () => listDemoScenarios());

export const handler = resolver.getDefinitions();
