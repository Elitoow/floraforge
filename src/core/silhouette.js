export function rasterSilhouette(lod, view = 'front', bounds = lod.bounds, resolution = 48) {
  const mask = new Uint8Array(resolution * resolution);
  const axes = view === 'side' ? [2, 1] : [0, 1];
  const min = [bounds.min.x, bounds.min.y, bounds.min.z];
  const max = [bounds.max.x, bounds.max.y, bounds.max.z];
  const extent = axes.map(axis => Math.max(1e-8, max[axis] - min[axis]));
  const screen = point => axes.map((axis, i) => (point[axis] - min[axis]) / extent[i] * (resolution - 1));

  for (const mesh of Object.values(lod.submeshes)) {
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const points = [0, 1, 2].map(offset => {
        const base = mesh.indices[i + offset] * 3;
        return screen(mesh.positions.slice(base, base + 3));
      });
      const [a, b, c] = points;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
      const x1 = Math.min(resolution - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
      const y1 = Math.min(resolution - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
        const px = x + 0.5, py = y + 0.5;
        const e0 = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
        const e1 = (c[0] - b[0]) * (py - b[1]) - (c[1] - b[1]) * (px - b[0]);
        const e2 = (a[0] - c[0]) * (py - c[1]) - (a[1] - c[1]) * (px - c[0]);
        if ((e0 >= -1e-6 && e1 >= -1e-6 && e2 >= -1e-6) || (e0 <= 1e-6 && e1 <= 1e-6 && e2 <= 1e-6)) mask[y * resolution + x] = 1;
      }
    }
  }
  return mask;
}

export function silhouetteIoU(a, b, view = 'front', bounds = a.bounds, resolution = 48) {
  const left = rasterSilhouette(a, view, bounds, resolution);
  const right = rasterSilhouette(b, view, bounds, resolution);
  let intersection = 0, union = 0;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] && right[i]) intersection += 1;
    if (left[i] || right[i]) union += 1;
  }
  return union ? intersection / union : 1;
}
