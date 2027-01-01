# IHCM

An HCM / HRMS app for the web, Android and iOS, drawn with the Hyle design system.
Everyone in it is made up: the company is Tamarind Works.

This is a first build. It runs entirely on the device, with no server.

## What works

- Attendance: clock in and out with a one-site location check, regularise a day, missed clock in.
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

- No sign-in. You pick which made-up person you are. Device sign-in, face and voice match and
  fencing for several sites are being built as a shared security module and are not connected.
- No server, so nothing is shared between devices and no notifications are sent.
- No bank payments or government filings. The app makes figures and files only.
- Travel fares are sample figures. Nothing is booked.
- No timesheets, shift rosters or training records.
- The Android and iOS apps are this web app in a native shell (Capacitor). They have not been
  tried on a real phone. iOS is built for the simulator only, since a phone build needs an
  Apple developer account. Letters and payslips cannot be printed from the phone apps.
- Company setup is on the wide layout only.
- Hyle Sans is not drawn yet, so Inter stands in for it.

## Run it

```
npm test        # the rules
npm run serve   # the web app at http://localhost:8080
```

CI builds the web files, an Android debug APK and an iOS simulator app, and keeps them
with each run.

## Layout

- `web/app/rules/` leave, attendance, travel, pay, country pack, letters, access, graph and audit rules.
- `web/app/packs/` country packs.
- `web/app/store.js`, `web/app/hr/` the records and every change to them.
- `web/app/security.js` where the shared security layer plugs in.
- `web/app/screens/` the web and phone screens.
- `web/vendor/hyle/`, `web/fonts/` Hyle and the fonts, with their licences.
