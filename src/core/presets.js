import { FAMILY_PRESETS } from './vegetation.js';

const base = Object.fromEntries(FAMILY_PRESETS.map(item => [item.id, item.parameters]));
export const FLORA_PRESETS = Object.freeze([
  { id: 'broadleaf-open', family: 'broadleaf', name: 'Open crown', parameters: base.broadleaf },
  { id: 'broadleaf-tall', family: 'broadleaf', name: 'Tall canopy', parameters: { ...base.broadleaf, height: 11, trunkDiameter: 0.42, branchLength: 4.1, canopySpread: 4.0, foliageDensity: 0.66 } },
  { id: 'conifer-tiered', family: 'conifer', name: 'Tiered evergreen', parameters: base.conifer },
  { id: 'conifer-narrow', family: 'conifer', name: 'Narrow crown', parameters: { ...base.conifer, height: 14, trunkDiameter: 0.38, branches: 6, branchLength: 2.5, canopySpread: 2.4, foliageDensity: 0.4 } },
  { id: 'shrub-thicket', family: 'shrub', name: 'Thicket', parameters: base.shrub },
  { id: 'shrub-low', family: 'shrub', name: 'Low mound', parameters: { ...base.shrub, height: 1.65, branches: 6, branchLength: 0.72, canopySpread: 1.2, foliageDensity: 0.72 } },
  { id: 'grass-meadow', family: 'grass', name: 'Meadow tuft', parameters: base.grass },
  { id: 'grass-dense', family: 'grass', name: 'Dense blades', parameters: { ...base.grass, height: 1.05, branches: 8, branchAngle: 22, canopySpread: 0.88, foliageDensity: 0.65, curvature: 0.85 } }
]);

export function presetById(id) { return FLORA_PRESETS.find(item => item.id === id) ?? FLORA_PRESETS[0]; }
