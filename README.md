# Weave Connect

Public-facing prototype for mutual offer/need matching, plus **Harvest**:
when something helps one person, Weave checks who else in the network it can help.

**This is a standalone prototype.**
It is completely separate from Weave Time (`weave-route`) and the Medicare Agency CRM.
Live book / PHI stays in Weave CRM. This page uses synthetic people only.

## Live on phones

**https://jeffkickman.github.io/weave-connect/**

Open that link on any phone. Add to Home Screen:
- iPhone: Share → Add to Home Screen
- Android: menu → Add to Home screen / Install app

## Weave Time staff clock (`staff.html`)

**https://jeffkickman.github.io/weave-connect/staff.html** — add it to the Home Screen as its own app ("Weave Time").

- Clock In/Out, Lunch Start/End, Break Start/End; the button always shows the next allowed punch.
- Lunch is unpaid, breaks are paid (constants `LUNCH_PAID` / `BREAK_PAID` at the top of `staff-core.js`).
- GPS on every punch (stored centrally, not shown to employees); onsite = within 250 m of 1510 E Three Notch St, Andalusia. Offsite or no location requires a note.
- Weeks are Sun–Sat, America/Chicago. Weekly hours and 9+ weeks of history are shown on the phone.
- Invite-only sign in (accounts created by Jeff; temporary password must be changed at first login; Change password / Sign out in the header). No self-registration.
- "Punch as guest" for someone who can't sign in: name + identifying note; the punch is flagged GUEST for Jeff to verify.
- Every punch is auto-sent (with retry) to a private Google Sheet via a Google Apps Script web app (`staff-config.js` holds the endpoint URL). Employees see only Onsite / Offsite / Location unavailable.
- While an employee is on the clock and the app is open, it sends a location update about every 3 minutes (the screen says "While you're clocked in, your location is shared with Jeff."). Employees never see coordinates or addresses.
- **Admin view** (accounts with role `admin`, e.g. Jeff): Live (who is on the clock, where, map), Week (hours + CSV download), Timeline (location history per clock-in session, grouped into stops), Punches (edit / void / add a missed punch, all audited), Employees (add, reset password, deactivate, remove, role). Admins don't clock in for real (v6: Test clock only, all TEST).
- **Drivers** (role `driver`): after Clock In a Start Route form appears (route, vehicle, start mileage, packages, totes, overflow / loose bags that did not fit in a tote, stops). An in-progress view keeps Clock / This week / History reachable; End Route has a read-only Starting numbers panel, Back, and Clear form. Miles and a count check are computed; drafts and unsent routes stay on the phone and retry like punches (`driver-core.js`, `driver.js`). Each route is one row in the private Sheet's `Routes` tab; Atlas posts the start/finish text to Chat. TEST routes are labeled TEST, left out of hours/CSV by default, and never posted.
- **Multiple roles per person** (v5): e.g. driver + contractor. Roles: employee, driver, contractor, office, admin, plus any added on the Employees tab. driver = route screens; admin = admin view only (no clock) plus the Test driver tab; every other role clocks in normally. The Week tab and hours CSV show a Roles column and can filter by role (e.g. contractors separately). Employees tab: `admin-people.js`.
- Admin **Routes** tab (today / week, start + finish numbers, post status, CSV, audited edits) and **Test driver** tab (the driver form; everything saved there is TEST) in `admin-routes.js`.
- **v6 — Undelivered packages** (`undelivered.js`): during / at the end of a route the driver takes a photo of each returned package's label; the phone reads the TBA number (Tesseract.js, loaded from a CDN only the first time; `ocr-core.js` holds the parsing). The driver must tick "I checked this TBA against the label" and pick a reason (12 Amazon-style reasons; Other needs a note). Photos are shrunk to 1280 px JPEG and saved in a private Drive folder; rows go to the `Undelivered` tab for Hub disputes (Atlas, with Jeff's approval). Admin **Undelivered** tab: by day / route, photo link, dispute status (`admin-undelivered.js`).
- **v6 — Post to group**: after a route is finished the driver taps Post to group; Atlas (the only Chat writer) then posts the finish text plus the undelivered TBA + reason list. States: Post to group → Queued, Atlas will post it → Posted. TEST routes: button disabled ("Test route, not posted").
- **v6 — Screenshot auto-fill** (`autofill.js`): on Start / End Route, "Upload screenshot to auto-fill" (several images, gallery or camera). Only confident labeled values go into empty fields; they turn yellow and the driver must tick "I reviewed" before submitting. Raw OCR text is shown. Optional: keep the screenshots with the route (private Drive). Each auto-filled submit is logged to the `OcrLearning` tab (auto-filled vs final values, no photos, no location) for tuning; `weave-admin.py ocr-learning` prints correction rates per field. The parser was written without a real Flex screenshot, so expect tuning.
- **v6 — Admin Test clock**: Admin → Test (clock + driver) → Open Test clock gives Jeff the employee clock; every admin punch is stored with `is_test=TRUE` (never payroll, hours, exports or the Live board). "Clear my test punches" deletes only those rows.
- **Test mode (all staff and drivers)**: a Test mode button puts that person in practice mode (persisted on the phone for the session; a new sign-in starts in real mode). A bright orange banner reads "TEST MODE — nothing here is real." Every punch, route, undelivered package and post is saved with `is_test=TRUE` and is excluded from payroll, week hours, Live, Atlas posting and disputes, same as the admin Test clock. Admins stay always-test. Submit buttons are labeled "Submit TEST …". The server honors an explicit `is_test` flag from a non-admin and will not demote a TEST row to real.
- **Receipts:** every signed-in person (all roles) sees a Receipt button and can log a receipt (personal spend for reimbursement included). They choose how it was paid (company card, my own money, or not sure), pick an assigned company card when they have one, and type or confirm the last 4 (or a 5-digit Amex suffix). Confirmation shows a receipt ID; their own receipts list newest first. Test-mode receipts stay out of accounting lists. Optional on-phone OCR may pre-fill amount, date, and merchant when it is sure — those fields are yellow and need an “I reviewed” tick. The `cardholder` role remains in the catalog but no longer gates the form.
- **Clock-out card reminder:** when someone with an ACTIVE company card assigned to their login email clocks out, the app asks “Did you use a company card today?”. “Yes, log a receipt” opens Log a receipt with payment type set to company card (and the card preselected when they have exactly one); “No” dismisses. Everyone else sees nothing new. Test-mode receipts stay TEST.
- **Managers (server v11):** accounts with the `manager` role (kept alongside their other roles, e.g. employee + driver + manager) see a **Team hours** tab: everyone's weekly hours (Sun–Sat, Central) and package totals from routes that week, plus a CSV download. TEST shifts and TEST routes are left out. Managers cannot edit users, cards, punches, or notices, and they do not get admin keys. Admins can open the same tab from the employee clock (when not on the admin dashboard).
- **Notices (server v10):** Jeff can post a plain-text notice to one person (`weave-admin.py notice-post --email … --title … --body …`; list with `notices`, withdraw with `notice-clear --id …`). It shows when they open the app and stays until they tap “Got it”, which dismisses it on the server. Text is escaped — no HTML.
- **Undelivered reasons** include "Oversize / overweight (over 50 lb or over size limit)" with Amazon last-mile oversize / special-handling help text (50 lb; 59 × 33 × 33 in or length + girth 130 in; TVs/monitors 40 in+).
- **v7 — Suggest an idea** (`suggestions.js`, `admin-suggest.js`): every signed-in person (employee, driver, contractor, office, admin) has a "Suggest an idea" button in the top bar. Pick a category (Clock, Driver/route, Photos & auto-fill, Hours/history, Other), write up to 1000 characters, optionally attach a screenshot (shrunk on the phone, private Drive folder "Weave Time Suggestions"). "Thanks, sent to Jeff" confirms it; "My past ideas" shows each one's status (new / reviewing / planned / done / declined). Name and email come from the sign-in, not the form; max 10 per person per day. Admin **Suggestions** tab: filter by status / category, set status and an internal note (staff never see the note). Before the server update the draft stays on the phone and the form says "Server update needed".
- Every password field has a Show/Hide toggle (`staff-pw.js`).
- **v18 — Clock confidence + My week** (`my-week-core.js` logic, `my-week.js` screens):
  - Clock tab shows "Clocked in since 1:37 PM · 3h 12m paid so far" (or the last shift when off the clock) and a pill: "✓ Saved to the office" or "⟳ Saved on this phone — sends by itself when you have signal".
  - A shift open 14 h or longer shows "Did you forget to clock out?": the person types when they actually stopped (Central). The clock-out is saved at the real current time with a note ("Forgot to clock out. I actually stopped about …"); Jeff or Marcia correct the hours. Nothing is auto-closed or back-dated. "I'm still working" hides it for 4 h. Tapping Clock Out on a 14 h+ shift asks first.
  - Drivers who tap Clock Out with a route that has no end-of-route count get "Enter your end-of-route count first?" (Enter delivered / returned now / Clock out anyway).
  - **My week** tab (was "This week"): total hours, 7-day bar strip, each shift (saved / on phone / corrected / open / long), drivers' own routes with start and delivered counts, and a "Check before payday" list (open or 14 h+ shifts, punches still on the phone, routes with no end-of-route count, route cards with no clock-in that day, clock-in days with no route card). Punch details stay underneath.
  - Header: Receipt stays visible; Suggest an idea, Test mode, Change password and Sign out moved into "More ▾".
  - Phones not using the Home Screen app get a one-time "Add to Home Screen" tip.
  - Fixed: the orange "TEST MODE — nothing here is real" bar showed for everyone in real mode (CSS overrode `hidden`). A global `[hidden]{display:none!important}` rule fixes it.
  - Server v12 (optional): `route_today` accepts `week_start` so My week lists routes entered on another phone. Older servers ignore it and My week uses this phone's routes plus today's.
  - Tests: `node tools/test-my-week-core.js`; headless UI test in weave-infra `tests/headless-my-week.js`.
- **v19 — Self sign-up** (`signup.js`, server v13): the sign-in card gets **New here? Set up your account**, shown only when the server supports it (older servers answer "Unknown action." and the button stays hidden). Steps: email (must be on the server's sign-up list, built from our Google Chat spaces, with no account yet) → 6-digit code emailed to that address → name, cell, Driver / Office / Agent, own password → signed in. One account per email, per phone number and per name. The finish screen says: "Want the AI phone assistant too? Call 334-892-3848 and tell it who you are." A one-tap link from the phone assistant (`staff.html?setup=…&e=…`) opens the last step with name/phone/role filled in; the token is removed from the address bar. No passwords are ever emailed.
- **v22 — Easier joining** (`signup.js`, `staff.html`): the "First time? Set up your account" button now sits at the top of the sign-in card (still hidden on servers without sign-up). One password box (with Show) instead of two. The code box accepts a pasted code with spaces. Every step shows "Stuck? Reply in our Google Chat, or call 334-892-3848". Server/Google errors are shown in plain words (e.g. if the code email can't be sent: "We couldn't email your code right now…"). Someone who already has an account is sent back to Sign in with their email filled in. Tests: `tests/headless-signup.js` (9 checks).
- **v23 — Still clocked in, battery-friendly pings** (`day-flow.js`, `staff-ping.js`, `staff-sw.js`): a clear banner while you are on the clock (“You're still clocked in since 8:02 AM”) with a one-tap Clock out button (still runs the usual GPS / offsite-note flow). The “Still working? Tap to clock out.” reminder opens `#clock-out` and jumps to that button. Routine pings use low-accuracy / cached location, pause when the page is hidden, stop when you clock out, run every 3 minutes while moving, and back off to 10 minutes when you have not moved (~80 m). Punches still use high-accuracy GPS. The stale-session flag and reminder push live on the server and wait for Jeff's Apps Script permission approval; they never auto clock anyone out.
- **v24 — Hour corrections and overtime OK** (`work-rules.js`, `hour-fixes.js`): a one-time acknowledgment, “Request OK to work past 8 hours,” and missed-punch corrections approved by Jeff, Marcia Prestwood, or Beverly Prestwood. Pending requests never touch payable hours. (Earlier v24 draft rules that ended a shift from the server were withdrawn before the server went live.)
- **v25 — Paid time, pending over-hours, W-2 vs contractor** (`work-rules.js`, `hour-fixes.js`, `admin-people.js`, `admin-core.js`): the acknowledgment was rewritten (everyone is re-prompted) to say that people are paid for all time they actually work, they should clock in and out accurately, they are welcome to a 15-minute break every two hours (and more if needed) by tapping Break, and working past 8 hours needs manager OK. If someone forgets to clock out or goes past their hours, they explain the work and include proof; those over hours stay **pending** in the weekly payroll CSV until Jeff, Marcia, or Beverly confirms the hours were actually worked and notes that they spoke with the employee about accurate clocking. The server never clocks anyone out. These rules apply to W-2 employees only (per-person pay type, default Employee; contractors are listed separately and are not managed this way). Staged on the Apps Script until Jeff redeploys.
- Icons are generated at deploy time by `tools/make-icons.py`. Logic tests: `node tools/test-staff-core.js`, `node tools/test-admin.js`, `node tools/test-driver-core.js`, `node tools/test-ocr-core.js`, `node tools/test-my-week-core.js`.

## What it does
- Weave a resource in (program, class, company, need)
- Harvest scans members, agents, and companies
- Member threads go to the **agent of record** — Harvest never calls the member
- Agent and company threads go to that person
- Fit / Maybe / Out scores from structured eligibility

## Lock
See [`docs/WEAVE-CONNECT-HARVEST.md`](docs/WEAVE-CONNECT-HARVEST.md).
Saying: **Weave it once. Use it twice.**
Motto stays: **Woven in. Nothing slips.**

The Loom is still Jeff’s Ask Weave feed. Harvest writes `type=harvest` rows there later. It is not a second Loom.

## v20 (Nov 29, 2026) — day flow, check-ins, team map
- **Plain words:** "End Route" is now **"End of route: delivered / returned"** — the form a driver fills in at the end of the day with how many packages were delivered and how many came back. (Old name in older notes: "finish card".)
- **Start my day** (`day-flow.js`): drivers off the clock get one big button that clocks in and opens the Start Route form already filled with their last route and van (Hub route if no history). "Just clock in (no route today)" is right under it.
- **Reminders in the app:** break past 15 minutes (with a flash and a phone notification if allowed), 4 hours with no lunch, 8+ hours on the clock.
- **Server v14 features are switched on only when the server says so** (`my_totals` → `features`). On the older server everything below stays hidden and hours math is unchanged.
  - Break cap: the first 15 minutes of each break are paid, the rest is unpaid (breaks starting on/after 2026-11-29), shown as "unpaid" minutes.
  - "Are your running totals right?" (`attest.js`): after clock-out (daily), at Saturday clock-out / Saturday evening (weekly), and on Sunday for last week. Yes / Something's off (note required) / Not now. Queued offline.
  - Arrival note: when location permission is already granted and the phone is at the office (or a place in `PLACES_JSON`), "Arrived at Office 7:52 AM" is recorded — not a clock-in.
  - Team map (`team-map.js`, managers + admins; also a tab in the admin console): at the office / out delivering / idle-away, open flags with OK / Problem. No pin for anyone at home. Locations only come while the app is open.
  - Team hours: Confirmed column, Hub package count, unpaid break minutes and flag count; extra CSV columns.
  - Phone reminders (web push): offered only in the home-screen app when the server has a VAPID public key; the service worker shows them.
- Fix: Team hours now loads on the first tap of the tab.
- **v21 — Modes** (`modes.js`, `agent-lookup.js`): Driver, Agent, Employee and (later) Member modes. Each mode shows only its own screens: Driver = Start my day, route and returned-package cards; Agent = clock (event hours) plus a **Members** tab; Employee = plain clock, plus Team hours / Team map for managers; Member = a "My plan" card only (stub, no member accounts yet). People with more than one mode get a small switcher at the top; one-mode people never see it. `contractor` and `cardholder` are not modes. Default = Driver for drivers, so the drivers' flow is unchanged; the choice is remembered per person on that phone. If a route is still open in another mode, a hint says to switch back to Driver. Admin console unchanged. The server still checks real roles.
  - **Members tab** (Agent mode only, and only when the server reports `member_lookup` — server v15 with the book connected): first name + last name + date of birth + a reason. The agent of record sees everything on file; any other agent sees name, date of birth, the plan/agent history and the current agent of record. Results are never stored on the phone and clear after 10 minutes. Every lookup is logged on the server.
  - **Wide screens** (desktop, Chromebook, Mac, iPad landscape, 900 px+): wider page, clock cards in two columns. Phones are unchanged.
  - Tests: `tests/headless-v21.js` (weave-infra), plus the v20 and My week headless suites.

## v31 (Dec 7, 2026) — Member search (needs server build 15.4)

- Agent mode gets a **Members** tab, and Jeff's admin console gets a **Members** tab, only when the server says member search is on. On older servers nothing changes and no member calls are made.
- One search box: type a name, part of a name, phone, birthday or part of an address. Results show just enough to tell people apart and the agent of record (a name, a writing number only when no name is known, or "No AOR on file").
- Opening a person shows phone, address, birthday, plans and agents by plan type, and activity (who looked them up, notes). Activity never means ownership.
- No match: **Save as new prospect** sends the entry to the server's queue. Never type an SSN or Medicare number.
- Member data is never in this repo or stored on the phone; it stays on the server and the screen clears after 10 minutes.

## v27 (Dec 6, 2026) — Payroll check (needs server build 15.3)
- New **Payroll** tab, shown only to people with the `payroll_verifier` flag (managers do not get it). The server checks the flag on every payroll request.
- `payroll-gate.js` is the only always-loaded piece: it makes no request and loads `payroll-verify.js` only when the tab is opened, so clock-in is unchanged.
- The week is laid out day by day (Sun–Sat). Each person's hours, packages and route are separate items, each marked ✓ Verified or ✎ Corrected (with an optional note); one weekly pay line per person (pay type, rate and its parts, adjustments, HOLD / rate-needed reason). HOLD / rate-needed pay lines are shown first and need a note to verify.
- "Payroll complete, I attest this is accurate" stays off until every item is marked; it locks the week with the checker's name and the Central time.
- No pay data lives in this repo or on GitHub Pages: the screen reads it from the private Weave Time sheet after sign-in.
