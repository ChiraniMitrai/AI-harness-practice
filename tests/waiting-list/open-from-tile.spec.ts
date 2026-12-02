// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-AC1, KAN-3-P1, KAN-3-P2
import { test, expect } from '@fixtures';

test.describe('Waiting list — open from a speciality tile', () => {
  test.use({ role: 'scheduler' });

  test('Waiting list opens from a speciality tile with that speciality in the heading', { tag: ['@KAN-3', '@must'] }, async ({ dashboardPage, waitingListPage }) => {
    // 1. Open the Scheduler Dashboard and wait for tiles
    await dashboardPage.navigate();
    const specialities = await dashboardPage.listSpecialities();

    // 2. Pick the tile with the fewest patients (loads fastest)
    const speciality = dashboardPage.withPatients(specialities)[0];
    test.skip(!speciality, 'No speciality tile with patients on this instance');
    if (!speciality) return;

    // 3. Click that tile's "Waiting list" link
    await dashboardPage.openWaitingList(speciality);

    // 4. The URL, heading and breadcrumb name the speciality and the table lists patients
    await waitingListPage.expectOpenFor(speciality, { rows: true });
    await expect(waitingListPage.dataRows.first()).toBeVisible();
  });
});
