import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const PAGES = [
  ['index.html', 'Home'],
  ['product.html', 'Product'],
  ['about.html', 'About'],
  ['made.html', 'How it’s made'],
] as const;

/** Every page has the same paper tabs on its edge and the same last page. Written once, here. */
const shared = (): Plugin => ({
  name: 'shared-parts',
  transformIndexHtml: {
    order: 'pre',
    handler(html, { path }) {
      const here = path.split('/').pop() || 'index.html';
      const tab = ([file, name]: (typeof PAGES)[number]) =>
        `<a class="tab ${name[0]!.toLowerCase()}${name.length}" href="${file === 'index.html' ? './' : file}"${file === here ? ' aria-current="page"' : ''}>${name}</a>`;
      return html
        .replace(
          '<!-- tabs -->',
          `<nav class="tabs" aria-label="Pages">${PAGES.map(tab).join('')}<a class="tab go" href="play.html" data-start>Start</a></nav>`,
        )
        .replace(
          '<!-- thumb -->',
          '<a class="start thumb" href="play.html" data-start data-touch>Start</a><div class="turn" aria-hidden="true"></div>',
        )
        .replace(
          /<!-- shot:([\w-]+):(.+?) -->/g,
          (_, name, alt) =>
            `<picture><source media="(max-width: 760px)" srcset="./pics/${name}-p.webp" width="780" height="1688" />` +
            `<img src="./pics/${name}.webp" width="1500" height="950" loading="lazy" decoding="async" alt="${alt}" /></picture>`,
        )
        .replace('<!-- icon -->', '<link rel="icon" href="./icon.svg" type="image/svg+xml" />')
        .replace(
          '<!-- signature -->',
          '<script src="https://amogh-code.github.io/signature.js" defer></script>',
        );
    },
  },
});

const page = (name: string) => [name, `${name}.html`] as const;

export default defineConfig({
  base: './',
  plugins: [shared()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    rollupOptions: {
      input: Object.fromEntries(['index', 'product', 'about', 'made', 'how', 'play'].map(page)),
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
