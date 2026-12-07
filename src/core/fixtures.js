export const DEMO_NOW = '2026-12-07T00:00:00.000Z';

const PRIYA = { accountId: 'lead-pay', displayName: 'Priya Payments Lead' };
const IRIS = { accountId: 'lead-id', displayName: 'Iris Identity Lead' };
const RAVI = { accountId: 'rep-1', displayName: 'Ravi Reporter' };
const DEV_THREE = { accountId: 'dev-3', displayName: 'Dev Three' };
const SUPPORT = { accountId: 'support-1', displayName: 'Sam Support' };
const PM = { accountId: 'pm-1', displayName: 'Maya Product Manager' };

const SCENARIOS = [
  {
    id: 'demo-1',
    title: 'Checkout returns 500 for all customers',
    blurb: 'A production checkout outage with customer impact, active discussion, and a clear Payments owner.',
  },
  {
    id: 'demo-2',
    title: 'Possible auth bypass in password reset',
    blurb: 'An unassigned security report with ownership evidence from the Identity component and related work.',
  },
  {
    id: 'demo-3',
    title: 'Update onboarding email copy',
    blurb: 'A stale cosmetic task with little urgency or ownership evidence.',
  },
  {
    id: 'demo-4',
    title: 'Migrate billing webhooks',
    blurb: 'A Payments migration due in 24 hours and blocked by the checkout outage.',
  },
];

/** Complete contexts using the same field shapes as normalizeIssue. */
export const FIXTURES = {
  'demo-1': {
    issue: {
      key: 'DEMO-1',
      summary: 'Checkout returns 500 for all customers',
      descriptionText: 'The production checkout is down with error 500 responses; customers cannot access payment.',
      type: 'Bug',
      status: 'In Progress',
      statusCategory: 'indeterminate',
      priority: 'Medium',
      created: '2026-12-06T08:00:00.000Z',
      updated: '2026-12-06T20:00:00.000Z',
      dueDate: null,
      labels: ['backend'],
      components: [{ name: 'Payments', leadAccountId: PRIYA.accountId, leadDisplayName: PRIYA.displayName }],
      reporter: { ...RAVI },
      assignee: null,
      votes: 14,
      watchers: 12,
      links: [{
        type: 'blocks',
        direction: 'outward',
        key: 'DEMO-4',
        summary: 'Migrate billing webhooks',
        status: 'To Do',
        statusCategory: 'new',
      }],
    },
    comments: [
      {
        id: 'comment-1',
        author: { ...SUPPORT },
        created: '2026-12-06T09:00:00.000Z',
        text: 'Support confirms the outage: all customers attempting checkout are receiving error 500.',
      },
      {
        id: 'comment-2',
        author: { ...DEV_THREE },
        created: '2026-12-06T12:00:00.000Z',
        text: 'This is a regression after the latest deploy. Investigating the payment request handler.',
      },
      {
        id: 'comment-3',
        author: { ...PM },
        created: '2026-12-06T19:00:00.000Z',
        text: 'What is the ETA for restoring checkout? We need to update customers.',
      },
    ],
    relatedIssues: [
      {
        key: 'DEMO-7',
        summary: 'Checkout timeout on mobile',
        status: 'Done',
        statusCategory: 'done',
        assignee: { ...PRIYA },
        labels: ['payments'],
        resolution: 'Done',
      },
      {
        key: 'DEMO-8',
        summary: 'Checkout error 500 intermittent',
        status: 'To Do',
        statusCategory: 'new',
        assignee: null,
        labels: ['payments'],
        resolution: null,
      },
    ],
    confluencePages: [{
      title: 'Payments incident runbook',
      url: 'https://example.atlassian.net/wiki/spaces/PAY/pages/1001',
      excerpt: 'Payments incident response: confirm checkout impact, review the latest deploy, and contact the Payments lead.',
      lastModified: '2026-12-01T10:00:00.000Z',
    }],
    sourcesUnavailable: [],
    now: DEMO_NOW,
  },
  'demo-2': {
    issue: {
      key: 'DEMO-2',
      summary: 'Possible auth bypass in password reset',
      descriptionText: 'A security researcher reports an auth bypass vulnerability in the reset token flow; possible data loss of account control.',
      type: 'Bug',
      status: 'To Do',
      statusCategory: 'new',
      priority: 'Medium',
      created: '2026-12-04T00:00:00.000Z',
      updated: '2026-12-05T00:00:00.000Z',
      dueDate: null,
      labels: [],
      components: [{ name: 'Identity', leadAccountId: IRIS.accountId, leadDisplayName: IRIS.displayName }],
      reporter: { ...RAVI },
      assignee: null,
      votes: 0,
      watchers: 0,
      links: [],
    },
    comments: [{
      id: 'comment-4',
      author: { ...RAVI },
      created: '2026-12-05T00:00:00.000Z',
      text: 'The researcher supplied reproduction steps for the reset token vulnerability. Identity should review the report.',
    }],
    relatedIssues: [{
      key: 'DEMO-9',
      summary: 'Harden session cookies',
      status: 'Done',
      statusCategory: 'done',
      assignee: { ...IRIS },
      labels: ['security'],
      resolution: 'Done',
    }],
    confluencePages: [],
    sourcesUnavailable: [],
    now: DEMO_NOW,
  },
  'demo-3': {
    issue: {
      key: 'DEMO-3',
      summary: 'Update onboarding email copy',
      descriptionText: 'Fix typo and minor wording in the welcome email; cosmetic only.',
      type: 'Task',
      status: 'To Do',
      statusCategory: 'new',
      priority: 'Medium',
      created: '2026-10-20T00:00:00.000Z',
      updated: '2026-10-23T00:00:00.000Z',
      dueDate: null,
      labels: [],
      components: [],
      reporter: { ...DEV_THREE },
      assignee: { ...DEV_THREE },
      votes: 0,
      watchers: 0,
      links: [],
    },
    comments: [],
    relatedIssues: [],
    confluencePages: [],
    sourcesUnavailable: [],
    now: DEMO_NOW,
  },
  'demo-4': {
    issue: {
      key: 'DEMO-4',
      summary: 'Migrate billing webhooks',
      descriptionText: 'Move billing webhook handling to the new endpoint before the provider deadline.',
      type: 'Task',
      status: 'To Do',
      statusCategory: 'new',
      priority: 'Medium',
      created: '2026-12-01T00:00:00.000Z',
      updated: '2026-12-06T00:00:00.000Z',
      dueDate: '2026-12-08T00:00:00.000Z',
      labels: [],
      components: [{ name: 'Payments', leadAccountId: PRIYA.accountId, leadDisplayName: PRIYA.displayName }],
      reporter: { ...RAVI },
      assignee: null,
      votes: 0,
      watchers: 0,
      links: [{
        type: 'is blocked by',
        direction: 'inward',
        key: 'DEMO-1',
        summary: 'Checkout returns 500 for all customers',
        status: 'In Progress',
        statusCategory: 'indeterminate',
      }],
    },
    comments: [],
    relatedIssues: [],
    confluencePages: [],
    sourcesUnavailable: [],
    now: DEMO_NOW,
  },
};

export function listDemoScenarios() {
  return SCENARIOS.map((scenario) => ({ ...scenario }));
}

export function getDemoContext(id) {
  if (!Object.hasOwn(FIXTURES, id)) {
    throw new RangeError(`Unknown demo scenario: ${id}`);
  }
  return structuredClone(FIXTURES[id]);
}
