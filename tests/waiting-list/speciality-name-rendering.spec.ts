// spec: specs/waiting-list/KAN-3.md
// seed: tests/seed-auth.spec.ts
// instances: all (Tier 1) | covers: KAN-3-X2
import { test, expect } from '@fixtures';

test.describe('Waiting list — speciality name rendering', () => {
  test.use({ role: 'scheduler' });

  test('Unusual and duplicate speciality names are shown correctly', { tag: ['@KAN-3', '@could', '@implicit'] }, async ({ dashboardPage, waitingListPage }) => {
    test.slow(); // opens several or very large lists, which load slowly on shared environments
    // 1. Find a tile whose name has a non-ASCII character or punctuation, and two tiles that share a name
    await dashboardPage.navigate();
    const specialities = await dashboardPage.listSpecialities();
    const unusual = specialities.find((s) => /[^\w\s]/.test(s.name));
    const duplicates = specialities.filter((s) => specialities.some((o) => o.index !== s.index && o.name.toLowerCase() === s.name.toLowerCase()));
    test.skip(!unusual && duplicates.length === 0, 'No tile with an unusual name and no two tiles with the same name on this instance');

    // 2. Open the unusual one: the heading and breadcrumb show its name exactly
    if (unusual) {
      await dashboardPage.openWaitingList(unusual);
      await waitingListPage.expectOpenFor(unusual);
    }

    // 3. Open each of the same-name tiles from the dashboard: each opens its own speciality id
    const opened = new Set<string | null>();
    for (const speciality of duplicates) {
      await dashboardPage.navigate();
      await dashboardPage.expectTilesVisible();
      await dashboardPage.openWaitingList(speciality);
      await waitingListPage.expectOpenFor(speciality);
      opened.add(waitingListPage.specialityIdOf(speciality.href));
    }
    expect(opened.size).toBe(duplicates.length);
  });
});
