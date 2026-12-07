import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFlora } from '../../src/core/vegetation.js';
import { FLORA_PRESETS } from '../../src/core/presets.js';
import { exportGlb } from '../../src/io/gltf.js';

function inspectGlb(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const jsonLength = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16), 0x4e4f534a);
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trimEnd());
  return { document, binaryOffset: 20 + jsonLength };
}

test('all synthetic presets export valid standalone GLB files for three real LODs', async () => {
  for (const preset of FLORA_PRESETS) {
    const family = preset.family;
    const result = generateFlora({ ...preset.parameters, family, seed: preset.id });
    for (const lod of result.lods) {
      const bytes = Buffer.from(exportGlb(lod, { family, seed: result.seed, units: 'meters' }));
      const { document, binaryOffset } = inspectGlb(bytes);
      assert.equal(document.asset.version, '2.0');
      assert.equal(document.nodes[0].name, `LOD${lod.index}`);
      assert.ok(document.meshes[0].primitives.length > 0);
      assert.ok(document.meshes[0].primitives.every(primitive => primitive.attributes.POSITION !== undefined && primitive.attributes.NORMAL !== undefined && primitive.attributes.TEXCOORD_0 !== undefined));
      const foliage = document.materials.find(material => material.name === 'Procedural Foliage');
      const grass = document.materials.find(material => material.name === 'Procedural Grass');
      if (foliage) { assert.equal(foliage.doubleSided, true); assert.equal(foliage.alphaMode, undefined); }
      if (grass) { assert.equal(grass.doubleSided, true); assert.equal(grass.alphaMode, undefined); }
      assert.ok(document.materials.every(material => material.pbrMetallicRoughness.baseColorFactor.every(value => Number.isFinite(value) && value >= 0 && value <= 1)));
      assert.equal(binaryOffset + 8 + document.buffers[0].byteLength, bytes.length);
      const independent = await import('./glb-reader.mjs');
      const parsed = independent.readGlb(bytes);
      assert.deepEqual({ version: parsed.version, totalLength: parsed.totalLength, primitiveCount: parsed.primitiveCount }, { version: 2, totalLength: bytes.length, primitiveCount: document.meshes[0].primitives.length });
      for (const primitive of parsed.meshes[0]) {
        for (let i = 0; i < primitive.indices.length; i += 3) {
          const ids = primitive.indices.slice(i, i + 3), p = ids.map(index => primitive.positions.slice(index * 3, index * 3 + 3));
          const ab = p[1].map((value, axis) => value - p[0][axis]), ac = p[2].map((value, axis) => value - p[0][axis]);
          const face = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
          const normal = [0, 1, 2].map(axis => ids.reduce((sum, id) => sum + primitive.normals[id * 3 + axis], 0) / 3);
          assert.ok(face.reduce((sum, value, axis) => sum + value * normal[axis], 0) > 0, `${family}/LOD${lod.index} GLB winding`);
        }
      }
    }
  }
});

test('GLB writer rejects invalid or empty geometry instead of producing a misleading file', () => {
  assert.throws(() => exportGlb({ index: 0, submeshes: {} }, { family: 'grass' }), /no exportable geometry/i);
});
