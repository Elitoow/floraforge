# LOD geometry contract

Each preset exports three separate GLB files. The LOD manifest names each level independently; it does not encode an engine-specific LOD group or guarantee automatic association in a game engine.

## Reduction

LOD0 is the detailed reference. LOD1 keeps the branch depth, uses fewer tube sides and curved path samples, and retains a spatially distributed subset of foliage. LOD2 omits one branch generation where available, reduces tube resolution and foliage, and simplifies each foliage card. The sets are separate generated meshes; switching a level does not merely hide pieces of LOD0.

`examples/LOD_METRICS.csv` records each of the 24 exported specimens: vertices, triangles, primitive/material group count, bounds in meters, GLB byte length, triangle reduction, and projected silhouette overlap for front and side views.

## Silhouette regression method

The automated regression projects every indexed triangle into two orthographic planes (front XY and side ZY), uses the same 48×48 pixel grid and LOD0 bounds for all three levels, rasterizes a binary union mask, then reports intersection-over-union (IoU). It measures coarse geometric coverage, not perceived quality, botanical likeness, shading, or temporal popping. The view ignores depth and occlusion; thin details can disappear at this resolution.

The per-family floors are internal regression thresholds, set below the lowest measured value across the two published synthetic presets in that family:

| Family | LOD1 floor | LOD2 floor | Lowest observed LOD1 | Lowest observed LOD2 |
|---|---:|---:|---:|---:|
| Broadleaf | 0.24 | 0.24 | 0.257 | 0.273 |
| Conifer | 0.39 | 0.35 | 0.416 | 0.374 |
| Shrub | 0.70 | 0.45 | 0.744 | 0.489 |
| Grass | 0.90 | 0.78 | 0.920 | 0.797 |

Each preset is tested against its family floor in both projections. These thresholds are regression guards for this synthetic generator, not acceptance criteria for a real plant species or an external visual standard.

## Scale and materials

All LODs are generated from the same parameters and seed. Ground contact remains at Y=0 and the configured height is preserved in the measured presets. Horizontal bounds are not identical: foliage sampling and branch simplification can move the crown extents. H.03 measured up to 9.997% width and 19.920% depth variation from LOD0, both in conifer-narrow LOD2; these values are reported in `LOD_GATE.csv` and should not be described as negligible.

Materials use seed-and-family-dependent bounded base colors. Bark and branches are opaque tapered surfaces. Leaves and grass are opaque, double-sided polygon cards with no alpha textures or transparency. Normals and UVs are preserved in each GLB.

## Independent GLB validation

All 24 generated demonstration GLBs were checked with Khronos glTF Validator `2.0.0-dev.3.10`. The recorded result is 0 errors, 0 warnings, 60 informational `UNUSED_OBJECT` messages, and 0 hints. Each message points to a `TEXCOORD_0` accessor that the current material does not consume. UV attributes are retained because they are valid, useful mesh data for downstream material workflows; the validator message is informational and does not indicate malformed geometry. See `reports/khronos-glb-validation.json` for per-file results.
