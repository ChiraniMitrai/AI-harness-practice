import { test } from '@fixtures';
import { storageStatePath } from '@config/auth';
import { requireBaseUrl } from '@config/urls';
import { resolveCredentials } from '@data/shared/auth.data';

/** Runs once per setup-<instance>-<role> project: signs in and saves the session (I6: credentials from env only). */
test('sign in and save session', async ({ loginPage, page }, testInfo) => {
  const { instance, role } = testInfo.project.metadata as { instance: string; role: string };
  requireBaseUrl(instance);
  const credentials = resolveCredentials(role, instance);

  await loginPage.navigate();
  await loginPage.signIn(credentials.email, credentials.password);
  await loginPage.expectSignedIn();

  await page.context().storageState({ path: storageStatePath(instance, role) });
});
