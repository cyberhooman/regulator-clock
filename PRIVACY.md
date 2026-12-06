# Privacy Policy: Regulator Clock

Effective date: 6 December 2026

## 1. Overview

Regulator Clock is an Atlassian Forge app for Jira Service Management. It runs entirely inside Atlassian Cloud on Forge infrastructure ("Runs on Atlassian").

## 2. Data collected and processed

Regulator Clock reads the following Jira incident fields solely to calculate reporting deadlines and populate report drafts inside the Jira user interface:

- Issue key, summary, description, creation timestamp, status, priority, impact, urgency, assignee / incident manager display name, and the Major incident field value.
- Atlassian account ID of the user who marks a report as filed or not needed (displayed using Jira's native UI Kit `User` component).

Regulator Clock stores only one JSON object per tracked incident inside Jira's native issue property `regclock` (containing awareness timestamp, classification timestamp, open report count, and per-report status/timestamp/accountId).

## 3. Data storage and external egress

- **Where data is stored:** Exclusively inside the customer's own Jira Cloud instance (as a Jira issue property).
- **External servers:** None. Regulator Clock declares zero `external` fetch permissions in `manifest.yml` and makes zero outbound network calls outside Atlassian Cloud.
- **Sub-processors:** None beyond Atlassian Cloud itself.
- **No AI training or telemetry:** Regulator Clock does not send customer data to external LLM endpoints, analytics services, or logging servers. The bundled Rovo agent executes within Atlassian Rovo under Atlassian's customer terms.

## 4. Data retention and deletion

Because clock state is stored as a Jira issue property on the incident itself, retention and deletion follow the lifecycle of the Jira issue. Deleting the Jira issue permanently deletes its `regclock` property. Uninstalling the app stops all app execution immediately.

## 5. Permissions (scopes)

Regulator Clock requests only:
- `read:jira-work` — to read incident fields and `regclock` issue properties.
- `write:jira-work` — to write the `regclock` issue property when clocks start or reports are marked filed or not needed.

## 6. Contact

For privacy questions or support requests, contact: aaidilfadly12@gmail.com.
