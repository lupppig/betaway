import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** @param {string[]} group @param {string} message */
function forbidImports(group, message) {
  return {
    'no-restricted-imports': ['error', { patterns: [{ group, message }] }],
  };
}

export default tseslint.config(
  { ignores: ['**/dist/**', '**/.next/**', '**/generated/**', '**/next-env.d.ts'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  // Architectural boundaries. docs/engineering.md explains them.
  {
    files: ['apps/api/src/modules/*/domain/**'],
    rules: forbidImports(
      [
        '@nestjs/*',
        'express',
        'ioredis',
        '**/generated/**',
        '**/application/**',
        '**/infrastructure/**',
        '**/presentation/**',
      ],
      'Domain code holds business rules only.',
    ),
  },
  {
    files: ['apps/api/src/modules/*/application/**'],
    rules: forbidImports(
      ['express', 'ioredis', '**/generated/**', '**/presentation/**', '../infrastructure/**'],
      'Application code depends on abstractions, not on HTTP or the database.',
    ),
  },
  {
    files: ['apps/web/components/**', 'apps/web/lib/**'],
    rules: forbidImports(
      ['@/features/*', '@/app/*', '**/features/**', '**/app/**'],
      'Shared code must not know about features or routes.',
    ),
  },
  {
    files: ['apps/web/features/**'],
    rules: forbidImports(['@/app/*', '**/app/**'], 'Features must not depend on routes.'),
  },
);
