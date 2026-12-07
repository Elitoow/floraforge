# H.03 LOD gate — eight presets / 24 GLBs

Derived from the generated `examples/LOD_METRICS.csv`. The GLB filename and SHA-256 below identify the exact generated file checked by the Khronos validator. Bounds use meters and the documented right-handed coordinate frame (+Y up, +Z forward, origin at ground-contact center).

Height is `maxY - minY`; scale dimensions are X width, Y height, and Z depth. Percent deltas compare each level’s width/depth/bounds diagonal against that same preset’s LOD0. Height and origin are reported directly. Silhouette IoU is the existing same-camera 48×48 front XY / side ZY binary mask overlap against LOD0, not a perceptual score.

## Per-preset measurements

| Preset / family | LOD | Triangles (reduction) | Vertices | GLB bytes | Height / Δ vs LOD0 | Width Δ / depth Δ / bounds diagonal Δ | Front / side IoU | Bounds min → max (m) | GLB SHA-256 |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| broadleaf-open / broadleaf | LOD0 | 5564 (0.00%) | 11229 | 395,972 | 8.500 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-3.786, 0.000, -3.580) → (3.806, 8.500, 3.580) | `95994440aeed8be748a9bf06d5f80dab4ff65225eee644c5d532c085f3b83fff` |
| broadleaf-open / broadleaf | LOD1 | 1732 (68.87%) | 1917 | 74,980 | 8.500 m / 0.000 m | 0.748% / 0.421% / 0.358% | 0.4510 / 0.2574 | (-3.812, 0.000, -3.597) → (3.837, 8.500, 3.593) | `42655c80fa229c8fe079edf599c8526e59217b96a616b7333210968e33185537` |
| broadleaf-open / broadleaf | LOD2 | 374 (93.28%) | 667 | 26,816 | 8.500 m / 0.000 m | 1.051% / 12.834% / 4.116% | 0.3872 / 0.2727 | (-3.855, 0.000, -3.629) → (3.817, 8.500, 4.450) | `0d54a5554b7ab21d05782fa544513ae3aef3a49c3eeca0898185ad45613cc4b4` |
| broadleaf-tall / broadleaf | LOD0 | 6140 (0.00%) | 12957 | 454,732 | 11.000 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-4.395, 0.000, -4.290) → (4.352, 11.000, 3.757) | `f19d7612d87accea01b7d2df09f32f15b6598addb13a447876ea7af926a07f06` |
| broadleaf-tall / broadleaf | LOD1 | 1822 (70.33%) | 2097 | 81,280 | 11.000 m / 0.000 m | 0.918% / 0.540% / 0.402% | 0.6050 / 0.3320 | (-4.436, 0.000, -4.312) → (4.392, 11.000, 3.779) | `a32bbbcda413a6afaf4d7a481ab3f8ccfd8ead3a71d94dd0de7fa046fd43c80f` |
| broadleaf-tall / broadleaf | LOD2 | 401 (93.47%) | 748 | 29,572 | 11.000 m / 0.000 m | 0.414% / 2.910% / 0.846% | 0.4859 / 0.3348 | (-4.500, 0.000, -4.352) → (4.284, 11.000, 3.929) | `80035668522ba3ae8a9dc5c58148dd0e2e33ad7b14004423c5a958484a4e612c` |
| conifer-tiered / conifer | LOD0 | 21472 (0.00%) | 20360 | 783,580 | 12.000 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-2.665, 0.000, -2.755) → (2.594, 12.000, 2.783) | `cf76ea624b6d0e1aab55cfc976a6fb0e8872e276f31494a6aee6a2530fce975c` |
| conifer-tiered / conifer | LOD1 | 9858 (54.09%) | 7890 | 314,868 | 12.000 m / 0.000 m | 1.004% / 0.550% / 0.221% | 0.6021 / 0.4163 | (-2.690, 0.000, -2.770) → (2.623, 12.000, 2.799) | `9795a78e6509c1fe2864421936e044b39be3cdd0ed5bfcd37ba8b88abc4d7b75` |
| conifer-tiered / conifer | LOD2 | 1500 (93.01%) | 1736 | 67,748 | 12.000 m / 0.000 m | 9.997% / 1.570% / 1.661% | 0.4034 / 0.3741 | (-2.936, 0.000, -2.796) → (2.849, 12.000, 2.829) | `c7f50d9507f847dafaf40d5017e022cc0267726d05a7018ab4dc3223e3ec623a` |
| conifer-narrow / conifer | LOD0 | 18496 (0.00%) | 17704 | 680,728 | 14.000 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-2.107, 0.000, -1.931) → (2.015, 14.000, 1.915) | `fd68d2751d1d9c0d05b173f0d4cc50577d86526df1db244073dc810d5111bd43` |
| conifer-narrow / conifer | LOD1 | 8470 (54.21%) | 6794 | 271,468 | 14.000 m / 0.000 m | 1.167% / 0.328% / 0.109% | 0.6905 / 0.5718 | (-2.132, 0.000, -1.945) → (2.038, 14.000, 1.914) | `4e641fa45add0efc3dffbeb473ef5c5aee75a780051f269917ada8297efce7e6` |
| conifer-narrow / conifer | LOD2 | 1294 (93.00%) | 1502 | 59,020 | 14.000 m / 0.000 m | 7.945% / 19.920% / 2.018% | 0.4331 / 0.4165 | (-2.172, 0.000, -2.218) → (2.277, 14.000, 2.394) | `3a653af5b212f1127b5469c44600745f43b6d27c95148439c28fb42883943bcd` |
| shrub-thicket / shrub | LOD0 | 3534 (0.00%) | 9664 | 333,708 | 2.400 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-0.806, 0.000, -0.860) → (0.869, 2.400, 0.853) | `1e5d784eb7fa6847b4cff88a982ad2565e847b0e8de22d8545b50e8453511e4c` |
| shrub-thicket / shrub | LOD1 | 726 (79.46%) | 1147 | 44,300 | 2.400 m / 0.000 m | 1.220% / 0.655% / 0.466% | 0.8245 / 0.7438 | (-0.816, 0.000, -0.865) → (0.880, 2.400, 0.859) | `a46798c112ba62359ad43224e49cafed3847ed9163ac2484843b7796f47358f9` |
| shrub-thicket / shrub | LOD2 | 263 (92.56%) | 537 | 21,992 | 2.400 m / 0.000 m | 1.754% / 1.871% / 0.909% | 0.5085 / 0.5588 | (-0.833, 0.000, -0.875) → (0.872, 2.400, 0.870) | `d17024ccc15edccf0f4a737369e9eb4397c75cd790f03ff6b9291f23ad04d2ae` |
| shrub-low / shrub | LOD0 | 4044 (0.00%) | 11033 | 380,580 | 1.650 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-0.908, 0.000, -0.821) → (0.911, 1.650, 0.820) | `e5cf1d144336bf5801c8e90b4e28b44036620d44ff570dc285656481d3dd3709` |
| shrub-low / shrub | LOD1 | 834 (79.38%) | 1313 | 50,260 | 1.650 m / 0.000 m | 0.886% / 0.456% / 0.477% | 0.7808 / 0.7748 | (-0.916, 0.000, -0.824) → (0.918, 1.650, 0.824) | `aa3abf3ea7fbb8c9e0d32c2b9f593490348a9838501e33b5f8379b26a47fedf7` |
| shrub-low / shrub | LOD2 | 302 (92.53%) | 615 | 24,716 | 1.650 m / 0.000 m | 1.575% / 1.385% / 1.027% | 0.4583 / 0.5448 | (-0.929, 0.000, -0.832) → (0.918, 1.650, 0.832) | `9f9731a0f7337f92c81cbb8a4c687c91695068faba8dc0032b3c0f79f0b21f91` |
| grass-meadow / grass | LOD0 | 1470 (0.00%) | 2940 | 104,300 | 1.350 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-0.628, 0.000, -0.670) → (0.593, 1.350, 0.539) | `be71c268d41b8855470f4e4c12f4a59cc2a9f4b8945385c1e9518a7aa9db6ed8` |
| grass-meadow / grass | LOD1 | 980 (33.33%) | 1960 | 70,000 | 1.350 m / 0.000 m | 0.000% / 0.000% / 0.000% | 0.9541 / 0.9576 | (-0.628, 0.000, -0.670) → (0.593, 1.350, 0.539) | `5e3e78830877a5066fc8df27aefddc171df01897493331ad2c8a64eccca538b6` |
| grass-meadow / grass | LOD2 | 490 (66.67%) | 980 | 35,696 | 1.350 m / 0.000 m | 0.000% / 0.000% / 0.000% | 0.8797 / 0.8745 | (-0.628, 0.000, -0.670) → (0.593, 1.350, 0.539) | `148b9a205e719d75c30a9e3783cd86b6347005408c1d94a18519978039b06d4b` |
| grass-dense / grass | LOD0 | 1632 (0.00%) | 3264 | 115,628 | 1.050 m / 0.000 m | 0.000% / 0.000% / 0.000% | 1.0000 / 1.0000 | (-0.668, 0.000, -0.691) → (0.587, 1.050, 0.712) | `65083010699d6040667de99aa42d4211cc6e1e92fa691cf8ac7a557fb280978a` |
| grass-dense / grass | LOD1 | 1088 (33.33%) | 2176 | 77,548 | 1.050 m / 0.000 m | 0.000% / 0.000% / 0.000% | 0.9205 / 0.9233 | (-0.668, 0.000, -0.691) → (0.587, 1.050, 0.712) | `99120bfb4a8729b3aab1de84e8c6b3a320ed59d5e0c5340e3c6e81c5962352b5` |
| grass-dense / grass | LOD2 | 544 (66.67%) | 1088 | 39,464 | 1.050 m / 0.000 m | 0.000% / 0.000% / 0.000% | 0.7966 / 0.8020 | (-0.668, 0.000, -0.691) → (0.587, 1.050, 0.712) | `9cd0f6f52811a9b963aab72c8cabc6162e659d2d7a39de0deeb622d6c0634eee` |

## Gate interpretation

- Geometry reductions are actual separate meshes: every preset reduces triangles from LOD0 to LOD1 and LOD2; the report records vertex/triangle counts per level.
- All levels preserve the configured vertical extent and ground origin in the measured fixtures: maximum absolute height delta from LOD0 is 0.000000 m, and maximum absolute minY is 0.000000 m.
- Horizontal silhouette bounds vary because foliage subsets are independently sampled. Across these 24 models, maximum absolute width variation from LOD0 is 9.997%; maximum absolute depth variation is 19.920%.
- The existing family regression floors are coarse engineering guards. Broadleaf IoU is materially lower than grass and shrub in some views; this report makes that loss visible rather than describing it as imperceptible or botanically faithful.
- Triangle reduction, bounds, and silhouette IoU do not establish FPS, GPU, memory, or perceived-quality improvement.
- The checked SHA-256 values identify each precise GLB byte sequence. The package manifest independently records the same file hashes.

Full machine-readable rows, including per-level bounds and hashes: `LOD_GATE.csv`. Khronos per-file validation summary: `GLB_VALIDATION.md`.
