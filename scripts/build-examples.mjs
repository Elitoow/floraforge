import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLORA_PRESETS } from '../src/core/presets.js';
import { generateFlora } from '../src/core/vegetation.js';
import { exportGlb } from '../src/io/gltf.js';
import { serializeProject } from '../src/io/project.js';
import { createGeometryReport, createLodManifest } from '../src/io/reports.js';
import { silhouetteIoU } from '../src/core/silhouette.js';

const root = resolve(fileURLToPath(new URL('../examples/', import.meta.url)));
await mkdir(root, { recursive: true });
const generatedGlbNames = new Set(FLORA_PRESETS.flatMap(preset => [preset.id, `${preset.family}-${preset.id}`].flatMap(prefix => [0, 1, 2].map(lod => `${prefix}-lod${lod}.glb`))));
for (const name of await readdir(root)) {
  if (generatedGlbNames.has(name)) await unlink(resolve(root, name));
}
const metrics = [['preset', 'family', 'lod', 'glb_file', 'sha256', 'vertices', 'triangles', 'primitives', 'materials', 'bounds_m', 'glb_bytes', 'triangle_reduction_percent', 'front_silhouette_iou', 'side_silhouette_iou', 'silhouette_resolution']];
const csv = value => `"${String(value).replaceAll('"', '""')}"`;
for (const preset of FLORA_PRESETS) {
  const result = generateFlora({ ...preset.parameters, family: preset.family, seed: preset.id });
  await writeFile(resolve(root, `${preset.id}.json`), serializeProject(result));
  const lodManifest = createLodManifest(result);
  await writeFile(resolve(root, `${preset.id}-lod-manifest.json`), `${JSON.stringify(lodManifest, null, 2)}\n`);
  await writeFile(resolve(root, `${preset.id}-geometry-report.json`), `${JSON.stringify(createGeometryReport(result), null, 2)}\n`);
  for (const lod of result.lods) {
    const glbFile = lodManifest.levels[lod.index].file;
    const bytes = exportGlb(lod, { family: preset.family, seed: result.seed });
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    await writeFile(resolve(root, glbFile), bytes);
    const materials = Object.entries(lod.submeshes).filter(([, mesh]) => mesh.indices.length > 0).map(([name]) => name);
    const primitives = materials.length;
    const reference = result.lods[0];
    metrics.push([
      preset.id, preset.family, `LOD${lod.index}`, glbFile, sha256, lod.stats.vertices, lod.stats.triangles, primitives, materials.length,
      JSON.stringify(lod.bounds), bytes.length, lod.stats.reductionPercent.toFixed(2),
      silhouetteIoU(reference, lod, 'front', reference.bounds).toFixed(4),
      silhouetteIoU(reference, lod, 'side', reference.bounds).toFixed(4), 48
    ]);
  }
}
await writeFile(resolve(root, 'LOD_METRICS.csv'), `${metrics.map(row => row.map(csv).join(',')).join('\n')}\n`);
console.log(`Generated ${FLORA_PRESETS.length} synthetic projects, ${FLORA_PRESETS.length * 3} GLBs, manifests and reports in ${root}`);
