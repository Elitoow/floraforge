import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAMILY_PRESETS,
  generateFlora,
  normalizeParameters
} from '../../src/core/vegetation.js';

const MATERIALS = ['bark', 'branches', 'leaves', 'grass'];

function triangleAreaSquared(a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cross = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
  return cross[0] ** 2 + cross[1] ** 2 + cross[2] ** 2;
}

test('normalizes each supported family to finite meter-based parameters', () => {
  assert.deepEqual(FAMILY_PRESETS.map(preset => preset.id), ['broadleaf', 'conifer', 'shrub', 'grass']);
  for (const preset of FAMILY_PRESETS) {
    const params = normalizeParameters({ ...preset.parameters, family: preset.id, seed: 'fixture-01' });
    assert.equal(params.family, preset.id);
    assert.equal(params.seed, 'fixture-01');
    for (const value of Object.values(params)) {
      if (typeof value === 'number') assert.ok(Number.isFinite(value));
    }
    assert.equal(params.units, 'meters');
  }
});

test('rejects unknown families and numeric values outside complexity limits', () => {
  assert.throws(() => normalizeParameters({ family: 'fern' }), /family/i);
  assert.throws(() => normalizeParameters({ family: 'broadleaf', height: Number.NaN }), /finite/i);
  assert.throws(() => normalizeParameters({ family: 'broadleaf', height: 1e9 }), /limit|range|height/i);
  assert.throws(() => normalizeParameters({ family: 'grass', meshResolution: 10000 }), /limit|range|resolution/i);
});

test('same family, seed, and parameters reproduce byte-equivalent mesh arrays', () => {
  const preset = FAMILY_PRESETS[0];
  const params = { ...preset.parameters, family: preset.id, seed: 'repeatable-canopy' };
  assert.deepEqual(generateFlora(params), generateFlora(params));
});

test('all four families generate three real LOD meshes with measured reductions', () => {
  for (const preset of FAMILY_PRESETS) {
    const result = generateFlora({ ...preset.parameters, family: preset.id, seed: 'lod-fixture' });
    assert.equal(result.lods.length, 3, `${preset.id} must have LOD0, LOD1 and LOD2`);
    assert.deepEqual(result.lods.map(lod => lod.index), [0, 1, 2]);
    for (const material of MATERIALS) assert.ok(result.lods[0].submeshes[material], `${preset.id}/${material}`);
    assert.ok(result.lods[0].stats.triangles > result.lods[1].stats.triangles, `${preset.id} LOD1 reduces triangles`);
    assert.ok(result.lods[1].stats.triangles > result.lods[2].stats.triangles, `${preset.id} LOD2 reduces triangles`);
    assert.ok(result.lods[0].stats.vertices > result.lods[1].stats.vertices);
    assert.ok(result.lods[1].stats.vertices > result.lods[2].stats.vertices);
  }
});

test('mesh attributes are finite, indexed in range, normalized, UV-mapped, and non-degenerate', () => {
  const preset = FAMILY_PRESETS[0];
  const result = generateFlora({ ...preset.parameters, family: preset.id, seed: 'mesh-fixture' });
  for (const lod of result.lods) {
    for (const [material, mesh] of Object.entries(lod.submeshes)) {
      assert.equal(mesh.positions.length % 3, 0, `${material} positions`);
      assert.equal(mesh.normals.length, mesh.positions.length, `${material} normals`);
      assert.equal(mesh.uvs.length, mesh.positions.length / 3 * 2, `${material} UVs`);
      assert.equal(mesh.indices.length % 3, 0, `${material} triangles`);
      for (const value of [...mesh.positions, ...mesh.normals, ...mesh.uvs]) assert.ok(Number.isFinite(value));
      for (let i = 0; i < mesh.normals.length; i += 3) {
        const length = Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]);
        assert.ok(Math.abs(length - 1) < 1e-4, `${material} normal length ${length}`);
      }
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const ia = mesh.indices[i] * 3, ib = mesh.indices[i + 1] * 3, ic = mesh.indices[i + 2] * 3;
        assert.ok(ia < mesh.positions.length && ib < mesh.positions.length && ic < mesh.positions.length);
        const a = mesh.positions.slice(ia, ia + 3), b = mesh.positions.slice(ib, ib + 3), c = mesh.positions.slice(ic, ic + 3);
        assert.ok(triangleAreaSquared(a, b, c) > 1e-16, `${material} has a degenerate face`);
      }
    }
    assert.ok(lod.validation.openSurfaceMaterials.includes('leaves'));
    assert.ok(lod.validation.openSurfaceMaterials.includes('grass'));
    assert.equal(lod.bounds.min.y, 0);
    assert.ok(Math.abs(lod.bounds.max.y - preset.parameters.height) < preset.parameters.height * 0.02 + 0.01);
  }
});

test('face winding agrees with vertex normals across every family and LOD', () => {
  for (const preset of FAMILY_PRESETS) {
    const result = generateFlora({ ...preset.parameters, family: preset.id, seed: 'winding-fixture' });
    for (const lod of result.lods) for (const [material, mesh] of Object.entries(lod.submeshes)) {
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const ids = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
        const p = ids.map(index => mesh.positions.slice(index * 3, index * 3 + 3));
        const ab = p[1].map((v, j) => v - p[0][j]), ac = p[2].map((v, j) => v - p[0][j]);
        const face = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
        const normal = [0, 1, 2].map(axis => ids.reduce((sum, id) => sum + mesh.normals[id * 3 + axis], 0) / 3);
        const dot = face.reduce((sum, value, axis) => sum + value * normal[axis], 0);
        assert.ok(dot > 0, `${preset.id}/${lod.index}/${material} face winding opposes its normal`);
      }
    }
  }
});
