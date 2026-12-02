// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-X3
import { test, expect } from '@fixtures';

test.describe('Waiting list — invalid speciality id', () => {
  test.use({ role: 'scheduler' });

  test('Unknown speciality id in the URL fails gracefully', { tag: ['@KAN-3', '@could', '@implicit'] }, async ({ page, dashboardPage, waitingListPage }) => {
    // 1. Open the waiting list with a non-numeric speciality id
    await waitingListPage.gotoSpeciality(`zz-invalid-${Date.now()}`);

    // 2. The user sees the application's friendly page, a list, or the dashboard; never a raw server error
    await expect(waitingListPage.errorHeading.or(waitingListPage.heading).or(dashboardPage.heading).first()).toBeVisible();
    await expect(page.getByText(/server error in|stack trace|exception details/i)).toHaveCount(0);

    // 3. The user can still reach the dashboard
    await dashboardPage.navigate();
    await dashboardPage.expectTilesVisible();
  });
});
