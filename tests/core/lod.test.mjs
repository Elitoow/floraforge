import test from 'node:test';
import assert from 'node:assert/strict';
import { createLodSelector } from '../../src/core/lod.js';

test('distance LOD selector applies hysteresis without threshold chatter', () => {
  const select = createLodSelector({ thresholdsMeters: [18, 48], hysteresisMeters: 2 });
  assert.equal(select.update(19), 0);
  assert.equal(select.update(20.1), 1);
  assert.equal(select.update(18.5), 1);
  assert.equal(select.update(15.9), 0);
  assert.equal(select.update(51), 2);
  assert.equal(select.update(47), 2);
  assert.equal(select.update(45.9), 1);
  assert.throws(() => select.update(Number.NaN), /finite/i);
  select.reset(2);
  assert.equal(select.current(), 2);
});
