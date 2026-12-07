import { normalizeParameters } from '../core/vegetation.js';

const PROJECT_SCHEMA = 'floraforge.project';

export function serializeProject(projectOrParameters) {
  const source = projectOrParameters?.parameters ?? projectOrParameters;
  const parameters = normalizeParameters(source);
  return `${JSON.stringify({ schema: PROJECT_SCHEMA, version: 1, units: 'meters', parameters }, null, 2)}\n`;
}

export function parseProject(text) {
  let value;
  try { value = JSON.parse(text); }
  catch (error) { throw new Error(`Invalid project JSON: ${error.message}`); }
  if (!value || value.schema !== PROJECT_SCHEMA || value.version !== 1 || !value.parameters || value.units !== 'meters') {
    throw new Error('Unsupported FloraForge project schema, version, or units');
  }
  return normalizeParameters(value.parameters);
}
