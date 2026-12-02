// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-X4
import { test } from '@fixtures';

test.describe('Waiting list — left navigation', () => {
  test.use({ role: 'scheduler' });

  test('Switching speciality from the left navigation updates heading and rows', { tag: ['@KAN-3', '@could', '@implicit'] }, async ({ dashboardPage, waitingListPage }) => {
    // 1. Discover two specialities with patients and different ids
    await dashboardPage.navigate();
    const withPatients = dashboardPage.withPatients(await dashboardPage.listSpecialities());
    const a = withPatients[0];
    const b = withPatients.find((s) => waitingListPage.specialityIdOf(s.href) !== waitingListPage.specialityIdOf(a?.href ?? ''));
    test.skip(!a || !b, 'Need two specialities with patients and different ids');
    if (!a || !b) return;

    // 2. Open speciality A from its tile and record its rows
    await dashboardPage.openWaitingList(a);
    await waitingListPage.expectOpenFor(a, { rows: true });

    // 3. Click the left navigation link for speciality B
    await waitingListPage.leftNavLink(waitingListPage.specialityIdOf(b.href) ?? '').click();

    // 4. The URL, heading, breadcrumb and rows now belong to B
    await waitingListPage.expectOpenFor(b, { rows: true });
  });
});
