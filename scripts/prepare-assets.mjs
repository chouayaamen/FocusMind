/**
 * Phase 5 production asset preparation.
 * Copies pinned MediaPipe Tasks Vision browser bundle/WASM from node_modules and downloads the two
 * approved Apache-2.0 model artifacts into public/models with SHA-256 verification.
 * Large binary assets are git-ignored; public/models/manifest.json records provenance/hashes.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const WASM_DIR = join(PUBLIC, 'wasm', 'mediapipe');
const MODELS_DIR = join(PUBLIC, 'models');

const MEDIAPIPE_PACKAGE = join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision');
const WASM_SOURCES = [
  ['vision_bundle.js', join(MEDIAPIPE_PACKAGE, 'vision_bundle.js')],
  ['vision_wasm_internal.js', join(MEDIAPIPE_PACKAGE, 'wasm', 'vision_wasm_internal.js')],
  ['vision_wasm_internal.wasm', join(MEDIAPIPE_PACKAGE, 'wasm', 'vision_wasm_internal.wasm')],
];

const MODELS = [
  {
    name: 'face_landmarker.task',
    dest: 'face_landmarker.task',
    url: 'https://huggingface.co/litert-community/MediaPipe-FaceLandmarker/resolve/main/face_landmarker.task',
    sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
    licenseNote:
      'Apache-2.0 declared by MediaPipe Face Landmarker model card (litert-community/MediaPipe-FaceLandmarker)',
  },
  {
    name: 'efficientdet_lite0_int8.tflite',
    dest: 'efficientdet_lite0_int8.tflite',
    url: 'https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0/resolve/main/efficientdet_lite0_int8.tflite',
    sha256: '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb',
    licenseNote:
      'Apache-2.0 declared by MediaPipe EfficientDet-Lite0 model card (litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0)',
  },
];

async function sha256File(path) {
  const buffer = await readFile(path);
  return createHash('sha256').update(buffer).digest('hex');
}

async function fileSize(path) {
  return (await stat(path)).size;
}

async function ensureModel(model) {
  const dest = join(MODELS_DIR, model.dest);
  let downloaded = false;
  try {
    if ((await sha256File(dest)) === model.sha256) {
      return { size: await fileSize(dest), sha256: model.sha256, downloadedNow: false };
    }
  } catch {
    // missing or unreadable -> download below
  }
  const response = await fetch(model.url, {
    headers: { 'User-Agent': 'FocusMindAI-AssetPrep/1.0' },
  });
  if (!response.ok) {
    throw new Error(`Failed to download ${model.url}: HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(dest, bytes);
  const digest = createHash('sha256').update(bytes).digest('hex');
  downloaded = true;
  if (digest !== model.sha256) {
    throw new Error(`SHA-256 mismatch for ${model.dest}: expected ${model.sha256}, got ${digest}`);
  }
  return { size: bytes.length, sha256: digest, downloadedNow: downloaded };
}

async function main() {
  await mkdir(WASM_DIR, { recursive: true });
  await mkdir(MODELS_DIR, { recursive: true });

  const wasmFiles = [];
  for (const [name, source] of WASM_SOURCES) {
    const dest = join(WASM_DIR, name);
    await copyFile(source, dest);
    wasmFiles.push({ file: name, size: await fileSize(dest), sha256: await sha256File(dest) });
    console.log(`copied ${name} (${await fileSize(dest)} bytes)`);
  }

  const models = [];
  for (const model of MODELS) {
    const info = await ensureModel(model);
    models.push({
      name: model.name,
      path: `/models/${model.dest}`,
      sourceUrl: model.url,
      licenseNote: model.licenseNote,
      ...info,
    });
    console.log(
      `${model.dest}: ${info.size} bytes sha256=${info.sha256} downloadedNow=${info.downloadedNow}`,
    );
  }

  await writeFile(
    join(MODELS_DIR, 'manifest.json'),
    JSON.stringify(
      {
        preparedAt: new Date().toISOString(),
        purpose: 'FocusMind AI Phase 5 self-hosted local vision assets (WASM + model weights)',
        mediapipeWasm: wasmFiles,
        models,
      },
      null,
      2,
    ) + '\n',
    'utf-8',
  );
  console.log('Wrote public/models/manifest.json');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
