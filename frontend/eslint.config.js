import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'coverage/'] },
  js.configs.recommended,
  ...reactHooks.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react },
    rules: { 'react/jsx-uses-vars': 'error' },
  },
  { files: ['*.config.js'], languageOptions: { globals: globals.node } },
  { files: ['**/*.test.{js,jsx}'], languageOptions: { globals: globals.jest } },
];
