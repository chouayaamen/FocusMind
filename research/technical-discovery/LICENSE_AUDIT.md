# FocusMind AI — License Audit

| Field | Value |
| --- | --- |
| Phase | 1 — Recherche technique et vérification des licences |
| Audit date | 2026-12-24 |
| Scope | Code/packages, model weights, model assets/WASM binaries, UI assets, test datasets for the candidate stack |
| Method | Read official repository LICENSE files, official Hugging Face model cards/API metadata and npm registry metadata (no packages installed, no weights downloaded) |
| Status | **Gate 1 review.** All components listed are *candidates*, not integrated. Final audit must be repeated against exact pinned versions/lockfile before Phase 4 build and Phase 10 distribution. |
| Source IDs | `S-xx` refer to `RESEARCH_OVERVIEW.md` §2 |

> **Disclaimer:** This is an engineering license audit, not legal advice. Copyleft/network-use and commercial obligations should be reviewed by qualified counsel for the chosen project license/distribution model (`OQ-04`). License texts must be archived alongside the release.

---

## 1. Audit summary

| Layer | Components audited | License outcome | Status |
| --- | --- | --- | --- |
| Core web stack | React, React DOM, TypeScript, Vite, `@vitejs/plugin-react` | MIT / Apache-2.0 | ✅ Permissive — approved candidates |
| UI | Tailwind CSS, `@tailwindcss/vite`, shadcn/ui components + CLI, Lucide | MIT / ISC (+ MIT for Feather-derived Lucide icons) | ✅ Permissive — approved candidates with attribution obligations |
| Charts | Recharts | MIT | ✅ Approved candidate |
| Face analysis runtime | `@mediapipe/tasks-vision` + WASM binaries | Apache-2.0 | ✅ Approved candidate |
| Face model weights | MediaPipe Face Landmarker `face_landmarker.task` | Apache-2.0 declared by model card | ✅ Approved candidate, pending pinned hash + license text archival |
| Phone detection runtime A | ONNX Runtime Web (`onnxruntime-web`) + WASM | MIT | ✅ Approved candidate |
| Phone detection wrapper A | Transformers.js (`@huggingface/transformers`) | Apache-2.0 | ⚠️ Approved candidate with dependency-composition caveat (pulls a dev-tagged `onnxruntime-web` per registry metadata) |
| Phone detection weights A | YOLOS-tiny (`Xenova/yolos-tiny` ONNX; base `hustvl/yolos-tiny`) | Apache-2.0 on both | ✅ Approved candidate, pending pinned hashes + license text archival |
| Phone detection runtime/model B | MediaPipe Object Detector + EfficientDet-Lite0 | Apache-2.0 code + model card | ✅ Approved candidate, pending pinned hash + license text archival |
| Phone detection option C | Ultralytics YOLO26 / YOLO11 / YOLOv8 (code + pretrained weights) | AGPL-3.0 or Ultralytics Enterprise License | ❌ **Excluded from integration** unless owner chooses AGPL-3.0 or Enterprise license |
| Phone detection option D | DETR-ResNet-50 ONNX (`Xenova/detr-resnet-50`) | Conversion repo has **no declared license**; base Apache-2.0 | ❌ Not approved (license uncertainty + large weights) |
| Test tooling candidates (Phase 4 decision) | Vitest, Testing Library, Playwright, ESLint, Prettier | MIT / Apache-2.0 | ✅ Permissive candidates; not yet added |
| UI/test assets | Fonts, alert sound(s), demo imagery | Not yet selected | ⏳ Must be audited before use (`OQ-23`, `OQ-29`) |
| Test datasets/recordings | Phone/eye/face test corpus | Not selected/downloaded | ⏳ Policy and license review required (`OQ-20`) |

No GPL/AGPL/SSPL or source-available-license component is required by the recommended stack.

---

## 2. Frontend, UI, charts and tooling candidates

Versions are latest observed in npm registry metadata on **2026-12-24** (source S-32) and have **not been installed**. License files were read from the official repositories (S-33–S-39).

| Component | Observed version | Code/package license | Evidence | Status | Notes / obligations |
| --- | --- | --- | --- | --- | --- |
| `react` | 19.3.1 | MIT | S-32, S-33 | ✅ Approved candidate | Include copyright + permission notice in distributed notices |
| `react-dom` | 19.3.1 | MIT | S-32 | ✅ Approved candidate | Same |
| `typescript` | 6.0.3 installed (Phase 1 latest observed: 7.1.2) | Apache-2.0 | S-32, S-34 | ✅ Approved candidate (dev tool) | Phase 4 pins 6.0.3 because `typescript-eslint@8.77.0` declares peer `typescript >=4.8.4 <6.1.0`; npm install with 7.1.2 failed ERESOLVE. Re-evaluate TS 7 when lint tooling supports it. Apache notice/attribution; mostly build-time; retain in notices |
| `vite` | 8.4.6 | MIT | S-32, S-35 | ✅ Approved candidate (dev/build tool) | Include notice |
| `@vitejs/plugin-react` | 6.4.0 | MIT | S-32 | ✅ Approved candidate (dev/build) | Include notice |
| `tailwindcss` | 4.3.5 | MIT | S-32, S-36 | ✅ Approved candidate | Include notice |
| `@tailwindcss/vite` | 4.3.5 | MIT | S-32 | ✅ Approved candidate | Include notice |
| `shadcn` (CLI) | 4.24.1 | MIT | S-32 | ✅ Approved candidate (dev tool) | CLI usage; generated components copied into repo |
| shadcn/ui components | Not versioned separately (source components copied via CLI) | MIT | S-37 | ✅ Approved candidate | Retain MIT copyright/permission in repository/notices; generated code may be modified, mark changes if required by license text |
| `lucide-react` / Lucide icons | 1.96.0 | ISC; icons derived from Feather under MIT | S-32, S-38 | ✅ Approved candidate | Include ISC notice **and** the MIT notice for Feather-derived icons; retain copyright notices |
| `recharts` | 3.11.3 | MIT | S-32, S-39 | ✅ Approved candidate | Include notice; confirm transitive deps at lockfile time |
| `idb` (optional IndexedDB wrapper) | 8.0.4 | ISC | S-32 | ✅ Optional candidate; not required (can use raw IndexedDB) | Include copyright/permission notice if added |

### Test/quality tooling candidates (not part of runtime; final choices in Phase 4)

| Component | Observed version | License | Status |
| --- | --- | --- | --- |
| `vitest` | 5.1.2 | MIT | ✅ Candidate (dev dependency) |
| `@testing-library/react` | 16.3.3 | MIT | ✅ Candidate (dev dependency) |
| `@playwright/test` | 1.66.1 | Apache-2.0 | ✅ Candidate (dev dependency; browser binaries have their own licenses/terms to check if downloaded in Phase 4) |
| `eslint` | 10.17.0 | MIT | ✅ Candidate (dev dependency) |
| `prettier` | 3.10.3 | MIT | ✅ Candidate (dev dependency) |

**Transitive dependency obligation:** npm package metadata for direct packages does not cover every transitive dependency. Phase 4 must generate a lockfile and run a license inventory over the full dependency tree (including browser binaries if Playwright downloads them) before distribution, and produce `THIRD_PARTY_NOTICES`/`LICENSES` with all required notices.

---

## 3. ML runtime and model-weight audit (separate layers)

### 3.1 MediaPipe Tasks Vision and Face Landmarker (face layer)

| Artifact | Layer | License (declared) | Evidence | Status / obligations |
| --- | --- | --- | --- | --- |
| `@mediapipe/tasks-vision` 1.5.0 (observed latest; npm `unpackedSize` 69,106,155 B) | JS/TS package + bundled WASM loaders/binaries | **Apache-2.0** (npm metadata + repo LICENSE) | S-15, S-16, S-32 | ✅ Approved candidate. Ship package LICENSE/NOTICE; verify included third-party notices and exact file hashes at lockfile; keep version-matched WASM files. |
| MediaPipe repository code | Source reference | Apache-2.0 | S-16 | Same. |
| `face_landmarker.task` (Face Landmarker model bundle; 3.76 MB FP16; SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`) | Model weights/asset | **Apache-2.0** declared by model card; model card states bundled upstream Google model-card PDFs state Apache-2.0 | S-11 | ✅ Approved candidate subject to: archive the upstream model-card PDFs/license text at pinned artifact, verify SHA-256 at bundle time, commit only the pinned artifact. Model card states provenance byte-identical to Google GCS artifact (generation of 2023-05-03). |

### 3.2 ONNX Runtime Web and YOLOS-tiny (primary phone-detection candidate)

| Artifact | Layer | License (declared) | Evidence | Status / obligations |
| --- | --- | --- | --- | --- |
| `onnxruntime-web` 1.31.1 (npm `unpackedSize` ≈150.6 MB total, not payload) | JS/TS package + WASM binaries | **MIT** (npm metadata + repo LICENSE) | S-17, S-19, S-20, S-32 | ✅ Approved candidate. Include MIT notice; package/bundle only required WASM artifacts; archive third-party notices inside package. |
| ONNX Runtime repository code | Source/runtime | MIT | S-17 | Same. |
| `@huggingface/transformers` (Transformers.js) 4.3.2 | JS wrapper/library | **Apache-2.0** (npm metadata + repo LICENSE) | S-24, S-32 | ⚠️ Approved candidate for Phase 2, with caveat below. Include Apache notice; pin exact version. |
| `Xenova/yolos-tiny` ONNX files: `onnx/model.onnx` 26.23 MB; `model_fp16.onnx` 13.34 MB; `model_quantized.onnx` 9.66 MB; `model_uint8.onnx` 9.51 MB; `model_q4.onnx` 7.81 MB; `model_q4f16.onnx` 7.03 MB (+ config/preprocessor JSON) | Model weights/asset | **Apache-2.0** declared on `Xenova/yolos-tiny` model card/API metadata | S-27 | ✅ Approved candidate subject to pinned artifact selection, SHA-256 verification (HF LFS metadata provides hashes per file), and archival of model card/license. Last modified 2026-11-23. |
| `hustvl/yolos-tiny` base model | Original model | **Apache-2.0** declared | S-26 | Same; 6.49M params; source model of the ONNX conversion. |
| Transformers.js dependency `onnxruntime-web@1.31.0-dev.20260914-8d85527a0` (as listed in npm metadata) | Transitive WASM runtime | MIT (per ONNX Runtime repo/package family; verify resolved tarball license) | S-32 | ⚠️ **Caveat:** current Transformers.js release metadata pins a **dev-tagged** ONNX Runtime Web build. Phase 2 must test the exact pinned release with a lockfile; if this is unacceptable, use direct `onnxruntime-web` 1.31.1 + YOLOS-tiny ONNX with custom pre/post-processing (both permissive). Record chosen path in ADR/audit. |

### 3.3 MediaPipe EfficientDet-Lite0 (second phone-detection candidate)

| Artifact | Layer | License (declared) | Evidence | Status / obligations |
| --- | --- | --- | --- | --- |
| `efficientdet_lite0_int8.tflite` (4.60 MB; SHA-256 `0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb`) | Model weights/asset | **Apache-2.0** declared by model card | S-13 | ✅ Approved candidate; pin one dtype after Phase 2 results; verify hash at packaging; archive model card/license. |
| `efficientdet_lite0_float16.tflite` (7.25 MB; SHA-256 `4b59100025bea1235a84c1038879a6cccc9f6c49f5e41144e91e74d99e780993`) | Model weights/asset | Apache-2.0 | S-13 | ✅ Approved candidate; pin one dtype after Phase 2 results; verify hash at packaging; archive model card/license. |
| `efficientdet_lite0_float32.tflite` (13.84 MB; SHA-256 `40338edf5ec70d43e318b0a716a84d4564cd1802759a7a07170c7e43796dbf58`) | Model weights/asset | Apache-2.0 | S-13 | ✅ Approved candidate. |
| `labelmap.txt` (90 COCO label lines incl. `cell phone`, 661 B) | Model metadata | Distributed with Apache-2.0 model repo; COCO class names are factual | S-13, S-14 | Include attribution per model card/repo license. |
| MediaPipe `@mediapipe/tasks-vision` 1.5.0 | JS/WASM runtime | Apache-2.0 | S-15, S-16, S-32 | Same package as face layer — no additional runtime license. |

> **Hash note:** All three EfficientDet-Lite0 hashes above are 64 hex characters as retrieved from the model card (verified by length count). Still verify each hash against the actual pinned artifact before bundling (Phase 2/4).

### 3.4 Rejected / excluded model options

| Artifact | License finding | Evidence | Status / reasoning |
| --- | --- | --- | --- |
| Ultralytics YOLO26, YOLO11, YOLOv8 (code and pretrained weights) | Repository LICENSE is **GNU AGPL v3.0**. Official Ultralytics Models FAQ states YOLOv5u, YOLOv8, YOLO11 and YOLO26 are available under **AGPL-3.0**; closed-source use requires an **Ultralytics Enterprise License**, otherwise the entire project must be open-sourced under AGPL-3.0. | S-28, S-29 | ❌ **Excluded from integration** unless owner explicitly chooses AGPL-3.0 project licensing or confirms an Enterprise License (`OQ-18`, `OQ-04`). AGPL includes source-availability obligations for network-interacted modified works and strong copyleft on derivative/combined works; treat licensing risk as significant. No Ultralytics code or weights may enter the repo/build under the default permissive plan. |
| `Xenova/detr-resnet-50` ONNX conversion | Model/API metadata shows **no license field**; base `facebook/detr-resnet-50` declares Apache-2.0. Weights are much larger (42.68–166.79 MB). | S-30, S-31 | ❌ Not approved. A base-model license does not by itself confirm the conversion repository's license; resolve explicitly or avoid. Not needed given YOLOS-tiny/EfficientDet-Lite0 options. |
| MediaPipe RF-DETR Nano | Model card/repo license not inspected in depth because official docs state **not yet supported on Web** | S-12 | Not evaluated for integration; revisit only if Web support ships and license is audited. |
| YOLOX / other YOLO forks | Not researched in Phase 1 | — | Unknown; must be independently audited if ever proposed. Do not assume Apache-2.0 from memory. |

---

## 4. UI assets, sounds, fonts, datasets and documentation

| Item | Status | Required action |
| --- | --- | --- |
| Lucide icons | ISC + MIT (Feather-derived subset) | Keep both notices in third-party notices; no additional icon packs without audit. |
| Fonts | Not selected | Prefer system font stack (no font license obligation); if an open font is bundled, audit its license (e.g., SIL OFL) and include license text. |
| Alert sounds | Not selected (`OQ-23`) | Preferred: synthesize alert tones locally with Web Audio API (no third-party sound asset/license). If using recorded sounds: owner-provided/CC0/compatible license with explicit documentation; no downloaded asset without audit. |
| Demo/screenshot data | Not created | Use clearly labeled synthetic/test data; screenshots only from real app with labeled fixtures; no third-party images without license. |
| Test videos/images (Phase 2) | Not obtained (`OQ-20`) | Every dataset/recording needs documented license/consent, allowed use, storage location and deletion plan before download/recording. Public licensed datasets only after terms review. |
| COCO dataset terms | Not fully reviewed (official page text dynamic) | Models were trained on COCO; using COCO images for benchmarking requires reviewing COCO Terms of Use and per-image licenses. Do not assume all COCO images are freely redistributable. Prefer approved internal/consented corpus or clearly licensed data. |
| MDN/docs quotations | Reference links only | Documentation summaries are paraphrased; no long copyrighted excerpts need to be redistributed. |

---

## 5. Obligations checklist by license family

| License | Key obligations | Practical FocusMind action |
| --- | --- | --- |
| **MIT** (React, Vite, Tailwind, shadcn/ui, Recharts, test tools, ONNX Runtime) | Include copyright notice and permission notice in copies/substantial portions; software provided "as is" without warranty. | Generate `THIRD_PARTY_NOTICES.md` (or in-app Licenses page + repo file) listing each MIT component, copyright line and full MIT text. Retain headers in copied source. |
| **ISC** (Lucide, optional `idb`) | Include copyright notice and permission notice in all copies. | Include ISC notice for Lucide and copyright; for Feather-derived icons include the MIT notice too (per Lucide LICENSE). |
| **Apache-2.0** (TypeScript, MediaPipe code/WASM/models, Transformers.js, YOLOS-tiny weights, Playwright) | Provide a copy of Apache-2.0; retain copyright/patent/trademark/attribution notices; include NOTICE contents if present; mark modified files if modified; state significant changes; patent termination clause. | Archive LICENSE/NOTICE per pinned package/model; include in third-party notices; document any modifications to copied shadcn/MediaPipe code or converted assets; do not use project names/trademarks to imply endorsement. |
| **AGPL-3.0** (Ultralytics YOLO, if ever chosen) | Strong copyleft; if conveying/network-interacting with covered work, provide Corresponding Source and license notices; derivative/combined work licensing implications. Enterprise license available separately. | **Avoid** under current plan. If owner elects AGPL-3.0 or Enterprise, obtain explicit written decision and legal review before adding dependency/weights; update this audit and ADR. |
| **Unlicensed / unknown** (Xenova/detr-resnet-50 conversion; any new asset) | No license = no granted rights by default. | Do not integrate/download. Resolve license or replace with approved candidate. |

---

## 6. Provenance and integrity controls (to carry into Phase 2/4)

1. **Pin exact versions** of npm packages in `package-lock.json` (or chosen lockfile) and inspect the resolved dependency tree; re-run license inventory at each update.
2. **Pin model artifacts** with SHA-256 + source URL + retrieval date + license text archived under `docs/` or `licenses/`. Known hashes so far:
   - `face_landmarker.task`: `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` (3.76 MB FP16) — verify against downloaded artifact in Phase 2 before bundling.
   - `efficientdet_lite0_int8.tflite`: `0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb`; float16: `4b59100025bea1235a84c1038879a6cccc9f6c49f5e41144e91e74d99e780993`; float32: `40338edf5ec70d43e318b0a716a84d4564cd1802759a7a07170c7e43796dbf58`.
   - YOLOS-tiny ONNX: hashes per file published in HF API LFS metadata (S-27); choose dtype in Phase 2, then pin hash + size.
3. **No remote runtime fetches:** self-host WASM/models; configure MediaPipe `FilesetResolver` local path, ORT `wasmPaths` local, Transformers.js `allowRemoteModels=false` + local model path. Network audit test `T-PRIV-01`.
4. **Attribution surface:** create a user-accessible "Open-source licenses" section (Settings/About) and repository `THIRD_PARTY_NOTICES.md`; include Apache-2.0 NOTICE content if present in packages; include model attributions/citations (BlazeFace/FaceMesh/Blendshape cards; EfficientDet; YOLOS) as requested by model cards, without implying endorsement.
5. **Project license decision (`OQ-04`):** default audit assumes a distribution that wants to keep FocusMind AI source private/permissive-compatible. If the owner chooses AGPL-3.0 or another license, re-audit all options (including Ultralytics YOLO) under that decision.
6. **No license conclusions from memory:** any new model/package/dataset must be checked against its own license text and recorded here before integration (Master rule 8).

---

## 7. Gate 1 license status

| Gate 1 requirement | Status |
| --- | --- |
| Code, packages, weights, assets, datasets audited separately | ✅ Completed for all Phase 1 candidates; datasets/assets not yet selected are explicitly marked open |
| No model/package with uncertain or unacceptable license integrated | ✅ Nothing integrated; Ultralytics YOLO (AGPL) and unlabeled DETR conversion excluded from recommendation |
| Permissive candidates identified with obligations | ✅ MIT/ISC/Apache-2.0 obligations listed |
| Final approval/archival before distribution | ⏳ Pending owner approval of `OQ-18` and `OQ-04`; archive pinned license texts/hashes in Phase 2/4 |

**Owner decisions requested:** approve the permissive-only stack and candidate list; confirm exclusion of AGPL-3.0 YOLO unless choosing AGPL-3.0/Enterprise; decide project license (`OQ-04`); approve test-corpus license/consent policy (`OQ-20`).

---

## 8. Phase 4 foundation dependency audit (2026-12-25)

Production foundation (`package.json`, exact direct versions; npm registry metadata and installed `package.json` licenses verified 2026-12-24/25):

| Package | Installed version | License | Role | Status / notes |
| --- | --- | --- | --- | --- |
| `react` / `react-dom` | 19.3.1 | MIT | UI runtime | ✅ Approved candidate; include notices |
| `react-router-dom` | 7.18.8 | MIT | Client-side routing (BrowserRouter/Routes/NavLink) | ✅ Approved candidate; new Phase 4 dependency, license verified via npm metadata |
| `lucide-react` | 1.96.0 | ISC (+ MIT for Feather-derived icons) | Icons | ✅ Approved candidate; include ISC + MIT notices |
| `recharts` | 3.11.3 | MIT | Demo charts shell | ✅ Approved candidate; include notice; chart chunk size noted in Phase 4 build |
| `clsx` | 2.1.1 | MIT | Conditional class utility | ✅ Approved candidate; include notice |
| `tailwind-merge` | 3.7.3 | MIT | Tailwind class conflict merging | ✅ Approved candidate; include notice |
| `tailwindcss` / `@tailwindcss/vite` | 4.3.5 | MIT | Styling / Vite plugin | ✅ Approved candidate; include notices |
| `typescript` | 6.0.3 | Apache-2.0 | Type checker | ✅ Approved candidate; pinned 6.0.3 for `typescript-eslint` compatibility (see §2) |
| `vite` | 8.4.6 | MIT | Build/dev server | ✅ Approved candidate (dev) |
| `@vitejs/plugin-react` | 6.4.0 | MIT | React Vite plugin | ✅ Approved candidate (dev) |
| `vitest` | 5.1.2 | MIT | Unit test runner | ✅ Approved candidate (dev) |
| `jsdom` | 31.3.0 | MIT | DOM test environment | ✅ Approved candidate (dev) |
| `@testing-library/react` | 16.3.3 | MIT | Component testing | ✅ Approved candidate (dev) |
| `@testing-library/jest-dom` | 8.0.0 | MIT | DOM matchers | ✅ Approved candidate (dev) |
| `@testing-library/user-event` | 14.6.15 | MIT | User interaction testing | ✅ Approved candidate (dev) |
| `@testing-library/dom` (transitive) | 10.4.2 | MIT | Testing Library DOM peer/transitive | ✅ Observed installed license MIT |
| `eslint` | 10.17.0 | MIT | Linting | ✅ Approved candidate (dev) |
| `@eslint/js` | 10.0.1 | MIT | ESLint base config | ✅ Approved candidate (dev) |
| `typescript-eslint` | 8.77.0 | MIT | TypeScript lint parser/plugin | ✅ Approved candidate (dev); peer requires TypeScript `<6.1.0` |
| `eslint-plugin-react-hooks` | 7.1.1 | MIT | Hooks lint rules | ✅ Approved candidate (dev) |
| `eslint-plugin-react-refresh` | 0.5.8 | MIT | Fast Refresh lint rules | ✅ Approved candidate (dev) |
| `globals` | 17.15.1 | MIT | ESLint global definitions | ✅ Approved candidate (dev) |
| `prettier` | 3.10.3 | MIT | Formatting | ✅ Approved candidate (dev) |
| `@types/react` | 19.3.4 | MIT | Type declarations | ✅ Approved candidate (dev) |
| `@types/react-dom` | 19.3.0 | MIT | Type declarations | ✅ Approved candidate (dev) |
| `@types/node` | 26.6.12 | MIT | Type declarations for config files | ✅ Approved candidate (dev) |

- `package-lock.json` committed/tracked at repo root for reproducible installs; full transitive license/security inventory remains required before release (Phase 10). No AGPL/GPL/SSPL/unknown-license dependency was added in Phase 4.
- No font, image, audio, icon pack or model asset beyond already-audited Lucide icons/MediaPipe/YOLOS/EfficientDet context was added; Phase 4 app uses no external fonts/assets and no camera/AI runtime yet.
- Project license (`OQ-04`) still undecided; distribution obligations remain as in §5.

---

## 9. Phase 5 runtime dependency and asset verification (2026-12-25)

Runtime packages added to the production dependency tree in Phase 5 (exact pin in `package.json` / `package-lock.json`; no other production package was added):

| Component | Version / artifact | License evidence | Role / integration | Obligations / status |
| --- | --- | --- | --- | --- |
| `@mediapipe/tasks-vision` | 1.5.0 (npm; installed package metadata `"license": "Apache-2.0"`; package ships `LICENSE` + `NOTICE`) | Apache-2.0 | Classic `VisionWorker` hosting MediaPipe `FaceLandmarker` and `ObjectDetector` (CPU) | Installed and verified 2026-12-25; include Apache-2.0 LICENSE/NOTICE and attribution in third-party notices before distribution; mandatory CSP/network guard applies (ADR-0005); re-audit on any upgrade. |
| MediaPipe WASM bundle files | `vision_bundle.js` (168,259 B, SHA-256 `75fe3a1338859a4537546104d5eceaaab01ccbb3fe85323d9667cdcd8dd3c47f`), `vision_wasm_internal.js` (345,233 B, SHA-256 `67b4ad679449712b3711f2979a580f893980e05e6ccec74c89149094387ed8b4`), `vision_wasm_internal.wasm` (13,793,926 B, SHA-256 `19a52123f13011bc106556d5c40f5deda922e01220ebb9acca9b2c7292bd0122`) | Apache-2.0 (from pinned `@mediapipe/tasks-vision` package) | Copied unmodified from `node_modules/@mediapipe/tasks-vision` into `public/wasm/mediapipe/` by `npm run prepare-assets`; served same-origin | Binaries are git-ignored and prepared at setup; SHA-256 recorded in tracked `public/models/manifest.json`; verify again before release; no CDN/gstatic defaults used. |
| Face Landmarker model | `face_landmarker.task` (3,758,596 B, SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`) | Apache-2.0 declared by the `litert-community/MediaPipe-FaceLandmarker` model card (Phase 2 audit) | Self-hosted path `/models/face_landmarker.task`; `FaceLandmarker` VIDEO mode, CPU | Downloaded only by `npm run prepare-assets` (Hugging Face) with hash verification; git-ignored binary; not fetched at runtime (browser audit: zero external requests). Model-card license text must be archived with notices before distribution. |
| EfficientDet-Lite0 int8 model | `efficientdet_lite0_int8.tflite` (4,602,795 B, SHA-256 `0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb`) | Apache-2.0 declared by the `litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0` model card (Phase 2 audit) | Self-hosted path `/models/efficientdet_lite0_int8.tflite`; `ObjectDetector` IMAGE mode, CPU, only `cell phone` retained | Same as above. |
| Local Y4M validation fixtures | `face_open_obama.y4m`, `phone_burst_hold.y4m` generated locally from Phase 2 fixture images | Public-domain portrait (`face_open_obama`) and CC0/Public Domain Mark phone positive (`phone_burst_hold`) recorded in the Phase 2 fixtures manifest (local, git-ignored) | Evaluation-only fake-camera input for the Phase 5 browser harness; written under git-ignored `prototypes/phase2/.tmp/phase5/` | Not shipped, not committed, not redistributed by the app; any external sharing requires re-checking fixture provenance. |
| Playwright (Chromium/Edge driver) | External validation tool (global install in this environment; **not** a project dependency in `package.json`) | Apache-2.0 | Runs the Phase 5 browser validation harness; not bundled or served by the app | Dev-only tool outside runtime/license surface; if added to `devDependencies` later, include its notice. |

- `npm run prepare-assets` was re-run after integration: both models matched the pinned SHA-256 values with `downloadedNow=false`; `public/models/manifest.json` records the WASM and model hashes/sizes/provenance (manifest tracked, binaries git-ignored).
- Phase 5 adds no fonts, images (other than the inline data-URI favicon drawn for the app), audio assets or dataset downloads. The Phase 2 fixture images remain local evaluation inputs only.
- Phase 5 verification: Gate 5 approved by owner (“approved go”, 2026-12-25). `package.json` 0.6.0 adds no new production packages; Phase 6 introduced no third-party assets.
- **Phase 6 (`0.6.0`, 2026-12-25):** no new npm dependency or model asset was added. Alert tones are synthesized at runtime with the Web Audio API (no audio files, no licensing surface). The Phase 5 local Y4M evaluation fixtures are reused by the Phase 6 validation harness; the false-positive protocol is synthetic (no recordings). `@testing-library/dom` (MIT, already audited as a transitive package in §8) is now imported directly in test setup; no new package was installed. Protocol JSON, browser evidence and screenshots are evaluation artifacts only and are not shipped in the app bundle.
- **Phase 7 (`0.7.0`, 2026-12-25):** added **`fake-indexeddb@6.2.9`** (Apache-2.0, © 2014–2024 Jeremy Scheff / contributors; devDependency only, used by Vitest to exercise the real IndexedDB adapter/migrations in Node/jsdom; not bundled in the production app). No other package or model/audio asset was added; JSON export/delete/retention use native browser APIs (IndexedDB, Blob, anchor download). Phase 7 evidence JSON/screenshots and validation harness are evaluation artifacts only, not shipped in the app bundle.
- **Phase 8 (`0.8.0`, 2026-12-25):** no new npm dependency, model, fixture or third-party asset was added. The local deterministic coach/assistant is pure TypeScript over existing local records and copy; no external LLM/API is integrated. Browser evidence JSON/screenshots and the validation harness are evaluation artifacts only and are not shipped in the app bundle.
- **Phase 9–10 (`1.0.0`, 2026-12-25):** final transitive inventory and generated notices completed — see §10.

---

## 10. Phase 9–10 final dependency, asset and notices verification (2026-12-25)

Executed `node scripts/validation/phase9-static-audit.mjs` (`research/technical-discovery/evidence/phase9/static-audit.json`) and `node scripts/validation/generate-third-party-notices.mjs` (`docs/legal/THIRD_PARTY_NOTICES.md`, generated 2026-12-25). No dependency, model, fixture or asset was added in Phases 9–10; app version is `1.0.0`.

| Scope | Count / result | Notes |
| --- | --- | --- |
| Lockfile packages total | 326 | From `package-lock.json` |
| Production packages | 51 (8 direct) | Direct: `@mediapipe/tasks-vision` (Apache-2.0), `clsx` (MIT), `lucide-react` (ISC), `react` (MIT), `react-dom` (MIT), `react-router-dom` (MIT), `recharts` (MIT), `tailwind-merge` (MIT) |
| Production license families | Apache-2.0 1; BSD-3-Clause 1; ISC 12; MIT 36; MIT/ISC/BSD-3-Clause compound 1 | All permissive; 0 GPL/AGPL/SSPL/LGPL/MPL/UNKNOWN; 0 flagged production packages; **0 missing license texts** |
| Dev-only packages | 275 | MIT 217; Apache-2.0 19; ISC 11; BSD-2-Clause 7; BlueOak-1.0.0 4; BSD-3-Clause 3; 0BSD 1; MPL-2.0 12; CC-BY-4.0 1 |
| Dev-only flags (documented, not shipped) | 12 MPL-2.0 `lightningcss`/platform binaries; 1 CC-BY-4.0 `caniuse-lite` | Build-time tooling/data only; `lightningcss` is not in the browser bundle. No copyleft in production. |
| Missing license declarations | 0 | All 326 lockfile packages have a license entry |
| Third-party notices | 51 production package sections with full installed license texts (including `@mediapipe/tasks-vision` `LICENSE` + upstream `NOTICE`) + 275-row dev inventory; 1,480,741 bytes | `docs/legal/THIRD_PARTY_NOTICES.md`; rerun generator after any dependency/asset update |
| Bundled vision assets | WASM copied from pinned package (3 files); two models downloaded by `npm run prepare-assets` with SHA-256 verification | Hashes/sizes recorded in `public/models/manifest.json` and in the notices; clean-install re-download matched hashes (Phase 10) |
| Runtime assets | Synthesized Web Audio alert tones (no audio files); inline data-URI favicon; icons via ISC `lucide-react`; no fonts, CDN scripts or analytics | Fixture images/Y4M files under `prototypes/phase2/` and local `.tmp` dirs remain evaluation-only, git-ignored and not bundled |

- Phase 9 static audit result: **0 static violations, 0 CSP violations, 0 production license violations, 0 missing licenses**; all browser harnesses (Phases 5–9) confirmed zero external requests and MediaPipe telemetry blocked by CSP + runtime guard.
- **Project license (`OQ-04`) remains an open owner decision.** Third-party notices and obligations are prepared; choosing the project license (or proprietary terms) and any NOTICE display in a distributed build remain pending.
- See also `docs/qa/PRIVACY_AUDIT.md` §5, `docs/qa/RELEASE_CHECKLIST.md` and `docs/legal/THIRD_PARTY_NOTICES.md`.
