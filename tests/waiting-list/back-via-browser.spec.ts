// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-AC9
import { test } from '@fixtures';

test.describe('Waiting list — back to the dashboard', () => {
  test.use({ role: 'scheduler' });

  test('Browser Back returns to the Scheduler Dashboard', { tag: ['@KAN-3', '@must'] }, async ({ dashboardPage, waitingListPage }) => {
    // 1. Open the dashboard
    await dashboardPage.navigate();
    const speciality = dashboardPage.withPatients(await dashboardPage.listSpecialities())[0];
    test.skip(!speciality, 'No speciality tile with patients on this instance');
    if (!speciality) return;

    // 2. Click that tile's "Waiting list" link and wait for its waiting list
    await dashboardPage.openWaitingList(speciality);
    await waitingListPage.expectOpenFor(speciality);

    // 3. Go back in browser history
    await waitingListPage.goBack();

    // 4. The Scheduler Dashboard is shown with its tiles
    await dashboardPage.expectOnDashboard();
    await dashboardPage.expectTilesVisible();
  });
});
