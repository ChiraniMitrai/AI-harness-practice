import { test } from '@fixtures';
import { appData } from '@data/shared/app.data';

/** Signed-in seed for browser agents: the project ("Seed (<ROLE>)") sets the role, so the session is already loaded. */
test.describe('Seed (signed in)', () => {
  test('seed', async ({ page }) => {
    await page.goto(appData.homePath);
  });
});
