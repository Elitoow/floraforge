# Known Limitations

- The four families are synthetic procedural forms, not botanically validated species.
- Crown silhouettes are generated heuristically. A coarse 48×48 orthographic mask IoU is used as a per-family LOD regression guard; it is not a perceptual or botanical quality metric.
- Leaves and grass are intentionally open surfaces. The model is not a closed solid.
- Materials use bounded seed/family color factors without a texture atlas or external textures. Leaves/grass are opaque double-sided polygon cards, not alpha-cutout surfaces.
- LOD levels are separate GLB files. Engine-specific LOD association has not been tested.
- The distance/hysteresis selector is illustrative and does not prove FPS improvement. Generation timings cover Node.js CPU wall time only, not browser rendering or GPU performance.
- No wind simulation, collision model, forest placement, terrain integration, OSM data, or Beyond Horizon integration is included.
- No Unity, Blender, or commercial game engine import validation has been performed.
- No biological, forestry, manufacturing, or engineering certification is claimed.
- Browser geometry validation does not guarantee defect-free use in downstream tools.
- The project is private and experimental; no public license has been applied.
- The included generation timings are short, serial Node.js measurements and do not model long-running browser memory, GPU usage, or scale in a full scene.
