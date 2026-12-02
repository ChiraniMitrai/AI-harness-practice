// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-AC3
import { test, expect } from '@fixtures';
import { waitingListData } from '@data/shared/waiting-list.data';

test.describe('Waiting list — table columns', () => {
  test.use({ role: 'scheduler' });

  test('Table columns appear in the specified order', { tag: ['@KAN-3', '@must'] }, async ({ dashboardPage, waitingListPage }) => {
    // 1. Open the waiting list from the lightest tile with patients
    await dashboardPage.navigate();
    const specialities = await dashboardPage.listSpecialities();
    const speciality = dashboardPage.withPatients(specialities)[0];
    test.skip(!speciality, 'No speciality tile with patients on this instance');
    if (!speciality) return;
    await dashboardPage.openWaitingList(speciality);

    // 2. Read the visible column headers
    const headers = await waitingListPage.columnHeaders();

    // 3. They match the specified order; Equip. is optional and sits between POA and Notes
    const columns = [...waitingListData.columns];
    if (headers.includes(waitingListData.equipmentColumn)) {
      columns.splice(columns.indexOf('Notes'), 0, waitingListData.equipmentColumn);
    }
    expect(headers).toEqual(columns);
  });
});
