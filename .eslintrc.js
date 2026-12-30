module.exports = {
  // Same set as the official Headlamp plugin template: "prettier" comes after the
  // Headlamp config so that formatting is left to prettier alone.
  extends: ['@headlamp-k8s/eslint-config', 'prettier', 'plugin:jsx-a11y/recommended'],
};
