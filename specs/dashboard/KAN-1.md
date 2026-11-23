# KAN-1 — Test plan: View speciality tiles on the Scheduler Dashboard

**Feature folder:** dashboard
**Playwright project:** Chrome - Dashboard (qa)
**Roles:** scheduler (S1–S8, X1–X6); admin (S9, X7, as the non-Scheduler role, still unconfirmed)
**Instances:** all (read-only suite: it creates, edits and deletes nothing; `dashboard` is `changesData: false`)
**Instances explored:** qa (2026-11-16, headed, seeds `tests/seed-auth.spec.ts` with `Seed (SCHEDULER)` and `Seed (ADMIN)`)

## Conventions (I1–I7)

- I1: specs import `{ test, expect }` from `@fixtures` and use fixture-injected page objects only. No raw `page` selectors in specs.
- I2: new page objects under `pages/dashboard/`, extending `BasePage`. Tier 1 (qa is the only instance). Register them in `pages/dashboard/index.ts` and wire them in `fixtures/page.fixtures.ts`. Proposed objects:
  - `DashboardPage`: the Scheduler Dashboard. Holds the tile list, the tile parts, the site-picker dialog and the priority control.
  - `OperationListsPage`, `WaitingListPage`, `SpecialitySurgeonsPage`: landing checks only (heading, breadcrumb, URL). The generator decides where they go. `operation-lists` already exists as a feature folder, so `OperationListsPage` may belong in `pages/operation-lists/` (see Open questions). Waiting List and Surgeons have no feature folder yet, and their page objects can stay under `pages/dashboard/` for now.
- I3: `data/shared/dashboard.data.ts` holds the routes below (each is used by a page object `path` and by URL assertions in 2+ specs). No runtime values go in it.
  - `dashboardPath: '/Scheduler/Healthboards'`. The signed-in Scheduler home (`appData.homePath` = `/`) redirects here.
  - `operationListsPath: '/Speciality/SpecialityWideCalendar'`. The query has `specialityId=<id>` and, when the speciality has several sites, `hospitalId=<id>`.
  - `waitingListPath: '/Scheduler/Patients/List'`. The query has `specialityId=<id>`.
  - `surgeonsPath: '/Scheduler/Speciality'`. The query has `specialityId=<id>`.
  - Build the URL-matching regexes from these values in the data file or page object, never in specs.
- I4: no route literal or URL regex in `tests/dashboard/**`. Every URL check reads from `dashboard.data.ts`.
- I5: no speciality names, counts, worth values, site names or ids in specs. Read them from the tile at runtime (`.first()` / filter), then assert format, membership or equality with what was read.
- I6: roles are named only (`scheduler`, `admin`). Sessions come from the seed/setup projects. No credentials anywhere.
- I7: run `npx eslint "tests/dashboard/**/*.spec.ts"` and `npx tsc --noEmit` clean before and after writing. `codeReview: "pending"`.

## Surface explored

**Scheduler Dashboard** (`dashboardPath`, title `Healthboard Dashboard - Infix` after hydration; the title is `Infix Dashboard - Infix` while it loads). The server renders the page and React hydrates it afterwards. Tiles are not in the DOM right after a back-navigation, so wait for the first tile before reading anything.

| Element | Live-confirmed locator (scoped to the tile where relevant) | Notes |
| --- | --- | --- |
| Page heading | `getByRole('heading', { name: 'Speciality', level: 2 })` | Above the tiles |
| Priority control | `getByRole('button', { name: 'Select priority' })` (text `All`) | Opens a popover of priority groups (level-6 headings: `All` plus groups). Not in any AC. |
| Tile (container) | CSS `.traffic-light-tile` | No ARIA role or test id on tiles (no `data-testid` anywhere on the page). 17 tiles on qa today. |
| Tile title | `tile.locator('.tile-heading span')` (text); the heading is `tile.getByRole('heading', { level: 2 })` | The heading's accessible content includes the img alt `speciality icon`. Read the name from the `span`. |
| Patient count value | `tile.locator('.patient-count-wrapper > div').first().locator('b')` | Whole number with thousands separators (e.g. `1,234` format). |
| Patient count label | text `patients` inside `.patients-count` | The UI word is **patients**, not "Patient Count". |
| Session worth value | `tile.locator('.patients-count b')` | Whole number with thousands separators, shown after `patients/`. |
| Session worth label | text `session worth` (value 0 or 1) / `sessions worth` (more than 1) | Assert with `/sessions? worth/`. |
| Priority badge | `.priority-wrapper .all-text` (text = selected priority, `All`) | |
| Wait-band counts | `.traffic-lights-wrapper .traffic-light` (`.score-range`, `.score`): five bands `≤12`, `13-52`, `53-78`, `79-104`, `>104` | Not in any AC. |
| Operation lists | `tile.getByRole('button', { name: 'Operation lists' })` | A **button**, not a link. See the behaviour below. |
| Waiting list | `tile.getByRole('link', { name: 'Waiting list' })` | `href` = `waitingListPath?specialityId=<id>` |
| Surgeons | `tile.getByRole('link', { name: 'Surgeons' })` | `href` = `surgeonsPath?specialityId=<id>` |
| Site picker dialog | `getByRole('dialog', { name: /^Choose which .+ site:$/ })`; its site links are `dialog.getByRole('link')`, and Close is `dialog.getByRole('button', { name: 'Close' })` | Opens when the speciality has more than one site |

The tile's `specialityId` is readable from the Waiting list or Surgeons `href`. Use it as the tile's identity, because titles can repeat (see Per-instance observations).

**Operation lists behaviour:**
- With more than one site, a dialog `Choose which <Speciality> site:` lists the sites. Each site link goes to `operationListsPath?hospitalId=<h>&specialityId=<id>`. The landing h1 is `<Speciality> (<Site>) Operation lists`, and the breadcrumb has `> <Speciality>` and `> <Speciality> (<Site>) Operation lists`.
- With one site, the button navigates straight to `operationListsPath?specialityId=<id>`. The h1 is `<Speciality> Operation lists`, and the breadcrumb has `> <Speciality>`.
- Close shuts the dialog and leaves the user on the Dashboard.
- Not explored: a speciality with no site (see Open questions). The browser session dropped before this case could be tried.

**Waiting List** (`waitingListPath?specialityId=<id>`, title `Your waiting list - Infix`):
- h1 `<Speciality> waiting list`, breadcrumb `Home` + `> <Speciality> Waiting List`.
- A left navigation `navigation "Left Navigation"` links every speciality.
- A patient table (`Priority`, `Name/CHI`, `Age`, `OPCS-4/Operation`, `Op Time`, `Weeks`, `IP/DSU`, `T/PR`, `Anae.`, `Hospital`, `POA`, `Notes`, `Edit`), plus a `Show pending patients` checkbox and a `Generate list` section.

**Surgeons** (`surgeonsPath?specialityId=<id>`, title `<Speciality> - Infix`):
- h1 `<Speciality>` with img `Speciality icon`, breadcrumb `Home` + `> <Speciality>`, the speciality's wait-band counts, and a `Select priority` control.
- Then one tile per surgeon (h2 with img `surgeon icon`) plus a `Pooled Patients` tile (img `Pooled patients`). Each tile has patients/session-worth values and `Operation lists` / `Waiting list` links.
- The screen does not show which speciality each surgeon belongs to.

**Admin on the Scheduler Dashboard** (AC9): admin signs in to `/Admin/Dashboard`. Deep-linking to `dashboardPath` stays on that URL and shows no tiles. Instead it shows an inline alert `Unable to load the dashboard.` and a toast alert `Server Error`, `An internal server error occurred. Please try again later.`, caused by a 500 on the dashboard data request. There was no redirect and no access-denied message.

Console on every Dashboard load (scheduler and admin): minified React error #418 (hydration mismatch). It does not block rendering.

## Scenarios

All scenarios are shared (Tier 1, qa). Each starts fresh at `dashboardPath` with the named role's session. They create nothing and change nothing.

### S1. Scheduler opens the Dashboard and sees speciality tiles
**Covers:** KAN-1-AC1
**Priority:** must
**Spec:** `tests/dashboard/dashboard-access.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:** 1. Open the Dashboard (`dashboardPage.navigate()`, wait for the first tile). 2. Check the URL. 3. Check the page heading and the tiles. 4. Check that no error alert is shown.
**Expected:** The URL matches `dashboardPath` (from `dashboard.data.ts`). The `Speciality` heading is visible. At least one `.traffic-light-tile` is visible. No `alert` role element with `Unable to load the dashboard.` or `Server Error` is visible.

### S2. Each tile is titled with a unique, non-empty speciality name
**Covers:** KAN-1-AC2
**Priority:** must
**Spec:** `tests/dashboard/speciality-tiles.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:** 1. Open the Dashboard and wait for the tiles. 2. Read every tile's title text and its `specialityId` (from the Waiting list `href`). 3. Compare.
**Expected:** Every title is non-empty after trimming. Titles are unique: the count of distinct titles equals the tile count. `specialityId`s are unique too, so there is one tile per speciality. If two titles match, the failure message lists the duplicated title and both ids.
**Note:** On qa this currently fails on titles (see Per-instance observations). The explorer judges whether that is a defect or a data problem. Do not soften the assertion.

### S3. Each tile shows a patient count as a non-negative whole number
**Covers:** KAN-1-AC3
**Priority:** must
**Spec:** `tests/dashboard/tile-patient-count.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:** 1. Open the Dashboard. 2. For every tile, read the patient count value and its label.
**Expected:** Each tile has a `patients` label. Each value matches `^\d{1,3}(,\d{3})*$`, so with separators removed it is a whole number of 0 or more.

### S4. Each tile shows a session worth as a number
**Covers:** KAN-1-AC4
**Priority:** must
**Spec:** `tests/dashboard/tile-session-worth.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:** 1. Open the Dashboard. 2. For every tile, read the session worth value and its label.
**Expected:** Each tile has a label matching `/sessions? worth/`. Each value matches `^\d{1,3}(,\d{3})*(\.\d+)?$`. The ticket does not state the format; whole numbers are what was seen live.

### S5. Operation lists opens the Operation Lists screen for the tile's speciality
**Covers:** KAN-1-AC5
**Priority:** must
**Spec:** `tests/dashboard/tile-operation-lists.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:**
1. Open the Dashboard and take the first tile that has a patient count above 0.
2. Read its title and `specialityId`.
3. Click its `Operation lists` button.
4. If the site dialog appears, check that its name contains the tile title, read the first site link's name, and click it. Otherwise wait for navigation.
5. Check the landing screen.

**Expected:**
- The URL matches `operationListsPath` (from `dashboard.data.ts`) and its `specialityId` query value equals the tile's id.
- The h1 starts with the tile title and ends with `Operation lists`. When a site was picked, it contains `(<site name>)`.
- The breadcrumb contains `> <tile title>`.

### S6. Waiting list opens the Waiting List filtered to the tile's speciality
**Covers:** KAN-1-AC6
**Priority:** must
**Spec:** `tests/dashboard/tile-waiting-list.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:** 1. Open the Dashboard and take the first tile with a patient count above 0. 2. Read its title and `specialityId`. 3. Click `Waiting list`. 4. Check the landing screen.
**Expected:** The URL matches `waitingListPath` with `specialityId` equal to the tile's id. The h1 equals `<tile title> waiting list`, case-insensitive on "waiting list". The breadcrumb contains `<tile title> Waiting List`. The patient table is visible.

### S7. Surgeons opens the Surgeons screen for the tile's speciality
**Covers:** KAN-1-AC7
**Priority:** must
**Spec:** `tests/dashboard/tile-surgeons.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:** 1. Open the Dashboard and take the first tile with a patient count above 0. 2. Read its title and `specialityId`. 3. Click `Surgeons`. 4. Check the landing screen.
**Expected:** The URL matches `surgeonsPath` with `specialityId` equal to the tile's id. The level-1 heading equals the tile title. The breadcrumb contains `> <tile title>`. At least one surgeon or `Pooled Patients` tile is visible.
**Partial:** The "lists only surgeons for the tile's speciality" part cannot be checked from this UI, which shows no speciality per surgeon. See M1.

### S8. A speciality with no patients shows 0 and 0 with no error
**Covers:** KAN-1-AC8
**Priority:** should
**Spec:** `tests/dashboard/tile-empty-state.spec.ts`
**Role / project:** scheduler / Chrome - Dashboard (qa)
**Steps:** 1. Open the Dashboard. 2. Find the first tile whose patient count value is `0`. If there is none, `test.skip()` with "no zero-patient speciality on this instance; tests never create specialities". 3. Read that tile's session worth.
**Expected:** The patient count is `0` and the session worth is `0` (label `session worth`). No `alert` role element is visible on the page. The tile still shows its title and its three action controls.

### S9. A non-Scheduler user cannot use the Scheduler Dashboard
**Covers:** KAN-1-AC9
**Priority:** must
**Spec:** `tests/dashboard/dashboard-access-restriction.spec.ts`
**Role / project:** admin / Chrome - Dashboard (qa). The spec selects the admin session through the role fixture/option; the generator confirms how `role` is set per test.
**Steps:** 1. With the admin session, open `dashboardPath` directly. 2. Wait for the page to settle: the URL changes, OR an alert appears, OR tiles appear.
**Expected:** No `.traffic-light-tile` is visible. Then at least one of these holds:
- (a) the URL no longer matches `dashboardPath` (role-appropriate screen), or
- (b) an access-denied state is shown. Use the regex `/access denied|not authori[sz]ed|forbidden|permission/i`; the copy is unconfirmed, see Open questions.

A generic `Server Error` / `Unable to load the dashboard.` does **not** count as access-denied for this assertion.
**Note:** On qa today, admin stays on `dashboardPath` and gets a 500 `Server Error`, so this scenario is expected to fail. The explorer judges this as a product defect or a spec conflict.

## Suggested coverage (outside the ACs)

### X1. Site picker dialog can be closed without navigating
**Risk:** A user who picks the wrong tile is trapped, or the dialog navigates anyway.
**Priority:** could
**Spec:** `tests/dashboard/site-picker-close.spec.ts`
**Steps:** 1. Open the Dashboard. 2. Find a tile whose `Operation lists` opens the site dialog (click tiles in turn, close each one that navigates by going back). If none opens a dialog, skip with a reason. 3. Click `Close`.
**Expected:** The dialog is hidden, the URL still matches `dashboardPath`, and the tiles are still visible.

### X2. Site dialog lists only that speciality's sites
**Risk:** The wrong speciality's calendar opens from the dialog.
**Priority:** could
**Spec:** `tests/dashboard/site-picker-links.spec.ts`
**Steps:** 1. Open a tile's site dialog, as in X1. 2. Read every site link's `href`.
**Expected:** Every link matches `operationListsPath` with `specialityId` equal to the tile's id and a `hospitalId` present.

### X3. Dashboard survives reload and back navigation
**Risk:** The tiles do not render after the server-render/hydrate cycle on back-navigation (tiles are briefly absent on qa).
**Priority:** could
**Spec:** `tests/dashboard/dashboard-reload-back.spec.ts`
**Steps:** 1. Open the Dashboard and count the tiles. 2. Reload and count again. 3. Click a tile's `Waiting list`, go back, and count again.
**Expected:** Each time the tiles become visible and the count equals the first count.

### X4. Signed-in home lands on the Scheduler Dashboard
**Risk:** Scheduler users are not routed to their dashboard after sign-in or from the logo.
**Priority:** could
**Spec:** `tests/dashboard/home-redirect.spec.ts`
**Steps:** 1. Open `appData.homePath`. 2. Click the logo link (`navigation` → first `link`, href `/`).
**Expected:** After both, the URL matches `dashboardPath` and the tiles are visible.

### X5. Dashboard and Surgeons screen agree on the speciality's wait bands
**Risk:** The tile shows figures that differ from the drill-down screen.
**Priority:** could
**Spec:** `tests/dashboard/tile-surgeons-consistency.spec.ts`
**Steps:** 1. On the first tile with a patient count above 0, read its five wait-band `.score` values. 2. Click `Surgeons`. 3. Read the five wait-band values under the h1.
**Expected:** The five values are equal, in order.

### X6. Invalid speciality id on a tile target screen
**Risk:** A tampered or stale link shows an unhandled error or another speciality's data.
**Priority:** could
**Spec:** `tests/dashboard/invalid-speciality-link.spec.ts`
**Steps:** 1. Build `waitingListPath` and `surgeonsPath` with a `specialityId` taken as (max tile id + 100000), discovered at runtime. 2. Open each one.
**Expected:** No other speciality's name appears in the h1 and no unhandled error page appears. The expected behaviour is undefined (see Open questions). Today the Waiting List redirects somewhere and Surgeons returns 200.

### X7. Admin cannot open tile target screens by deep link
**Risk:** Permission leak: the Dashboard is restricted but its drill-downs are not.
**Priority:** could
**Spec:** `tests/dashboard/target-screens-access-restriction.spec.ts`
**Role / project:** admin / Chrome - Dashboard (qa)
**Steps:** 1. Discover a `specialityId` at runtime from a tile's Waiting list `href` in a scheduler session (a second browser context from the auth fixture). If the fixture cannot give two roles in one test, `test.skip()` with that reason. 2. Open `surgeonsPath?specialityId=<id>` and `waitingListPath?specialityId=<id>` as admin.
**Expected:** Each screen is denied or redirected, the same as S9. Today admin can open the Surgeons screen shell (h1 with the speciality name, a `Pooled Patients` tile) and its data request returns 500.

## Manual only

### M1 — Surgeons screen lists only surgeons of the tile's speciality
**Covers:** KAN-1-AC7
**Why manual:** The UI shows no speciality per surgeon, and the oracle (surgeon-to-speciality assignments) lives in admin data that tests must not read through or change. Automating it needs a source of truth that is not identified.
**Steps:** 1. As scheduler, open a speciality's Surgeons screen from its tile. 2. Compare the surgeon tiles with the speciality's surgeon assignments in the admin/reference data.
**Expected:** Every surgeon shown belongs to that speciality. `Pooled Patients` is a speciality-level bucket, not a surgeon.

### M2 — "One tile per active speciality" against the source of truth
**Covers:** KAN-1-AC2
**Why manual:** "Active speciality" is not defined, and no UI or data file gives the active set. S2 checks uniqueness and non-empty titles only.
**Steps:** 1. Get the list of active specialities for the healthboard from admin/reference data. 2. Compare it with the Dashboard tile titles and ids.
**Expected:** The sets are equal: no missing or extra tiles.

## Per-instance observations

### qa
- **Tier:** 1, one shared spec per scenario. qa is the only instance.
- **Dashboard route:** `/Scheduler/Healthboards`. The signed-in scheduler home `/` lands here. Admin home is `/Admin/Dashboard`.
- **Readiness:** wait for `.traffic-light-tile` to be visible. On back-navigation the first snapshot can be empty while the page hydrates.
- **Tiles today:** 17. Several have patient count 0 and session worth 0, so S8 will not skip on qa today.
- **Duplicate titles:** two tiles share the title `General Surgery` with different `specialityId`s. S2 (AC2 "titles are unique") will fail on qa. Other titles have special characters and accents, and some look like test data. The spec must compare titles as trimmed exact strings.
- **AC9 behaviour:** admin on `dashboardPath` stays on that URL and gets `Unable to load the dashboard.` plus a `Server Error` toast (500 from the dashboard data request). There is no redirect and no access-denied message. S9 will fail.
- **Operation lists:** the button opens a site dialog for multi-site specialities and navigates directly for single-site ones. The page object needs one `openOperationLists(tile)` that handles both.
- **Console:** React hydration error #418 on every Dashboard load. Do not fail tests on console errors in this suite unless a scenario says so.
- **No test ids** anywhere. The tile structure relies on CSS classes (`.traffic-light-tile`, `.tile-heading`, `.patient-count-wrapper`, `.patients-count`, `.op-lists-btn-wrap`, `.wait-list-btn-wrap`, `.surg-lists-btn-wrap`). Keep these in the page object only.
- **Priority control:** not exercised. Choosing a group may save a user preference on the protected scheduler account, so it was left at `All`.
- **No overrides or per-instance data** are needed.

## Open questions

1. **AC9 outcome (non-blocking for planning):** on qa, admin gets a 500 `Server Error` on the Scheduler Dashboard, not a redirect or an access-denied message. Is that an acceptable "denied" state? S9 says no. If yes, what copy should the test accept?
2. **AC9 role:** is `admin` the right non-Scheduler role, or should another role (none in config) be used?
3. **AC2 uniqueness vs data:** qa has two specialities titled `General Surgery`. Is that a product defect (should the names be unique or disambiguated?) or invalid seeded data? Should S2 assert uniqueness by title (as written) or by speciality id?
4. **Labels:** the ticket says "Patient Count" / "Session Worth", but the UI shows `patients` / `session(s) worth`. The tests assert the UI wording. Confirm the UI wording is accepted.
5. **Session Worth format:** whole numbers with thousands separators were seen. Can decimals or units appear?
6. **Operation lists for a speciality with no site:** not explored (the MCP session dropped). Some zero-patient specialities have no site in the Operation Lists left navigation. Should the button be disabled, show an empty dialog, or navigate?
7. **Feature folders:** Operation Lists screens fit `operation-lists` (exists, `changesData: true`, qa only). Waiting List (`/Scheduler/Patients/List`) and Surgeons (`/Scheduler/Speciality`) have no feature folder. Should they get `waiting-list` and `surgeons` folders now, or should their landing-check page objects stay under `pages/dashboard/`?
8. **Tile patient count vs Waiting List rows:** for one speciality the tile showed a small count, but the Waiting List table had many more data rows (default view, `Show pending patients` off). It is unclear what the tile counts. This is not in an AC and no X asserts it; it is a candidate for the explorer to look at.
9. **Invalid `specialityId` (X6):** what is the expected behaviour?
