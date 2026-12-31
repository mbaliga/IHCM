# IHCM

An HCM / HRMS app for the web, Android and iOS, drawn with the Hyle design system.
Everyone in it is made up: the company is Tamarind Works.

This is a first build. It runs entirely on the device, with no server.

## What works

- Attendance: clock in and out with a location check, regularise a day, missed clock in.
- Leave: balances, half days, optional holidays, overtime, encashment, approvals, team view.
- Travel: plan a trip, see the estimate against policy, manager approval.
- Calendar: holidays, leave, travel and days with no clock out.
- HR letters: ask, sign in the app, print or save from the web. Company header, footer and logo.
- Graph: how one person's records connect, showing each viewer only what they may see.
- Access: roles and permissions, and a chained record of changes.
- Joining, leaving, goals and skills.
- Light and dark, and a choice of accent colour.

Records are kept in the browser's or app's own storage. "Reset sample data" starts again.

## What is not there yet

- No sign-in. You pick which made-up person you are.
- No server, so nothing is shared between devices and no notifications are sent.
- Travel fares are sample figures. Nothing is booked.
- Payroll is not part of this build.
- The Android and iOS apps are this web app in a native shell (Capacitor). They have not been
  tried on a real phone. iOS is built for the simulator only, since a phone build needs an
  Apple developer account. Letters cannot be printed from the phone apps.
- Hyle Sans is not drawn yet, so Inter stands in for it.

## Run it

```
npm test        # the rules
npm run serve   # the web app at http://localhost:8080
```

CI builds the web files, an Android debug APK and an iOS simulator app, and keeps them
with each run.

## Layout

- `web/app/rules/` leave, attendance, travel, letters, access, graph and audit rules.
- `web/app/store.js` the records and every change to them.
- `web/app/screens/` the web and phone screens.
- `web/vendor/hyle/`, `web/fonts/` Hyle and the fonts, with their licences.
