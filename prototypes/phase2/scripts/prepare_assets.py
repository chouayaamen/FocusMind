"""Phase 2 prototype asset preparation.

Downloads only the specific, approved candidate model artifacts into the isolated
prototype's public/ folder (git-ignored), verifies SHA-256 where published, and
records provenance. Does not install packages or modify the production app.
"""
from __future__ import annotations

import hashlib
import json
import shutil
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
MODELS = PUBLIC / "models"
WASM = PUBLIC / "wasm" / "mediapipe"

ASSETS = [
    {
        "name": "face_landmarker.task",
        "url": "https://huggingface.co/litert-community/MediaPipe-FaceLandmarker/resolve/main/face_landmarker.task",
        "dest": "face_landmarker.task",
        "sha256": "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
        "source": "MediaPipe Face Landmarker model card (litert-community/MediaPipe-FaceLandmarker), Apache-2.0 declared",
    },
    {
        "name": "efficientdet_lite0_float16.tflite",
        "url": "https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0/resolve/main/efficientdet_lite0_float16.tflite",
        "dest": "efficientdet_lite0_float16.tflite",
        "sha256": "4b59100025bea1235a84c1038879a6cccc9f6c49f5e41144e91e74d99e780993",
        "source": "MediaPipe EfficientDet-Lite0 model card, Apache-2.0 declared",
    },
    {
        "name": "efficientdet_lite0_int8.tflite",
        "url": "https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0/resolve/main/efficientdet_lite0_int8.tflite",
        "dest": "efficientdet_lite0_int8.tflite",
        "sha256": "0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb",
        "source": "MediaPipe EfficientDet-Lite0 model card, Apache-2.0 declared",
    },
    {
        "name": "yolos-tiny config.json",
        "url": "https://huggingface.co/Xenova/yolos-tiny/resolve/main/config.json",
        "dest": "Xenova/yolos-tiny/config.json",
        "sha256": None,
        "source": "Xenova/yolos-tiny (Apache-2.0 declared)",
    },
    {
        "name": "yolos-tiny preprocessor_config.json",
        "url": "https://huggingface.co/Xenova/yolos-tiny/resolve/main/preprocessor_config.json",
        "dest": "Xenova/yolos-tiny/preprocessor_config.json",
        "sha256": None,
        "source": "Xenova/yolos-tiny (Apache-2.0 declared)",
    },
    {
        "name": "yolos-tiny quantize_config.json",
        "url": "https://huggingface.co/Xenova/yolos-tiny/resolve/main/quantize_config.json",
        "dest": "Xenova/yolos-tiny/quantize_config.json",
        "sha256": None,
        "source": "Xenova/yolos-tiny (Apache-2.0 declared)",
    },
    {
        "name": "yolos-tiny onnx/model_quantized.onnx",
        "url": "https://huggingface.co/Xenova/yolos-tiny/resolve/main/onnx/model_quantized.onnx",
        "dest": "Xenova/yolos-tiny/onnx/model_quantized.onnx",
        "sha256": "82b5c1de8aaaffd763c67d67b09b742a1c53628acfee3077af3fa59233e86b6b",
        "source": "Xenova/yolos-tiny LFS metadata (Apache-2.0 declared)",
    },
    {
        "name": "yolos-tiny onnx/model_fp16.onnx",
        "url": "https://huggingface.co/Xenova/yolos-tiny/resolve/main/onnx/model_fp16.onnx",
        "dest": "Xenova/yolos-tiny/onnx/model_fp16.onnx",
        "sha256": "fbe2e8040d0fe2cc4eaf9ecc5e5a0c2fe7f93c05984f1375c1d5a1c4ad5423a7",
        "source": "Xenova/yolos-tiny LFS metadata (Apache-2.0 declared)",
    },
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest: Path, expected: str | None) -> dict:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and expected and sha256_file(dest) == expected:
        digest = expected
        downloaded = False
    else:
        req = urllib.request.Request(url, headers={"User-Agent": "FocusMindPhase2Prototype/1.0"})
        with urllib.request.urlopen(req, timeout=120) as resp, dest.open("wb") as out:
            shutil.copyfileobj(resp, out)
        digest = sha256_file(dest)
        downloaded = True
    if expected and digest != expected:
        raise SystemExit(f"SHA-256 mismatch for {dest}: expected {expected}, got {digest}")
    return {"size": dest.stat().st_size, "sha256": digest, "downloaded_now": downloaded}


def main() -> None:
    MODELS.mkdir(parents=True, exist_ok=True)
    WASM.mkdir(parents=True, exist_ok=True)

    # Copy MediaPipe WASM locally (self-hosted; avoids default gstatic CDN loading).
    src_wasm = ROOT / "node_modules" / "@mediapipe" / "tasks-vision" / "wasm"
    copied = []
    for f in sorted(src_wasm.iterdir()):
        if f.is_file():
            shutil.copy2(f, WASM / f.name)
            copied.append({"file": f.name, "size": f.stat().st_size, "sha256": sha256_file(WASM / f.name)})

    # MediaPipe Tasks Vision ESM package's WASM loader is incompatible with ES-module workers
    # (importScripts fallback does not attach ModuleFactory globally). Copy the classic IIFE
    # bundle for use inside a classic Worker prototype.
    shutil.copy2(
        ROOT / "node_modules" / "@mediapipe" / "tasks-vision" / "vision_bundle.js",
        WASM / "vision_bundle.js",
    )

    # Copy Transformers.js's bundled ONNX Runtime Web WASM artifacts locally.
    # Transformers.js otherwise defaults ORT wasmPaths to a jsDelivr CDN URL.
    transformers_ort_dist = (
        ROOT
        / "node_modules"
        / "@huggingface"
        / "transformers"
        / "node_modules"
        / "onnxruntime-web"
        / "dist"
    )
    tr_wasm_dir = PUBLIC / "wasm" / "transformers"
    tr_wasm_dir.mkdir(parents=True, exist_ok=True)
    tr_copied = []
    for pattern in (
        "ort-wasm-simd-threaded.asyncify.*",
        "ort-wasm-simd-threaded.jsep.*",
        "ort-wasm-simd-threaded.mjs",
        "ort-wasm-simd-threaded.wasm",
    ):
        for f in sorted(transformers_ort_dist.glob(pattern)):
            if f.is_file():
                shutil.copy2(f, tr_wasm_dir / f.name)
                tr_copied.append(
                    {"file": f.name, "size": f.stat().st_size, "sha256": sha256_file(tr_wasm_dir / f.name)}
                )

    manifest = {
        "preparedAt": datetime.now(timezone.utc).isoformat(),
        "purpose": "Phase 2 isolated prototype assets; not production app bundles",
        "mediapipeWasm": copied,
        "transformersOrtWasm": tr_copied,
        "models": [],
    }
    for item in ASSETS:
        dest = MODELS / item["dest"]
        info = download(item["url"], dest, item["sha256"])
        manifest["models"].append(
            {
                "name": item["name"],
                "path": f"/models/{item['dest']}",
                "sourceUrl": item["url"],
                "licenseNote": item["source"],
                **info,
            }
        )
        print(f"{item['dest']}: {info['size']} bytes sha256={info['sha256']}")

    (PUBLIC / "models" / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print("Wrote", PUBLIC / "models" / "manifest.json")


if __name__ == "__main__":
    main()
