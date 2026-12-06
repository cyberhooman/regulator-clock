import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, ButtonGroup, DynamicTable, Lozenge, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle,
  ModalTransition, Stack, Text, TextArea, User,
} from '@forge/react';
import { events, requestJira, view } from '@forge/bridge';
import { closeReport, deadlines, draftReport, fmtUtc, startClock, RULES, PROPERTY_KEY } from '../rules';

// The clock state lives in an issue property, so the workflow validator can read it
// with a plain Jira expression and no backend call.
const propUrl = (key) => `/rest/api/3/issue/${key}/properties/${PROPERTY_KEY}`;

const fmtLeft = (ms) => {
  const m = Math.round(Math.abs(ms) / 60000);
  const s = `${Math.floor(m / 60)}h ${m % 60}m`;
  return ms < 0 ? `${s} overdue` : `${s} left`;
};

// Plain values for the report drafts. v2 of the API returns the description as plain text.
const readIssue = async (key) => {
  const res = await requestJira(`/rest/api/2/issue/${key}?expand=names`);
  const { fields, names } = await res.json();
  const byName = (n) => fields[Object.keys(names).find((id) => names[id] === n)];
  return {
    key,
    created: fields.created,
    summary: fields.summary,
    description: (fields.description || '').slice(0, 600),
    status: fields.status?.name,
    priority: fields.priority?.name,
    impact: byName('Impact')?.value,
    urgency: byName('Urgency')?.value,
    manager: byName('Incident manager')?.displayName || fields.assignee?.displayName,
  };
};

// The browser clock can be minutes off (this laptop runs about a minute slow). Deadlines and the audit trail
// use Jira's clock instead: we measure the gap once and add it to Date.now().
let skew = 0;
const now = () => Date.now() + skew;
const syncClock = async () => {
  const t0 = Date.now();
  const { serverTime } = await (await requestJira('/rest/api/3/serverInfo')).json();
  skew = Date.parse(serverTime) - (t0 + Date.now()) / 2;
};

const App = () => {
  const [issue, setIssue] = useState(null);
  const [me, setMe] = useState(''); // accountId, shown with <User> so we need no user scope
  const [clock, setClock] = useState(undefined); // undefined = loading, null = not started
  const [open, setOpen] = useState(null); // the rule whose draft is showing
  const [, setTick] = useState(0);

  const load = async (key) => {
    const res = await requestJira(propUrl(key));
    setClock(res.status === 200 ? (await res.json()).value : null);
  };

  const save = async (value) => {
    await requestJira(propUrl(issue.key), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
    setClock(value);
  };

  useEffect(() => {
    view.getContext().then(async (ctx) => {
      const key = ctx.extension.issue.key;
      setMe(ctx.accountId);
      await syncClock();
      setIssue(await readIssue(key));
      load(key);
    });
    // When someone flips JSM's Major incident toggle, our trigger starts the clocks a few seconds later.
    events.on('JIRA_ISSUE_CHANGED', () => view.getContext().then((ctx) => setTimeout(() => load(ctx.extension.issue.key), 4000)));
    const t = setInterval(() => setTick((n) => n + 1), 30000); // keep "time left" moving
    return () => clearInterval(t);
  }, []);

  if (clock === undefined || !issue) return <Text>Loading...</Text>;
  if (clock === null) {
    return (
      <Stack space="space.100">
        <Text>No regulator clocks yet. Switching on Major incident starts them.</Text>
        <Button appearance="danger" onClick={() => save(startClock(issue.created, now(), me))}>
          Declare major incident: start the clocks
        </Button>
      </Stack>
    );
  }

  const rows = deadlines(clock, now()).map((d) => ({
    key: d.id,
    cells: [
      { content: d.report },
      { content: fmtUtc(d.due) },
      {
        content: d.done
          ? <Lozenge appearance="success">{d.done.status === 'filed' ? 'Filed' : 'Not needed'}</Lozenge>
          : <Lozenge appearance={d.msLeft < 0 ? 'removed' : d.msLeft < 3600e3 ? 'moved' : 'inprogress'}>{fmtLeft(d.msLeft)}</Lozenge>,
      },
      { content: d.law },
      {
        content: d.done ? <User accountId={d.done.by} /> : (
          <ButtonGroup>
            <Button appearance="primary" onClick={() => setOpen(d)}>Draft report</Button>
            <Button onClick={() => save(closeReport(clock, d.id, 'na', me, now()))}>Not needed</Button>
          </ButtonGroup>
        ),
      },
    ],
  }));

  return (
    <Stack space="space.100">
      <Text>Aware {fmtUtc(clock.awareAt)}. Classified major {fmtUtc(clock.classifiedAt)}. Reports open: {clock.openReports} of {RULES.length}.</Text>
      <DynamicTable
        head={{ cells: [{ content: 'Report' }, { content: 'Due' }, { content: 'Time' }, { content: 'Source' }, { content: '' }] }}
        rows={rows}
      />
      <Text>{clock.openReports ? 'This incident cannot be resolved until every report is filed or marked not needed.' : 'All reports done. The incident can be resolved.'}</Text>
      <ModalTransition>
        {open && (
          <Modal width="large" onClose={() => setOpen(null)}>
            <ModalHeader><ModalTitle>{open.report}</ModalTitle></ModalHeader>
            <ModalBody>
              <TextArea isReadOnly resize="vertical" minimumRows={16} value={draftReport(open, clock, issue)} />
            </ModalBody>
            <ModalFooter>
              <Button onClick={() => setOpen(null)}>Close</Button>
              <Button appearance="primary" onClick={() => { save(closeReport(clock, open.id, 'filed', me, now())); setOpen(null); }}>
                Mark as filed
              </Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
