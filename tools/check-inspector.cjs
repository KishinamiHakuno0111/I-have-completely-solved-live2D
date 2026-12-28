'use strict';
// Optional browser smoke test. Run locally by default, or with --live after a Pages build.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const live = process.argv.includes('--live');
const base = live
  ? 'https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/'
  : pathToFileURL(path.join(__dirname, '../index.html')).href;
const output = path.join(__dirname, '../dist/proof');

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1240, height: 824 },
      reducedMotion: 'reduce',
      locale: 'en-US',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (!r.ok() && r.status() >= 400) errors.push(r.url()); });
    const parts = page.locator('#parts button');
    for (const lang of ['zh', 'en']) {
      await page.goto(base + '?lang=' + lang, {waitUntil:'load'});
      await page.waitForFunction(() => document.querySelectorAll('#parts button').length === 15
        || !document.querySelector('#fault').hidden);
      assert.equal(await page.locator('#fault').textContent(), '');
      assert.equal(await page.locator('html').getAttribute('lang'), lang === 'en' ? 'en' : 'zh-CN');
      assert.equal(await parts.count(),15);
      await page.waitForFunction(() => document.querySelector('canvas').width > 300);
      await page.screenshot({path:path.join(output,'inspector-'+lang+'.png'),fullPage:true});
    }
    assert.equal(await page.locator('#label').innerText(),'All 15 parts');
    const canvas = page.locator('canvas');
    const initial = await canvas.screenshot();
    await page.getByRole('button',{name:'Play',exact:true}).click();
    await page.waitForTimeout(360);
    await page.getByRole('button',{name:'Pause',exact:true}).click();
    assert(!initial.equals(await canvas.screenshot()), 'Animation did not change the frame');
    await page.locator('[data-cam=face]').click();
    await page.locator('#reset').click();
    await page.getByRole('slider',{name:'Nod'}).fill('4.5');
    await parts.nth(3).click();
    await page.locator('#wire').uncheck();
    assert.match(await page.locator('#label').innerText(),/Neck/);
    await page.locator('#language').click();
    assert.match(await page.locator('#label').innerText(),/颈部/);
    assert.equal(await page.getByRole('slider',{name:'点头'}).inputValue(),'4.5');
    assert.equal(await page.locator('#wire').isChecked(),false);
    assert.equal(await page.locator('[data-cam=face]').getAttribute('aria-pressed'),'true');
    if (live) assert.equal(new URL(page.url()).searchParams.get('lang'),'zh');
    await page.locator('#language').click();
    for(const i of [0,14]){
      await parts.nth(i).click();
      assert.equal(await page.locator('#camera [aria-pressed=true]').innerText(),i===0?'Full':'Head');
    }
    await page.locator('#all').click();
    for(const width of [390, 360, 320]) {
      await page.setViewportSize({width,height:844});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      assert.equal(await parts.evaluateAll(nodes=>nodes.some(n=>n.scrollWidth>n.clientWidth)),false);
      if(width===390) await page.screenshot({path:path.join(output,'inspector-mobile.png'),fullPage:true});
    }
    assert.equal(await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError()),0);
    await page.addInitScript(()=>{ HTMLCanvasElement.prototype.getContext=()=>null; });
    await page.goto(base);
    assert.match(await page.locator('#fault').innerText(),/WebGL2/);
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await page.locator('#language').click();
    assert.match(await page.locator('#fault').innerText(),/动图/);
    assert.deepEqual(errors,[]);
    console.log('Passed for '+base+' — locales, motion, camera, selection, narrow screens and fallback.');
  } finally {
    await browser.close();
  }
}
check().catch(e=>{console.error(e);process.exitCode=1;});
