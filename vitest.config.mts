import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: {
    'import.meta.env.UNDER_TEST': 'true',
    'process.env.NODE_ENV': '"test"',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    exclude: ['e2e/**', 'node_modules/**'],
    // The component tests render real Headlamp pages, which is slow on a busy machine.
    testTimeout: 30_000,
  },
});
