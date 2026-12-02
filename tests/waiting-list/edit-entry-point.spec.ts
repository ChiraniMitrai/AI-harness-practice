// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-AC7
import { test, expect } from '@fixtures';

test.describe('Waiting list — row edit entry point', () => {
  test.use({ role: 'scheduler' });

  // Read-only: only the "Review Edits" menu item is used. "Remove from pooled list" must never be clicked.
  test('Edit on a row opens that patient\'s edit entry point', { tag: ['@KAN-3', '@should'] }, async ({ dashboardPage, waitingListPage }) => {
    // 1. Open a waiting list with patients and read the first row's patient
    await dashboardPage.navigate();
    const specialities = await dashboardPage.listSpecialities();
    const speciality = dashboardPage.withPatients(specialities)[0];
    test.skip(!speciality, 'No speciality tile with patients on this instance');
    if (!speciality) return;
    await dashboardPage.openWaitingList(speciality);
    await waitingListPage.expectRows();
    const row = waitingListPage.dataRows.first();
    await expect(row).toBeVisible();
    const patient = await waitingListPage.patientLabel(row);
    // 2. Click that row's Edit icon: its menu offers "Review Edits"
    await waitingListPage.editIcon(row).click();
    await expect(waitingListPage.reviewEditsLink(row)).toBeVisible();

    // 3. Click "Review Edits": the dialog is for the same patient
    await waitingListPage.reviewEditsLink(row).click();
    await expect(waitingListPage.reviewEditsDialog).toBeVisible();
    await expect(waitingListPage.reviewEditsPatient).toContainText(patient);

    // 4. Close the dialog: it closes and the row is unchanged
    await waitingListPage.reviewEditsClose.click();
    await expect(waitingListPage.reviewEditsDialog).toBeHidden();
    expect(await waitingListPage.patientLabel(row)).toBe(patient);
  });
});
