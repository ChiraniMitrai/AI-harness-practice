// @ts-check
import tseslint from 'typescript-eslint';

const ROUTE_CALLS = '/^(goto|waitForURL|toHaveURL|toMatch|toContain|toBe|toEqual|startsWith|endsWith|includes)$/';

export default tseslint.config(
  { ignores: ['node_modules/**', 'out/**', 'test-results/**', 'playwright-report/**', '.qa-runs/**', 'qa-harness/**'] },
  ...tseslint.configs.recommended,
  {
    // Harness module scripts are plain CommonJS (package.json "type": "commonjs"), run by node directly.
    files: ['scripts/**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: { require: 'readonly', module: 'writable', __dirname: 'readonly', process: 'readonly', console: 'readonly' } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['tests/**/*.ts'],
    rules: {
      // I1 — specs import { test, expect } from @fixtures only
      'no-restricted-imports': [
        'error',
        { paths: [{ name: '@playwright/test', message: 'I1: import { test, expect } from "@fixtures".' }] },
      ],
      // I4 — no first-party route literals or URL regexes in specs; read them from data/shared/<feature>.data.ts
      'no-restricted-syntax': [
        'error',
        {
          selector: `CallExpression[callee.property.name=${ROUTE_CALLS}] > Literal[value=/^\\//]`,
          message: 'I4: route literal in a spec. Use the path from data/shared/<feature>.data.ts.',
        },
        {
          selector: `CallExpression[callee.property.name=${ROUTE_CALLS}] > TemplateLiteral > TemplateElement[value.raw=/^\\//]`,
          message: 'I4: route literal in a spec. Use the path from data/shared/<feature>.data.ts.',
        },
        {
          selector: `CallExpression[callee.property.name=${ROUTE_CALLS}] > Literal[regex]`,
          message: 'I4: URL regex in a spec. Build it from the feature data file.',
        },
        {
          selector: 'CallExpression[callee.property.name=/^(goto|waitForURL|toHaveURL)$/] > Literal[value=/^https?:/]',
          message: 'I4: absolute URL in a spec. Use baseURL + the data-file path.',
        },
      ],
    },
  },
);
