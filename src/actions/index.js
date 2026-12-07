import { getDemoContext, triageIssue } from '../core/index.js';
import { buildContext } from '../jira/context.js';

function idFromKey(key) {
  return key.toLowerCase();
}

async function contextForIssue(issueKey) {
  if (typeof issueKey !== 'string' || !issueKey.trim()) {
    throw new Error('issueKey must be a non-empty string');
  }
  return issueKey.startsWith('DEMO-') ? getDemoContext(idFromKey(issueKey)) : buildContext(issueKey);
}

export async function getIssueContext({ issueKey } = {}) {
  const ctx = await contextForIssue(issueKey);
  return {
    ...ctx,
    comments: ctx.comments.map((comment) => ({ ...comment, text: comment.text.slice(0, 500) })),
  };
}

export async function triageIssueAction({ issueKey } = {}) {
  const ctx = await contextForIssue(issueKey);
  const proposal = triageIssue(ctx);
  return {
    ...proposal,
    nextStep: 'Present this proposal with its citations. Do not apply changes. Direct the user to open the Context Triage panel on the issue and confirm there.',
  };
}

export async function findRelatedIssues({ issueKey } = {}) {
  const ctx = await contextForIssue(issueKey);
  return {
    issueKey,
    relatedIssues: ctx.relatedIssues,
    confluencePages: ctx.confluencePages,
    sourcesUnavailable: ctx.sourcesUnavailable,
  };
}
