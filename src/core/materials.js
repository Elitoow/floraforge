const BASE_COLORS = Object.freeze({
  bark: [0.34, 0.2, 0.11],
  branches: [0.43, 0.29, 0.16],
  leaves: [0.27, 0.48, 0.2],
  grass: [0.38, 0.56, 0.23]
});

const FAMILY_TINTS = Object.freeze({
  broadleaf: { leaves: [1, 1, 1], grass: [1, 1, 1] },
  conifer: { leaves: [0.84, 0.94, 0.88], grass: [0.88, 0.96, 0.84] },
  shrub: { leaves: [1.06, 1.04, 0.9], grass: [1.02, 1.02, 0.88] },
  grass: { leaves: [0.95, 1.03, 0.84], grass: [1.05, 1.04, 0.85] }
});

function seedNumber(seed) {
  let value = 2166136261;
  for (const char of String(seed)) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

export function materialPalette(seed, family = 'broadleaf') {
  let state = seedNumber(`${family}:${seed}`) || 0x6d2b79f5;
  const random = () => {
    state = Math.imul(state ^ state >>> 15, state | 1);
    state ^= state + Math.imul(state ^ state >>> 7, state | 61);
    return ((state ^ state >>> 14) >>> 0) / 4294967296;
  };
  const tint = FAMILY_TINTS[family] ?? FAMILY_TINTS.broadleaf;
  return Object.freeze(Object.fromEntries(Object.entries(BASE_COLORS).map(([name, base]) => {
    const familyTint = tint[name] ?? [1, 1, 1];
    const brightness = 0.94 + random() * 0.12;
    const color = base.map((value, axis) => Math.max(0, Math.min(1, value * brightness * familyTint[axis] * (0.97 + random() * 0.06))));
    return [name, Object.freeze(color)];
  })));
}

export const MATERIAL_SURFACE_CONTRACT = Object.freeze({
  bark: 'opaque tapered tube surface',
  branches: 'opaque tapered tube surface',
  leaves: 'opaque double-sided polygon cards; no alpha texture or transparency',
  grass: 'opaque double-sided curved blade cards; no alpha texture or transparency'
});
