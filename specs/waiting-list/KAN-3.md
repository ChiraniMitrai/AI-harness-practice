# KAN-3 — View the waiting list for a speciality: test plan

**Feature folder:** `waiting-list`
**Playwright project:** `Chrome - Waiting List (qa)` (not generated yet: the generator must add `{ "folder": "waiting-list", "instances": ["all"], "changesData": false }` to `qa-harness.config.json` → `features`)
**Roles:** scheduler
**Instances:** no restriction. The suite is read-only and creates, edits and deletes nothing.
**Instances explored:** qa (headed, `Seed (SCHEDULER)`, 2026-11-25)
**Blocking questions:** none open. Q1, Q2 and Q3 were answered in `.qa-runs/KAN-3/_inbox/answers.json` and are applied below (see "Resolved questions"). AC8's empty-state wording is still undecided and is kept as the non-blocking question Q-h.

## Conventions (I1–I7)

- **I1** Specs import `{ test, expect }` from `@fixtures` and use only fixture-injected page objects (`dashboardPage`, new `waitingListPage`). No raw `page` selectors in specs.
- **I2** Reuse `pages/dashboard/DashboardPage.ts`. Extend it with a tile-level "Waiting list" link accessor and a tile name accessor. Add `pages/waiting-list/WaitingListPage.ts` (Tier 1, extends `BasePage`), register it in `pages/waiting-list/index.ts` and wire it in `fixtures/page.fixtures.ts`. qa is the only instance, so there are no overrides.
- **I3** New `data/shared/waiting-list.data.ts` holds:
  - `path: '/Scheduler/Patients/List'` (the page object's `readonly path`)
  - `specialityParam: 'specialityId'`
  - `urlPattern` matching `/Scheduler/Patients/List?specialityId=<digits>`
  - `resultsEndpoint` matching `/Scheduler/Patients/GetResultsPaginated`
  - `emptyStateMessage: 'No patients on the waiting list'` (AC8 wording; may change per Q-h)

  The dashboard route comes from `dashboardData.path`.
- **I4** No route literal or URL regex in `tests/waiting-list/**`. URL checks read `waitingListData.urlPattern` / `waitingListData.path` and `dashboardData.path`.
- **I5** Never hardcode speciality names, speciality ids, patient names, CHI numbers, counts or column cell values. Discover them at runtime from the dashboard tiles (tile heading text and the "Waiting list" link `href`) and from the first table row. Data-dependent states (empty speciality, speciality with or without Equip.) are detected at runtime, and the test calls `test.skip()` with a reason when the state is missing. The column header labels in S3 are AC-defined product text, not runtime data.
- **I6** Credentials appear only as the role name `scheduler`, through the stored session of `setup-qa-scheduler`.
- **I7** The generator runs `npx eslint "tests/waiting-list/**/*.spec.ts"` and `npx tsc --noEmit` before and after writing. `codeReview: "pending"`.
- **Side effects:** never click **"Remove from pooled list"** in the row Edit menu, because it changes shared data. Never tick POA checkboxes. Never save anything in a dialog. The only Edit-menu item a test may open is "Review Edits", which is read-only, and the test closes it.

## Surface explored

Live on qa as scheduler. The locators below are as observed. The generator confirms them with `generator_setup_page`.

**Scheduler Dashboard** (`dashboardData.path`)
- Tiles: `.traffic-light-tile` (already in `DashboardPage.tiles`).
- Tile name: the level-2 heading inside the tile. It has **no accessible name** (only the icon img "speciality icon" plus a text node), so read it with `tile.getByRole('heading', { level: 2 }).innerText()`.
- Tile actions:
  - `tile.getByRole('button', { name: 'Operation lists' })`
  - `tile.getByRole('link', { name: 'Waiting list' })`, href `/Scheduler/Patients/List?specialityId=<id>`. This is a **link**, not a button.
  - `tile.getByRole('link', { name: 'Surgeons' })`
- Tile patient count: a "`<n>` patients/`<m>` sessions worth" block, with no role or name.
- Data seen:
  - Specialities with patients and specialities whose tile shows 0 patients both exist.
  - Two tiles share the same visible name with different ids.
  - Names contain non-ASCII characters and punctuation.

**Waiting List page** (`/Scheduler/Patients/List?specialityId=<id>`, document title "Your waiting list - Infix")
- H1: `getByRole('heading', { level: 1 })`, text `<Speciality> waiting list`. "waiting list" is lower-case, so match case-insensitively.
- Breadcrumb: `getByRole('navigation', { name: 'breadcrumb' })` with link `Home` (href = dashboard route) followed by the text `> <Speciality> Waiting List`.
- Left nav: `getByRole('navigation', { name: 'Left Navigation' })` has one link per speciality. Each link is named after the speciality and points to `/Scheduler/Patients/List?specialityId=<id>`.
- "Generate list" panel (level-2 heading):
  - checkbox "Show pending patients" (off by default)
  - "Patient details" dropdown with checkboxes for extra details: Procedure notes, Infix notes, Patient address, Board of residency, Short notice, Intended ward, Unavailable dates, TrakCare comments
  - "Make List" image link
  - "Surgeons' list" dropdown button above the panel
- Table: `#patients-table`. The page also contains hidden "generate list" tables whose ids end in `G`. Scope to `#patients-table`, or use visible columnheaders only.
  - Visible headers, left to right, on a speciality **without** equipment:
    `Priority | Name/CHI | Age | OPCS-4/Operation | Op Time | Weeks | IP/DSU | T/PR | Anae. | Hospital | POA | Notes | Edit | (blank)`
  - On a speciality **with** equipment, `Equip.` sits between `POA` and `Notes`. Both kinds exist on qa.
  - Accessible header names carry trailing icon glyphs. Compare `innerText().trim()`, or use a regex anchored at the start.
  - Sort controls: most headers have a sort button and a sort icon wrapper. Name/CHI has a sort icon only (`#nameIconHeader`).
- Data rows: each data row is followed by an `aria-hidden` spacer row. Select data rows as rows that contain `[title="Edit Patient"]`.
  - The Name/CHI cell text is `<Surname> <Forename> <CHI> (<sex>)`.
  - The Notes cell has a "View notes" icon link.
  - The Edit cell has an icon link titled "Edit Patient". Clicking it opens a **menu**, not an edit form, with:
    - link "Remove from pooled list": destructive, never click
    - link "Review Edits": opens `getByRole('dialog')` with heading "Edits" (level 2), a level-4 heading `<Name> <CHI>`, a disabled textbox with the edit history, and button "Close"
- **Name/CHI search:** there is **no search field in the Name/CHI column header** of the visible table (sort icon only). The only search on the page is the global top-bar CHI search:
  - `#magnifying-glass` icon (no role) reveals textbox "search CHI number here" (`#search-bar`).
  - Typing shows a suggestions panel (`#suggestions`) with `<Name> - <CHI>` and a link `<Surgeon> - Waiting list` to `/Scheduler/Patients/List?surgeonId=<id>&specialityId=<id>`.
  - It does **not** filter the table. Per the Q1 answer it is **not** the control under test for AC4/AC5.
- Pagination: on large lists, "Patients per page:" button `50` and the text `1-50 of <N> Patients`. On small lists, the "x-y of N" text is absent.
- Empty state (speciality with no patients): the header row stays visible and the table body is empty. A block shows img alt "No Cases Found", the text "NO CASES FOUND" and "Sorry, no cases were found matching your filter selection". The text "No patients on the waiting list" does **not** appear. See Q-h.
- Network:
  - `POST /Scheduler/Patients/GetResultsPaginated` loads the rows. The request body is **not yet inspected**; the generator confirms it carries the speciality id.
  - `GET /Scheduler/Patients/GetWaitingListFilterOptions?specialityId=<id>&…`
- Navigation: browser Back from the Waiting List page and breadcrumb `Home` both returned to the dashboard route with tiles visible.
- Console: one 404 on every page, for a font-awesome webfont. This is not functional.

## Scenarios

### S1. Waiting list opens from a speciality tile with that speciality in the heading
**Covers:** KAN-3-AC1, KAN-3-P1, KAN-3-P2
**Priority:** must
**Spec:** `tests/waiting-list/open-from-tile.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared, Tier 1)
**Steps:**
1. Open the Scheduler Dashboard and wait for tiles (`dashboardPage.expectTilesVisible()`).
2. Pick the first tile whose patient count is above 0. Read its name from the tile heading and its speciality id from the tile's "Waiting list" link `href`. If no tile has patients, skip with the reason.
3. Click that tile's "Waiting list" link.
**Expected:**
- The URL matches `waitingListData.urlPattern`, and its `specialityId` equals the id read in step 2.
- The H1 contains the tile name and "waiting list" (case-insensitive, normalised whitespace).
- The breadcrumb's last item contains the tile name and "Waiting List".
- `#patients-table` is visible with at least one data row.

### S2. Table lists only the chosen speciality's patients
**Covers:** KAN-3-AC2
**Priority:** must
**Spec:** `tests/waiting-list/speciality-filtering.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. On the dashboard, discover two tiles A and B with patient count above 0 and **different speciality ids**. If there are fewer than two, skip.
2. Start waiting for the `waitingListData.resultsEndpoint` request, then click A's "Waiting list" link.
3. Record the request's speciality id (body or query, as confirmed by the generator) and the Name/CHI text of every data row on page 1.
4. Go back to the dashboard and repeat steps 2 and 3 for tile B.
**Expected:**
- Each results request carries the speciality id of the tile that was clicked.
- Each page's H1 names its own tile.
- A's and B's row sets are not identical (before/after comparison, not hardcoded values).
- Row-level membership cannot be seen in the UI, because rows show no speciality. That part is covered by M1. **[Q-e, non-blocking]**

### S3. Table columns appear in the specified order
**Covers:** KAN-3-AC3
**Priority:** must
**Spec:** `tests/waiting-list/table-columns.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. Open the waiting list from the first tile with patients (as in S1).
2. Read the visible column header texts of `#patients-table`, trimmed, ignoring the trailing blank header.
**Expected:**
- Headers match, in order: Priority, Name/CHI, Age, OPCS-4 / Operation, Op Time, Weeks, IP / DSU, T / PR, Anae., Hospital, POA, [Equip. only if shown], Notes, Edit.
- Compare with whitespace around `/` normalised, because that spacing is presentational.
- The header is **"Notes"** (Q2 answer: the AC3 text "Note" is to be updated to "Notes"). This matches live on qa, so S3 is expected to pass.

### S4. Name/CHI search narrows the rows and clearing restores them
**Covers:** KAN-3-AC4
**Priority:** must
**Spec:** `tests/waiting-list/name-chi-search.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. Open a waiting list with at least 2 data rows. Record the full row set (Name/CHI texts).
2. From the first row, take the surname token and the CHI token (parsed from the cell at runtime).
3. Type the surname into the search field in the Name/CHI column header (Q1 answer: option A, the column-header search the AC describes). Locator: **TBD — live confirmation required**. No such field exists on qa as of 2026-11-25. The page object scopes it structurally to the Name/CHI columnheader of `#patients-table` (a textbox or searchbox inside that header); no accessible name is invented.
4. Clear it, then type the CHI token.
5. Clear the search.
**Expected:**
- After step 3, every visible row's Name/CHI contains the surname (case-insensitive), and the count is at most the original.
- After step 4, every visible row contains the CHI.
- After step 5, the original row set returns.
- **Expected to fail on qa as a product gap** (Q1 answer): the Name/CHI column header has a sort icon only. The first assertion is that the search field is visible in that header, so the failure is clear and fast. Raise it as a product gap, not a test defect.

### S5. Non-matching search shows "No matching patients found"
**Covers:** KAN-3-AC5
**Priority:** must
**Spec:** `tests/waiting-list/search-no-results.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. Open a waiting list with patients.
2. Type a term that cannot match into the Name/CHI column-header search field (same control as S4): an inline one-off random string such as `zz-no-match-<timestamp>`. Locator: **TBD — live confirmation required**.
**Expected:**
- The text "No matching patients found" is visible.
- No data rows are shown.
- **Expected to fail on qa as a product gap** (Q1 answer): the column-header search is not built yet. Same first assertion as S4.

### S6. Equip. column appears only when equipment is configured
**Covers:** KAN-3-AC6, KAN-3-AC3
**Priority:** should
**Spec:** `tests/waiting-list/equipment-column.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. From the dashboard, collect the "Waiting list" hrefs of the tiles with patients.
2. Open each in turn until the suite has found one speciality whose headers include `Equip.` and one whose headers do not. The test checks visibility through the page object; no list of ids is kept in data.
3. Skip with a reason if either kind is not found.
**Expected:**
- Where shown, `Equip.` is directly after `POA` and before `Notes`.
- Where hidden, `POA` is directly followed by `Notes`.
- Both kinds were observed on qa.
- Switching the configuration on and off is M2.

### S7. Edit on a row opens that patient's edit entry point
**Covers:** KAN-3-AC7
**Priority:** should
**Spec:** `tests/waiting-list/edit-entry-point.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. Open a waiting list with patients. Read the first row's Name/CHI text.
2. Click that row's "Edit Patient" icon.
3. Click "Review Edits" in the menu (Q3 answer: the Edit menu plus "Review Edits" opening for the right patient is the AC7 entry point). Never click "Remove from pooled list".
4. Click "Close".
**Expected:**
- Step 2: a menu with "Review Edits" (and "Remove from pooled list") opens for that row.
- Step 3: `getByRole('dialog')` is visible, and its level-4 heading contains the same name and CHI as the row from step 1.
- Step 4: the dialog closes and the row is unchanged.
- Expected to pass on qa (menu and dialog both observed live).

### S8. Empty waiting list shows "No patients on the waiting list" instead of a table
**Covers:** KAN-3-AC8
**Priority:** should
**Spec:** `tests/waiting-list/empty-list.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. On the dashboard, find a tile whose patient count is 0.
2. Open its "Waiting list" link.
3. Wait until loading settles: either data rows or the empty-state block is visible.
4. If data rows appear, the tile count was not a reliable signal (see Q-f). Try the next 0-count tile, and skip with the reason if none is empty.
**Expected:**
- The text `waitingListData.emptyStateMessage` ("No patients on the waiting list", the AC8 wording) is visible.
- `#patients-table` (including its header row) is not visible.
- **Open, non-blocking (Q-h):** live shows "NO CASES FOUND / Sorry, no cases were found matching your filter selection" with the header row still visible. The Q2 answer settled only the "Notes" header, not this wording. Until Q-h is answered, S8 asserts the story (AC8) wording, the only requirement source, and is expected to fail on qa. The message lives in `waitingListData.emptyStateMessage`, so a decision changes one data value, not the spec.

### S9. Breadcrumb Home returns to the Scheduler Dashboard
**Covers:** KAN-3-AC9
**Priority:** must
**Spec:** `tests/waiting-list/back-via-breadcrumb.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. Open a waiting list from the first tile.
2. Click the breadcrumb link "Home".
**Expected:**
- The URL path equals `dashboardData.path`.
- `dashboardPage.expectTilesVisible()` passes.

### S10. Browser Back returns to the Scheduler Dashboard
**Covers:** KAN-3-AC9
**Priority:** must
**Spec:** `tests/waiting-list/back-via-browser.spec.ts`
**Role / project:** scheduler / `Chrome - Waiting List (qa)` (shared)
**Steps:**
1. Open the dashboard.
2. Click the first tile's "Waiting list" link and wait for the H1.
3. Go back in browser history.
**Expected:**
- The URL path equals `dashboardData.path`.
- Tiles are visible.

## Suggested coverage (outside the ACs)

### X1. Deep link and refresh keep the same speciality
**Risk:** a bookmarked or refreshed waiting list loses its speciality context.
**Priority:** could
**Spec:** `tests/waiting-list/deep-link-refresh.spec.ts`
**Steps:**
1. Read a tile's "Waiting list" href and its name.
2. Navigate directly to that href.
3. Reload the page.
**Expected:** after both steps 2 and 3, the H1 names that speciality and the table (or the empty state) renders.

### X2. Unusual and duplicate speciality names are shown correctly
**Risk:** encoding or truncation of non-ASCII or punctuation names. Two specialities with the same visible name could be confused.
**Priority:** could
**Spec:** `tests/waiting-list/speciality-name-rendering.spec.ts`
**Steps:**
1. Find a tile whose name has a non-ASCII character or punctuation, detected with a regex at runtime. Skip if there is none.
2. Open it and compare the H1 and breadcrumb with the tile name.
3. Find two tiles with equal names. Skip if there are none.
4. Open both and compare the URL `specialityId` with each tile's href.
**Expected:**
- The name in the H1 is exactly the tile name.
- Same-name tiles open different `specialityId`s.

### X3. Unknown speciality id in the URL fails gracefully
**Risk:** a server error or crash page from a tampered or stale link.
**Priority:** could
**Spec:** `tests/waiting-list/invalid-speciality-id.spec.ts`
**Steps:** navigate to `waitingListData.path` with `specialityId` set to an inline non-numeric one-off value.
**Expected:**
- No unhandled server error page.
- The user sees an error, empty state or redirect and can reach the dashboard.

### X4. Switching speciality from the left navigation updates heading and rows
**Risk:** stale rows from the previous speciality.
**Priority:** could
**Spec:** `tests/waiting-list/left-nav-switch.spec.ts`
**Steps:**
1. Open speciality A from its tile.
2. Click the left-nav link for a different speciality B that has patients (discovered from the dashboard first).
**Expected:**
- The H1 changes to B.
- The URL `specialityId` is B's id.
- The row set differs from A's.

### X5. Large lists paginate at 50 per page with a consistent total
**Risk:** truncated lists hide waiting patients.
**Priority:** could
**Spec:** `tests/waiting-list/pagination.spec.ts`
**Steps:** open the speciality with the highest tile patient count. Skip if the "x-y of N Patients" text is absent.
**Expected:**
- The text matches `/^1-50 of [\d,]+ Patients/`.
- 50 data rows are shown.
- N is at least 50.

### X6. Age column shows plausible ages
**Risk:** on qa, every Age cell sampled on one speciality showed "2025", which looks like a year rather than an age. This may be a data or display defect. For the explorer to judge.
**Priority:** could
**Spec:** `tests/waiting-list/age-column-format.spec.ts`
**Steps:** open a waiting list with patients and read every Age cell on page 1.
**Expected:** each Age cell is an integer from 0 to 130 (pattern, not values).

### X7. Signed-out deep link goes to sign-in
**Risk:** patient data exposed without a session.
**Priority:** could
**Spec:** `tests/waiting-list/signed-out-access.spec.ts`
**Steps:** in a fresh context without stored state, navigate to `waitingListData.path`.
**Expected:**
- The user lands on the login page.
- No patient table is shown.

## Manual only

### M1 — Every listed patient belongs to the chosen speciality
**Covers:** KAN-3-AC2
**Why manual:** rows show no speciality, so membership needs the source system (TrakCare / admin view) for a sample of patients. Automation (S2) only proves the request carries the right speciality id and that row sets differ between specialities.
**Steps:**
1. Open a speciality's waiting list.
2. For 3 sampled rows, look up the patient's referral speciality in the source system.
**Expected:** all 3 belong to the chosen speciality.

### M2 — Equip. column toggles with equipment configuration
**Covers:** KAN-3-AC6
**Why manual:** turning equipment configuration on or off is a system or speciality setting. It is not data a test creates and owns, and the scheduler role cannot change it.
**Steps:**
1. With an admin, note a speciality's equipment configuration.
2. Change it.
3. Reload that speciality's waiting list as scheduler.
4. Restore the setting.
**Expected:** `Equip.` appears exactly when equipment is configured.

### M3 — Tile patient count vs waiting list row count
**Covers:** KAN-3-AC2 (the "row count is consistent with the tile" part of the Observable)
**Why manual:** the definition of consistency is unclear (Q-f). On qa, one tile showed 5 patients and its list showed 7 rows; another showed 1,531 against "1-50 of 1102 Patients".
**Steps:** compare the tile count with the list total, with "Show pending patients" on and off.
**Expected:** per the product owner's answer to Q-f.

## Per-instance observations

### qa
- **Tier:** 1 (only instance). All scenarios are shared. No overrides and no per-instance data file.
- **UI differences:** none to compare. Equip. visibility differs **per speciality**, not per instance.
- **Selector notes:**
  - Tile headings have no accessible name.
  - The "Waiting list" control is a link.
  - The page contains hidden duplicate tables (ids ending in `G`). Scope everything to `#patients-table`, or to visible column headers.
  - Spacer rows are interleaved between data rows.
  - Header accessible names include icon glyphs.
  - The Edit icon's link has no accessible name. Use `[title="Edit Patient"]` inside the row, in the page object only.
  - The global search icon has no role (`#magnifying-glass`). It is not used by any scenario.
  - The Name/CHI column-header search (S4/S5) does not exist yet. Its locator stays `TBD — live confirmation required`, scoped structurally to the Name/CHI columnheader in the page object.
- **Generator needs:**
  - the new feature entry in `qa-harness.config.json`
  - `data/shared/waiting-list.data.ts` (including `emptyStateMessage`)
  - `WaitingListPage` (Tier 1)
  - `DashboardPage` tile accessors (`tileName(tile)`, `waitingListLink(tile)`, `tilePatientCount(tile)`)
  - confirmation of the `GetResultsPaginated` request body field that carries the speciality id
- **Data:** read-only. The suite creates nothing, so there is nothing to clean up.

## Resolved questions (from `_inbox/answers.json`)

- **Q1 (AC4, AC5): option A.** Test against the search field in the Name/CHI column header that the AC describes. It is not built on qa, so S4/S5 keep `TBD — live confirmation required` locators and are expected to fail as a product gap. The global top-bar CHI search is not the control under test.
- **Q2 (AC3): the header is "Notes".** The AC3 text is to be updated from "Note" to "Notes". S3 and S6 assert "Notes". The Q2 answer does **not** decide AC8's empty-state wording; see Q-h.
- **Q3 (AC7): option A.** The row Edit menu, plus "Review Edits" opening for the right patient, satisfies AC7's entry point. S7 asserts that.

## Open questions

**Blocking:** none.

**Non-blocking:**
- **Q-h (AC8):** the empty speciality on qa shows "NO CASES FOUND / Sorry, no cases were found matching your filter selection" with the table header still visible. AC8 says "No patients on the waiting list" with no table. Which wording and layout should S8 assert? Until answered, S8 follows the AC8 wording and is expected to fail on qa (a likely spec-conflict for the explorer).
- **Q-a (AC6):** equipment configuration cannot be toggled by tests. S6 uses existing specialities with and without Equip. (both seen on qa), and M2 covers toggling.
- **Q-b (AC8):** specialities whose tile shows 0 exist on qa, and one showed the empty state. S8 still self-skips if none is empty.
- **Q-c (AC9):** confirmed live. A breadcrumb "Home" link and browser Back both work, giving S9 and S10.
- **Q-d (AC4):** partial vs exact match and case sensitivity are not stated. S4 assumes partial, case-insensitive "contains".
- **Q-e (AC2):** rows show no speciality, so membership is checked via the request and M1.
- **Q-f (AC2):** "row count consistent with the tile" is undefined. The tile count and the list total differed on qa (5 vs 7 rows; 1,531 vs 1,102). It is unclear whether the tile counts a different population (for example pending patients or a priority filter). Kept as M3.
- **Q-g (AC1):** the heading reads "<Speciality> waiting list" in lower case, while the breadcrumb reads "Waiting List". S1 matches case-insensitively.
- **Admin role:** parked in the extract. Not covered.
