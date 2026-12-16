import js from '@eslint/js'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      'public/app.js',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      '.wrangler/**',
      'worker-configuration.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // The Worker's only log is the console. Unexpected keys and failed fetches must be logged.
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
)
