import { test } from '@fixtures';

/** Public seed for browser agents: opens the sign-in page, signed out. */
test.describe('Seed', () => {
  test('seed', async ({ loginPage }) => {
    await loginPage.navigate();
  });
});
