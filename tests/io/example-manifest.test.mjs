import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const examples = new URL('../../examples/', import.meta.url);
function parseCsvLine(line) {
  const cells = []; let cell = ''; let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted && char === '"' && line[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { cells.push(cell); cell = ''; }
    else cell += char;
  }
  cells.push(cell); return cells;
}

test('each static preset LOD manifest points to its three included GLBs', async () => {
  const files = new Set(await readdir(examples));
  const manifests = [...files].filter(name => name.endsWith('-lod-manifest.json')).sort();
  assert.equal(manifests.length, 8);
  const references = [];
  for (const name of manifests) {
    const manifest = JSON.parse(await readFile(new URL(name, examples), 'utf8'));
    assert.equal(manifest.levels.length, 3, name);
    for (const level of manifest.levels) {
      assert.ok(files.has(level.file), `${name} references missing ${level.file}`);
      references.push(level.file);
    }
  }
  assert.equal(new Set(references).size, 24);
  const metricLines = (await readFile(new URL('LOD_METRICS.csv', examples), 'utf8')).trimEnd().split(/\r?\n/);
  const header = parseCsvLine(metricLines[0]);
  const metrics = metricLines.slice(1).map(line => Object.fromEntries(parseCsvLine(line).map((value, index) => [header[index], value])));
  assert.equal(metrics.length, 24);
  for (const metric of metrics) {
    const bytes = await readFile(new URL(metric.glb_file, examples));
    assert.equal(bytes.length, Number(metric.glb_bytes), `${metric.glb_file} byte count`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), metric.sha256, `${metric.glb_file} SHA-256`);
  }
});
