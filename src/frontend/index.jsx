import React, { useCallback, useEffect, useRef, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  Checkbox,
  Heading,
  Inline,
  Label,
  List,
  ListItem,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const PRIORITY_APPEARANCE = {
  Highest: 'danger',
  High: 'warning',
  Medium: 'inprogress',
  Low: 'neutral',
  Lowest: 'default',
};
const CONFIDENCE_APPEARANCE = { high: 'success', medium: 'warning', low: 'danger' };

function personName(person, fallback = 'Unassigned') {
  return person?.displayName || person?.accountId || fallback;
}

function changedFields(proposal) {
  return {
    priority: proposal.priority.current !== proposal.priority.proposed,
    labels: proposal.labels.added.length > 0,
    assignee: Boolean(proposal.assignee.proposed && !proposal.assignee.noChange
      && proposal.assignee.proposed.accountId !== proposal.assignee.current?.accountId),
  };
}

function errorMessage(error, fallback) {
  return error?.message || (typeof error === 'string' && error) || fallback;
}

function ContextSummary({ context, summary }) {
  const stats = [
    ['Linked open', summary.linkedOpen],
    ['Blockers', summary.linkedBlockers],
    ['Recent comments (7d)', summary.recentComments],
    ['Related open', summary.relatedOpen],
    ['Confluence hits', summary.confluenceHits],
  ];

  return (
    <Stack space="space.100">
      <Heading as="h3" size="small">Context summary</Heading>
      <Inline space="space.100" shouldWrap>
        {stats.map(([label, count]) => (
          <Box key={label} padding="space.100" backgroundColor="color.background.neutral">
            <Stack space="space.050">
              <Badge max={false}>{count}</Badge>
              <Text size="small">{label}</Text>
            </Stack>
          </Box>
        ))}
      </Inline>
      {context.sourcesUnavailable?.length > 0 && (
        <SectionMessage appearance="warning" title="Some context sources are unavailable">
          <Text>{`Unavailable: ${context.sourcesUnavailable.join(', ')}. This proposal uses the available context.`}</Text>
        </SectionMessage>
      )}
    </Stack>
  );
}

function ProposalCard({ proposal }) {
  const { priority, labels, assignee } = proposal;

  return (
    <Stack space="space.150">
      <Heading as="h3" size="small">Proposal</Heading>
      <Stack space="space.050">
        <Text weight="bold">Priority</Text>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance={PRIORITY_APPEARANCE[priority.current] ?? 'default'}>
            {priority.current ?? 'None'}
          </Lozenge>
          <Text>→</Text>
          <Lozenge appearance={PRIORITY_APPEARANCE[priority.proposed] ?? 'default'}>
            {priority.proposed ?? 'None'}
          </Lozenge>
          <Text size="small" color="color.text.subtle">{`score ${priority.score}/100`}</Text>
        </Inline>
      </Stack>
      <Stack space="space.050">
        <Text weight="bold">Labels</Text>
        <Inline space="space.050" alignBlock="center" shouldWrap>
          {labels.current.length === 0 && <Text size="small">No current labels</Text>}
          {labels.current.map((label) => <Lozenge key={label}>{label}</Lozenge>)}
          {labels.added.map((label) => (
            <Lozenge key={label} appearance="new">{`+${label}`}</Lozenge>
          ))}
        </Inline>
      </Stack>
      <Stack space="space.050">
        <Text weight="bold">Assignee</Text>
        <Text>{`${personName(assignee.current)} → ${personName(assignee.proposed, 'No confident proposal')}`}</Text>
        {assignee.candidates.length > 0 && <Text size="small" weight="bold">Ownership candidates</Text>}
        {assignee.candidates.map((candidate) => (
          <Text key={candidate.accountId} size="small" color="color.text.subtle">
            {`${personName(candidate)} · score ${candidate.score} · ${candidate.reasons[0] ?? 'No ownership evidence'}`}
          </Text>
        ))}
      </Stack>
    </Stack>
  );
}

function RationaleList({ rationale }) {
  return (
    <Stack space="space.100">
      <Heading as="h3" size="small">Rationale</Heading>
      <List type="unordered">
        {rationale.map((entry, index) => (
          <ListItem key={`${entry.signal}-${index}`}>
            <Text>{`[${entry.weight >= 0 ? '+' : ''}${entry.weight}] ${entry.detail}`}</Text>
            <Text size="small" color="color.text.subtle">{`(source: ${entry.citation})`}</Text>
          </ListItem>
        ))}
      </List>
    </Stack>
  );
}

function ApplySection({ proposal, selection, onSelectionChange, applying, onApply, error }) {
  const changes = changedFields(proposal);
  const { priority, labels, assignee } = proposal;
  const fields = [
    ['priority', `Priority: ${priority.current ?? 'None'} -> ${priority.proposed ?? 'None'}`],
    ['labels', labels.added.length > 0 ? `Labels: add ${labels.added.join(', ')}` : 'Labels: no additions'],
    ['assignee', `Assignee: ${personName(assignee.current)} -> ${personName(assignee.proposed, 'No confident proposal')}`],
    ['postComment', 'Post triage summary as comment'],
  ];
  const hasSelection = selection.postComment
    || Object.keys(changes).some((field) => changes[field] && selection[field]);

  return (
    <Stack space="space.100">
      <Heading as="h3" size="small">Confirm &amp; apply</Heading>
      {fields.map(([field, label]) => (
        <Checkbox
          key={field}
          name={field}
          value={field}
          label={label}
          isChecked={selection[field]}
          isDisabled={applying || (field !== 'postComment' && !changes[field])}
          onChange={(event) => onSelectionChange(field, event.target.checked)}
        />
      ))}
      {error && (
        <SectionMessage appearance="error" title="Unable to apply triage">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      <Inline space="space.100" alignBlock="center">
        <Button appearance="primary" isDisabled={!hasSelection || applying} onClick={onApply}>
          {applying ? 'Applying…' : 'Apply'}
        </Button>
        {applying && <Spinner size="small" label="Applying triage" />}
      </Inline>
    </Stack>
  );
}

function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [demoScenarios, setDemoScenarios] = useState([]);
  const [demoError, setDemoError] = useState(null);
  const [selectedDemo, setSelectedDemo] = useState(null);
  const [selection, setSelection] = useState({ priority: false, labels: false, assignee: false, postComment: true });
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState(null);
  const [appliedResult, setAppliedResult] = useState(null);
  const triageRequest = useRef(0);
  const applyInFlight = useRef(false);

  const loadTriage = useCallback(async (demoScenarioId = null, keepAppliedResult = false) => {
    // Only the most recent request may update the panel after a scenario switch.
    const request = ++triageRequest.current;
    setLoading(true);
    setError(null);
    setData(null);
    setApplyError(null);
    if (!keepAppliedResult) setAppliedResult(null);

    try {
      const result = await invoke('getTriage', demoScenarioId ? { demoScenarioId } : {});
      if (request !== triageRequest.current) return;
      setSelection({ ...changedFields(result.proposal), postComment: true });
      setData(result);
    } catch (cause) {
      if (request === triageRequest.current) {
        setError(errorMessage(cause, 'Unable to load triage. Please try again.'));
      }
    } finally {
      if (request === triageRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    invoke('getDemoScenarios')
      .then((scenarios) => { if (active) setDemoScenarios(scenarios); })
      .catch((cause) => {
        if (active) setDemoError(errorMessage(cause, 'Unable to load demo scenarios.'));
      });
    loadTriage();
    return () => {
      active = false;
      triageRequest.current += 1;
    };
  }, [loadTriage]);

  const isDemo = selectedDemo !== null || Boolean(data?.context.issue.key.startsWith('DEMO-'));
  const isDone = data?.context.issue.statusCategory === 'done';
  const noChanges = data && !Object.values(changedFields(data.proposal)).some(Boolean);

  function selectDemo(option) {
    if (applyInFlight.current) return;
    setSelectedDemo(option ?? null);
    loadTriage(option?.value);
  }

  function changeSelection(field, checked) {
    if (applyInFlight.current) return;
    setSelection((current) => ({ ...current, [field]: checked }));
  }

  async function applyTriage() {
    if (applyInFlight.current || loading || !data || isDemo || isDone) return;
    const changes = changedFields(data.proposal);
    const hasSelection = selection.postComment
      || Object.keys(changes).some((field) => changes[field] && selection[field]);
    if (!hasSelection) return;

    applyInFlight.current = true;
    setApplying(true);
    setApplyError(null);
    setAppliedResult(null);
    const request = triageRequest.current;
    try {
      const result = await invoke('applyTriage', {
        issueKey: data.context.issue.key,
        selection,
        proposal: data.proposal,
        postComment: selection.postComment,
      });
      if (request !== triageRequest.current) return;
      setAppliedResult(result);
      // Refresh errors are shown separately so a successful write stays visible.
      await loadTriage(null, true);
    } catch (cause) {
      if (request === triageRequest.current) {
        setApplyError(errorMessage(cause, 'Unable to apply triage. Please try again.'));
      }
    } finally {
      applyInFlight.current = false;
      setApplying(false);
    }
  }

  return (
    <Stack space="space.200">
      <Stack space="space.050">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Heading as="h2" size="medium">Context Triage</Heading>
          {data && (
            <Lozenge appearance={CONFIDENCE_APPEARANCE[data.proposal.confidence] ?? 'default'}>
              {`${data.proposal.confidence} confidence`}
            </Lozenge>
          )}
        </Inline>
        {data && <Text color="color.text.subtle">{data.context.issue.key}</Text>}
      </Stack>

      <Stack space="space.050">
        <Label labelFor="triage-demo-scenario">Demo scenario (optional)</Label>
        <Select
          inputId="triage-demo-scenario"
          name="demoScenario"
          options={demoScenarios.map((scenario) => ({ label: scenario.title, value: scenario.id }))}
          value={selectedDemo}
          onChange={selectDemo}
          placeholder="Live issue · select a demo to explore"
          isClearable
          isDisabled={applying}
        />
      </Stack>
      {demoError && (
        <SectionMessage appearance="warning" title="Demo scenarios unavailable">
          <Text>{demoError}</Text>
        </SectionMessage>
      )}
      {isDemo && (
        <SectionMessage appearance="info" title="Demo mode">
          <Text>This proposal uses demo data. Apply is disabled. Clear the demo selection to return to the live issue.</Text>
        </SectionMessage>
      )}

      {appliedResult && (
        <SectionMessage appearance="success" title="Triage applied and verified">
          <Stack space="space.050">
            <Text>{`Issue: ${appliedResult.verified.key}`}</Text>
            <Text>{`Priority: ${appliedResult.verified.priority ?? 'None'}`}</Text>
            <Text>{`Labels: ${appliedResult.verified.labels.join(', ') || 'None'}`}</Text>
            <Text>{`Assignee: ${personName(appliedResult.verified.assignee)}`}</Text>
            <Text>{`Triage summary comment: ${appliedResult.applied.commentPosted ? 'posted' : 'not requested'}`}</Text>
          </Stack>
        </SectionMessage>
      )}
      {loading && (
        <Inline space="space.100" alignBlock="center">
          <Spinner label="Loading triage" />
          <Text>{appliedResult ? 'Refreshing issue context…' : 'Loading issue context and triage proposal…'}</Text>
        </Inline>
      )}
      {error && (
        <Stack space="space.100">
          <SectionMessage appearance="error" title={appliedResult ? 'Unable to refresh triage' : 'Unable to load triage'}>
            <Text>{error}</Text>
          </SectionMessage>
          <Button onClick={() => loadTriage(selectedDemo?.value, Boolean(appliedResult))}>Retry</Button>
        </Stack>
      )}
      {!loading && data && (
        <Stack space="space.200">
          <ContextSummary context={data.context} summary={data.proposal.contextSummary} />
          <ProposalCard proposal={data.proposal} />
          <RationaleList rationale={data.proposal.rationale} />
          {noChanges && !isDone && (
            <SectionMessage appearance="success">
              <Text>This issue already matches the triage proposal.</Text>
            </SectionMessage>
          )}
          {isDemo && !isDone && <Button appearance="primary" isDisabled>Apply</Button>}
          {!isDemo && !isDone && (
            <ApplySection
              proposal={data.proposal}
              selection={selection}
              onSelectionChange={changeSelection}
              applying={applying}
              onApply={applyTriage}
              error={applyError}
            />
          )}
        </Stack>
      )}
      <Text size="small" color="color.text.subtle">
        Context Triage never changes an issue without your confirmation. Proposals cite their sources.
      </Text>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
