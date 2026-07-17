import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // 'server-only' chỉ tồn tại trong Next.js runtime; mock để vitest node env không lỗi.
      'server-only': path.resolve(__dirname, 'tests/__mocks__/server-only.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.{test,spec,bench}.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
});
