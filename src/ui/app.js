import { FAMILY_PRESETS, generateFlora, normalizeParameters } from '../core/vegetation.js';
import { FLORA_PRESETS, presetById } from '../core/presets.js';
import { createLodSelector } from '../core/lod.js';
import { exportGlb } from '../io/gltf.js?v=1';
import { serializeProject, parseProject } from '../io/project.js';
import { createGeometryReport, createLodManifest } from '../io/reports.js';
import { createZip } from '../io/zip.js?v=1';
import { createFloraRenderer } from '../render/webgl.js';

const PARAMETER_FIELDS = [
  { key: 'height', label: 'Overall height', group: 'DIMENSIONS', min: 0.25, max: 32, step: 0.05, unit: 'm' },
  { key: 'trunkDiameter', label: 'Trunk diameter', group: 'DIMENSIONS', min: 0.008, max: 1.8, step: 0.005, unit: 'm' },
  { key: 'canopySpread', label: 'Crown spread', group: 'DIMENSIONS', min: 0.08, max: 14, step: 0.05, unit: 'm' },
  { key: 'taper', label: 'Trunk taper', group: 'STRUCTURE', min: 0, max: 0.92, step: 0.01, unit: '' },
  { key: 'branches', label: 'Branch count', group: 'STRUCTURE', min: 1, max: 10, step: 1, unit: '' },
  { key: 'depth', label: 'Branch depth', group: 'STRUCTURE', min: 1, max: 4, step: 1, unit: '' },
  { key: 'branchLength', label: 'Branch length', group: 'STRUCTURE', min: 0.05, max: 14, step: 0.05, unit: 'm' },
  { key: 'branchAngle', label: 'Branch angle', group: 'STRUCTURE', min: 5, max: 82, step: 1, unit: '°' },
  { key: 'curvature', label: 'Curvature', group: 'STRUCTURE', min: 0, max: 1, step: 0.01, unit: '' },
  { key: 'canopyDistribution', label: 'Crown distribution', group: 'FOLIAGE', min: 0, max: 1, step: 0.01, unit: '' },
  { key: 'foliageDensity', label: 'Foliage density', group: 'FOLIAGE', min: 0, max: 1, step: 0.01, unit: '' },
  { key: 'variation', label: 'Variation', group: 'FOLIAGE', min: 0, max: 1, step: 0.01, unit: '' },
  { key: 'meshResolution', label: 'Mesh resolution', group: 'MESH', min: 4, max: 16, step: 1, unit: 'sides' }
];
const $ = selector => document.querySelector(selector);
const familySelect = $('#family-select');
const presetSelect = $('#preset-select');
const seedInput = $('#seed-input');
const errorBox = $('#form-error');
const renderer = createFloraRenderer($('#flora-canvas'));
const lodSelector = createLodSelector();
let parameters = normalizeParameters({ family: 'broadleaf', seed: seedInput.value });
let currentResult = generateFlora(parameters);
let selectedLod = 0;
let renderTimer;

function formatNumber(value, field) {
  const digits = field.step < 0.01 ? 3 : field.step < 0.1 ? 2 : 1;
  return `${Number(value).toFixed(digits)}${field.unit ? ` ${field.unit}` : ''}`;
}
function renderParameterControls() {
  const groups = [...new Set(PARAMETER_FIELDS.map(field => field.group))];
  $('#parameter-groups').innerHTML = groups.map(group => `<section class="parameter-group"><div class="group-title"><span>${group}</span><i></i></div><div class="parameter-list">${PARAMETER_FIELDS.filter(field => field.group === group).map(field => `<label class="parameter-row" for="parameter-${field.key}"><span>${field.label}</span><output id="output-${field.key}"></output><input id="parameter-${field.key}" type="range" min="${field.min}" max="${field.max}" step="${field.step}" aria-label="${field.label}"></label>`).join('')}</div></section>`).join('');
  for (const field of PARAMETER_FIELDS) $(`#parameter-${field.key}`).addEventListener('input', () => {
    parameters = { ...parameters, [field.key]: Number($(`#parameter-${field.key}`).value) };
    $(`#output-${field.key}`).textContent = formatNumber(parameters[field.key], field);
    scheduleGenerate();
  });
}
function fillParameterControls() {
  for (const field of PARAMETER_FIELDS) {
    const input = $(`#parameter-${field.key}`);
    input.value = parameters[field.key];
    $(`#output-${field.key}`).textContent = formatNumber(parameters[field.key], field);
  }
}
function updatePresetOptions(family, selectedId = null) {
  const options = FLORA_PRESETS.filter(preset => preset.family === family);
  presetSelect.innerHTML = options.map(preset => `<option value="${preset.id}">${preset.name}</option>`).join('');
  if (selectedId && options.some(preset => preset.id === selectedId)) presetSelect.value = selectedId;
}
function renderLodCards() {
  $('#lod-cards').innerHTML = currentResult.lods.map(lod => `<button class="lod-card${lod.index === selectedLod ? ' selected' : ''}" data-lod="${lod.index}" aria-label="Select LOD${lod.index}"><span class="lod-card-top"><strong>LOD${lod.index}</strong><i></i><small>${['FULL DETAIL', 'BALANCED', 'SIMPLIFIED'][lod.index]}</small></span><span class="lod-count"><b>${lod.stats.vertices.toLocaleString('en-US')}</b><small>VERTICES</small></span><span class="lod-count"><b>${lod.stats.triangles.toLocaleString('en-US')}</b><small>TRIANGLES</small></span><span class="lod-reduction">${lod.index === 0 ? 'REFERENCE MESH' : `−${lod.stats.reductionPercent.toFixed(1)}% TRIANGLES`}</span></button>`).join('');
  $('#lod-cards').querySelectorAll('[data-lod]').forEach(button => button.addEventListener('click', () => selectLod(Number(button.dataset.lod), true)));
}
function selectLod(index, manual = false) {
  selectedLod = index;
  if (manual) lodSelector.reset(index);
  renderer.setGeometry(currentResult.lods[index]);
  renderLodCards();
  updateAutoLodLabel(index);
}
function updateAutoLodLabel(index) {
  $('#auto-lod').textContent = `LOD${index}`;
  $('#threshold-hint').textContent = index === 0 ? '0–20 m · detailed' : index === 1 ? '16–50 m · balanced' : '46+ m · simplified';
}
function updateHeader() {
  const preset = presetSelect.selectedOptions[0]?.textContent ?? 'Custom';
  const family = FAMILY_PRESETS.find(item => item.id === parameters.family)?.name ?? parameters.family;
  $('#specimen-title').innerHTML = `${family}<span> · ${preset}</span>`;
  $('#seed-readout').textContent = parameters.seed;
  $('#mesh-status').textContent = currentResult.validation.isValid ? 'GEOMETRY VALID' : 'CHECK GEOMETRY';
  $('#mesh-status').classList.toggle('invalid', !currentResult.validation.isValid);
}
function generate() {
  try {
    parameters = normalizeParameters({ ...parameters, seed: seedInput.value });
    currentResult = generateFlora(parameters);
    errorBox.textContent = currentResult.validation.errors.join(' · ');
    errorBox.classList.toggle('visible', !currentResult.validation.isValid);
    selectLod(selectedLod);
    updateHeader();
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.add('visible');
    $('#mesh-status').textContent = 'INPUT OUT OF RANGE';
    $('#mesh-status').classList.add('invalid');
  }
}
function scheduleGenerate() { clearTimeout(renderTimer); renderTimer = setTimeout(generate, 90); }
function download(filename, bytes, type) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function projectSlug() { return `${parameters.family}-${parameters.seed.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'seed'}`; }

renderParameterControls();
updatePresetOptions('broadleaf', 'broadleaf-open');
fillParameterControls();
renderer.setGeometry(currentResult.lods[0]);
renderLodCards();
updateHeader();

familySelect.addEventListener('change', () => {
  const preset = FLORA_PRESETS.find(item => item.family === familySelect.value);
  updatePresetOptions(familySelect.value, preset.id);
  parameters = normalizeParameters({ ...preset.parameters, family: familySelect.value, seed: seedInput.value });
  fillParameterControls(); generate();
});
presetSelect.addEventListener('change', () => {
  const preset = presetById(presetSelect.value);
  parameters = normalizeParameters({ ...preset.parameters, family: preset.family, seed: seedInput.value });
  familySelect.value = preset.family; fillParameterControls(); generate();
});
seedInput.addEventListener('input', scheduleGenerate);
$('#regenerate').addEventListener('click', generate);
$('#random-seed').addEventListener('click', () => {
  seedInput.value = `flora-${Math.random().toString(36).slice(2, 8)}`;
  scheduleGenerate();
});
$('#wireframe-toggle').addEventListener('change', event => renderer.setWireframe(event.target.checked));
$('#view-orbit').addEventListener('click', () => { renderer.setCamera('orbit'); document.querySelectorAll('.tool-button').forEach(button => button.classList.remove('active')); $('#view-orbit').classList.add('active'); });
$('#view-top').addEventListener('click', () => { renderer.setCamera('top'); document.querySelectorAll('.tool-button').forEach(button => button.classList.remove('active')); $('#view-top').classList.add('active'); });
$('#view-side').addEventListener('click', () => { renderer.setCamera('side'); document.querySelectorAll('.tool-button').forEach(button => button.classList.remove('active')); $('#view-side').classList.add('active'); });
$('#distance-slider').addEventListener('input', event => {
  const distance = Number(event.target.value);
  $('#distance-value').value = `${distance.toFixed(1)} m`;
  $('#distance-value').textContent = `${distance.toFixed(1)} m`;
  const selected = lodSelector.update(distance);
  if (selected !== selectedLod) selectLod(selected);
  updateAutoLodLabel(selected);
});
$('#download-glb').addEventListener('click', () => download(`${projectSlug()}-lod${selectedLod}.glb`, exportGlb(currentResult.lods[selectedLod], { family: parameters.family, seed: parameters.seed }), 'model/gltf-binary'));
$('#download-all-glb').addEventListener('click', () => {
  const files = currentResult.lods.map((lod, index) => ({ name: `${projectSlug()}-lod${index}.glb`, data: exportGlb(lod, { family: parameters.family, seed: parameters.seed }) }));
  download(`${projectSlug()}-all-lods.zip`, createZip(files), 'application/zip');
});
$('#download-json').addEventListener('click', () => download(`${projectSlug()}.json`, serializeProject(currentResult), 'application/json'));
$('#download-lod').addEventListener('click', () => download(`${projectSlug()}-lod-manifest.json`, `${JSON.stringify(createLodManifest(currentResult), null, 2)}\n`, 'application/json'));
$('#download-report').addEventListener('click', () => download(`${projectSlug()}-geometry-report.json`, `${JSON.stringify(createGeometryReport(currentResult), null, 2)}\n`, 'application/json'));
$('#import-json').addEventListener('change', async event => {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    parameters = parseProject(await file.text());
    familySelect.value = parameters.family;
    updatePresetOptions(parameters.family);
    seedInput.value = parameters.seed;
    fillParameterControls(); generate();
  } catch (error) {
    errorBox.textContent = `Could not import project: ${error.message}`;
    errorBox.classList.add('visible');
  }
  event.target.value = '';
});
$('#help-button').addEventListener('click', () => $('#about-dialog').showModal());
$('#about-dialog').addEventListener('click', event => { if (event.target === event.currentTarget) event.currentTarget.close(); });
