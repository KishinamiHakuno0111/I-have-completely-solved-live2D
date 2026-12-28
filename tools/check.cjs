'use strict';
const fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url'),
  { chromium } = require('playwright'),
  sharp = require('sharp'),
  assert = require('node:assert/strict');
process.chdir(path.resolve(__dirname, '../dist'));
fs.mkdirSync('proof', { recursive: true });
const pagefile = pathToFileURL(path.resolve('stage.html')).href;
async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1450, height: 940 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.log('ERR', m.text());
    });
    await page.route(/^https?:/, (r) => r.abort());
    await page.goto(pagefile);
    await page.waitForFunction(
      () => !document.getElementById('fault').hidden || (typeof ready !== 'undefined' && ready),
    );
    const msg = await page.locator('#fault').textContent();
    if (msg) throw Error(msg);
    await page.evaluate(() => {
      opts.paused = true;
      frameState = sample(2.93, 0, true);
      drawScene(frameState, view);
      label(lines[0]);
    });
    await page.screenshot({ path: 'proof/preview.jpg', quality: 93 });
    console.log(
      'loaded',
      await page.evaluate(() => [gl.getError(), gl.getParameter(gl.MAX_TEXTURE_SIZE), view]),
    );
    await page.evaluate(() => {
      opts.auto = false;
      opts.paused = true;
      opts.mouse = [0, 0];
      opts.look = [0, 0];
      opts.since = -90;
      window.test = (cx, cy, w, h, z, changes = {}) => {
        canvas.width = w;
        canvas.height = h;
        const data = {
          pose: [0, 0, 0, 0],
          eye: [0, 0, 0, 0],
          lip: [0, 0, 0, 0],
          mood: [0, 0, 0, 0],
          dynamics: [0, 0, 0, 0],
          sway: [0, 0, 0, 0],
          ...changes,
        };
        drawScene(data, [cx, cy, (2 * z) / w, (-2 * z) / h]);
        return canvas.toDataURL('image/png').split(',')[1];
      };
    });
    async function img(...args) {
      return Buffer.from(await page.evaluate((a) => window.test(...a), args), 'base64');
    }
    const white = '#b7d6dd';
    async function sheet(file, cols, w, h, imgs) {
      const cells = imgs.map((input, i) => ({
        input,
        left: (i % cols) * w,
        top: Math.floor(i / cols) * h,
      }));
      await sharp({
        create: {
          width: w * cols,
          height: h * Math.ceil(imgs.length / cols),
          channels: 3,
          background: white,
        },
      })
        .composite(cells)
        .png()
        .toFile('proof/' + file + '.png');
    }
    const pictures = [];
    for (const v of [0, 0.25, 0.5, 0.65, 0.8, 1]) {
      pictures.push(await img(1026, 620, 520, 340, 1.2, { eye: [v, v, 0, 0], lip: [v, 0, 0, 0] }));
    }
    await sheet('blink-test', 3, 520, 340, pictures);
    const poses = [
      {
        pose: [0.164, -0.109, 0.103, 1],
        sway: [20, 5, -0.171, 0.25],
        dynamics: [11, 12, 0, 0.14],
        lip: [0.68, 0.35, 0, 0],
      },
      {
        pose: [-0.164, 0.112, -0.095, -1],
        sway: [-22, -5, 0.154, -0.2],
        dynamics: [-10, -10, 0, -0.16],
        eye: [1, 1, 0, 0],
      },
    ];
    const heads = [];
    for (const pose of poses) heads.push(await img(1030, 678, 760, 900, 1, pose));
    await sheet('extremes', 2, 760, 900, heads);
    const bodies = [];
    for (const pose of poses) bodies.push(await img(1100, 1150, 800, 900, 0.36, pose));
    await sheet('bodies', 2, 800, 900, bodies);
    const alphaAudit = await page.evaluate(() => {
      // An inner window deliberately excludes outer wisps and transparent spaces between locks.
      canvas.width = 360;
      canvas.height = 665;
      const target = [1040, 707.5, 2 / 360, -2 / 665],
        buf = new Uint8Array(360 * 665 * 4);
      let weak = 0,
        low = 255,
        first = [],
        count = 0;
      const poses = [];
      for (const ya of [-0.15, 0, 0.15])
        for (const pi of [-0.1, 0.1])
          for (const ro of [-0.11, 0.11])
            for (const b of [-1, 1]) {
              let f = sample(0, 0, true);
              f.pose = [ya, pi, ro, b];
              f.sway = [20 * b, 5 * b, 0.105 * b, 0.22 * b];
              f.lip = [0.8, 0.4, 0.2, 0];
              poses.push(f);
            }
      opts.auto = true;
      start = 0;
      for (let ix = 0; ix < 156; ix++) poses.push(sample(ix / 6, 0.16, true));
      for (const frame of poses) {
        drawScene(frame, target);
        gl.readPixels(0, 0, 360, 665, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (let j = 3; j < buf.length; j += 4) {
          const val = buf[j];
          low = Math.min(low, val);
          if (val < 227) {
            if (first.length < 7)
              first.push([count, 860 + ((j >> 2) % 360), 1039 - Math.floor(j / 1440), val]);
            weak++;
          }
        }
        count++;
      }
      opts.auto = false;
      return { count, low, weak, first };
    });
    console.log('head and collar coverage', alphaAudit);
    const checks = await page.evaluate(() => {
      const click = (q) => document.querySelector(q).click();
      let states = [];
      for (const b of $$('#faces button')) {
        b.click();
        states.push(opts.face);
      }
      for (const b of $$('#acts button')) {
        b.click();
        states.push(opts.action);
      }
      click('#speed');
      click('#say');
      const testSpeech = !!opts.speech;
      click('#say');
      click('#auto');
      click('#pause');
      click('[data-cam=full]');
      click('button[data-bg=ink]');
      return {
        states,
        auto: opts.auto,
        paused: opts.paused,
        speed: opts.speed,
        cam: opts.cam,
        bg: stage.dataset.bg,
        testSpeech,
        webgl: gl.getError(),
      };
    });
    assert.deepEqual(checks, {
      states: [0, 1, 2, 3, 'nod', 'tilt', 'shake', 'wink', 'eat', 'tail'],
      auto: true,
      paused: true,
      speed: 0.5,
      cam: 'full',
      bg: 'ink',
      testSpeech: true,
      webgl: 0,
    });
    const cmp = page.locator('#compare');
    await cmp.hover();
    await page.mouse.down();
    assert.equal(await page.locator('#original').isVisible(), true);
    await page.mouse.up();
    assert.equal(await page.locator('#original').isVisible(), false);
    await page.locator('#pause').click();
    await page.waitForFunction(() => !opts.paused);
    await page.locator('#pause').click();
    assert.equal(await page.evaluate(() => opts.paused), true);
    await page.locator('#line').fill('等我吃完这一口。');
    await page.locator('#say').click();
    await page.waitForFunction(() => frameState.lip[0] > 0.24);
    await page.locator('#say').click();
    await page.waitForFunction(() => frameState.lip[0] < 0.02);
    await page.locator('#pause').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('[data-cam="half"]').click();
    await page.screenshot({ path: 'proof/mobile.jpg', quality: 90 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    fs.writeFileSync(
      'proof/qa.json',
      JSON.stringify(
        {
          checks,
          overflow,
          errors,
          alphaAudit,
          compare: 'passed',
          pause: 'passed',
          textJawAndStop: 'passed',
        },
        null,
        2,
      ),
    );
    assert.deepEqual(errors, []);
    assert.equal(overflow, 0);
    assert.equal(alphaAudit.count, 24 + 156);
    assert.equal(alphaAudit.weak, 0);
    console.log(checks, overflow, errors);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
