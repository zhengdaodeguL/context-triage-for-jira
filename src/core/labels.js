const PRIORITY = [
  'security', 'incident', 'blocked', 'payments', 'regression', 'needs-owner',
  'possible-duplicate', 'performance', 'stale',
];
const MAX_ADDITIONS = 5;

function slug(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Keep existing labels and reserve one addition for triaged when necessary. */
export function proposeLabels(context, firedSignals = []) {
  const current = [...(context.issue?.labels ?? [])];
  const existing = new Set(current);
  const requested = new Set(firedSignals.map((signal) => signal.label).filter(Boolean));
  const ordered = PRIORITY.filter((label) => requested.has(label));
  const component = slug(context.issue?.components?.[0]?.name);
  if (component) ordered.push(`component-${component}`);
  ordered.push('triaged');

  const additions = ordered.filter((label) => !existing.has(label));
  const added = additions.slice(0, MAX_ADDITIONS);
  if (!existing.has('triaged') && !added.includes('triaged')) {
    added[MAX_ADDITIONS - 1] = 'triaged';
  }

  return { current, proposed: [...current, ...added], added };
}
