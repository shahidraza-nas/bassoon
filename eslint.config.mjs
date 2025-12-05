import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    rules: {
      /*
       * Enforce no explicit any types
       */
      '@typescript-eslint/no-explicit-any': 'error',
      
      /*
       * Warn on unused variables
       */
      '@typescript-eslint/no-unused-vars': ['warn', { 
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_' 
      }],
      
      /*
       * Disallow console.log in production code
       */
      'no-console': ['error', { allow: ['warn', 'error'] }],
      
      /*
       * Enforce multiline comments (starred-block style)
       */
      'multiline-comment-style': ['error', 'starred-block'],
      
      /*
       * Enforce consistent type imports
       */
      '@typescript-eslint/consistent-type-imports': ['error', {
        prefer: 'type-imports',
      }],
      
      /*
       * Disallow empty functions
       */
      '@typescript-eslint/no-empty-function': 'warn',
      
      /*
       * Require explicit return types on functions
       */
      '@typescript-eslint/explicit-function-return-type': ['warn', {
        allowExpressions: true,
        allowTypedFunctionExpressions: true,
      }],
    },
  },
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.pnpm-store/**',
      '**/coverage/**',
      '**/*.config.js',
      '**/*.config.mjs',
      '**/*.example.ts',
    ],
  },
];
