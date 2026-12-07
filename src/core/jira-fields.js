/** Jira system fields may have a translated display name. User text is untouched. */
export function canonicalName(value, fallback = '') {
  if (typeof value === 'string') return value.trim() || fallback;
  return value?.untranslatedName?.trim() || value?.name?.trim() || fallback;
}

// Status category keys and the presence of a resolution are locale-independent.
// Jira represents an unresolved issue with null, never a translated sentinel.
export function isDone(issue) {
  return issue.statusCategory === 'done';
}

export function isOpen(issue) {
  return !isDone(issue) && issue.resolution == null;
}
