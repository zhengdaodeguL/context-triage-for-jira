// Fixed capture time keeps age/due-date rules independent of the test runner's clock.
export const CAPTURE_TIME = '2026-12-07T13:06:00.000Z';

export const ISSUE_TYPES = [
  { id: '10014', name: '缺陷', untranslatedName: 'Bug' },
  { id: '10012', name: '任务', untranslatedName: 'Task' },
];
// Deliberately non-sequential IDs: priority IDs are identities, not rank numbers.
export const PRIORITIES = [
  { id: '91', name: '最高', untranslatedName: 'Highest' },
  { id: '37', name: '高', untranslatedName: 'High' },
  { id: '62', name: '中', untranslatedName: 'Medium' },
  { id: '18', name: '低', untranslatedName: 'Low' },
  { id: '45', name: '最低', untranslatedName: 'Lowest' },
];
export const LINK_TYPES = [{ id: '10000', name: 'Blocks', inward: 'is blocked by', outward: 'blocks' }];

export function localeIssue(key, language = 'en', includeMetadata = true) {
  const chinese = language === 'zh';
  const bug = key === 'DEMO-1' || key === 'DEMO-3';
  const type = ISSUE_TYPES[bug ? 0 : 1];
  const priority = PRIORITIES[key === 'DEMO-5' ? 3 : 2];
  const field = (value) => ({
    id: value.id,
    name: chinese ? value.name : value.untranslatedName,
    ...(includeMetadata ? { untranslatedName: value.untranslatedName } : {}),
  });
  const issue = {
    key,
    fields: {
      summary: {
        'DEMO-1': 'Checkout returns 500 for all customers',
        'DEMO-3': 'Possible auth bypass in password reset',
        'DEMO-5': 'Update onboarding email copy',
        'DEMO-7': 'Migrate billing webhooks',
      }[key],
      description: {
        'DEMO-1': 'The production checkout is down with error 500; customers cannot access payment.',
        'DEMO-3': 'A security researcher reports an auth bypass vulnerability.',
        'DEMO-5': 'Fix typo and minor wording; cosmetic only.',
        'DEMO-7': 'Billing/payment migration is due soon and blocked by the checkout outage.',
      }[key],
      issuetype: field(type),
      priority: field(priority),
      status: {
        name: chinese ? '正在进行' : 'In Progress',
        statusCategory: { key: 'indeterminate', name: chinese ? '进行中' : 'In Progress' },
      },
      resolution: null,
      created: '2026-12-07T11:02:00.000Z',
      updated: '2026-12-07T11:11:00.000Z',
      duedate: key === 'DEMO-7' ? '2026-12-08' : null,
      assignee: key === 'DEMO-3' ? null : { accountId: 'owner', displayName: 'Owner' },
      labels: [],
      components: [{ name: 'Payments 支付' }],
      issuelinks: [],
    },
  };
  if (key === 'DEMO-1' || key === 'DEMO-7') {
    const direction = key === 'DEMO-1' ? 'inwardIssue' : 'outwardIssue';
    issue.fields.issuelinks.push({
      type: { ...LINK_TYPES[0] },
      [direction]: {
        key: key === 'DEMO-1' ? 'DEMO-7' : 'DEMO-1',
        fields: { status: structuredClone(issue.fields.status), resolution: null },
      },
    });
  }
  return issue;
}
