import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    // Three pages: the cover, the lesson, and how it works.
    rollupOptions: { input: { index: 'index.html', play: 'play.html', how: 'how.html' } },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
