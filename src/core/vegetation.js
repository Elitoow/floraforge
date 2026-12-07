import { materialPalette } from './materials.js';

const MATERIAL_NAMES = ['bark', 'branches', 'leaves', 'grass'];
const TAU = Math.PI * 2;

export const WORLD_CONTRACT = Object.freeze({
  units: 'meters',
  upAxis: '+Y',
  forwardAxis: '+Z',
  origin: 'ground contact at the center of the procedural specimen',
  handedness: 'right-handed'
});

export const FAMILY_PRESETS = Object.freeze([
  {
    id: 'broadleaf', name: 'Broadleaf tree', sample: 'Canopy 01',
    parameters: { height: 8.5, trunkDiameter: 0.34, taper: 0.68, branches: 6, depth: 3, branchLength: 3.4, branchAngle: 39, curvature: 0.24, canopySpread: 3.4, canopyDistribution: 0.46, foliageDensity: 0.56, variation: 0.42, meshResolution: 9 }
  },
  {
    id: 'conifer', name: 'Conifer', sample: 'Tiered 02',
    parameters: { height: 12, trunkDiameter: 0.42, taper: 0.76, branches: 7, depth: 3, branchLength: 3.1, branchAngle: 47, curvature: 0.16, canopySpread: 3.1, canopyDistribution: 0.62, foliageDensity: 0.45, variation: 0.35, meshResolution: 8 }
  },
  {
    id: 'shrub', name: 'Shrub', sample: 'Thicket 03',
    parameters: { height: 2.4, trunkDiameter: 0.055, taper: 0.54, branches: 5, depth: 2, branchLength: 1.05, branchAngle: 35, curvature: 0.22, canopySpread: 1.15, canopyDistribution: 0.43, foliageDensity: 0.63, variation: 0.48, meshResolution: 7 }
  },
  {
    id: 'grass', name: 'Grass clump', sample: 'Meadow 04',
    parameters: { height: 1.35, trunkDiameter: 0.02, taper: 0.12, branches: 7, depth: 2, branchLength: 0.9, branchAngle: 18, curvature: 0.72, canopySpread: 0.72, canopyDistribution: 0.55, foliageDensity: 0.68, variation: 0.5, meshResolution: 6 }
  }
]);

const FAMILY_IDS = new Set(FAMILY_PRESETS.map(item => item.id));
const LIMITS = Object.freeze({
  height: [0.25, 32], trunkDiameter: [0.008, 1.8], taper: [0, 0.92],
  branches: [1, 10], depth: [1, 4], branchLength: [0.05, 14], branchAngle: [5, 82],
  curvature: [0, 1], canopySpread: [0.08, 14], canopyDistribution: [0, 1],
  foliageDensity: [0, 1], variation: [0, 1], meshResolution: [4, 16]
});
const LOD_FACTORS = Object.freeze([1, 0.66, 0.34]);
const LOD_FOLIAGE_RETENTION = Object.freeze([1, 0.62, 0.38]);
const MAX_TRIANGLES = 25000;

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function scale(v, s) { return [v[0] * s, v[1] * s, v[2] * s]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function length(v) { return Math.hypot(v[0], v[1], v[2]); }
function normalize(v) {
  const size = length(v);
  return size > 1e-10 ? scale(v, 1 / size) : [0, 1, 0];
}
function lerp(a, b, t) { return a + (b - a) * t; }

function hashSeed(seed) {
  const text = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 0x9e3779b9;
}

function makeRandom(seed) {
  let state = hashSeed(seed);
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function normalizeParameters(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('parameters must be an object');
  const family = input.family ?? 'broadleaf';
  if (!FAMILY_IDS.has(family)) throw new RangeError(`unsupported family: ${family}`);
  const preset = FAMILY_PRESETS.find(item => item.id === family);
  const parameters = { ...preset.parameters, ...input, family, seed: String(input.seed ?? 'floraforge-01'), units: 'meters' };
  if (parameters.seed.length === 0 || parameters.seed.length > 80) throw new RangeError('seed must contain 1–80 characters');
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    const value = Number(parameters[key]);
    if (!Number.isFinite(value)) throw new TypeError(`${key} must be finite`);
    if (value < min || value > max) throw new RangeError(`${key} outside supported range ${min}–${max}`);
    parameters[key] = ['branches', 'depth', 'meshResolution'].includes(key) ? Math.round(value) : value;
  }
  const estimatedBranches = parameters.family === 'grass'
    ? parameters.branches * (40 + Math.round(parameters.foliageDensity * 90))
    : parameters.branches * (2 ** parameters.depth - 1) + (parameters.family === 'shrub' ? parameters.branches : 1);
  const estimatedLeaves = Math.round(parameters.foliageDensity * (parameters.family === 'grass' ? 420 : 720));
  if (estimatedBranches > 900 || estimatedLeaves > 720) throw new RangeError('requested geometry exceeds the procedural complexity limit');
  const estimatedTriangles = parameters.family === 'grass'
    ? parameters.branches * (12 + Math.round(parameters.foliageDensity * 34)) * Math.max(1, 3 - 0) * 2
    : estimatedBranches * 3 * parameters.meshResolution * 2 + estimatedLeaves * 8 + parameters.meshResolution * 8;
  if (estimatedTriangles > MAX_TRIANGLES) throw new RangeError(`estimated geometry exceeds the ${MAX_TRIANGLES.toLocaleString('en-US')} triangle safety limit`);
  return Object.freeze(parameters);
}

function createMesh() { return { positions: [], normals: [], uvs: [], indices: [] }; }
function createBuilder() {
  const materials = Object.fromEntries(MATERIAL_NAMES.map(name => [name, createMesh()]));
  return { materials };
}

function putVertex(mesh, position, normal, uv) {
  const index = mesh.positions.length / 3;
  mesh.positions.push(position[0], position[1], position[2]);
  const n = normalize(normal);
  mesh.normals.push(n[0], n[1], n[2]);
  mesh.uvs.push(uv[0], uv[1]);
  return index;
}

function addTriangle(mesh, a, b, c, uvA = [0, 0], uvB = [1, 0], uvC = [0.5, 1]) {
  const normal = normalize(cross(sub(b, a), sub(c, a)));
  const ia = putVertex(mesh, a, normal, uvA);
  const ib = putVertex(mesh, b, normal, uvB);
  const ic = putVertex(mesh, c, normal, uvC);
  mesh.indices.push(ia, ib, ic);
}

function addQuad(mesh, a, b, c, d, uvScale = 1) {
  const normal = normalize(cross(sub(b, a), sub(c, a)));
  const ia = putVertex(mesh, a, normal, [0, 0]);
  const ib = putVertex(mesh, b, normal, [uvScale, 0]);
  const ic = putVertex(mesh, c, normal, [uvScale, uvScale]);
  const id = putVertex(mesh, d, normal, [0, uvScale]);
  mesh.indices.push(ia, ib, ic, ia, ic, id);
}

function addTube(mesh, points, startRadius, endRadius, sides, curvatureNoise = [0, 0, 0]) {
  const rows = Math.max(2, points.length);
  const baseIndex = mesh.positions.length / 3;
  const tangents = points.map((point, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(rows - 1, i + 1)];
    return normalize(sub(after, before));
  });
  let previous = null;
  for (let i = 0; i < rows; i += 1) {
    const tangent = tangents[i];
    const reference = Math.abs(tangent[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    let axisA = normalize(cross(tangent, reference));
    if (previous && dot(axisA, previous) < 0) axisA = scale(axisA, -1);
    const axisB = normalize(cross(tangent, axisA));
    previous = axisA;
    const progress = i / (rows - 1);
    const radius = Math.max(0.001, lerp(startRadius, endRadius, progress));
    for (let side = 0; side < sides; side += 1) {
      const angle = TAU * side / sides;
      const radial = add(scale(axisA, Math.cos(angle)), scale(axisB, Math.sin(angle)));
      const bend = scale(curvatureNoise, Math.sin(progress * Math.PI));
      const position = add(add(points[i], bend), scale(radial, radius));
      putVertex(mesh, position, radial, [side / sides, progress]);
    }
  }
  for (let row = 0; row < rows - 1; row += 1) {
    for (let side = 0; side < sides; side += 1) {
      const nextSide = (side + 1) % sides;
      const a = baseIndex + row * sides + side;
      const b = baseIndex + row * sides + nextSide;
      const c = baseIndex + (row + 1) * sides + side;
      const d = baseIndex + (row + 1) * sides + nextSide;
      mesh.indices.push(a, b, c, b, d, c);
    }
  }
}

function addLeaf(mesh, center, width, lengthAxis, widthAxis, shape) {
  const along = normalize(lengthAxis);
  const across = normalize(widthAxis);
  const tip = add(center, scale(along, width * (0.72 + shape * 0.24)));
  const base = add(center, scale(along, -width * 0.46));
  const left = add(center, scale(across, -width * (0.44 + shape * 0.08)));
  const right = add(center, scale(across, width * (0.44 + shape * 0.08)));
  const midTop = add(center, scale(along, width * 0.22));
  const midLeft = add(add(midTop, scale(across, -width * 0.2)), scale(along, -width * 0.1));
  const midRight = add(add(midTop, scale(across, width * 0.2)), scale(along, -width * 0.1));
  if (shape >= 0.66) {
    addTriangle(mesh, base, left, midTop);
    addTriangle(mesh, left, tip, midTop);
    addTriangle(mesh, tip, right, midTop);
    addTriangle(mesh, right, base, midTop);
    addTriangle(mesh, midTop, left, base);
    addTriangle(mesh, midTop, tip, left);
    addTriangle(mesh, midTop, right, tip);
    addTriangle(mesh, midTop, base, right);
  } else if (shape >= 0.33) {
    addQuad(mesh, base, left, tip, right);
  } else {
    addTriangle(mesh, base, left, tip);
  }
}

function directionFromAngles(yaw, elevation) {
  const horizontal = Math.cos(elevation);
  return normalize([Math.cos(yaw) * horizontal, Math.sin(elevation), Math.sin(yaw) * horizontal]);
}

function branchPath(start, direction, branchLength, curvature, random, amount = 4) {
  const result = [];
  const dir = normalize(direction);
  const bendDirection = normalize([dir[2] + (random() - 0.5) * 0.6, 0.1, -dir[0] + (random() - 0.5) * 0.6]);
  for (let i = 0; i < amount; i += 1) {
    const t = i / (amount - 1);
    const envelope = Math.sin(t * Math.PI);
    const vertical = envelope * branchLength * curvature * 0.2 - t * t * branchLength * (0.035 + curvature * 0.025);
    const lateral = envelope * branchLength * curvature * (0.12 + (random() - 0.5) * 0.025);
    result.push(add(add(start, scale(dir, branchLength * t)), add(scale(bendDirection, lateral), [0, vertical, 0])));
  }
  return result;
}

function addBranchTree(builder, params, random, lod, variant) {
  const bark = builder.materials.bark;
  const twigs = builder.materials.branches;
  const height = params.height * variant.heightScale;
  const trunkRadius = params.trunkDiameter * 0.5;
  const sides = Math.max(3, params.meshResolution - lod * 2);
  const branchDepth = Math.max(1, params.depth - (lod === 2 ? 1 : 0));
  const branchFactor = Math.max(2, Math.min(params.branches, params.family === 'conifer' ? 10 : 8));
  const trunkPoints = Array.from({ length: 5 }, (_, i) => [0, height * i / 4, 0]);
  addTube(bark, trunkPoints, trunkRadius, trunkRadius * (1 - params.taper), sides, [0, 0, 0]);

  const primary = [];
  if (params.family === 'conifer') {
    const tierCount = Math.max(4, Math.round(params.depth * 2 + 2));
    for (let tier = 0; tier < tierCount; tier += 1) {
      const t = 0.18 + 0.72 * tier / Math.max(1, tierCount - 1);
      const tierScale = 1 - 0.68 * (t - 0.18) / 0.72;
      const trunkOffset = params.canopySpread * params.variation * 0.025;
      const tierCenter = [Math.sin(t * 2.7) * trunkOffset, height * t, Math.cos(t * 3.1) * trunkOffset * 0.7];
      for (let i = 0; i < branchFactor; i += 1) {
        const yaw = TAU * i / branchFactor + tier * 2.399963229728653 + (random() - 0.5) * (0.1 + params.variation * 0.16);
        const angle = params.branchAngle * Math.PI / 180;
        const start = [tierCenter[0], tierCenter[1], tierCenter[2]];
        const end = Math.min(params.canopySpread, params.branchLength * tierScale * variant.widthScale) * (0.82 + random() * 0.28);
        primary.push({ start, yaw, elevation: angle + (random() - 0.5) * 0.12, length: end, radius: trunkRadius * (0.3 - 0.18 * t), tier: t });
      }
    }
  } else if (params.family === 'shrub') {
    for (let i = 0; i < branchFactor; i += 1) {
      const yaw = TAU * i / branchFactor + (random() - 0.5) * (0.32 + params.variation * 0.3);
      const rootRadius = params.canopySpread * (0.22 + random() * 0.24);
      const start = [Math.cos(yaw) * rootRadius, 0, Math.sin(yaw) * rootRadius];
      const stemHeight = height * (0.72 + random() * 0.28);
      const stem = [start, [start[0] * 0.55, stemHeight * 0.55, start[2] * 0.55], [start[0] * 0.2, stemHeight, start[2] * 0.2]];
      addTube(twigs, stem, trunkRadius * (0.48 + random() * 0.22), trunkRadius * 0.06, sides, [0, 0, 0]);
      primary.push({ start: stem[1], yaw, elevation: params.branchAngle * Math.PI / 180, length: params.branchLength * 0.52, radius: trunkRadius * 0.22, tier: 0.68 });
    }
  } else {
    const primaryCount = branchFactor;
    for (let i = 0; i < primaryCount; i += 1) {
      const t = clamp(0.38 + 0.48 * (i + 0.18 + random() * 0.64) / primaryCount, 0.4, 0.9);
      const yaw = TAU * i / primaryCount + (random() - 0.5) * (0.18 + params.variation * 0.34);
      const start = [0, height * t, 0];
      const lengthValue = Math.min(params.branchLength * variant.widthScale, params.canopySpread * 1.12) * (0.7 + random() * 0.46);
      primary.push({ start, yaw, elevation: params.branchAngle * Math.PI / 180 + (random() - 0.5) * 0.16, length: lengthValue, radius: trunkRadius * (0.5 - t * 0.26), tier: t });
    }
  }

  const childLevels = params.family === 'shrub' ? Math.max(0, branchDepth - 1) : branchDepth;
  const appendBranch = (spec, level, parentLength, parentRadius, parentDirection) => {
    const direction = level === 0 ? directionFromAngles(spec.yaw, spec.elevation) : parentDirection;
    const len = level === 0 ? spec.length : parentLength * (0.48 + random() * 0.19);
    const startRadius = level === 0 ? spec.radius : parentRadius * 0.55;
    const path = branchPath(spec.start, direction, len, params.curvature, random, 4 - Math.min(2, lod));
    addTube(level === 0 ? twigs : twigs, path, Math.max(startRadius, 0.002), Math.max(startRadius * 0.12, 0.001), sides, [0, 0, 0]);
    if (level + 1 >= childLevels) return;
    for (const side of [-1, 1]) {
      const childYaw = Math.atan2(direction[2], direction[0]) + side * (0.52 + random() * 0.36) + (random() - 0.5) * 0.2;
      const childElevation = clamp(Math.asin(clamp(direction[1], -1, 1)) + 0.12 + random() * 0.26, 0.05, 1.35);
      const childStart = path[Math.max(1, path.length - 2)];
      appendBranch({ start: childStart, yaw: childYaw, elevation: childElevation, length: len * 0.56, radius: startRadius * 0.55, tier: spec.tier }, level + 1, len, startRadius, directionFromAngles(childYaw, childElevation));
    }
  };

  for (const spec of primary) appendBranch(spec, 0, spec.length, spec.radius, directionFromAngles(spec.yaw, spec.elevation));
  return { height, primary, branchDepth, branchFactor, sides };
}

function leafCandidates(params, skeleton, random) {
  const count = Math.round(params.foliageDensity * (params.family === 'shrub' ? 620 : 720));
  const result = [];
  const height = skeleton.height;
  for (let i = 0; i < count; i += 1) {
    const angle = random() * TAU;
    const radialSample = Math.sqrt(random());
    const spread = params.canopySpread * radialSample;
    let y;
    if (params.family === 'conifer') {
      y = height * (0.14 + random() * 0.83);
      const density = clamp(1 - y / height, 0.04, 1);
      const maxRadius = params.canopySpread * (0.12 + density * 0.86);
      const localRadius = Math.min(spread, maxRadius) * (0.88 + random() * 0.24);
      result.push({ center: [Math.cos(angle) * localRadius, y, Math.sin(angle) * localRadius], angle, size: height * (0.018 + random() * 0.012) });
    } else if (params.family === 'shrub') {
      y = height * (0.24 + random() * 0.68);
      const local = spread * 0.62 * (0.82 + random() * 0.36);
      const tuft = params.canopySpread * params.variation * 0.08;
      result.push({ center: [Math.cos(angle) * local + Math.sin(y * 4) * tuft, y, Math.sin(angle) * local + Math.cos(y * 3.2) * tuft], angle, size: height * (0.035 + random() * 0.025) });
    } else {
      const verticalUnit = random() * 2 - 1;
      const radialUnit = Math.sqrt(Math.max(0, 1 - verticalUnit * verticalUnit)) * Math.cbrt(random());
      const centerY = height * (0.57 + params.canopyDistribution * 0.15);
      const vertical = verticalUnit * height * (0.2 + params.canopyDistribution * 0.08);
      y = clamp(centerY + vertical, height * 0.44, height * 0.97);
      const localSpread = params.canopySpread * radialUnit * (0.85 + random() * 0.3);
      const crownOffset = params.canopySpread * params.variation * 0.06;
      result.push({ center: [Math.cos(angle) * localSpread + Math.sin(y * 2.3) * crownOffset, y, Math.sin(angle) * localSpread + Math.cos(y * 2.7) * crownOffset], angle, size: height * (0.024 + random() * 0.022) });
    }
  }
  return result;
}

function distributedSubset(candidates, count) {
  if (count >= candidates.length) return candidates;
  if (count <= 0) return [];
  const mins = [Infinity, Infinity, Infinity], maxs = [-Infinity, -Infinity, -Infinity];
  for (const candidate of candidates) for (let axis = 0; axis < 3; axis += 1) {
    mins[axis] = Math.min(mins[axis], candidate.center[axis]);
    maxs[axis] = Math.max(maxs[axis], candidate.center[axis]);
  }
  const extents = mins.map((value, axis) => Math.max(1e-6, maxs[axis] - value));
  const points = candidates.map(candidate => candidate.center.map((value, axis) => (value - mins[axis]) / extents[axis]));
  const selected = new Uint8Array(candidates.length);
  const nearest = new Float32Array(candidates.length).fill(Infinity);
  const order = [];
  let last = 0;
  while (order.length < count) {
    selected[last] = 1;
    order.push(candidates[last]);
    const point = points[last];
    let next = -1, farthest = -1;
    for (let i = 0; i < points.length; i += 1) {
      if (selected[i]) continue;
      const other = points[i];
      const dx = point[0] - other[0], dy = point[1] - other[1], dz = point[2] - other[2];
      nearest[i] = Math.min(nearest[i], dx * dx + dy * dy + dz * dz);
      if (nearest[i] > farthest) { farthest = nearest[i]; next = i; }
    }
    if (next < 0) break;
    last = next;
  }
  return order;
}

function addCanopy(builder, params, candidates, lod, skeleton) {
  const mesh = builder.materials.leaves;
  const profile = lod === 0 ? 1 : lod === 1 ? 0.52 : 0.24;
  const retained = Math.ceil(candidates.length * LOD_FOLIAGE_RETENTION[lod]);
  const sampled = distributedSubset(candidates, retained);
  const sizeScale = [1, 1.28, 1.68][lod];
  for (const item of sampled) {
    const size = item.size * (0.78 + params.variation * 0.4) * sizeScale;
    const axis = normalize([Math.cos(item.angle) * 0.42, 0.78 + item.center[1] / skeleton.height * 0.3, Math.sin(item.angle) * 0.42]);
    const side = normalize(cross(axis, [0, 0, 1]));
    addLeaf(mesh, item.center, size, axis, side, profile);
  }
}

function addGrass(builder, params, random, lod, variant) {
  const mesh = builder.materials.grass;
  const count = params.branches * (12 + Math.round(params.foliageDensity * 34));
  const segments = Math.max(1, 3 - lod);
  const radius = params.canopySpread * variant.widthScale;
  const maxHeight = params.height * variant.heightScale;
  const clumpCount = Math.max(3, Math.min(10, params.branches));
  const clumpPhase = random() * TAU;
  for (let blade = 0; blade < count; blade += 1) {
    const clump = blade % clumpCount;
    const clusterAngle = clumpPhase + TAU * clump / clumpCount;
    const clusterRadius = radius * (0.08 + random() * 0.18);
    const angle = clusterAngle + (random() - 0.5) * (0.6 + params.variation * 0.8);
    const radial = Math.sqrt(random()) * radius * 0.18;
    const root = [Math.cos(clusterAngle) * clusterRadius + Math.cos(angle) * radial, 0, Math.sin(clusterAngle) * clusterRadius + Math.sin(angle) * radial];
    const height = maxHeight * (0.56 + random() * 0.44);
    const lean = params.branchAngle * Math.PI / 180;
    const direction = directionFromAngles(angle, Math.PI / 2 - lean * (0.28 + random() * 0.72));
    const side = normalize(cross(direction, [0, 1, 0]));
    const halfWidth = height * (0.012 + random() * 0.026);
    const bend = params.curvature * height * (0.12 + random() * 0.1);
    const points = [];
    for (let step = 0; step <= segments; step += 1) {
      const t = step / segments;
      points.push(add(add(root, scale(direction, height * t)), add([0, -bend * t * t, 0], scale(side, Math.sin(t * Math.PI) * bend * 0.18))));
    }
    for (let step = 0; step < segments; step += 1) {
      const t0 = step / segments, t1 = (step + 1) / segments;
      const w0 = halfWidth * (1 - 0.84 * t0), w1 = halfWidth * (1 - 0.84 * t1);
      const a = add(points[step], scale(side, -w0));
      const b = add(points[step], scale(side, w0));
      const c = add(points[step + 1], scale(side, w1));
      const d = add(points[step + 1], scale(side, -w1));
      addQuad(mesh, a, b, c, d, t1);
    }
  }
}

function calculateBounds(materials) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let vertices = 0, triangles = 0;
  for (const mesh of Object.values(materials)) {
    vertices += mesh.positions.length / 3;
    triangles += mesh.indices.length / 3;
    for (let i = 0; i < mesh.positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], mesh.positions[i + axis]);
        max[axis] = Math.max(max[axis], mesh.positions[i + axis]);
      }
    }
  }
  if (!Number.isFinite(min[0])) return { bounds: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } }, vertices: 0, triangles: 0 };
  return {
    bounds: { min: { x: min[0], y: min[1], z: min[2] }, max: { x: max[0], y: max[1], z: max[2] } },
    vertices,
    triangles
  };
}

function fitHeight(materials, targetHeight) {
  const current = calculateBounds(materials).bounds;
  const sourceHeight = current.max.y - current.min.y;
  if (!(sourceHeight > 0)) throw new Error('Generated geometry has no measurable height');
  const scaleY = targetHeight / sourceHeight;
  for (const mesh of Object.values(materials)) {
    for (let i = 0; i < mesh.positions.length; i += 3) {
      mesh.positions[i + 1] = (mesh.positions[i + 1] - current.min.y) * scaleY;
      const nx = mesh.normals[i], ny = mesh.normals[i + 1] / scaleY, nz = mesh.normals[i + 2];
      const length = Math.hypot(nx, ny, nz) || 1;
      mesh.normals[i] = nx / length;
      mesh.normals[i + 1] = ny / length;
      mesh.normals[i + 2] = nz / length;
    }
  }
}

export function validateGeometry(submeshes) {
  const errors = [];
  const openSurfaceMaterials = ['leaves', 'grass'];
  for (const [name, mesh] of Object.entries(submeshes)) {
    if (mesh.positions.length % 3 !== 0) errors.push(`${name}: position length is not a multiple of three`);
    if (mesh.normals.length !== mesh.positions.length) errors.push(`${name}: normal count differs from vertex count`);
    if (mesh.uvs.length !== mesh.positions.length / 3 * 2) errors.push(`${name}: UV count differs from vertex count`);
    if (mesh.indices.length % 3 !== 0) errors.push(`${name}: index count is not triangulated`);
    for (const value of [...mesh.positions, ...mesh.normals, ...mesh.uvs]) if (!Number.isFinite(value)) { errors.push(`${name}: non-finite attribute`); break; }
    const count = mesh.positions.length / 3;
    for (const index of mesh.indices) if (!Number.isInteger(index) || index < 0 || index >= count) { errors.push(`${name}: index outside vertex range`); break; }
    for (let i = 0; i < mesh.normals.length; i += 3) {
      const normalLength = Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]);
      if (Math.abs(normalLength - 1) > 1e-3) { errors.push(`${name}: normal is not unit length`); break; }
    }
    for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
      const a = mesh.indices[i] * 3, b = mesh.indices[i + 1] * 3, c = mesh.indices[i + 2] * 3;
      if (a + 2 >= mesh.positions.length || b + 2 >= mesh.positions.length || c + 2 >= mesh.positions.length) continue;
      const ab = [mesh.positions[b] - mesh.positions[a], mesh.positions[b + 1] - mesh.positions[a + 1], mesh.positions[b + 2] - mesh.positions[a + 2]];
      const ac = [mesh.positions[c] - mesh.positions[a], mesh.positions[c + 1] - mesh.positions[a + 1], mesh.positions[c + 2] - mesh.positions[a + 2]];
      const face = cross(ab, ac);
      if (dot(face, face) < 1e-20) { errors.push(`${name}: degenerate triangle`); break; }
      const normal = [0, 1, 2].map(axis => (mesh.normals[a + axis] + mesh.normals[b + axis] + mesh.normals[c + axis]) / 3);
      if (dot(face, normal) <= 0) { errors.push(`${name}: face winding opposes vertex normals`); break; }
    }
  }
  return { isValid: errors.length === 0, errors, openSurfaceMaterials };
}

function buildLod(params, lodIndex, variant) {
  const structureRandom = makeRandom(`${params.seed}:${params.family}:structure`);
  const foliageRandom = makeRandom(`${params.seed}:${params.family}:foliage`);
  const builder = createBuilder();
  let skeleton;
  if (params.family === 'grass') {
    skeleton = { height: params.height * variant.heightScale };
    addGrass(builder, params, structureRandom, lodIndex, variant);
  } else {
    skeleton = addBranchTree(builder, params, structureRandom, lodIndex, variant);
    if (params.family !== 'shrub') {
      const candidates = leafCandidates(params, skeleton, foliageRandom);
      addCanopy(builder, params, candidates, lodIndex, skeleton);
    } else {
      const candidates = leafCandidates(params, skeleton, foliageRandom);
      addCanopy(builder, params, candidates, lodIndex, skeleton);
    }
  }
  fitHeight(builder.materials, params.height);
  const totals = calculateBounds(builder.materials);
  const validation = validateGeometry(builder.materials);
  const reduction = lodIndex === 0 ? 0 : (1 - totals.triangles / (variant.baselineTriangles || totals.triangles)) * 100;
  return {
    index: lodIndex,
    label: ['LOD0 · detailed', 'LOD1 · balanced', 'LOD2 · simplified'][lodIndex],
    submeshes: builder.materials,
    bounds: totals.bounds,
    stats: { vertices: totals.vertices, triangles: totals.triangles, reductionPercent: Math.max(0, reduction) },
    validation
  };
}

export function generateFlora(input = {}) {
  const params = normalizeParameters(input);
  const variants = [
    { heightScale: 1, widthScale: 1, baselineTriangles: 0 },
    { heightScale: 1, widthScale: 1, baselineTriangles: 0 },
    { heightScale: 1, widthScale: 1, baselineTriangles: 0 }
  ];
  const lods = variants.map((variant, index) => buildLod(params, index, variant));
  const baseline = lods[0].stats.triangles;
  if (baseline > MAX_TRIANGLES) throw new RangeError(`generated geometry exceeds the ${MAX_TRIANGLES.toLocaleString('en-US')} triangle safety limit`);
  const surfaceColors = materialPalette(params.seed, params.family);
  for (const lod of lods) {
    lod.materialColors = surfaceColors;
    lod.stats.reductionPercent = baseline ? (1 - lod.stats.triangles / baseline) * 100 : 0;
  }
  const errors = lods.flatMap(lod => lod.validation.errors.map(error => `LOD${lod.index}: ${error}`));
  return {
    family: params.family,
    seed: params.seed,
    units: WORLD_CONTRACT.units,
    worldContract: WORLD_CONTRACT,
    materialColors: surfaceColors,
    parameters: params,
    lods,
    validation: { isValid: errors.length === 0, errors }
  };
}

export function geometrySummary(result) {
  return result.lods.map(lod => ({
    lod: lod.index,
    vertices: lod.stats.vertices,
    triangles: lod.stats.triangles,
    reductionPercent: Number(lod.stats.reductionPercent.toFixed(2)),
    bounds: lod.bounds,
    validation: lod.validation
  }));
}

