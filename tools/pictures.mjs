// Takes every picture on the site by playing the real lesson in a real browser.
//
//   npx vite --port 5199        in one terminal
//   node tools/pictures.mjs     in another (needs Playwright, and ffmpeg or cwebp for .webp)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:5199';
const only = process.argv[3];
const out = new URL('../public/pics/', import.meta.url).pathname;
const tmp = join(tmpdir(), 'novice-pictures');
mkdirSync(out, { recursive: true });
mkdirSync(tmp, { recursive: true });

const SIZES = {
  '': { viewport: { width: 1200, height: 760 }, deviceScaleFactor: 1.25 },
  '-p': {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
};
const PUPILS = [
  'fractions',
  'subtraction',
  'negatives',
  'order',
  'percent',
  'equations',
  'brackets',
  'slopes',
];

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const save = (png, name, width) => {
  const from = join(tmp, `${name}.png`);
  writeFileSync(from, png);
  execFileSync('python3', [
    '-c',
    'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");w=int(sys.argv[3]);i=i if i.width==w else i.resize((w,round(i.height*w/i.width)),Image.LANCZOS);i.save(sys.argv[2],quality=82,method=6)',
    from,
    join(out, `${name}.webp`),
    String(width),
  ]);
  rmSync(from);
};
const wants = (name) => !only || name.startsWith(only);

/** The lesson, with a way to ask it which choice is right, so the script can teach properly. */
async function lesson(page, subject) {
  await page.route(/signature\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.route(/src\/app\/main\.ts/, async (route) => {
    const res = await route.fetch();
    const hook = `import { Lesson as L } from '/src/engine/lesson.ts';
      const choices = L.prototype.choices;
      L.prototype.choices = function (s) { window.step = s; return choices.call(this, s); };
      const offer = L.prototype.offer;
      L.prototype.offer = function (n) { const l = offer.call(this, n); window.worth = l.map((x) => this.worth(x)); return l; };
      const attempt = L.prototype.try;
      L.prototype.try = function () { return (window.attempt = attempt.call(this)); };\n`;
    await route.fulfill({
      response: res,
      body: hook + (await res.text()).replace('new Stage()', 'window.stage = new Stage()'),
    });
  });
  await page.goto(`${base}/play.html#${subject}`);
  await page.waitForFunction(() => document.querySelector('#stage').dataset.phase === 'pick');
  await page.waitForTimeout(2600);
}

const parts = {};
for (const [tail, size] of Object.entries(SIZES)) {
  const width = tail ? 780 : 1500;
  // Everyone's first page.
  for (const subject of PUPILS.filter((s) => wants(`open-${s}`))) {
    const context = await browser.newContext(size);
    const page = await context.newPage();
    await lesson(page, subject);
    save(await page.screenshot(), `open-${subject}${tail}`, width);
    await context.close();
  }
  if (only && !wants('week')) continue;

  // One evening's teaching, from the example to the night after it.
  const context = await browser.newContext(size);
  const page = await context.newPage();
  await lesson(page, 'fractions');
  const phase = () => page.evaluate(() => document.querySelector('#stage').dataset.phase);
  const until = (p) =>
    page.waitForFunction((p) => document.querySelector('#stage').dataset.phase === p, p, {
      timeout: 30000,
    });
  const shot = async (name) => save(await page.screenshot(), `${name}${tail}`, width);
  await page
    .locator('.card')
    .nth(await page.evaluate(() => worth.indexOf(Math.max(...worth))))
    .click();
  let steps = 0;
  let before = '';
  while ((await phase()) !== 'try') {
    if ((await phase()) === 'ask')
      await page
        .locator('.idea, .quiet')
        .last()
        .click({ timeout: 1500 })
        .catch(() => {});
    if (await page.locator('.chips .chip').count()) {
      await page.waitForTimeout(900);
      const right = await page.evaluate(() => stage.view.chip(step.hole, step.ctx, step.value));
      const all = await page.locator('.chips .chip').allTextContents();
      const fresh = all.join() !== before;
      if (fresh) steps++;
      before = all.join();
      if (fresh && steps === 3) {
        await shot('teach');
        // Where the four numbers go, measured on the page itself.
        parts[tail ? 'phone' : 'laptop'] = await page.evaluate(() =>
          ['#head', '#sum', '#tray .chips', '#week'].map((s) => {
            const r = document.querySelector(s).getBoundingClientRect();
            return [
              r.left / innerWidth,
              r.top / innerHeight,
              r.width / innerWidth,
              r.height / innerHeight,
            ].map((v) => +v.toFixed(3));
          }),
        );
      }
      if (all.includes(right))
        await page
          .locator('.chips .chip')
          .nth(all.indexOf(right))
          .click({ timeout: 1500 })
          .catch(() => {});
    }
    await page.waitForTimeout(150);
  }
  await page.locator('.big').first().waitFor();
  await page.waitForTimeout(900);
  await page
    .locator('.big')
    .nth((await page.evaluate(() => attempt.correct)) ? 0 : 1)
    .click();
  await page.waitForTimeout(1300);
  await shot('marked');
  await until('proof');
  await page.locator('.go').first().waitFor();
  await page.waitForTimeout(1800);
  await shot('proof');
  await page.locator('.go').first().click();
  await until('night');
  await page.waitForTimeout(1500);
  await shot('night');
  await context.close();
}
if (Object.keys(parts).length)
  writeFileSync(new URL('../data/parts.json', import.meta.url), `${JSON.stringify(parts)}\n`);

// The three doors on the front page are the first things on the pages behind them.
if (wants('to-')) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
  });
  const page = await context.newPage();
  await page.route(/signature\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  const crop = async (name, sel) => {
    const boxes = await Promise.all(sel.map((s) => page.locator(s).boundingBox()));
    const x0 = Math.min(...boxes.map((b) => b.x));
    const x1 = Math.max(...boxes.map((b) => b.x + b.width));
    const y0 = Math.min(...boxes.map((b) => b.y));
    const y1 = Math.max(...boxes.map((b) => b.y + b.height));
    const w = Math.max(x1 - x0, ((y1 - y0) * 4) / 3) + 24;
    const h = (w * 3) / 4;
    const clip = { x: (x0 + x1 - w) / 2, y: (y0 + y1 - h) / 2, width: w, height: h };
    save(await page.screenshot({ clip }), name, 900);
  };
  await page.goto(`${base}/product.html`);
  await page.locator('#lid').click();
  await page.waitForTimeout(2500);
  await page.addStyleTag({
    content:
      ':root { --edge: 0px !important } .shut { margin-right: 120px } .book::after { content: none } .slip, #yes, .talk, .tabs { visibility: hidden }',
  });
  await crop('to-product', ['#her']);
  await page.goto(`${base}/about.html`);
  await page.locator('#time').fill('3');
  await page.waitForTimeout(2500);
  await crop('to-about', ['#shut', '#open']);
  await page.goto(`${base}/made.html`);
  await page.locator('#mind').scrollIntoViewIfNeeded();
  await page.locator('#time').fill('5');
  await page.waitForTimeout(3000);
  await page.addStyleTag({ content: '.week > :last-child { visibility: hidden }' });
  await crop('to-made', ['#mind']);
  await context.close();
}
await browser.close();
