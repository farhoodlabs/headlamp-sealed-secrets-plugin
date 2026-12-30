module.exports = {
  // Same set as the official Headlamp plugin template: "prettier" comes after the
  // Headlamp config so that formatting is left to prettier alone.
  extends: ['@headlamp-k8s/eslint-config', 'prettier', 'plugin:jsx-a11y/recommended'],
  overrides: [
    {
      files: ['src/components/*.tsx'],
      excludedFiles: ['**/*.test.tsx', '**/*.stories.tsx'],
      rules: {
        'no-restricted-syntax': [
          'error',
          {
            selector: 'JSXText[value=/[a-zA-Z]/]',
            message: 'Use useMessages() for visible text.',
          },
          {
            selector: 'JSXAttribute[name.name=/^(title|description|longDescription|label|aria-label|helperText|emptyMessage|confirmLabel|placeholder)$/] > Literal',
            message: 'Use useMessages() for labels and descriptions.',
          },
        ],
      },
    },
  ],
  rules: {
    // The Headlamp config loads this plugin without enabling its rules.
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'error',
    '@typescript-eslint/no-explicit-any': 'error',
  },
};
