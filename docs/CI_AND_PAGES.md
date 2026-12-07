# CI and static-hosting preparation

## CI

`.github/workflows/ci.yml` is configured for push, pull request, and manual dispatch. It pins official actions by full commit SHA: `actions/checkout` v7.0.1 (`3d3c42e5aac5ba805825da76410c181273ba90b1`) and `actions/setup-node` v7.2.0 (`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`). The CI runner uses Node.js 22 and permissions are limited to `contents: read`. It runs the Node suite, syntax checks, example generation, LOD manifest gate, Khronos validation of all 24 GLBs, lightweight generation timings, static staging, and Chromium interaction checks against the staged static output. The referenced SHA commits were checked in the official action repositories. This candidate has not run remote GitHub Actions.

## GitHub Pages preparation

`.github/workflows/pages.yml` is a manual-dispatch-only static deployment workflow with least-privilege permissions. It uses `actions/upload-pages-artifact` v5.0.0 (`fc324d3547104276b827a68afc52ff2a11cc49c9`) and `actions/deploy-pages` v5.0.1 (`368f82528645a54fb793d4d04e342629a3f51346`), each pinned to the checked official commit. The build job uses `contents: read`; the deploy job requests only `pages: write` and `id-token: write`. It has not been dispatched; no repository or Pages site has been created. Local browser validation exercises the same `.pages-site` staging output under `/floraforge/`.

Official references: [checkout commit](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1), [setup-node commit](https://github.com/actions/setup-node/commit/8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce), [upload-pages-artifact commit](https://github.com/actions/upload-pages-artifact/commit/fc324d3547104276b827a68afc52ff2a11cc49c9), [deploy-pages commit](https://github.com/actions/deploy-pages/commit/368f82528645a54fb793d4d04e342629a3f51346).

The runtime is static and has no backend API or remote asset requirement. Subpath behavior is exercised locally by the Playwright suite under `/floraforge/`.
