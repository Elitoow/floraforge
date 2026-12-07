# Geometry Contract

FloraForge is a local browser tool for synthetic vegetation mesh generation. Its geometry is newly generated from parameters and a deterministic seed.

## Coordinate and scale convention

- Linear unit: meters.
- Coordinate system: right-handed.
- Up axis: +Y.
- Forward axis: +Z.
- Origin: ground contact at the specimen center.
- The `height` parameter defines the final mesh bound from Y=0 to Y=`height`.

The generator applies deterministic geometry for a family and seed. The same supported parameter set and seed reproduce identical arrays within the same implementation version.

## Mesh groups

Generated groups are `bark`, `branches`, `leaves`, and `grass`; empty groups are retained in the in-memory result but omitted from GLB primitives. Bark, branches, and conifer stems use indexed triangle meshes with normals and UVs. Leaves and grass blades are intentionally open surfaces. Leaf cards are geometric triangles, not textured alpha cards. Grass blades are curved ribbon strips. No watertightness is claimed for the specimen as a whole.

Normals are unit length. UVs are normalized procedural coordinates; they are useful as a mapping channel but no texture atlas is supplied. GLBs contain material color groups only.

## LODs

- LOD0: highest generated detail and reference bounds.
- LOD1: preserves branch depth, lowers tube sides/path samples, uses a spatially distributed foliage subset, and simplifies leaf cards.
- LOD2: reduces one branch generation where available, lowers tube sides/path samples further, and uses fewer/simpler foliage cards.

Each level is exported as an independent GLB. The JSON manifest lists files, mesh counts, bounds, and an illustrative distance policy with hysteresis. It does not encode a standardized engine-specific LOD group. The preview selector is not a game-engine integration.

Triangle and vertex counts are deterministic geometry metrics, not runtime FPS or memory benchmarks. A coarse, deterministic 48×48 projected silhouette IoU regression is documented in `docs/LODS.md`; it is not a perceptual quality or species-likeness metric.

## Validation boundaries

Automated checks cover finite attributes, indexing, unit normals, UV cardinality, triangle degeneracy, face winding consistency, deterministic regeneration, height bounds, and strict mesh-count reduction across LODs. These checks do not establish botanical accuracy, ecological suitability, wind response, collision quality, or engine-specific import behavior.
