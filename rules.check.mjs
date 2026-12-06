// Self-check for the rule pack: node rules.check.mjs
import assert from 'node:assert/strict';
import { startClock, closeReport, deadlines, dueAt, draftReport, RULES } from './src/rules.js';

const H = 3600e3;
// Jira's own date format, with a +0700 offset and no colon.
const c = startClock('2026-11-26T02:14:00.000+0700', '2026-11-26T02:44:00.000+0700', 'test');
assert.equal(c.awareAt, '2026-11-25T19:14:00.000Z');
assert.equal(c.openReports, RULES.length);

const rule = (id) => RULES.find((r) => r.id === id);
const aware = Date.parse(c.awareAt);
assert.equal(dueAt(rule('mas'), c), aware + 1 * H);
assert.equal(dueAt(rule('dora'), c), Date.parse(c.classifiedAt) + 4 * H); // 4h after classification
assert.equal(dueAt(rule('gdpr'), c), aware + 72 * H);

// DORA cap: classified 22h after awareness, so 4h later would pass the 24h cap. The cap wins.
const late = startClock('2026-11-26T00:00:00Z', '2026-11-26T22:00:00Z', 'test');
assert.equal(dueAt(rule('dora'), late), Date.parse('2026-11-27T00:00:00Z'));

// Soonest first, and closing every report brings the open count to 0 (what the validator checks).
assert.deepEqual(deadlines(c, aware).map((d) => d.id).slice(0, 2), ['mas', 'dora']);
let done = c;
for (const r of RULES) done = closeReport(done, r.id, r.id === 'gdpr' ? 'na' : 'filed', 'test');
assert.equal(done.openReports, 0);
assert.equal(c.openReports, RULES.length, 'closeReport must not change the original');

assert.match(draftReport(rule('pdp'), c, { key: 'ITO-1', summary: 'Payments down', status: 'Open' }), /does not define/);
console.log('rules ok');
