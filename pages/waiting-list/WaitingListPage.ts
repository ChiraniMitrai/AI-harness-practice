import { expect, type Locator } from '@playwright/test';
import { BasePage } from '@lib/BasePage';
import { waitingListData } from '@data/shared/waiting-list.data';

/** Page range shown under a large list, e.g. "1-50 of 1102 Patients". */
export interface PageRange {
  from: number;
  to: number;
  total: number;
}

/** A big list can take far longer than the 5s default expect timeout to load on a shared environment (its data requests take several seconds). */
const LIST_LOAD_TIMEOUT = 45_000;

/** Waiting List for one speciality (Tier 1: shared). Locators verified on qa, 2026-11-26 (see specs/waiting-list/KAN-3.md). */
export class WaitingListPage extends BasePage {
  readonly path = waitingListData.path;

  readonly heading = this.page.getByRole('heading', { level: 1 });
  readonly breadcrumb = this.page.getByRole('navigation', { name: 'breadcrumb' });
  readonly breadcrumbHome = this.breadcrumb.getByRole('link', { name: 'Home' });
  readonly leftNav = this.page.getByRole('navigation', { name: 'Left Navigation' });
  /** The page also holds hidden "generate list" tables; everything is scoped to this one. */
  readonly table = this.page.locator('#patients-table');
  /** Data rows only: each is followed by an aria-hidden spacer row, and only data rows carry the Edit icon. */
  readonly dataRows = this.table.locator('tr').filter({ has: this.page.locator('[title="Edit Patient"]') });
  /** Visible column headers only: Equip., TTG Date and H.Board exist hidden in the DOM. */
  readonly visibleHeaders = this.table.locator('th:visible');
  readonly headerRow = this.table.locator('thead tr').first();
  /**
   * Block under the table, rendered only once loading has finished with no patients. It has no ARIA role or
   * test id, so the CSS class stays in this page object. Its message is split over two lines.
   */
  readonly emptyState = this.page.locator('.no-case-container');
  readonly rangeText = this.page.getByText(/^\d+-\d+ of [\d,]+ Patients/);
  readonly reviewEditsDialog = this.page.getByRole('dialog');
  readonly reviewEditsPatient = this.reviewEditsDialog.getByRole('heading', { level: 4 });
  readonly reviewEditsClose = this.reviewEditsDialog.getByRole('button', { name: 'Close' });
  /** Friendly application error page ("Sorry, but something went wrong."). */
  readonly errorHeading = this.page.getByRole('heading', { name: /something went wrong/i });

  /** Open a waiting list from a link (an href read from the dashboard at runtime). */
  async gotoHref(href: string): Promise<void> {
    await this.page.goto(href);
    await this.waitForReady();
  }

  /** Open the waiting list route with a raw speciality id value. */
  async gotoSpeciality(id: string): Promise<void> {
    await this.page.goto(`${this.path}?${waitingListData.specialityParam}=${encodeURIComponent(id)}`);
    await this.waitForReady();
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.waitForReady();
  }

  async goBack(): Promise<void> {
    await this.page.goBack();
  }

  /** The speciality id in a waiting list link or URL. */
  specialityIdOf(hrefOrUrl: string): string | null {
    return new URL(hrefOrUrl, 'http://placeholder').searchParams.get(waitingListData.specialityParam);
  }

  /** Left navigation link for a speciality id. */
  leftNavLink(id: string): Locator {
    return this.leftNav.locator(`a[href$="${waitingListData.specialityParam}=${id}"]`);
  }

  /** The waiting list is open for the speciality: URL, heading and breadcrumb name it. Optionally also that rows are listed. */
  async expectOpenFor(speciality: { name: string; href: string }, options: { rows?: boolean } = {}): Promise<void> {
    const id = this.specialityIdOf(speciality.href);
    const slow = { timeout: LIST_LOAD_TIMEOUT };
    await expect(this.page).toHaveURL(waitingListData.urlPattern, slow);
    await expect(this.page).toHaveURL(new RegExp(`[?&]${waitingListData.specialityParam}=${escapeRegExp(id ?? '')}(&|$)`), slow);
    await expect(this.heading).toHaveText(new RegExp(`^\\s*${escapeRegExp(speciality.name)}\\s+waiting list\\s*$`, 'i'), slow);
    await expect(this.breadcrumb).toContainText(speciality.name, slow);
    await expect(this.breadcrumb).toContainText(/waiting list/i);
    if (options.rows) await this.expectRows();
  }

  /** The list has loaded and shows at least one patient row. */
  async expectRows(): Promise<void> {
    await expect(this.table).toBeVisible({ timeout: LIST_LOAD_TIMEOUT });
    await expect(this.dataRows.first()).toBeVisible({ timeout: LIST_LOAD_TIMEOUT });
  }

  /** Wait until the list has finished loading, then report whether it shows patient rows or the empty state. */
  async loadedState(): Promise<'rows' | 'empty'> {
    await expect(this.dataRows.first().or(this.emptyState).first()).toBeVisible({ timeout: LIST_LOAD_TIMEOUT });
    return (await this.emptyState.isVisible()) ? 'empty' : 'rows';
  }

  /** Visible column headers, whitespace collapsed and spacing around "/" removed; the blank trailing header is dropped. */
  async columnHeaders(): Promise<string[]> {
    await this.expectRows();
    const texts = await this.visibleHeaders.allInnerTexts();
    return texts.map((t) => t.replace(/\s+/g, ' ').trim().replace(/\s*\/\s*/g, '/')).filter((t) => t !== '');
  }

  /** Name/CHI cell text of every data row on the current page, whitespace collapsed. */
  async rowNames(): Promise<string[]> {
    await this.expectRows();
    const texts = await this.dataRows.locator('td:nth-child(2)').allInnerTexts();
    return texts.map((t) => t.replace(/\s+/g, ' ').trim());
  }

  /** "<Surname> <Forename> <CHI>": the Name/CHI cell of a row without its trailing "(<sex>)". */
  async patientLabel(row: Locator): Promise<string> {
    const text = await row.locator('td:nth-child(2)').innerText();
    return text.replace(/\s+/g, ' ').trim().replace(/\s*\([^)]*\)$/, '');
  }

  editIcon(row: Locator): Locator {
    return row.locator('[title="Edit Patient"]');
  }

  /** Read-only item of the row Edit menu. The menu also holds "Remove from pooled list", which no test may click. */
  reviewEditsLink(row: Locator): Locator {
    return row.getByRole('link', { name: 'Review Edits' });
  }

  /** The "x-y of N Patients" range under a large list, or null when the list is small and shows none. */
  async pageRange(): Promise<PageRange | null> {
    await this.expectRows();
    // Let the row count settle before deciding the list shows no range (no networkidle: the app keeps polling).
    let previous = -1;
    await expect
      .poll(
        async () => {
          const current = await this.dataRows.count();
          const stable = current === previous;
          previous = current;
          return stable;
        },
        { timeout: LIST_LOAD_TIMEOUT, intervals: [1_000] },
      )
      .toBe(true);
    if ((await this.rangeText.count()) === 0) return null;
    const text = (await this.rangeText.first().innerText()).trim();
    const m = /^(\d+)-(\d+) of ([\d,]+) Patients/.exec(text);
    if (!m) return null;
    return { from: Number(m[1]), to: Number(m[2]), total: Number(m[3].replace(/,/g, '')) };
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}
