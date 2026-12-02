import { expect, type Locator } from '@playwright/test';
import { BasePage } from '@lib/BasePage';
import { dashboardData } from '@data/shared/dashboard.data';
import { waitingListData } from '@data/shared/waiting-list.data';

/** One speciality tile, read at runtime. `index` is its position among the tiles. */
export interface SpecialityTile {
  index: number;
  name: string;
  /** The tile's "Waiting list" link href. */
  href: string;
  patientCount: number;
}

/** Scheduler Dashboard (Tier 1: shared). Locators verified on qa, 2026-11-16 (see specs/dashboard/KAN-1.md). */
export class DashboardPage extends BasePage {
  readonly path = dashboardData.path;

  readonly heading = this.page.getByRole('heading', { name: 'Speciality', level: 2, exact: true });
  /** No ARIA role or test id exists on tiles; the CSS class stays in this page object only. */
  readonly tiles = this.page.locator('.traffic-light-tile');
  readonly loadError = this.page.getByRole('alert').filter({ hasText: /unable to load the dashboard|server error/i });

  /** The user can use the dashboard: the heading and at least one speciality tile are shown. */
  async expectTilesVisible(): Promise<void> {
    await expect(this.heading).toBeVisible({ timeout: 30_000 });
    await expect(this.tiles.first()).toBeVisible();
  }

  /** The user cannot use the dashboard: once the page has settled (tiles or an error alert), no tiles are shown. */
  async expectNoTiles(): Promise<void> {
    await expect(this.tiles.first().or(this.loadError.first())).toBeVisible({ timeout: 30_000 });
    await expect(this.tiles).toHaveCount(0);
    await expect(this.heading).toBeHidden();
  }

  /** The speciality name: the tile's level-2 heading has no accessible name, so read its text. */
  async tileName(tile: Locator): Promise<string> {
    return (await tile.getByRole('heading', { level: 2 }).innerText()).replace(/\s+/g, ' ').trim();
  }

  /** The tile's "Waiting list" control is a link, not a button. */
  waitingListLink(tile: Locator): Locator {
    return tile.getByRole('link', { name: 'Waiting list' });
  }

  /** Every speciality tile with its name, waiting list href and patient count, once the counts have rendered. */
  async listSpecialities(): Promise<SpecialityTile[]> {
    await this.expectTilesVisible();
    // Each tile shows the word "patients" before its number has loaded, so wait for the digits.
    await expect.poll(async () => (await this.tiles.allInnerTexts()).every((t) => /\d[\d,]*\s+patients?/i.test(t.replace(/\s+/g, ' ')))).toBe(true);
    const count = await this.tiles.count();
    const result: SpecialityTile[] = [];
    for (let index = 0; index < count; index++) {
      const tile = this.tiles.nth(index);
      const name = await this.tileName(tile);
      const text = (await tile.innerText()).replace(/\s+/g, ' ');
      const match = /([\d,]+)\s+patients?/i.exec(text);
      if (!match) throw new Error(`Speciality tile ${index} ("${name}") has no parsable patient count: "${text}"`);
      const href = await tile.locator(`a[href*="${waitingListData.specialityParam}="]`).first().getAttribute('href');
      if (!href) throw new Error(`Speciality tile ${index} ("${name}") has no waiting list link`);
      result.push({ index, name, href, patientCount: Number(match[1].replace(/,/g, '')) });
    }
    return result;
  }

  /**
   * Specialities that have patients, lightest list first. Big lists (thousands of patients) load slowly
   * on shared environments, so tests that do not need a big list open the lightest one.
   */
  withPatients(specialities: SpecialityTile[]): SpecialityTile[] {
    return specialities.filter((s) => s.patientCount > 0).sort((a, b) => a.patientCount - b.patientCount);
  }

  /** Click the "Waiting list" link of a tile found with listSpecialities(). */
  async openWaitingList(speciality: SpecialityTile): Promise<void> {
    await this.waitingListLink(this.tiles.nth(speciality.index)).click();
  }

  /** The browser is on the dashboard route (query string ignored). */
  async expectOnDashboard(): Promise<void> {
    await expect(this.page).toHaveURL((url) => url.pathname === this.path);
  }
}
