import { expect } from '@playwright/test';
import { BasePage } from '@lib/BasePage';
import { loginData } from '@data/shared/login.data';

/** Sign-in page (Tier 1: shared). Accessible names verified on qa, 2026-11-16. */
export class LoginPage extends BasePage {
  readonly path = loginData.path;

  readonly emailInput = this.page.getByRole('textbox', { name: 'Email', exact: true });
  readonly passwordInput = this.page.getByRole('textbox', { name: 'Password', exact: true });
  readonly submitButton = this.page.getByRole('button', { name: 'Log in', exact: true });
  readonly forgotPasswordLink = this.page.getByRole('link', { name: 'Forgotten your password?' });

  async signIn(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  /** Signed in = the sign-in form is gone. */
  async expectSignedIn(): Promise<void> {
    await expect(this.passwordInput).toBeHidden({ timeout: 30_000 });
  }

  /** Still on the sign-in form after a rejected attempt. */
  async expectStillOnLogin(): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(this.path, 'i'));
    await expect(this.passwordInput).toBeVisible();
  }
}
