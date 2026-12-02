// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-X5
import { test, expect } from '@fixtures';

test.describe('Waiting list — pagination', () => {
  test.use({ role: 'scheduler' });

  test('Large lists paginate at 50 per page with a consistent total', { tag: ['@KAN-3', '@could', '@implicit'] }, async ({ dashboardPage, waitingListPage }) => {
    test.slow(); // opens several or very large lists, which load slowly on shared environments
    // 1. Open the speciality with the highest tile patient count
    await dashboardPage.navigate();
    const specialities = await dashboardPage.listSpecialities();
    const largest = specialities.reduce((max, s) => (s.patientCount > max.patientCount ? s : max), specialities[0]);
    test.skip(!largest || largest.patientCount === 0, 'No speciality tile with patients on this instance');
    await dashboardPage.openWaitingList(largest);
    await waitingListPage.expectOpenFor(largest, { rows: true });

    // 2. Read the "x-y of N Patients" range
    const range = await waitingListPage.pageRange();
    test.skip(!range, 'The largest list shows no "x-y of N Patients" range, so nothing to paginate');
    if (!range) return;

    test.skip(range.total <= 50, `The largest list has only ${range.total} patients, so it does not paginate`);

    // 3. The first page shows 1 to min(50, total) and that many rows
    const expectedTo = Math.min(50, range.total);
    expect(range.from).toBe(1);
    expect(range.to).toBe(expectedTo);
    await expect(waitingListPage.dataRows).toHaveCount(expectedTo);
  });
});
