import { triageIssue, listDemoScenarios, getDemoContext } from '../src/core/index.js';

const summary = [];

for (const scenario of listDemoScenarios()) {
  const proposal = triageIssue(getDemoContext(scenario.id));
  const { priority, labels, assignee, confidence, rationale } = proposal;
  const owner = assignee.proposed
    ? `${assignee.proposed.displayName} (${assignee.proposed.accountId})`
    : 'none';

  console.log(`\n${scenario.title}`);
  console.log(`Priority: ${priority.current} -> ${priority.proposed} (score: ${priority.score}, band: ${priority.band})`);
  console.log(`Labels added: ${labels.added.join(', ') || 'none'}`);
  console.log(`Assignee proposed: ${owner}`);
  console.log(`Confidence: ${confidence}`);
  console.log('Rationale:');
  for (const { weight, detail, citation } of rationale) {
    const signedWeight = weight >= 0 ? `+${weight}` : String(weight);
    console.log(`  [${signedWeight}] ${detail} (citation: ${citation})`);
  }

  summary.push(`${proposal.issueKey}: ${priority.proposed} (${priority.score}), assignee ${assignee.proposed?.accountId ?? 'none'}, confidence ${confidence}`);
}

console.log(`\nSummary | ${summary.join(' | ')} |`);
