import path from 'node:path';
import {
  defineConfig,
  devices,
  type PlaywrightTestOptions,
  type PlaywrightWorkerOptions,
  type Project,
} from '@playwright/test';
import { featureInstances, featureProjectName, harness, setupProjectName } from './config/harness';
import { currentInstance } from './config/instances';
import { baseUrlFor } from './config/urls';
import { newRunPrefix } from './scripts/qa-harness/lib/data-cleanup.js';
import type { AuthOptions } from './fixtures/auth.fixtures';

/**
 * Projects are generated from qa-harness.config.json — never hand-listed per feature.
 *  - setup-<instance>-<role>       sign in once, save the session (headless)
 *  - Seed / Seed (<ROLE>)          seeds for browser agents, on the current INSTANCE
 *  - Chrome - <Feature> (<inst>)   one per feature × allowed instance
 */

// data-cleanup: one prefix per run, set before workers start so every worker inherits it.
process.env.QA_RUN_PREFIX ??= newRunPrefix();

const out = harness.paths.output;
const chrome = devices['Desktop Chrome'];

const projects: Project<PlaywrightTestOptions & AuthOptions, PlaywrightWorkerOptions>[] = [];

for (const inst of harness.instances) {
  for (const role of inst.roles) {
    projects.push({
      name: setupProjectName(inst.name, role),
      testDir: './tests/_setup',
      testMatch: /auth\.setup\.ts$/,
      metadata: { instance: inst.name, role },
      use: { ...chrome, baseURL: baseUrlFor(inst.name), headless: true },
    });
  }
}

const current = harness.instances.find((i) => i.name === currentInstance)!;

projects.push({
  name: 'Seed',
  testDir: './tests',
  testMatch: path.basename(harness.paths.seedPublic),
  metadata: { instance: current.name },
  use: { ...chrome, baseURL: baseUrlFor(current.name) },
});

for (const role of current.roles) {
  projects.push({
    name: `Seed (${role.toUpperCase()})`,
    testDir: './tests',
    testMatch: path.basename(harness.paths.seedAuth),
    dependencies: [setupProjectName(current.name, role)],
    metadata: { instance: current.name },
    use: { ...chrome, baseURL: baseUrlFor(current.name), role },
  });
}

for (const feature of harness.features) {
  for (const inst of featureInstances(harness, feature)) {
    projects.push({
      name: featureProjectName(feature.folder, inst.name),
      testDir: `./tests/${feature.folder}`,
      dependencies: inst.roles.map((role) => setupProjectName(inst.name, role)),
      metadata: { instance: inst.name, feature: feature.folder, changesData: feature.changesData },
      use: { ...chrome, baseURL: baseUrlFor(inst.name) },
    });
  }
}

export default defineConfig<AuthOptions>({
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  outputDir: `${out}/test-results`,
  reporter: [
    ['list'],
    ['html', { outputFolder: `${out}/playwright-report`, open: 'never' }],
  ],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects,
});
