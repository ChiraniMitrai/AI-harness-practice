import { test as base } from '@playwright/test';
import { CleanupRegistry } from '../scripts/qa-harness/lib/data-cleanup.js';

/**
 * Module data-cleanup. Every record a test creates:
 *   const name = testData.name('Order');          // "<run prefix>-Order"
 *   …create it…
 *   testData.track('order', name, () => ordersPage.deleteByName(name));
 * Teardown deletes all tracked records (newest first), even when the test failed, and fails the
 * test if any delete failed, listing what is left behind. Never touch records without the prefix.
 */
export const dataTest = base.extend<{ testData: CleanupRegistry }>({
  testData: async ({}, use, testInfo) => {
    const prefix = process.env.QA_RUN_PREFIX;
    if (!prefix) throw new Error('QA_RUN_PREFIX is not set (playwright.config.ts sets it once per run)');
    const registry = new CleanupRegistry(prefix);
    await use(registry);
    const { deleted, failed } = await registry.cleanup();
    if (deleted.length || failed.length) {
      await testInfo.attach('data-cleanup', { body: JSON.stringify({ prefix, deleted, failed }, null, 2), contentType: 'application/json' });
    }
    if (failed.length) {
      throw new Error(`data-cleanup: ${failed.length} record(s) left behind: ${failed.map((f) => `${f.kind} ${f.id} (${f.error})`).join('; ')}`);
    }
  },
});
