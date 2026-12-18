import { defineConfig } from 'vitest/config';
import path from 'node:path';

const aliases = {
  '@': path.resolve(__dirname, './src'),
  '@/core': path.resolve(__dirname, './src/core'),
  '@/components': path.resolve(__dirname, './src/components'),
  '@/db': path.resolve(__dirname, './src/infrastructure/database'),
  '@/infrastructure': path.resolve(__dirname, './src/infrastructure'),
};

export default defineConfig({
  oxc: {
    jsx: {
      runtime: 'automatic',
    },
  },
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    include: ['test/**/*.{test,spec}.ts', 'src/**/*.{test,spec}.ts'],
    exclude: ['node_modules', 'dist', '.next', 'Docs', 'Old'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/core/**/*.ts', 'src/infrastructure/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/**/index.ts'],
    },
    alias: aliases,
  },
  resolve: {
    alias: aliases,
  },
});
