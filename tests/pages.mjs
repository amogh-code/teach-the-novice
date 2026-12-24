// Opens every page at every size and looks for the things that go wrong on real screens.
//
//   node tests/pages.mjs [address] [sizes, like 390x844,1440x900]     needs Playwright
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:5199';
const SIZES = (process.argv[3] ?? '1440x900,1280x680,820x1180,390x844,360x640,320x568')
  .split(',')
  .map((s) => s.split('x').map(Number));
const PAGES = ['index.html', 'product.html', 'about.html', 'made.html', 'play.html'];
const live = base.startsWith('https');

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  proxy: live && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
});
let failed = 0;
for (const [width, height] of SIZES)
  for (const path of PAGES) {
    const touch = width < 1000;
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
      ignoreHTTPSErrors: live,
    });
    const page = await context.newPage();
    const wrong = [];
    page.on('pageerror', (e) => wrong.push(`error: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && wrong.push(`error: ${m.text()}`));
    await page.goto(`${base}/${path}`);
    await page.waitForTimeout(2200);
    wrong.push(
      ...(await page.evaluate(
        async ([width, touch, lesson]) => {
          const out = [];
          const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
          const box = (e) => e.getBoundingClientRect();
          for (const d of document.querySelectorAll('details')) d.open = true;
          // Something you can start with has to be on the first screen.
          const starts = [...document.querySelectorAll('.start, .tab.go')].filter((e) => {
            const r = box(e);
            return (
              r.width &&
              r.bottom <= innerHeight &&
              r.top >= 0 &&
              getComputedStyle(e).visibility === 'visible'
            );
          });
          if (!lesson && !starts.length) out.push('no Start on the first screen');
          // The corner with the credit stays clear of buttons on the first screen.
          for (const e of document.querySelectorAll('main a, main button, header a, main input')) {
            const r = box(e);
            if (
              r.width &&
              r.left < 230 &&
              r.right > 0 &&
              r.bottom > innerHeight - 60 &&
              r.top < innerHeight - 8
            )
              out.push(`under the credit: ${(e.textContent || e.id).trim().slice(0, 30)}`);
          }
          for (const e of document.querySelectorAll('a[href], button, input, summary')) {
            if (!e.offsetParent || e.closest('.thumb, amogh-signature')) continue;
            e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
            await frame();
            const r = box(e);
            const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            const name = (e.textContent || e.getAttribute('aria-label') || e.id)
              .trim()
              .slice(0, 30);
            if (!top || !(e === top || e.contains(top) || top.contains(e)))
              out.push(`covered: ${name} by ${top?.className || top?.tagName}`);
            if (touch && !e.closest('.wall') && r.height < 43.5)
              out.push(`small: ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
          for (const img of document.images) {
            img.scrollIntoView({ block: 'center' });
            await img.decode().catch(() => {});
            if (!img.naturalWidth) out.push(`picture missing: ${img.currentSrc}`);
          }
          // Phones widen the page to fit whatever sticks out, so compare with the real screen.
          const wide = document.documentElement.scrollWidth;
          if (wide > width) out.push(`${wide - width}px too wide`);
          return out;
        },
        [width, touch, path === 'play.html'],
      )),
    );
    if (wrong.length) failed++;
    console.log(
      `${width}x${height} ${path}`,
      wrong.length ? [...new Set(wrong)].slice(0, 8) : 'ok',
    );
    await context.close();
  }
await browser.close();
process.exitCode = failed ? 1 : 0;
