import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: true,
      restoreMocks: true,
      clearMocks: true,
      testTimeout: 30_000,
      hookTimeout: 30_000,
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
    },
  }),
);
