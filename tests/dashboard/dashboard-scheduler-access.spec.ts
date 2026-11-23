import { test } from '@fixtures';

/** KAN-1-AC1: a user with the Scheduler role (QA_SCHEDULER_EMAIL / QA_SCHEDULER_PASSWORD, via its saved session) can open the Scheduler Dashboard and sees the speciality tiles. */
test.describe('Dashboard scheduler access', () => {
  test.use({ role: 'scheduler' });

  test('scheduler can sign in and see the Scheduler Dashboard tiles', { tag: ['@smoke'] }, async ({ dashboardPage }) => {
    await dashboardPage.navigate();

    await dashboardPage.expectTilesVisible();
  });
});
