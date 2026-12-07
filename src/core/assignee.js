const DAY = 24 * 60 * 60 * 1000;

function timestamp(value) {
  return value == null || value === '' ? NaN : new Date(value).getTime();
}

function isDone(issue) {
  return issue.statusCategory
    ? issue.statusCategory === 'done'
    : /^(?:done|closed|resolved)$/i.test(issue.status ?? '');
}

function compareIds(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Rank potential owners using cited component, completion, and comment evidence. */
export function scoreAssignees(context) {
  const issue = context.issue ?? {};
  const current = issue.assignee ?? null;
  const now = timestamp(context.now);
  const people = new Map();

  function candidate(person) {
    if (!person?.accountId) return null;
    if (!people.has(person.accountId)) {
      people.set(person.accountId, {
        accountId: person.accountId,
        displayName: person.displayName || person.accountId,
        score: 0,
        reasons: [],
        components: new Set(),
        completed: new Set(),
        comments: new Set(),
      });
    }
    const result = people.get(person.accountId);
    if (result.displayName === result.accountId && person.displayName) {
      result.displayName = person.displayName;
    }
    return result;
  }

  for (const component of issue.components ?? []) {
    if (!component.name || !component.leadAccountId) continue;
    const owner = candidate({ accountId: component.leadAccountId, displayName: component.leadDisplayName });
    if (owner.components.has(component.name)) continue;
    owner.components.add(component.name);
    owner.score += 30;
    owner.reasons.push(`+30: lead of component "${component.name}" (issue.components).`);
  }

  for (const related of context.relatedIssues ?? []) {
    if (!related.key || related.key === issue.key || !isDone(related)) continue;
    const owner = candidate(related.assignee);
    if (owner) owner.completed.add(related.key);
  }

  for (const comment of context.comments ?? []) {
    const age = now - timestamp(comment.created);
    if (!comment.id || !(age >= 0 && age <= 30 * DAY)) continue;
    const owner = candidate(comment.author);
    if (owner) owner.comments.add(String(comment.id));
  }

  for (const owner of people.values()) {
    if (owner.completed.size) {
      const points = Math.min(owner.completed.size * 12, 36);
      owner.score += points;
      owner.reasons.push(`+${points}: assignee of related Done issues ${[...owner.completed].join(', ')} (+12 each, capped at 36).`);
    }
    if (owner.comments.size) {
      const points = Math.min(owner.comments.size * 6, 18);
      owner.score += points;
      owner.reasons.push(`+${points}: authored comments ${[...owner.comments].join(', ')} within 30 days (+6 each, capped at 18).`);
    }
  }

  if (['Story', 'Task'].includes(issue.type)) {
    const reporter = candidate(issue.reporter);
    if (reporter) {
      reporter.score += 4;
      reporter.reasons.push(`+4: reporter of ${issue.type} ${issue.key || '(this issue)'} (issue.reporter).`);
    }
  }

  const candidates = [...people.values()]
    .map(({ accountId, displayName, score, reasons }) => ({ accountId, displayName, score, reasons }))
    .sort((left, right) => right.score - left.score || compareIds(left.accountId, right.accountId));
  const top = candidates[0];
  if (!top || top.score < 12) {
    return { current, proposed: null, candidates, rationale: 'insufficient ownership signal' };
  }
  if (top.accountId === current?.accountId) {
    return {
      current,
      proposed: { accountId: current.accountId, displayName: current.displayName },
      candidates,
      noChange: true,
    };
  }
  return { current, proposed: { accountId: top.accountId, displayName: top.displayName }, candidates };
}
