import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const outputDir = resolve(root, 'reports/qualification');
await mkdir(outputDir, { recursive: true });
const server = spawn(process.execPath, ['scripts/serve.mjs'], {
  cwd: root,
  env: { ...process.env, FLORAFORGE_PORT: process.env.FLORAFORGE_PORT ?? '4173', FLORAFORGE_STATIC_ROOT: resolve(root, '.pages-site') },
  stdio: ['ignore', 'pipe', 'pipe']
});
let serverOutput = '';
server.stdout.setEncoding('utf8').on('data', chunk => { serverOutput += chunk; });
server.stderr.setEncoding('utf8').on('data', chunk => { serverOutput += chunk; });

async function waitForServer() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const url = serverOutput.match(/FloraForge local server: (http:\/\/127\.0\.0\.1:\d+\/floraforge\/)/)?.[1];
    if (url) return url;
    if (server.exitCode !== null) throw new Error(`Local server exited: ${serverOutput}`);
    await new Promise(resolveWait => setTimeout(resolveWait, 100));
  }
  throw new Error(`Timed out waiting for the local server: ${serverOutput}`);
}

let browser;
try {
  const baseUrl = await waitForServer();
  browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const failures = [];
  const badResponses = [];
  const externalRequests = [];
  page.on('pageerror', error => failures.push(`pageerror: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') failures.push(`console: ${message.text()}`); });
  page.on('response', response => { if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`); });
  page.on('request', request => { if (new URL(request.url()).origin !== new URL(baseUrl).origin) externalRequests.push(request.url()); });

  const response = await page.goto(baseUrl, { waitUntil: 'networkidle' });
  assert.equal(response?.status(), 200, 'the FloraForge case study should load');
  assert.equal(await page.title(), 'FloraForge — Elito Pavi');
  assert.equal(await page.locator('.gallery img').count(), 4, 'the gallery should contain four selected renders');
  await page.locator('.gallery img').evaluateAll(async images => { await Promise.all(images.map(image => image.decode())); });
  const imageState = await page.locator('.gallery img').evaluateAll(images => images.map(image => ({ src: image.getAttribute('src'), width: image.naturalWidth, height: image.naturalHeight, alt: image.alt })));
  assert.ok(imageState.every(image => image.width > 0 && image.height > 0 && image.alt.length > 0), `all gallery images must load and have alt text: ${JSON.stringify(imageState)}`);
  assert.ok(await page.getByRole('heading', { name: /Flora Forge/ }).isVisible());
  assert.ok(await page.getByRole('link', { name: /Repository history/ }).isVisible());
  const desktopWidth = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
  assert.ok(desktopWidth.document <= desktopWidth.viewport, `desktop horizontal overflow: ${JSON.stringify(desktopWidth)}`);
  await page.screenshot({ path: resolve(outputDir, 'flora-desktop-1920x1080.png') });
  await page.screenshot({ path: resolve(outputDir, 'flora-desktop-full.png'), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve(outputDir, 'flora-mobile-390x844.png') });
  await page.screenshot({ path: resolve(outputDir, 'flora-mobile-full.png'), fullPage: true });
  const mobileWidth = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
  assert.ok(mobileWidth.document <= mobileWidth.viewport, `mobile horizontal overflow: ${JSON.stringify(mobileWidth)}`);
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(() => document.activeElement?.tagName === 'A'), 'keyboard navigation should focus a link');
  assert.deepEqual(badResponses, [], `failed local resources: ${badResponses.join(', ')}`);
  assert.deepEqual(externalRequests, [], `unexpected external requests: ${externalRequests.join(', ')}`);
  assert.deepEqual(failures, [], `browser errors: ${failures.join(' | ')}`);
  const result = { status: 'PASS', title: await page.title(), images: imageState, desktop: desktopWidth, mobile: mobileWidth, externalRequests: externalRequests.length, browserErrors: failures.length };
  await writeFile(resolve(outputDir, 'flora-showcase-validation.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
} finally {
  if (browser) await browser.close();
  server.kill();
  await new Promise(resolveExit => {
    if (server.exitCode !== null) resolveExit();
    else { server.once('exit', resolveExit); setTimeout(resolveExit, 2_000); }
  });
}
