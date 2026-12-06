// Rule pack v1. Every number is sourced in ../../DECISION.md (rule pack table, read 2026-11-11).
//
// Each law starts its clock from a different moment ("anchor"):
//   aware    = the firm became aware of, or discovered, the incident. We default it to the ticket's creation time.
//   classify = the incident was classified as major. That is the moment JSM's "Major incident" toggle is switched on.
//
// ponytail: initial reports only. The follow-ups (DORA intermediate and final, NIS2 72h and 1 month, MAS 14 days)
// and the DORA weekend rule (2025/301 Art. 5(4)-(6)) come after the 15 Dec gate in DECISION.md.
export const RULES = [
  { id: 'mas', law: 'MAS Notice FSM-N13 para 7', report: 'Notify MAS', anchor: 'aware', hours: 1 },
  // DORA: 4h after classification, but never later than 24h after becoming aware.
  { id: 'dora', law: 'EU 2025/301 Art. 5(1)(a)', report: 'DORA initial notification', anchor: 'classify', hours: 4, capFromAware: 24 },
  { id: 'nis2', law: 'NIS2 Art. 23(4)(a)', report: 'NIS2 early warning', anchor: 'aware', hours: 24 },
  { id: 'gdpr', law: 'GDPR Art. 33(1)', report: 'GDPR breach notification', anchor: 'aware', hours: 72 },
  // UU PDP does not say when the 3 x 24h starts, so we show it from awareness and say so on the draft.
  { id: 'pdp', law: 'UU PDP Pasal 46(1)', report: 'UU PDP notice', anchor: 'aware', hours: 72,
    note: 'UU PDP does not define when the 3 x 24 hours start. Counted here from the moment of awareness.' },
];

// The issue property that holds the clock. The workflow validator reads it with a plain Jira expression.
export const PROPERTY_KEY = 'regclock';

const HOUR = 3600e3;
const iso = (t) => new Date(t).toISOString();

// Every report is either done (filed or "not needed") or open. The validator only allows closing at 0 open.
export const withOpenCount = (clock) => ({
  ...clock,
  openReports: RULES.filter((r) => !clock.reports[r.id]).length,
});

// A fresh clock. awareAt and classifiedAt can be any date string Jira returns, e.g. "2026-11-26T02:14:00.000+0700".
export const startClock = (awareAt, classifiedAt, startedBy) =>
  withOpenCount({ awareAt: iso(awareAt), classifiedAt: iso(classifiedAt), startedBy, reports: {} });

// Mark one report as filed or not needed. who is the Atlassian accountId, kept for the audit trail.
export const closeReport = (clock, id, status, who, now = Date.now()) =>
  withOpenCount({ ...clock, reports: { ...clock.reports, [id]: { status, at: iso(now), by: who } } });

// When one report is due, in ms since epoch.
export const dueAt = (rule, clock) => {
  const from = Date.parse(rule.anchor === 'classify' ? clock.classifiedAt : clock.awareAt);
  const due = from + rule.hours * HOUR;
  return rule.capFromAware ? Math.min(due, Date.parse(clock.awareAt) + rule.capFromAware * HOUR) : due;
};

// All deadlines, soonest first, with time left and whether the report is done.
export const deadlines = (clock, now = Date.now()) =>
  RULES.map((r) => {
    const due = dueAt(r, clock);
    return { ...r, due: iso(due), msLeft: due - now, done: clock.reports?.[r.id] || null };
  }).sort((a, b) => a.msLeft - b.msLeft);

// "2026-11-26 02:14 UTC": regulators ask for exact times, so we never show a bare local time.
export const fmtUtc = (t) => `${iso(t).slice(0, 16).replace('T', ' ')} UTC`;

// The pre-filled draft for one report. issue holds plain values the panel read from Jira.
export const draftReport = (rule, clock, issue) =>
  [
    `${rule.report} (${rule.law})`,
    '',
    `Incident reference: ${issue.key}`,
    `Title: ${issue.summary}`,
    `Became aware: ${fmtUtc(clock.awareAt)}`,
    `Classified as major: ${fmtUtc(clock.classifiedAt)}`,
    `This report is due: ${fmtUtc(dueAt(rule, clock))}`,
    `Priority: ${issue.priority || 'not set'}. Impact: ${issue.impact || 'not set'}. Urgency: ${issue.urgency || 'not set'}.`,
    `Status now: ${issue.status}`,
    `Contact: ${issue.manager || '(name of the incident manager)'}`,
    '',
    'What happened:',
    issue.description || '(two or three lines on what failed and who is affected)',
    ...(rule.note ? ['', `Note: ${rule.note}`] : []),
    '',
    'Draft made by Regulator Clock from the Jira incident. Check it against the regulator\'s own form before sending. Not legal advice.',
  ].join('\n');
