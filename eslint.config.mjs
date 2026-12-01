import nextVitals from 'eslint-config-next/core-web-vitals';
import tsParser from '@typescript-eslint/parser';

const config = [
  ...nextVitals,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: tsParser },
  },
  {
    ignores: ['node_modules/**', '.next/**', '*.config.*'],
  },
];

export default config;
