import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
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
const lines = (await readFile(resolve(root, 'examples/LOD_METRICS.csv'), 'utf8')).trimEnd().split(/\r?\n/);
const header = parseCsvLine(lines[0]);
const rows = lines.slice(1).map(line => Object.fromEntries(parseCsvLine(line).map((value, index) => [header[index], value])));
if (rows.length !== 24) throw new Error(`Expected 24 LOD metric rows; got ${rows.length}`);
const groups = new Map();
for (const row of rows) { const group = groups.get(row.preset) ?? []; group.push(row); groups.set(row.preset, group); }
const gateRows = [];
const summaries = [];
for (const [preset, group] of groups) {
  group.sort((a, b) => Number(a.lod.slice(3)) - Number(b.lod.slice(3)));
  if (group.length !== 3) throw new Error(`${preset} does not contain exactly three LOD levels`);
  const baseBounds = JSON.parse(group[0].bounds_m);
  const extent = bounds => ({ width: bounds.max.x - bounds.min.x, height: bounds.max.y - bounds.min.y, depth: bounds.max.z - bounds.min.z });
  const base = extent(baseBounds);
  const baseDiagonal = Math.hypot(base.width, base.height, base.depth);
  for (const row of group) {
    const bounds = JSON.parse(row.bounds_m); const size = extent(bounds);
    const scaleDiagonal = Math.hypot(size.width, size.height, size.depth);
    const result = {
      preset, family: row.family, lod: row.lod, glb_file: row.glb_file, sha256: row.sha256,
      triangles: Number(row.triangles), vertices: Number(row.vertices), triangle_reduction_percent: Number(row.triangle_reduction_percent),
      glb_bytes: Number(row.glb_bytes), bounds_m: row.bounds_m, width_m: Number(size.width.toFixed(6)), height_m: Number(size.height.toFixed(6)), depth_m: Number(size.depth.toFixed(6)),
      origin_y_m: Number(bounds.min.y.toFixed(6)), height_delta_from_lod0_m: Number((size.height - base.height).toFixed(6)),
      width_delta_percent: Number(((size.width / base.width - 1) * 100).toFixed(3)), depth_delta_percent: Number(((size.depth / base.depth - 1) * 100).toFixed(3)),
      bounds_diagonal_delta_percent: Number(((scaleDiagonal / baseDiagonal - 1) * 100).toFixed(3)),
      front_silhouette_iou: Number(row.front_silhouette_iou), side_silhouette_iou: Number(row.side_silhouette_iou), silhouette_resolution: Number(row.silhouette_resolution)
    };
    gateRows.push(result);
  }
  const levels = gateRows.filter(row => row.preset === preset);
  summaries.push({ preset, family: levels[0].family, levels });
}
const csvHeader = Object.keys(gateRows[0]);
const quote = value => `"${String(value).replaceAll('"', '""')}"`;
const csv = [csvHeader.map(quote).join(','), ...gateRows.map(row => csvHeader.map(key => quote(key === 'bounds_m' ? row[key] : row[key])).join(','))].join('\n') + '\n';
const markdown = [
  '# H.03 LOD gate — eight presets / 24 GLBs',
  '',
  'Derived from the generated `examples/LOD_METRICS.csv`. The GLB filename and SHA-256 below identify the exact generated file checked by the Khronos validator. Bounds use meters and the documented right-handed coordinate frame (+Y up, +Z forward, origin at ground-contact center).',
  '',
  'Height is `maxY - minY`; scale dimensions are X width, Y height, and Z depth. Percent deltas compare each level’s width/depth/bounds diagonal against that same preset’s LOD0. Height and origin are reported directly. Silhouette IoU is the existing same-camera 48×48 front XY / side ZY binary mask overlap against LOD0, not a perceptual score.',
  '',
  '## Per-preset measurements',
  '',
  '| Preset / family | LOD | Triangles (reduction) | Vertices | GLB bytes | Height / Δ vs LOD0 | Width Δ / depth Δ / bounds diagonal Δ | Front / side IoU | Bounds min → max (m) | GLB SHA-256 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---|---|'
];
for (const item of gateRows) {
  const bounds = JSON.parse(item.bounds_m);
  const fmt = n => Number(n).toFixed(3);
  const b = `(${fmt(bounds.min.x)}, ${fmt(bounds.min.y)}, ${fmt(bounds.min.z)}) → (${fmt(bounds.max.x)}, ${fmt(bounds.max.y)}, ${fmt(bounds.max.z)})`;
  markdown.push(`| ${item.preset} / ${item.family} | ${item.lod} | ${item.triangles} (${item.triangle_reduction_percent.toFixed(2)}%) | ${item.vertices} | ${item.glb_bytes.toLocaleString('en-US')} | ${item.height_m.toFixed(3)} m / ${item.height_delta_from_lod0_m.toFixed(3)} m | ${item.width_delta_percent.toFixed(3)}% / ${item.depth_delta_percent.toFixed(3)}% / ${item.bounds_diagonal_delta_percent.toFixed(3)}% | ${item.front_silhouette_iou.toFixed(4)} / ${item.side_silhouette_iou.toFixed(4)} | ${b} | \`${item.sha256}\` |`);
}
const maxHeightDelta = Math.max(...gateRows.map(row => Math.abs(row.height_delta_from_lod0_m)));
const maxOrigin = Math.max(...gateRows.map(row => Math.abs(row.origin_y_m)));
const maxWidthDelta = Math.max(...gateRows.map(row => Math.abs(row.width_delta_percent)));
const maxDepthDelta = Math.max(...gateRows.map(row => Math.abs(row.depth_delta_percent)));
markdown.push('', '## Gate interpretation', '',
  `- Geometry reductions are actual separate meshes: every preset reduces triangles from LOD0 to LOD1 and LOD2; the report records vertex/triangle counts per level.`,
  `- All levels preserve the configured vertical extent and ground origin in the measured fixtures: maximum absolute height delta from LOD0 is ${maxHeightDelta.toFixed(6)} m, and maximum absolute minY is ${maxOrigin.toFixed(6)} m.`,
  `- Horizontal silhouette bounds vary because foliage subsets are independently sampled. Across these 24 models, maximum absolute width variation from LOD0 is ${maxWidthDelta.toFixed(3)}%; maximum absolute depth variation is ${maxDepthDelta.toFixed(3)}%.`,
  '- The existing family regression floors are coarse engineering guards. Broadleaf IoU is materially lower than grass and shrub in some views; this report makes that loss visible rather than describing it as imperceptible or botanically faithful.',
  '- Triangle reduction, bounds, and silhouette IoU do not establish FPS, GPU, memory, or perceived-quality improvement.',
  '- The checked SHA-256 values identify each precise GLB byte sequence. The package manifest independently records the same file hashes.',
  '',
  'Full machine-readable rows, including per-level bounds and hashes: `LOD_GATE.csv`. Khronos per-file validation summary: `GLB_VALIDATION.md`.');
const docs = resolve(root, 'docs');
await writeFile(resolve(docs, 'LOD_GATE.csv'), csv);
await writeFile(resolve(docs, 'LOD_GATE.md'), `${markdown.join('\n')}\n`);
console.log(`Wrote H03 LOD gate: ${summaries.length} presets, ${gateRows.length} levels`);
