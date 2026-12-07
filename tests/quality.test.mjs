import test from 'node:test';
import assert from 'node:assert/strict';
import { FLORA_PRESETS } from '../src/core/presets.js';
import { generateFlora } from '../src/core/vegetation.js';
import { materialPalette } from '../src/core/materials.js';
import { silhouetteIoU } from '../src/core/silhouette.js';

test('all eight synthetic presets keep their family-specific projected silhouette floors', () => {
  const values = [];
  const floor = {
    broadleaf: { 1: 0.24, 2: 0.24 },
    conifer: { 1: 0.39, 2: 0.35 },
    shrub: { 1: 0.70, 2: 0.45 },
    grass: { 1: 0.90, 2: 0.78 }
  };
  for (const preset of FLORA_PRESETS) {
    const result = generateFlora({ ...preset.parameters, family: preset.family, seed: preset.id });
    for (const lod of result.lods.slice(1)) {
      const front = silhouetteIoU(result.lods[0], lod, 'front', result.lods[0].bounds);
      const side = silhouetteIoU(result.lods[0], lod, 'side', result.lods[0].bounds);
      values.push(`${preset.id}/LOD${lod.index}=${front.toFixed(3)},${side.toFixed(3)}`);
      assert.ok(front >= floor[preset.family][lod.index], `${preset.id}/LOD${lod.index} front silhouette ${front.toFixed(3)}`);
      assert.ok(side >= floor[preset.family][lod.index], `${preset.id}/LOD${lod.index} side silhouette ${side.toFixed(3)}`);
      assert.equal(lod.bounds.min.y, 0);
      assert.ok(Math.abs((lod.bounds.max.y - result.lods[0].bounds.max.y) / result.lods[0].bounds.max.y) < 1e-5);
    }
  }
  console.log(`LOD orthographic silhouette IoU, front/side, 48x48: ${values.join('; ')}`);
});

test('procedural material colors vary reproducibly by seed within bounded ranges', () => {
  const first = materialPalette('same-seed', 'broadleaf');
  assert.deepEqual(first, materialPalette('same-seed', 'broadleaf'));
  assert.notDeepEqual(first, materialPalette('other-seed', 'broadleaf'));
  assert.notDeepEqual(first, materialPalette('same-seed', 'conifer'));
  for (const color of Object.values(first)) for (const component of color) assert.ok(component >= 0 && component <= 1);
  const result = generateFlora({ ...FLORA_PRESETS[0].parameters, family: 'broadleaf', seed: 'same-seed' });
  assert.deepEqual(result.materialColors, first);
  for (const lod of result.lods) assert.deepEqual(lod.materialColors, first);
});
