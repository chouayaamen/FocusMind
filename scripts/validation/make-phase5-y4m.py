"""Generate deterministic 640x480 Y4M fake-camera inputs for Phase 5 browser validation.

The local Phase 2 fixture images are evaluation-only (git-ignored) and are never shipped
with the application. Chromium/Edge read these files through --use-file-for-fake-video-capture.
Requires Pillow (already used by Phase 2 helper scripts).

Usage: python scripts/validation/make-phase5-y4m.py
Output: prototypes/phase2/.tmp/phase5/*.y4m (or FOCUSMIND_Y4M_DIR)
"""

from __future__ import annotations

import os
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "prototypes" / "phase2" / "public" / "fixtures" / "images"
OUT = Path(os.environ.get("FOCUSMIND_Y4M_DIR", ROOT / "prototypes" / "phase2" / ".tmp" / "phase5"))

# Fixture -> output. Chosen from Phase 2's documented smoke corpus (licenses in the Phase 2 manifest):
# - face_open_obama: public-domain portrait, detected face, phone score 0.0 in Phase 2.
# - phone_burst_hold: CC0/PD phone positive, 0.7695 phone score in Phase 2 (threshold 0.20).
ITEMS = {
    "face_open_obama.jpg": "face_open_obama.y4m",
    "phone_burst_hold.jpg": "phone_burst_hold.y4m",
}


def make_y4m(image_name: str, out_name: str, frames: int = 30) -> None:
    source = SRC / image_name
    if not source.exists():
        raise SystemExit(
            f"Missing local fixture {source}. Run prototypes/phase2/scripts/fetch_fixtures.py first."
        )
    image = Image.open(source).convert("RGB")
    image.thumbnail((640, 480), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (640, 480), (18, 18, 18))
    canvas.paste(image, ((640 - image.width) // 2, (480 - image.height) // 2))
    y_plane, cb, cr = canvas.convert("YCbCr").split()
    u_plane = cb.resize((320, 240), Image.Resampling.BILINEAR)
    v_plane = cr.resize((320, 240), Image.Resampling.BILINEAR)
    header = b"YUV4MPEG2 W640 H480 F30:1 Ip A0:0 C420jpeg\n"
    frame = b"FRAME\n" + y_plane.tobytes() + u_plane.tobytes() + v_plane.tobytes()
    target = OUT / out_name
    target.write_bytes(header + frame * frames)
    print(f"wrote {target} ({target.stat().st_size} bytes, {frames} frames, pasted {image.size})")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for image_name, out_name in ITEMS.items():
        make_y4m(image_name, out_name)


if __name__ == "__main__":
    main()
