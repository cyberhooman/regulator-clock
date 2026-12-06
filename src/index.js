import api, { route } from '@forge/api';
import { deadlines, startClock, PROPERTY_KEY } from './rules';

const propRoute = (key) => route`/rest/api/3/issue/${key}/properties/${PROPERTY_KEY}`;

// Rovo action: the agent asks for the clocks on one incident.
export const getClockStatus = async (payload) => {
  const issueKey = payload.issueKey || payload.context?.jira?.issueKey;
  const res = await api.asUser().requestJira(propRoute(issueKey));
  if (res.status !== 200) return { issueKey, started: false, message: 'No regulator clocks are running on this incident.' };
  const clock = (await res.json()).value;
  return { issueKey, started: true, awareAt: clock.awareAt, classifiedAt: clock.classifiedAt, openReports: clock.openReports, deadlines: deadlines(clock) };
};

// Product trigger: JSM's own "Major incident" toggle starts the clocks, so nobody has to remember a second button.
// The toggle is a custom field whose id differs per site. Its value is the literal string "MAJOR_INCIDENT"
// when on, so we look for that value among the custom fields that just changed instead of hard-coding an id.
export const onIssueUpdated = async (event) => {
  const key = event.issue?.key;
  const ids = (event.changelog?.items || []).map((i) => i.fieldId).filter((id) => id?.startsWith('customfield_'));
  if (!key || !ids.length) return;

  // asApp: a trigger runs with no user. It only reads the changed fields and writes the app's own property.
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${key}?fields=${['created', ...ids].join(',')}&properties=${PROPERTY_KEY}`);
  if (res.status !== 200) return console.error(`regclock: could not read ${key}: ${res.status}`);
  const issue = await res.json();

  if (issue.properties?.[PROPERTY_KEY]) return; // clocks already running, never restart them
  if (!ids.some((id) => issue.fields[id] === 'MAJOR_INCIDENT')) return;

  // Awareness defaults to when the ticket was raised. Classification is now, the moment of the toggle.
  const clock = startClock(issue.fields.created, Date.now(), 'Major incident toggle');
  const put = await api.asApp().requestJira(propRoute(key), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(clock),
  });
  console.log(`regclock: started on ${key} (${put.status})`);
};

// Scheduled trigger: proves the clock can act on its own. Escalations come after the 15 Dec gate.
export const tick = () => {
  console.log(`regclock tick ${new Date().toISOString()}`);
};
