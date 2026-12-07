# FloraForge

**A browser-based procedural vegetation generation, LOD visualization and geometry toolkit for game development.**

FloraForge is an experimental PAVI Lab project. It creates real tree, shrub, and grass geometry locally in the browser from deterministic parameters and a seed. It provides three measurable mesh LODs per specimen and exports independent GLB files plus a re-importable JSON project.

## Run locally

The browser application itself has no third-party runtime dependencies. Running the Node scripts requires Node.js 20 or later. Browser-test tooling is a pinned development-only dependency.

```powershell
npm test
npm run check
npm ci
npx playwright install chromium
npm run examples
npm run measure
npm run validate:khronos
npm run pages:stage
npm run test:browser
npm run serve
```

Open the local URL printed by `npm run serve` (bound to `127.0.0.1`). The same server serves the app under `/floraforge/` to exercise project-subpath-safe asset paths.

You can also serve the directory with another static file server. The procedural generator and viewer run in the browser; the Node server is only a static-file server and is not a backend API.

## What is implemented

- Synthetic broadleaf, conifer, shrub, and grass-clump families.
- Seeded generation with meter-based dimensions and explicit complexity limits.
- Separate bark, branch, leaf, and grass geometry groups.
- Three actual geometry levels (LOD0–LOD2), with vertices, triangles, bounds, and reduction percentages.
- Irregular seeded branch and foliage placement; conifer tier density, shrub stem spread, and grass clump variation.
- Bounded seed- and family-dependent material color variation; opaque double-sided leaf and grass cards.
- WebGL2 viewport with orbit, zoom, top/side views, wireframe, and a distance/hysteresis LOD preview.
- JSON save/import and deterministic geometry regeneration.
- Independent GLB export per LOD; export bundle; LOD manifest and geometry report.
- Eight deterministic synthetic presets (two per family).

![Real Chromium capture of the broadleaf preset](captures/03h03-broadleaf.png)

## Validation

The automated Node.js suite validates parameter limits, reproducibility, mesh indices, normals, UV cardinality, triangle degeneracy, winding, bounds, LOD reduction, projected silhouette floors, JSON round-trip, GLB structure, an independent GLB reader, and that every static LOD manifest points to an included GLB. Playwright checks browser interaction in Chromium; Khronos glTF Validator checks all 24 exported GLBs, with per-file hashes in [the validation summary](docs/GLB_VALIDATION.md). `examples/LOD_METRICS.csv` measures all exports; [the LOD gate](docs/LOD_GATE.md) relates every preset/LOD to its exact filename and SHA-256, bounds, scale deltas, and silhouette projections. Counts and silhouette overlap are geometry metrics only, not FPS, perceived quality or memory benchmarks.

`npm run measure` records lightweight serial Node.js generation timings for the eight presets. It does not measure browser rendering or GPU performance.

## Geometry convention

Meters, right-handed coordinates, +Y up, +Z forward, and origin at the specimen ground-contact center. The height parameter maps generated bounds to Y=0 through Y=`height`. See [Geometry Contract](docs/GEOMETRY_CONTRACT.md).

## Limits

FloraForge is not a botanically validated model or a certified vegetation tool. Leaves and grass are intentionally open polygon-card geometry. No game-engine import, wind, collision, forest placement, ecological, or FPS validation is claimed. See [Known Limitations](docs/LIMITATIONS.md).

## Provenance and license

This is an independent synthetic implementation. The browser runtime has no third-party package dependencies and makes no external requests. Playwright and Khronos glTF Validator are pinned development-only tools; see [third-party notices](docs/THIRD_PARTY_NOTICES.md). Historical projects were not copied into the candidate. AI assistance was used under owner direction; line-level attribution is not available. MIT applies to original executable project code; the eight preset parameter datasets, generated GLBs, example JSON, captures, favicon, and other resources are excluded from that grant. Their inclusion is authorized for this distribution by the owner. See [License Scope](docs/LICENSE_SCOPE.md), [Provenance](docs/PROVENANCE.md), and the root [LICENSE](LICENSE).

## Português brasileiro

O FloraForge é uma ferramenta experimental privada do PAVI Lab para gerar geometria procedural de vegetação no navegador. Árvores de folhas largas, coníferas, arbustos e touceiras de gramíneas são gerados com seed determinística, dimensões em metros e três níveis geométricos LOD. Cada LOD pode ser exportado como GLB; os parâmetros podem ser salvos e reimportados como JSON.

Captura real do Chromium: `captures/03h03-broadleaf.png`.

Use `npm ci`, `npm test`, `npm run check`, `npm run examples`, `npm run lod:gate`, `npm run validate:khronos`, `npm run measure`, `npm run pages:stage` e `npm run test:browser`. Para os testes em Chromium, baixe o navegador com `npx playwright install chromium`. O servidor Node serve arquivos estáticos apenas em `127.0.0.1`; a aplicação não depende de API backend nem carrega recursos externos. Os testes verificam geometria, determinismo, manifests que apontam para GLBs existentes, reimportação JSON, validação Khronos dos GLBs e interação real no site estático em `/floraforge/`. Contagens de triângulos não comprovam FPS.

O projeto não possui validação botânica ou em motores de jogo. Folhas e gramíneas são cartões poligonais opacos e abertos, renderizados dos dois lados. O arquivo [LOD_METRICS.csv](examples/LOD_METRICS.csv) registra os 24 GLBs; o [gate dos LODs](docs/LOD_GATE.md) mostra medidas, bounds, hashes e sobreposição projetada por preset e nível. `npm run measure` mede geração serial em Node, sem medir FPS/GPU. A licença MIT cobre o código executável próprio. Os dados dos oito presets, GLBs gerados, JSONs de exemplo, capturas, favicon e outros recursos são excluídos da concessão MIT e estão incluídos por autorização de redistribuição do proprietário. Consulte [escopo da licença](docs/LICENSE_SCOPE.md). Consulte [contrato geométrico](docs/GEOMETRY_CONTRACT.md), [LOD](docs/LODS.md), [limitações](docs/LIMITATIONS.md) e [procedência](docs/PROVENANCE.md).
