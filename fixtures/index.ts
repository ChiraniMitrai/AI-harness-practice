import { expect, mergeTests } from '@playwright/test';
import { authTest } from './auth.fixtures';
import { dataTest } from './data.fixtures';
import { pageTest } from './page.fixtures';

/** The ONLY place specs import { test, expect } from (I1). */
export const test = mergeTests(authTest, pageTest, dataTest);
export { expect };
