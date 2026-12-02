// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-AC6, KAN-3-AC3
import { test, expect } from '@fixtures';
import { waitingListData } from '@data/shared/waiting-list.data';

test.describe('Waiting list — Equip. column', () => {
  test.use({ role: 'scheduler' });

  test('Equip. column appears only when equipment is configured', { tag: ['@KAN-3', '@should'] }, async ({ dashboardPage, waitingListPage }) => {
    test.slow(); // opens several or very large lists, which load slowly on shared environments
    // 1. Collect the waiting list links of the tiles with patients
    await dashboardPage.navigate();
    const specialities = dashboardPage.withPatients(await dashboardPage.listSpecialities());

    // 2. Open them in turn until one list with Equip. and one without are found
    let withEquip: string[] | undefined;
    let withoutEquip: string[] | undefined;
    for (const speciality of specialities) {
      if (withEquip && withoutEquip) break;
      await waitingListPage.gotoHref(speciality.href);
      const headers = await waitingListPage.columnHeaders();
      if (headers.includes(waitingListData.equipmentColumn)) withEquip ??= headers;
      else withoutEquip ??= headers;
    }
    test.skip(!withEquip || !withoutEquip, 'Need one speciality with Equip. and one without; only one kind found');
    if (!withEquip || !withoutEquip) return;

    // 3. Where shown, Equip. sits directly after POA and before Notes
    const equipAt = withEquip.indexOf(waitingListData.equipmentColumn);
    expect(withEquip[equipAt - 1]).toBe('POA');
    expect(withEquip[equipAt + 1]).toBe('Notes');

    // 4. Where hidden, POA is directly followed by Notes
    expect(withoutEquip[withoutEquip.indexOf('POA') + 1]).toBe('Notes');
  });
});
