import { test as base } from '@playwright/test';
import { storageStatePath } from '@config/auth';
import { currentInstance } from '@config/instances';

export interface AuthOptions {
  /** Role whose saved session the test uses; undefined = signed out. Set with test.use({ role: '<role>' }) or per project. */
  role: string | undefined;
}

interface AuthFixtures {
  instanceGuard: void;
}

export const authTest = base.extend<AuthFixtures & AuthOptions>({
  role: [undefined, { option: true }],

  storageState: async ({ role }, use) => {
    await use(role ? storageStatePath(currentInstance, role) : undefined);
  },

  /** Identity guard: a project bound to one instance must run with INSTANCE set to that instance. */
  instanceGuard: [
    async ({}, use, testInfo) => {
      const projectInstance = (testInfo.project.metadata as { instance?: string }).instance;
      if (projectInstance && projectInstance !== currentInstance) {
        throw new Error(
          `Project "${testInfo.project.name}" targets "${projectInstance}" but INSTANCE is "${currentInstance}". Set INSTANCE=${projectInstance}.`,
        );
      }
      await use();
    },
    { auto: true },
  ],
});
