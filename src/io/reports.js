import { geometrySummary } from '../core/vegetation.js';

export function createLodManifest(result) {
  const safeSeed = result.seed.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'seed';
  return {
    schema: 'floraforge.lod-manifest',
    version: 1,
    family: result.family,
    seed: result.seed,
    units: result.units,
    selection: { type: 'distance-threshold-with-hysteresis', thresholdsMeters: [18, 48], hysteresisMeters: 2, note: 'Illustrative viewer policy; tune thresholds for the target application.' },
    levels: result.lods.map(lod => ({
      level: `LOD${lod.index}`,
      file: `${result.family}-${safeSeed}-lod${lod.index}.glb`,
      vertices: lod.stats.vertices,
      triangles: lod.stats.triangles,
      reductionPercent: Number(lod.stats.reductionPercent.toFixed(2)),
      bounds: lod.bounds
    }))
  };
}

export function createGeometryReport(result) {
  return {
    schema: 'floraforge.geometry-report',
    version: 1,
    family: result.family,
    seed: result.seed,
    units: result.units,
    validation: result.validation,
    levels: geometrySummary(result),
    performanceBenchmark: null,
    notes: [
      'Counts describe generated mesh data only; they are not an FPS or memory benchmark.',
      'Leaves and grass blades are intentional open surfaces.',
      'This experimental geometry is not botanically validated.'
    ]
  };
}
