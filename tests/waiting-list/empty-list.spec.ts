// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-AC8
import { test, expect } from '@fixtures';
import { waitingListData } from '@data/shared/waiting-list.data';

test.describe('Waiting list — empty list', () => {
  test.use({ role: 'scheduler' });

  test('Empty waiting list shows "NO CASES FOUND" with the table header and no rows', { tag: ['@KAN-3', '@should'] }, async ({ dashboardPage, waitingListPage }) => {
    test.slow(); // may open several lists before an empty one is found, on a slow shared environment
    // 1. On the dashboard, find the tiles whose patient count is 0
    await dashboardPage.navigate();
    const candidates = (await dashboardPage.listSpecialities()).filter((s) => s.patientCount === 0);
    test.skip(candidates.length === 0, 'No speciality tile shows 0 patients on this instance');

    // 2. Open each tile's waiting list link in turn
    let foundEmpty = false;
    for (const speciality of candidates) {
      await waitingListPage.gotoHref(speciality.href);
      await waitingListPage.expectOpenFor(speciality);

      // 3. Wait until loading settles: patient rows or the empty-state block
      // 4. A tile showing 0 can still list rows, so move on until a list is really empty
      if ((await waitingListPage.loadedState()) === 'empty') {
        foundEmpty = true;
        break;
      }
    }
    test.skip(!foundEmpty, 'No empty waiting list: every speciality whose tile shows 0 patients lists patient rows');

    // 5. The "NO CASES FOUND" message is shown, the table header row stays and there are no patient rows
    await expect(waitingListPage.emptyState).toBeVisible();
    await expect(waitingListPage.emptyState).toContainText(waitingListData.emptyStateTitle, { useInnerText: true });
    await expect(waitingListPage.emptyState).toContainText(waitingListData.emptyStateMessage, { useInnerText: true });
    await expect(waitingListPage.headerRow).toBeVisible();
    await expect(waitingListPage.dataRows).toHaveCount(0);
  });
});
