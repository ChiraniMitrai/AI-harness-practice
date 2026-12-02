import { test as base } from '@playwright/test';
import { PageRegistry } from '@lib/PageRegistry';
// Side-effect imports: each runs its PageRegistry.register(...) call. A type-only import would be erased.
import '@pages/login';
import '@pages/dashboard';
import '@pages/waiting-list';
import type { LoginPage } from '@pages/login';
import type { DashboardPage } from '@pages/dashboard';
import type { WaitingListPage } from '@pages/waiting-list';

/** Page objects injected into specs (I1, I2). Add one entry per registered page. */
export interface PageFixtures {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  waitingListPage: WaitingListPage;
}

export const pageTest = base.extend<PageFixtures>({
  loginPage: async ({ page }, use) => {
    await use(PageRegistry.create<LoginPage>('LoginPage', page));
  },
  dashboardPage: async ({ page }, use) => {
    await use(PageRegistry.create<DashboardPage>('DashboardPage', page));
  },
  waitingListPage: async ({ page }, use) => {
    await use(PageRegistry.create<WaitingListPage>('WaitingListPage', page));
  },
});
