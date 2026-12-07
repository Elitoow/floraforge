# FloraForge v0.1.0-experimental

FloraForge is an experimental browser-based procedural vegetation generation, LOD visualization, and geometry toolkit for game development.

## Included

- Four synthetic families: broadleaf, conifer, shrub, and grass.
- Eight deterministic presets with meter-based parameters.
- Three separately generated GLB geometry levels per preset (24 GLBs total).
- Browser parameter editing, seeded regeneration, LOD comparison, JSON project import/export, and GLB/ZIP downloads.
- Local static-file serving and a static GitHub Pages build.

## Validation in this candidate

- Node tests: 17/17 passed.
- Khronos glTF Validator: 24/24 GLBs; 0 errors, 0 warnings, 60 informational `UNUSED_OBJECT` messages for unconsumed UV attributes. UVs are retained.
- Chromium 159 desktop and mobile: project-subpath `/floraforge/`, four families, deterministic regeneration, JSON import, actual GLB/ZIP/JSON downloads, zero browser errors, and zero external requests.

## Known limits

LOD1 triangle reduction is 33.33%–79.46%; LOD2 reduction is 66.67%–93.47%, depending on preset. Horizontal bounds differ in some LODs. Silhouette comparison is a coarse geometry regression measure, not a perceptual quality metric. No botanical validation, Unity/Blender/game-engine integration, FPS/GPU/memory gain, or real-world vegetation validation is claimed.

## License and provenance

Original executable FloraForge code is licensed under MIT. The license excludes the eight preset parameter datasets, generated resources, examples, captures, favicon, and third-party tools; see `docs/LICENSE_SCOPE.md` and `THIRD_PARTY_NOTICES.md`. The owner authorized redistribution of the included synthetic presets and resources in this distribution. Development was AI-assisted under the owner's direction; line-by-line attribution is not available. Historical private generators and project assets are not included.