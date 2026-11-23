import { test, expect } from '@fixtures';
import { resolveCredentials } from '@data/shared/auth.data';
import { loginData } from '@data/shared/login.data';

/** Sample spec proving the chain: config → URL → page registry → fixture → page object. Signed out. */
test.describe('Login page', () => {
  test('shows the sign-in form', { tag: ['@smoke'] }, async ({ loginPage }) => {
    await loginPage.navigate();

    await expect(loginPage.emailInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.submitButton).toBeEnabled();
  });

  test('rejects a valid email with an invalid password', { tag: ['@negative'] }, async ({ loginPage }) => {
    const { email } = resolveCredentials('admin');

    await loginPage.navigate();
    await loginPage.signIn(email, loginData.invalidPassword);

    await loginPage.expectStillOnLogin();
  });
});
