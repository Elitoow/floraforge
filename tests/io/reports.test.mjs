import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFlora } from '../../src/core/vegetation.js';
import { createLodManifest, createGeometryReport } from '../../src/io/reports.js';

test('LOD manifest assigns explicit independent files and preserves scale and bounds', () => {
  const result = generateFlora({ family: 'shrub', seed: 'manifest-fixture' });
  const manifest = createLodManifest(result);
  assert.equal(manifest.schema, 'floraforge.lod-manifest');
  assert.equal(manifest.units, 'meters');
  assert.deepEqual(manifest.levels.map(level => level.level), ['LOD0', 'LOD1', 'LOD2']);
  assert.deepEqual(manifest.levels.map(level => level.file), ['shrub-manifest-fixture-lod0.glb', 'shrub-manifest-fixture-lod1.glb', 'shrub-manifest-fixture-lod2.glb']);
  assert.deepEqual(manifest.levels.map(level => level.bounds), result.lods.map(lod => lod.bounds));
});

test('geometry report distinguishes actual mesh counts from performance claims', () => {
  const report = createGeometryReport(generateFlora({ family: 'grass', seed: 'report-fixture' }));
  assert.equal(report.validation.isValid, true);
  assert.equal(report.performanceBenchmark, null);
  assert.match(report.notes.join(' '), /not an FPS/i);
  assert.ok(report.levels.every(level => level.vertices > 0 && level.triangles > 0));
});
