// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-X1
import { test } from '@fixtures';

test.describe('Waiting list — deep link and refresh', () => {
  test.use({ role: 'scheduler' });

  test('Deep link and refresh keep the same speciality', { tag: ['@KAN-3', '@could', '@implicit'] }, async ({ dashboardPage, waitingListPage }) => {
    // 1. Read a tile's name and waiting list link
    await dashboardPage.navigate();
    const specialities = await dashboardPage.listSpecialities();
    const speciality = dashboardPage.withPatients(specialities)[0];
    test.skip(!speciality, 'No speciality tile with patients on this instance');
    if (!speciality) return;

    // 2. Navigate directly to that link
    await waitingListPage.gotoHref(speciality.href);
    await waitingListPage.expectOpenFor(speciality, { rows: true });

    // 3. Reload the page
    await waitingListPage.reload();
    await waitingListPage.expectOpenFor(speciality, { rows: true });
  });
});
