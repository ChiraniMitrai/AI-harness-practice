// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-AC9
import { test } from '@fixtures';

test.describe('Waiting list — back to the dashboard', () => {
  test.use({ role: 'scheduler' });

  test('Breadcrumb Home returns to the Scheduler Dashboard', { tag: ['@KAN-3', '@must'] }, async ({ dashboardPage, waitingListPage }) => {
    // 1. Open a waiting list from the lightest tile with patients
    await dashboardPage.navigate();
    const specialities = await dashboardPage.listSpecialities();
    const speciality = dashboardPage.withPatients(specialities)[0];
    test.skip(!speciality, 'No speciality tile with patients on this instance');
    if (!speciality) return;
    await dashboardPage.openWaitingList(speciality);
    await waitingListPage.expectOpenFor(speciality);

    // 2. Click the breadcrumb "Home" link
    await waitingListPage.breadcrumbHome.click();

    // 3. The Scheduler Dashboard is shown with its tiles
    await dashboardPage.expectOnDashboard();
    await dashboardPage.expectTilesVisible();
  });
});
