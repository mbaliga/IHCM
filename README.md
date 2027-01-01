# IHCM

An HCM / HRMS app for the web, Android and iOS, drawn with the Hyle design system.
Everyone in it is made up: the company is Tamarind Works.

This is a first build. It runs entirely on the device, with no server.

## What works

- Attendance: clock in and out, fencing for several sites, regularise a day, missed clock in.
- Sign-in and clock-in checks: phone unlock, face match and voice match (see below).
- Leave: balances, half days, optional holidays, overtime, encashment, approvals, team view.
- Travel and calendar: trips against policy, manager approval, holidays and who is away.
- People: directory, profiles, reporting lines, add and change people, record leaving.
- Pay: payslips, monthly run, statutory figures, register and statutory CSV, leavers' settlements.
- Expenses: claims with a receipt photo, manager approval, paid with the next run.
- Hiring: openings, candidates, stages, notes, offer, and adding a joiner.
- Growth: self and manager reviews, goals, skills.
- Benefits, assets, helpdesk, company policies with read confirmations, reports.
- HR letters with company header, footer and logo.
- Graph, access roles and permissions, and a chained record of changes.
- Country rules: a dated pack of tax and labour figures, the company's own values on top
  (never below the legal minimum), and import of another pack file.

Records are kept in the browser's or app's own storage. "Reset sample data" starts again.

## Checks at sign-in and clock-in

These come from the shared security kit in `web/vendor/security-kit/`, copied from
Shared-Libraries-asoc. Who may set up the company chooses what is asked for, under
Sign-in and checks.

- **Place.** Any number of sites. Each flags or refuses a clock in from outside it. A person
  can be tied to one site; anyone else is held to the strictest. A refused or rough location
  counts as outside. To start with only the head office is checked, and it only flags.
- **Phone unlock.** Face ID, fingerprint or screen lock in the phone apps; a passkey in a browser.
- **Face and voice match.** Each person reads a notice, says yes, and records on their own
  device. Only numbers are kept, sealed, and they can be deleted at any time. Always asked
  together with the phone unlock.
- **Without them.** A clock in that cannot pass goes to the manager to approve.
- **Sign-in.** With it on, someone who has set up the unlock on a device is asked for it before
  their screens show.

**What this is not.** There is no server, so nothing here is binding: someone who can change the
app or the phone can get past any of it, and the sign-in check is a screen lock, not a sign-in.
The phone unlock does not prove who unlocked it. Face and voice can be fooled by a good video or
recording. The match thresholds have not been measured for real use. Retina scanning is not
possible with phone cameras. **None of it has been tried on a real phone.** Have the notice and
how long data is kept checked (India's DPDP Act) before real people record a face or voice.

Face and voice need model files that are not committed: `npm run models` fetches them
(about 50 MB, see `THIRD_PARTY.md`). CI does this for the Android and iOS builds. Without them
the app says face and voice match are not in that build.

## The India pack

`web/app/packs/in.js`. Every figure carries its start date, source and how far it was checked
(official page, secondary source, or not confirmed). **A local accountant or labour lawyer must
check it before anyone is paid through it.** Things it does not cover:

- Profession tax and welfare fund for Telangana, Karnataka, Maharashtra, West Bengal, Chennai
  and Delhi only. Other states have no figures and so no deduction.
- Minimum wages were not looked up.
- Income tax leaves out exemptions such as house rent, pay from an earlier employer, perquisites
  and surcharge rules for capital income.
- The payroll engine reads India-shaped figures. A country whose rules have another shape needs
  code as well as a pack.

## What is not there yet

- No real sign-in. You pick which made-up person you are.
- Face and voice enrolment stays on one device. A second phone needs its own.
- No server, so nothing is shared between devices and no notifications are sent.
- No bank payments or government filings. The app makes figures and files only.
- Travel fares are sample figures. Nothing is booked.
- No timesheets, shift rosters or training records.
- The Android and iOS apps are this web app in a native shell (Capacitor). They have not been
  tried on a real phone. iOS is built for the simulator only, since a phone build needs an
  Apple developer account. Letters and payslips cannot be printed from the phone apps.
- Company setup is on the wide layout only, apart from checks and sites.
- Hyle Sans is not drawn yet, so Inter stands in for it.

## Run it

```
npm test        # the rules
npm run serve   # the web app at http://localhost:8080
npm run models  # optional: face and voice models, after npm install
```

CI builds the web files, an Android debug APK and an iOS simulator app, and keeps them
with each run.

## Layout

- `web/app/rules/` leave, attendance, travel, pay, country pack, letters, access, graph and audit rules.
- `web/app/packs/` country packs.
- `web/app/store.js`, `web/app/hr/` the records and every change to them.
- `web/app/security.js`, `web/app/device.js`, `web/app/rules/checks.js` the checks.
- `web/vendor/security-kit/`, `native/` the shared security kit and its Capacitor plugin.
- `web/app/screens/` the web and phone screens.
- `web/vendor/hyle/`, `web/fonts/` Hyle and the fonts, with their licences.
