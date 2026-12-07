const MATERIALS = {
  bark: { name: 'Procedural Bark', baseColorFactor: [0.29, 0.17, 0.09, 1], metallicFactor: 0, roughnessFactor: 0.92 },
  branches: { name: 'Procedural Branches', baseColorFactor: [0.38, 0.25, 0.12, 1], metallicFactor: 0, roughnessFactor: 0.88 },
  leaves: { name: 'Procedural Foliage', baseColorFactor: [0.27, 0.48, 0.2, 1], metallicFactor: 0, roughnessFactor: 0.9, doubleSided: true },
  grass: { name: 'Procedural Grass', baseColorFactor: [0.38, 0.56, 0.23, 1], metallicFactor: 0, roughnessFactor: 0.9, doubleSided: true }
};
const encoder = new TextEncoder();

function align4(value) { return (value + 3) & ~3; }
function concatBytes(chunks, length) {
  const output = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.length; }
  return output;
}

export function exportGlb(lod, metadata = {}) {
  const namedMeshes = Object.entries(lod?.submeshes ?? {}).filter(([, mesh]) => mesh?.indices?.length >= 3);
  if (!namedMeshes.length) throw new Error('No exportable geometry');
  const binaryChunks = [];
  let binaryLength = 0;
  const bufferViews = [];
  const accessors = [];
  const materials = [];
  const primitives = [];
  const appendBytes = bytes => {
    const padding = (4 - (binaryLength % 4)) % 4;
    if (padding) { binaryChunks.push(new Uint8Array(padding)); binaryLength += padding; }
    const offset = binaryLength;
    const chunk = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    binaryChunks.push(chunk);
    binaryLength += chunk.length;
    return { offset, length: chunk.length };
  };
  const bounds3 = values => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < values.length; i += 3) for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], values[i + axis]);
      max[axis] = Math.max(max[axis], values[i + axis]);
    }
    return { min, max };
  };
  const bounds1 = values => {
    let min = Infinity, max = -Infinity;
    for (const value of values) { min = Math.min(min, value); max = Math.max(max, value); }
    return { min, max };
  };
  const addFloatAccessor = (values, type, componentType, count, target, bounds = null) => {
    const data = new Uint8Array(values.length * 4);
    const dataView = new DataView(data.buffer);
    values.forEach((value, index) => dataView.setFloat32(index * 4, value, true));
    const view = appendBytes(data);
    const viewIndex = bufferViews.push({ buffer: 0, byteOffset: view.offset, byteLength: view.length, target }) - 1;
    const accessor = { bufferView: viewIndex, componentType, count, type };
    if (bounds) { accessor.min = bounds.min; accessor.max = bounds.max; }
    return accessors.push(accessor) - 1;
  };

  for (const [name, mesh] of namedMeshes) {
    const vertexCount = mesh.positions.length / 3;
    if (mesh.positions.length % 3 || mesh.normals.length !== mesh.positions.length || mesh.uvs.length !== vertexCount * 2 || mesh.indices.length % 3) {
      throw new Error(`Invalid ${name} geometry attributes`);
    }
    if (!MATERIALS[name]) throw new Error(`Unknown material group: ${name}`);
    const surfaceColor = lod.materialColors?.[name];
    const baseColorFactor = surfaceColor ? [...surfaceColor, 1] : MATERIALS[name].baseColorFactor;
    const index = materials.push({ name: MATERIALS[name].name, pbrMetallicRoughness: { baseColorFactor, metallicFactor: MATERIALS[name].metallicFactor, roughnessFactor: MATERIALS[name].roughnessFactor }, ...(MATERIALS[name].doubleSided ? { doubleSided: true } : {}) }) - 1;
    const positionBounds = bounds3(mesh.positions);
    const position = addFloatAccessor(mesh.positions, 'VEC3', 5126, vertexCount, 34962, positionBounds);
    const normal = addFloatAccessor(mesh.normals, 'VEC3', 5126, vertexCount, 34962);
    const uv = addFloatAccessor(mesh.uvs, 'VEC2', 5126, vertexCount, 34962);
    const indexBounds = bounds1(mesh.indices);
    const maxIndex = indexBounds.max;
    const indexBytes = maxIndex < 65536 ? 2 : 4;
    const indexData = new Uint8Array(mesh.indices.length * indexBytes);
    const indexDataView = new DataView(indexData.buffer);
    mesh.indices.forEach((value, i) => indexBytes === 2 ? indexDataView.setUint16(i * 2, value, true) : indexDataView.setUint32(i * 4, value, true));
    const indexView = appendBytes(indexData);
    const indexViewIndex = bufferViews.push({ buffer: 0, byteOffset: indexView.offset, byteLength: indexView.length, target: 34963 }) - 1;
    const indexAccessor = accessors.push({ bufferView: indexViewIndex, componentType: indexBytes === 2 ? 5123 : 5125, count: mesh.indices.length, type: 'SCALAR', min: [indexBounds.min], max: [maxIndex] }) - 1;
    primitives.push({ attributes: { POSITION: position, NORMAL: normal, TEXCOORD_0: uv }, indices: indexAccessor, material: index, mode: 4 });
  }
  const finalPadding = (4 - (binaryLength % 4)) % 4;
  if (finalPadding) { binaryChunks.push(new Uint8Array(finalPadding)); binaryLength += finalPadding; }
  const family = metadata.family ?? 'unknown';
  const lodIndex = Number.isInteger(lod.index) ? lod.index : 0;
  const document = {
    asset: { version: '2.0', generator: 'FloraForge procedural geometry exporter' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: `LOD${lodIndex}`, mesh: 0 }],
    meshes: [{ name: `${family} LOD${lodIndex}`, primitives }],
    materials,
    buffers: [{ byteLength: binaryLength }],
    bufferViews,
    accessors,
    extras: { generator: 'FloraForge', family, seed: String(metadata.seed ?? ''), lod: lodIndex, units: metadata.units ?? 'meters', coordinateSystem: '+Y up, +Z forward, right-handed' }
  };
  const jsonSource = encoder.encode(JSON.stringify(document));
  const jsonBytes = new Uint8Array(align4(jsonSource.length));
  jsonBytes.fill(0x20);
  jsonBytes.set(jsonSource);
  const totalLength = 12 + 8 + jsonBytes.length + 8 + binaryLength;
  const output = new Uint8Array(totalLength);
  const outputView = new DataView(output.buffer);
  output.set(encoder.encode('glTF'), 0);
  outputView.setUint32(4, 2, true);
  outputView.setUint32(8, totalLength, true);
  outputView.setUint32(12, jsonBytes.length, true);
  outputView.setUint32(16, 0x4e4f534a, true);
  output.set(jsonBytes, 20);
  const binaryHeader = 20 + jsonBytes.length;
  outputView.setUint32(binaryHeader, binaryLength, true);
  outputView.setUint32(binaryHeader + 4, 0x004e4942, true);
  output.set(concatBytes(binaryChunks, binaryLength), binaryHeader + 8);
  return output;
}
