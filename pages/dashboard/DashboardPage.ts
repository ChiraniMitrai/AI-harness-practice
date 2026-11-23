import { expect } from '@playwright/test';
import { BasePage } from '@lib/BasePage';
import { dashboardData } from '@data/shared/dashboard.data';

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
}
