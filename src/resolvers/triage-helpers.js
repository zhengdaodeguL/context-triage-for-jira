import { triageIssue } from '../core/triage.js';

export async function loadTriage({ payload = {}, context } = {}, buildContextFn) {
  const key = assertApplyAllowed(payload.issueKey ?? context?.extension?.issue?.key);
  const ctx = await buildContextFn(key);
  return { context: ctx, proposal: triageIssue(ctx) };
}

export function assertApplyAllowed(issueKey) {
  if (typeof issueKey !== 'string' || !issueKey.trim()) throw new Error('An issue key is required');
  return issueKey;
}
