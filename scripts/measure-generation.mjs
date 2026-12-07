import { cpus, arch, platform } from 'node:os';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { FLORA_PRESETS } from '../src/core/presets.js';
import { generateFlora } from '../src/core/vegetation.js';

const measurements = [];
for (const preset of FLORA_PRESETS) {
  const input = { ...preset.parameters, family: preset.family, seed: preset.id };
  generateFlora(input); // one warm-up per preset
  const samples = [];
  for (let run = 0; run < 5; run += 1) {
    const start = performance.now();
    generateFlora(input);
    samples.push(Number((performance.now() - start).toFixed(3)));
  }
  const sorted = [...samples].sort((a, b) => a - b);
  measurements.push({ preset: preset.id, family: preset.family, samplesMs: samples, minMs: sorted[0], medianMs: sorted[2], maxMs: sorted.at(-1) });
}
const report = {
  scope: 'Node.js procedural geometry generation only; does not measure WebGL upload, drawing, FPS, GPU or browser frame time.',
  environment: { node: process.version, platform: platform(), architecture: arch(), cpu: cpus()[0]?.model ?? 'unknown' },
  method: 'One discarded warm-up followed by five serial generation runs per unchanged preset and seed. Values are elapsed wall-clock milliseconds measured with node:perf_hooks.',
  generatedAt: new Date().toISOString(),
  measurements
};
const output = resolve(fileURLToPath(new URL('../reports/generation-timings.json', import.meta.url)));
await mkdir(resolve(output, '..'), { recursive: true });
await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ environment: report.environment, measurements: measurements.map(({ preset, medianMs, maxMs }) => ({ preset, medianMs, maxMs })) }));
