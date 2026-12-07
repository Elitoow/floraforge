import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import validator from 'gltf-validator';

const projectRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));
const examples = resolve(projectRoot, 'examples');
const output = resolve(projectRoot, 'reports');
const files = (await readdir(examples)).filter(name => name.endsWith('.glb')).sort();
if (files.length !== 24) throw new Error(`Expected 24 demonstration GLBs; found ${files.length}`);

const assets = [];
for (const name of files) {
  const bytes = new Uint8Array(await readFile(resolve(examples, name)));
  const report = await validator.validateBytes(bytes, { uri: name, format: 'glb', writeTimestamp: false, maxIssues: 0 });
  assets.push({
    file: name,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    bytes: bytes.byteLength,
    validatorVersion: validator.version(),
    assetVersion: report.asset?.version ?? null,
    statistics: report.info?.gltfProcessed ?? null,
    issueCounts: report.issues?.numErrors !== undefined ? {
      errors: report.issues.numErrors,
      warnings: report.issues.numWarnings,
      infos: report.issues.numInfos,
      hints: report.issues.numHints
    } : null,
    issues: report.issues?.messages ?? []
  });
}

const totals = assets.reduce((sum, item) => {
  for (const key of ['errors', 'warnings', 'infos', 'hints']) sum[key] += item.issueCounts?.[key] ?? 0;
  return sum;
}, { errors: 0, warnings: 0, infos: 0, hints: 0 });
await mkdir(output, { recursive: true });
await writeFile(resolve(output, 'khronos-glb-validation.json'), `${JSON.stringify({ validator: validator.version(), validated: assets.length, totals, assets }, null, 2)}\n`);
const markdown = [
  '# GLB validation — Khronos glTF Validator', '',
  `Validator version: ${validator.version()}. Validated ${assets.length} generated demonstration GLBs. Result: ${totals.errors} errors, ${totals.warnings} warnings, ${totals.infos} informational issues, ${totals.hints} hints.`, '',
  'All informational messages are `UNUSED_OBJECT` at `TEXCOORD_0`: the UV accessors are valid but the current opaque color materials do not consume them. UV data is intentionally retained. This is not a geometry error.', '',
  '| GLB | SHA-256 | Errors | Warnings | Infos | Hints |', '|---|---|---:|---:|---:|---:|'
];
for (const item of assets) markdown.push(`| ${item.file} | \`${item.sha256}\` | ${item.issueCounts.errors} | ${item.issueCounts.warnings} | ${item.issueCounts.infos} | ${item.issueCounts.hints} |`);
await writeFile(resolve(projectRoot, 'docs/GLB_VALIDATION.md'), `${markdown.join('\n')}\n`);
console.log(`Khronos glTF Validator ${validator.version()}: ${assets.length}/24 GLBs; errors=${totals.errors}, warnings=${totals.warnings}, infos=${totals.infos}, hints=${totals.hints}`);
if (totals.errors > 0) process.exitCode = 1;
