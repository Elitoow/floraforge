import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { readGlb } from '../tests/io/glb-reader.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const captureDir = resolve(root, 'captures');
await mkdir(captureDir, { recursive: true });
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
  browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const failures = [];
  const externalRequests = [];
  page.on('pageerror', error => failures.push(`pageerror: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') failures.push(`console: ${message.text()}`); });
  page.on('request', request => { if (new URL(request.url()).origin !== new URL(baseUrl).origin) externalRequests.push(request.url()); });

  const response = await page.goto(baseUrl, { waitUntil: 'networkidle' });
  assert.equal(response?.status(), 200, 'the static application should load under /floraforge/');
  assert.ok(page.url().includes('/floraforge/'));

  const families = ['broadleaf', 'conifer', 'shrub', 'grass'];
  for (const family of families) {
    await page.locator('#family-select').selectOption(family);
    await page.locator('#mesh-status').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.querySelector('#mesh-status')?.textContent === 'GEOMETRY VALID');
    const lodCardCount = await page.locator('.lod-card').count();
    if (lodCardCount !== 3) console.error(JSON.stringify({ family, lodCardCount, status: await page.locator('#mesh-status').textContent(), body: (await page.locator('body').innerText()).slice(-900) }));
    assert.equal(lodCardCount, 3, `${family} should expose three generated LODs`);
    const counts = await page.locator('.lod-card .lod-count b').allTextContents();
    assert.equal(counts.length, 6);
    assert.ok(counts.every(value => Number(value.replaceAll(',', '')) > 0));
    await page.screenshot({ path: resolve(captureDir, `03h03-${family}.png`), fullPage: true });
  }

  await page.locator('#family-select').selectOption('broadleaf');
  await page.locator('#preset-select').selectOption('broadleaf-open');
  const downloads = [];
  const baselineDownloadEvent = page.waitForEvent('download');
  await page.locator('#download-glb').click();
  const baselineDownload = await baselineDownloadEvent;
  const baselineBytes = await readFile(await baselineDownload.path());
  await page.locator('#regenerate').click();
  await page.waitForFunction(() => document.querySelector('#mesh-status')?.textContent === 'GEOMETRY VALID');
  const repeatDownloadEvent = page.waitForEvent('download');
  await page.locator('#download-glb').click();
  const repeatedBytes = await readFile(await (await repeatDownloadEvent).path());
  assert.ok(baselineBytes.equals(repeatedBytes), 'same seed and parameters should reproduce identical downloaded GLB bytes');
  downloads.push({ type: 'determinism-check', sameSeedBytesEqual: true, bytes: baselineBytes.length });

  await page.locator('#seed-input').fill('h02-browser-seed');
  await page.waitForFunction(() => document.querySelector('#seed-readout')?.textContent === 'h02-browser-seed');
  const height = page.locator('#parameter-height');
  await height.focus();
  await height.press('ArrowRight');
  await page.waitForTimeout(150);
  const editedHeight = await height.inputValue();
  assert.ok(Number(editedHeight) > 0);
  await page.locator('#regenerate').click();
  await page.waitForFunction(() => document.querySelector('#mesh-status')?.textContent === 'GEOMETRY VALID');
  const changedDownloadEvent = page.waitForEvent('download');
  await page.locator('#download-glb').click();
  const changedBytes = await readFile(await (await changedDownloadEvent).path());
  assert.ok(!baselineBytes.equals(changedBytes), 'a changed seed/parameter must produce different GLB bytes');
  downloads.push({ type: 'changed-input-check', changedBytesDiffer: true, bytes: changedBytes.length });
  await page.locator('#view-side').click();
  await page.locator('.toggle-control').click();
  assert.equal(await page.locator('#wireframe-toggle').isChecked(), true);
  await page.locator('[data-lod="2"]').click();
  await page.screenshot({ path: resolve(captureDir, '03h03-lod-comparison.png'), fullPage: true });

  const glbEvent = page.waitForEvent('download');
  await page.locator('#download-glb').click();
  const glbDownload = await glbEvent;
  const glbPath = await glbDownload.path();
  const glbBytes = await readFile(glbPath);
  assert.equal(glbBytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(glbBytes.readUInt32LE(4), 2);
  assert.equal(glbBytes.readUInt32LE(8), glbBytes.length);
  const glb = readGlb(glbBytes);
  assert.ok(glb.primitiveCount > 0);
  downloads.push({ name: glbDownload.suggestedFilename(), bytes: glbBytes.length, type: 'GLB', primitives: glb.primitiveCount });

  const zipEvent = page.waitForEvent('download');
  await page.locator('#download-all-glb').click();
  const zipDownload = await zipEvent;
  const zipBytes = await readFile(await zipDownload.path());
  assert.equal(zipBytes.toString('ascii', 0, 2), 'PK');
  assert.ok(zipBytes.length > glbBytes.length);
  downloads.push({ name: zipDownload.suggestedFilename(), bytes: zipBytes.length, type: 'ZIP' });

  const jsonEvent = page.waitForEvent('download');
  await page.locator('#download-json').click();
  const jsonDownload = await jsonEvent;
  const jsonBytes = await readFile(await jsonDownload.path());
  const project = JSON.parse(jsonBytes.toString('utf8'));
  assert.equal(project.parameters.seed, 'h02-browser-seed');
  downloads.push({ name: jsonDownload.suggestedFilename(), bytes: jsonBytes.length, type: 'JSON' });

  const validFixture = await readFile(resolve(root, 'examples/conifer-tiered.json'));
  await page.locator('#import-json').setInputFiles({ name: 'conifer-tiered.json', mimeType: 'application/json', buffer: validFixture });
  await page.waitForFunction(() => document.querySelector('#seed-readout')?.textContent === 'conifer-tiered');
  assert.equal(await page.locator('#family-select').inputValue(), 'conifer');

  await page.locator('#import-json').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"schema":"wrong"}') });
  await page.locator('#form-error').waitFor({ state: 'visible' });
  assert.match(await page.locator('#form-error').textContent(), /Could not import project/i);
  const outOfRange = JSON.parse(validFixture.toString('utf8'));
  outOfRange.parameters.height = 1000;
  await page.locator('#import-json').setInputFiles({ name: 'out-of-range.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(outOfRange)) });
  await page.locator('#form-error').waitFor({ state: 'visible' });
  assert.match(await page.locator('#form-error').textContent(), /height/i);
  await page.locator('#import-json').setInputFiles({ name: 'conifer-tiered.json', mimeType: 'application/json', buffer: validFixture });
  await page.waitForFunction(() => document.querySelector('#mesh-status')?.textContent === 'GEOMETRY VALID');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const mobileWidths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
  assert.ok(mobileWidths.document <= mobileWidths.viewport, `mobile layout overflows horizontally: ${JSON.stringify(mobileWidths)}`);
  await page.screenshot({ path: resolve(captureDir, '03h03-mobile.png'), fullPage: true });

  assert.deepEqual(externalRequests, [], `unexpected external requests: ${externalRequests.join(', ')}`);
  assert.deepEqual(failures, [], `browser errors: ${failures.join(' | ')}`);
  const result = { status: 'PASS', baseUrl, chromium: await browser.version(), viewportDesktop: { width: 1366, height: 900 }, viewportMobile: { width: 390, height: 844 }, families, downloads, mobileWidths, externalRequests: externalRequests.length, browserErrors: failures.length, screenshots: 6 };
  await writeFile(resolve(root, 'reports/browser-validation.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
  await context.close();
} finally {
  if (browser) await browser.close();
  server.kill();
  await new Promise(resolveExit => {
    if (server.exitCode !== null) resolveExit();
    else { server.once('exit', resolveExit); setTimeout(resolveExit, 2_000); }
  });
}
