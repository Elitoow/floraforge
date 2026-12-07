import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFlora } from '../../src/core/vegetation.js';
import { serializeProject, parseProject } from '../../src/io/project.js';

test('project JSON round-trips parameters and deterministically reproduces every LOD', () => {
  const original = generateFlora({ family: 'conifer', seed: 'reimport-contract-01' });
  const encoded = serializeProject(original);
  const loaded = parseProject(encoded);
  const regenerated = generateFlora(loaded);
  assert.deepEqual(loaded, original.parameters);
  assert.deepEqual(regenerated.lods, original.lods);
});

test('project import rejects invalid schema and out-of-range values', () => {
  assert.throws(() => parseProject('{"schema":"unknown"}'), /schema/i);
  assert.throws(() => parseProject('{broken'), /JSON/i);
  assert.throws(() => parseProject(JSON.stringify({ schema: 'floraforge.project', version: 1, units: 'meters', parameters: { family: 'grass', height: 500 } })), /height/i);
});
