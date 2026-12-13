import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] }
  : { channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('Unavailable'));
  });
  const changes = [];
  for (let x = -5; x <= 5; x++) for (let z = 5; z <= 18; z++) changes.push([x + ',20,' + z, 3]);
  const snapshot = { version: 1, seed: 42, generatorVersion: 2, changes, gameMode: 'survival',
    position: { x: 3, y: 21.3, z: 12 }, yaw: 0, pitch: 0 };
  const world = { id: 'ridge', name: '山谷', seed: 42, revision: 0, updatedAt: new Date().toISOString(), blockCount: 0, snapshot };
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: path.endsWith('/me') ? { id: 'hiker', name: '测试' }
      : path.endsWith('/worlds') ? [world] : path.endsWith('/save') ? { revision: 1 } : world });
  });
  async function enter() {
    await page.goto(process.env.TEST_WEB_URL ?? 'http://localhost:5173');
    await page.getByRole('button', { name: '进入 山谷' }).click();
    const recover = page.getByRole("button", { name: "继续云端版本" });
    await recover.or(page.locator("#play")).waitFor();
    if (await recover.isVisible()) await recover.click();
    await page.waitForFunction(() => window.__voxel?.getState().ready);
    await page.click('#play');
    await page.waitForFunction(() => window.__voxel.getState().active);
  }
  await enter();
  await page.keyboard.press('p');
  await page.fill('#pin-name', '松林');
  await page.click('#pin-form button');
  await page.fill('#pin-name', ' 松林 ');
  await page.click('#pin-form button');
  assert.match(await page.innerText('#pin-status'), /已使用/);
  assert.equal(await page.locator('#pin-list li').count(), 2);
  await page.click('#pins-panel-close');
  await page.click('#resume');
  await page.keyboard.press('m');
  await page.getByText('松林 · 已到达').waitFor();
  await enter();
  await page.getByText('松林 · 已到达').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#open-pins');
  assert.ok(await page.locator('#pins-panel').evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.getByText('删除', { exact: true }).click();
  await page.getByText('确认删除').click();
  assert.equal(await page.locator('#pin-list li').count(), 1);
  await page.click('#pins-panel-close');
  await page.click('#menu-pins');
  await page.click('#pin-list button');
  await page.click('#pins-panel-close');
  await page.click('#resume');
  await page.getByText('出生点 · 3 格').waitFor();
  world.id = 'valley';
  await enter();
  assert.ok(await page.isHidden('#pin-guide'));
  snapshot.health = 1;
  snapshot.position.y = 34;
  await enter();
  await page.click('#respawn-death');
  await page.locator('#pin-label').filter({ hasText: '最近阵亡' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Waypoint navigation, persistence, narrow layout, world isolation and death recovery passed.');
} finally {
  await browser.close();
}
