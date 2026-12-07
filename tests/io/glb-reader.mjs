export function readGlb(bytes) {
  bytes = Buffer.from(bytes);
  if (bytes.toString('ascii', 0, 4) !== 'glTF') throw new Error('Invalid GLB magic');
  const version = bytes.readUInt32LE(4);
  const totalLength = bytes.readUInt32LE(8);
  const chunkLength = bytes.readUInt32LE(12);
  const chunkType = bytes.readUInt32LE(16);
  if (version !== 2 || totalLength !== bytes.length || chunkType !== 0x4e4f534a) throw new Error('Invalid GLB header');
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + chunkLength).trimEnd());
  const primitiveCount = document.meshes?.reduce((sum, mesh) => sum + mesh.primitives.length, 0) ?? 0;
  if (!primitiveCount || !document.buffers?.length) throw new Error('Missing mesh or binary buffer');
  const binHeader = 20 + chunkLength;
  if (bytes.readUInt32LE(binHeader + 4) !== 0x004e4942) throw new Error('Missing GLB binary chunk');
  const binaryLength = bytes.readUInt32LE(binHeader);
  if (binHeader + 8 + binaryLength !== bytes.length || document.buffers[0].byteLength > binaryLength) throw new Error('Invalid GLB binary chunk length');
  const binaryStart = binHeader + 8;
  const readAccessor = index => {
    const accessor = document.accessors[index], view = document.bufferViews[accessor.bufferView];
    const componentBytes = ({ 5121: 1, 5123: 2, 5125: 4, 5126: 4 })[accessor.componentType];
    const components = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 })[accessor.type];
    if (!componentBytes || !components) throw new Error('Unsupported accessor');
    const offset = binaryStart + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    if (offset + accessor.count * components * componentBytes > binaryStart + (view.byteOffset ?? 0) + view.byteLength) throw new Error('Accessor exceeds bufferView');
    const result = [];
    for (let i = 0; i < accessor.count * components; i += 1) {
      const at = offset + i * componentBytes;
      result.push(accessor.componentType === 5126 ? bytes.readFloatLE(at) : accessor.componentType === 5125 ? bytes.readUInt32LE(at) : accessor.componentType === 5123 ? bytes.readUInt16LE(at) : bytes.readUInt8(at));
    }
    return { accessor, values: result, components };
  };
  const meshes = document.meshes.map(mesh => mesh.primitives.map(primitive => {
    const positions = readAccessor(primitive.attributes.POSITION);
    const normals = readAccessor(primitive.attributes.NORMAL);
    const uvs = readAccessor(primitive.attributes.TEXCOORD_0);
    const indices = readAccessor(primitive.indices);
    if (positions.components !== 3 || normals.values.length !== positions.values.length || uvs.values.length !== positions.accessor.count * 2 || indices.values.length % 3) throw new Error('Invalid primitive attribute cardinality');
    if (positions.values.some(value => !Number.isFinite(value)) || normals.values.some(value => !Number.isFinite(value)) || uvs.values.some(value => !Number.isFinite(value))) throw new Error('Non-finite primitive data');
    for (const index of indices.values) if (index >= positions.accessor.count) throw new Error('Primitive index outside vertex range');
    return { positions: positions.values, normals: normals.values, uvs: uvs.values, indices: indices.values };
  }));
  return { version, totalLength, primitiveCount, document, meshes };
}
