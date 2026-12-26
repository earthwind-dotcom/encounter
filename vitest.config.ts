import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // `server-only` throws outside a React Server environment; tests run the server code directly.
      'server-only': path.resolve(__dirname, 'tests/empty.ts'),
      // Compiled away by Next; outside a route it throws, as it does in a server action.
      'next/root-params': path.resolve(__dirname, 'tests/root-params.ts'),
    },
  },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 30_000 },
});
