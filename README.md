# Regulator Clock

![Before and after: same JSM incident with zero deadlines, then five statutory clocks with Regulator Clock](docs/shots/hero.png)

Regulator Clock is a Jira Service Management app built on Atlassian Forge. When an incident is marked major, it starts legal reporting countdowns on the ticket, pre-fills each initial regulator report from the ticket fields, and blocks Resolve and Cancel until every report is filed or marked not needed.

Demo video (4:44): https://youtu.be/qg6aXp257S4

## What it does

- **Auto-start from Major incident.** A Forge product trigger listens on `avi:jira:updated:issue` for JSM's built-in Major incident toggle (`MAJOR_INCIDENT`) and starts all five clocks automatically, even when custom field IDs differ across sites.
- **Per-law anchors and caps.** Awareness defaults to ticket creation. Classification is the moment Major incident is toggled on. DORA counts 4 hours from classification, capped at 24 hours from awareness.
- **Pre-filled initial report drafts.** One click opens a plain-text draft in UTC with the incident reference, title, aware and classified times, deadline, priority, impact, urgency, status, contact, description, and legal source.
- **Blocked ticket close.** A Forge `jira:workflowValidator` reads `issue.properties['regclock'].openReports` and blocks Resolve and Cancel while any report is still open.
- **Audit trail.** Each report records whether it was marked filed or not needed, when (from Jira's server clock), and by whom.
- **Rovo agent.** Ask the Regulator Clock agent in Rovo which reports are due on any incident key, and it calls `get-clock-status` to read the live clocks and legal sources.

## Rule pack (v1, verified December 2026)

| Law | First report | Deadline | Clock starts | Source |
|---|---|---|---|---|
| Singapore MAS | Notify MAS | 1 hour | Awareness (discovery) | MAS Notice FSM-N13 para 7 |
| EU DORA | DORA initial notification | 4 hours (cap 24 hours from awareness) | Classification as major | Delegated Regulation (EU) 2025/301 Art. 5(1)(a) |
| EU NIS2 | NIS2 early warning | 24 hours | Awareness | Directive (EU) 2022/2555 Art. 23(4)(a) |
| EU GDPR | GDPR breach notification | 72 hours | Awareness | Regulation (EU) 2016/679 Art. 33(1) |
| Indonesia UU PDP | UU PDP notice | 3 x 24 hours | Not defined in law (counted from awareness and noted on draft) | UU 27/2022 Pasal 46(1) |

Rechecked on 6 December 2026: the EU Digital Omnibus proposal to extend GDPR Art. 33 to 96 hours is not yet enacted law, so 72 hours remains active.

Not legal advice. Every firm's compliance team should verify applicable jurisdictions and national transpositions.

## Architecture on Atlassian Forge

- `jira:issuePanel` (`src/frontend/index.jsx`): UI Kit panel displaying countdowns, draft modal, and audit trail.
- `trigger` (`src/index.js`, `onIssueUpdated`): Starts clocks when `MAJOR_INCIDENT` is switched on.
- `jira:workflowValidator` (`manifest.yml`, `final-report-filed`): Jira expression blocking transitions unless `openReports == 0`.
- `rovo:agent` + `action` (`get-clock-status`): Answers incident deadline questions inside Rovo using the same issue property.
- `scheduledTrigger` (`tick`): Periodic hook registered in Forge.
- Pure rules engine (`src/rules.js`): Versioned rule pack, UTC formatting, anchor/cap calculation, and report drafting.

## Setup for judges (one minute)

1. Install the app on a Jira Service Management Cloud site using the Forge install link.
2. Open **Project settings -> Workflows**, edit the incident workflow, select the **Resolve** transition (and optionally **Cancel**), click **Validators -> Add validator**, and choose **Regulator reports done**. Publish the workflow.
3. Open any JSM incident and toggle **Major incident** on. Wait a few seconds and refresh or view the **Regulator Clock** panel.
4. Click **Draft report** on the top row to inspect a pre-filled report.
5. Try to resolve the ticket while reports are open. Jira blocks the transition.
6. Mark each report **Mark as filed** or **Not needed**, then resolve the ticket. It closes normally.
7. Open **Ask Rovo** and ask: `Which regulator reports are due on <ISSUE-KEY>?`

## Local verification and deployment

Run the rules self-check and linter:

```bash
node rules.check.mjs
npm run lint
```

Deploy and install with the Forge CLI:

```bash
forge deploy -e production
forge install -e production --site <your-site>.atlassian.net --product jira
```

## Privacy and data storage

Regulator Clock stores all clock and audit state inside a single Jira issue property (`regclock`) on the customer's Atlassian Cloud site. It makes zero external network calls, stores no data outside Atlassian Cloud, and uses no third-party sub-processors. See [PRIVACY.md](PRIVACY.md) for the full policy.

## Scope cuts (v1)

Follow-up reports (DORA intermediate and final, NIS2 72-hour and 1-month reports, MAS 14-day root cause), the DORA weekend extension rule, an admin rule-pack editor, and Confluence report pages were intentionally left out of v1 so the core incident workflow stays focused and deterministic.

## License

MIT. See [LICENSE](LICENSE).
