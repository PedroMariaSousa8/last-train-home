# Privacy operations

The controller and private contact are listed in [English](https://last-train-home-pt.vercel.app/privacy.html) and [Portuguese](https://last-train-home-pt.vercel.app/privacidade.html). Keep correspondence, access records, decisions, contracts and incident details out of the public repository. This checklist describes the controls to verify. It does not certify compliance.

## Provider review

- Confirm the roles of the hosting and email providers for each activity. Save the applicable terms privately. For processing on the controller's behalf, obtain binding GDPR Article 28 terms covering the actual service. Vercel's [published addendum](https://vercel.com/legal/dpa) covers Pro and Enterprise. For Hobby, seek written clarification of roles and applicable terms. If processing on behalf of the controller is uncovered, use a covered service. Check the same question for the contact mailbox, including any forwarding accounts.
- Check log destinations, access, retention, backups, subprocessors and deletion options in the hosting and mail accounts. Disable unnecessary exports and integrations. Keep usage analytics and session replay off. Require multifactor authentication and limit administrator access.
- Record where transfers occur and verify the actual safeguard for each recipient and purpose. Check current certification and scope for reliance on the EU-US Data Privacy Framework. Assess any applicable contractual clauses and supplementary measures. A Paris function does not establish EU-only hosting. See [Vercel](https://vercel.com/legal/privacy-notice) and [Google](https://policies.google.com/privacy/frameworks).
- Keep a dated private record of these checks and revise the notices if the facts differ. Review before changing provider, adding tracking or collecting more data.

## Data and necessity

| Activity | Data, recipients and retention | Basis and controls |
| --- | --- | --- |
| Deliver and secure the map | Visitor IP, browser, time and file names reach Vercel. Regional files indicate the city selected. Confirm actual retention and access with the provider. | Legitimate interests in availability and abuse prevention. No application request logs or user IDs. The update function requests fixed public files from GitHub without forwarding browser headers. |
| Calculate trips | Searches, options and selected points in the open page. Reset clears them. Copies a visitor shares or downloads remain under their control. | Legitimate interest in answering an explicit query. Calculation stays in the browser. Shared links exclude destinations and device-derived starts. |
| Find a nearby start | Coordinates pass through the browser to the page for a single match. Only a sampled point remains until changed or cleared. | Consent for each lookup. Manual option with no loss of core functionality. Preserve notice and interface versions, and test that declining, cancelling and clearing work. Do not start a location log to evidence consent. |
| Save public files | Device cache of the requested offline snapshot until removal or browser eviction. | Storage strictly for an explicitly requested offline feature. No optional storage on first use. |
| Answer messages | Sender and necessary correspondence in the private mailbox. Review at closure, delete unnecessary attachments and messages, and record a reason and deletion date for any retained evidence. Check sent mail, trash and backups. | Legal obligation for rights requests. Legitimate interest in answering other enquiries. |

Visitors reasonably expect delivery and calculation when opening the map. A server needs connection metadata to reply, but search text and coordinates would reveal more than it needs. A shared computer or copied link can reveal travel habits. Keep calculations local, warn before sharing, offer reset, and avoid linking requests to identifiers. Document the controller's balancing decision, including risks for children. Reassess risk and the need for a data protection impact assessment before introducing tracking, stored travel histories or other potentially high-risk changes.

## Handling private requests

1. Monitor the published inbox, including spam. Record the date, scope and deadline privately. Ask for the minimum verification only when there is reasonable doubt. Avoid requesting identity documents or travel histories by default.
2. Check relevant mail and accessible provider records and seek processor assistance where required. Explain on-device limits. Handle applicable rights, objections and withdrawals. Where required, notify recipients of changes.
3. Respond securely and without undue delay, normally within one month. If complexity or volume requires up to two further months, explain within the first month. If declining, explain the reasons and the routes to complain and seek judicial redress within one month. Record the outcome and review retention.

## Incident response

Contain exposure, secure accounts and establish when the controller became aware. Record facts, effects, affected categories and approximate numbers, measures and the risk decision for every personal data breach. Unless risk to people is unlikely, notify the competent authority without undue delay and where feasible within 72 hours of awareness. Explain any delay and provide missing information in phases where necessary. If high risk is likely, inform affected people without undue delay in clear language unless a documented statutory exception applies.

## Release checks

Run `node --test`. In a clean browser inspect requests and storage before and after planning, manual selection, location refusal, a single location match, reset, offline download and removal. Verify both notices on a phone. Check that the production site introduces no unexpected analytics, third-party requests, cookies or new storage. Retest migration from earlier releases.

Legal references include the [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng), Portuguese Laws 58/2019 and 41/2004 as amended, and the [Portuguese supervisory authority](https://www.cnpd.pt/).
