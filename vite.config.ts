import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Three.js is ~570 kB and is already split into its own lazily loaded chunk.
  build: { chunkSizeWarningLimit: 700 },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
