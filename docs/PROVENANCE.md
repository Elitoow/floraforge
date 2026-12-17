# Provenance and Distribution Status

This FloraForge implementation was prepared as a new standalone procedural geometry tool. The code, parameter fixtures, shaders, icon, and color materials in this workspace were authored for this implementation and use generated, synthetic resources. The eight named presets are parameter records in `src/core/presets.js`: broadleaf-open, broadleaf-tall, conifer-tiered, conifer-narrow, shrub-thicket, shrub-low, grass-meadow, and grass-dense; they contain no imported species models, textures, or historical project assets.

Historical Flora Pass, FLORA-LOD01, Agriculture P06, INT-01, R46, World Builder, and Beyond Horizon workspaces were treated as read-only context. No historical source code, project data, maps, textures, meshes, or other private assets were copied into this workspace. FLORA-LOD01 is regarded only as a conceptual reference for synthetic threshold and hysteresis behavior; it is not a source of performance or visual validation evidence.

The browser runtime has no third-party package dependencies and loads no external resources. The local development server uses the Node.js standard library. The WebGL2 renderer, geometry generator, JSON format, and GLB writer are in this workspace. Pinned development-only dependencies are Playwright for Chromium automation and the Khronos glTF Validator for validation; neither is bundled into the browser application. Their notices and licenses are listed in `THIRD_PARTY_NOTICES.md`.

AI-assisted development was used under the owner's direction. The available records do not support a line-by-line attribution claim. The owner authorized redistribution of the included synthetic presets and generated resources. MIT applies only to original project source code; generated non-code assets are not granted under that code license. Third-party development tools retain their upstream Apache-2.0 terms. See `docs/LICENSE_SCOPE.md`.

## Project History

- **Public release:** repository created 2026-12-07.
- **Lineage:** Earlier local vegetation generators exist; the public browser implementation is new and reused no code from them. The EP-05.3 Blender study is a separate candidate. Original dates are not verified.
- **Last verified push:** 2026-12-16. Status: experimental.
- **Development and AI assistance:** Most code was generated with AI coding assistants (including Codex, ChatGPT and Claude) under the owner's direction; some parts were written by the owner. Line-by-line authorship is not claimed. Owner's contribution: requirements, technical direction, domain knowledge, testing, quality evaluation, integration and decisions.
- **Limits:** Experimental; limitations and negative results are kept in the docs.
