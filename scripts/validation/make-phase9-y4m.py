"""Generate additional deterministic 640x480 Y4M fake-camera inputs for Phase 9 QA.

Uses the existing local Phase 2 evaluation fixture images (not shipped). Output goes to
prototypes/phase2/.tmp/phase9/*.y4m. These are evaluation inputs only.

Usage: python scripts/validation/make-phase9-y4m.py
"""

from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "prototypes" / "phase2" / "public" / "fixtures" / "images"
OUT = Path(os.environ.get("FOCUSMIND_Y4M_DIR", ROOT / "prototypes" / "phase2" / ".tmp" / "phase9"))


def canvas_from(image: Image.Image) -> Image.Image:
    image = image.convert("RGB")
    image.thumbnail((640, 480), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (640, 480), (18, 18, 18))
    canvas.paste(image, ((640 - image.width) // 2, (480 - image.height) // 2))
    return canvas


def write_y4m(canvas: Image.Image, out_name: str, frames: int = 30) -> None:
    y_plane, cb, cr = canvas.convert("YCbCr").split()
    u_plane = cb.resize((320, 240), Image.Resampling.BILINEAR)
    v_plane = cr.resize((320, 240), Image.Resampling.BILINEAR)
    header = b"YUV4MPEG2 W640 H480 F30:1 Ip A0:0 C420jpeg\n"
    frame = b"FRAME\n" + y_plane.tobytes() + u_plane.tobytes() + v_plane.tobytes()
    target = OUT / out_name
    target.write_bytes(header + frame * frames)
    print(f"wrote {target} ({target.stat().st_size} bytes, {frames} frames)")


def load(name: str) -> Image.Image:
    path = SRC / name
    if not path.exists():
        raise SystemExit(f"Missing local fixture {path}")
    return Image.open(path)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    # Glasses portrait, normal framing.
    write_y4m(canvas_from(load("face_glasses_rbg.jpg")), "face_glasses_rbg.y4m")

    # Sustained closed eyes (Phase 2 clear closed-eye fixture; eyeBlinkAvg ~0.686, EAR ~0.045).
    write_y4m(canvas_from(load("face_closed_wellcome.jpg")), "face_closed_wellcome.y4m")

    # Face far from camera (small in frame) -> transparency/coverage stress case.
    open_face = load("face_open_obama.jpg").convert("RGB")
    far = open_face.copy()
    far.thumbnail((185, 232), Image.Resampling.LANCZOS)
    far_canvas = Image.new("RGB", (640, 480), (18, 18, 18))
    far_canvas.paste(far, ((640 - far.width) // 2, (480 - far.height) // 2))
    write_y4m(far_canvas, "face_open_far.y4m")

    # Low-light approximation (darkened open-face portrait).
    dark = ImageEnhance.Brightness(canvas_from(open_face)).enhance(0.35)
    write_y4m(dark, "face_open_dark.y4m")

    # Head orientation / position approximation (rotated open-face portrait).
    rotated = canvas_from(open_face).rotate(18, resample=Image.Resampling.BICUBIC, expand=False, fillcolor=(18, 18, 18))
    write_y4m(rotated, "face_open_rotated.y4m")

    # Additional phone position from the Phase 2 corpus (known model miss at threshold 0.20).
    write_y4m(canvas_from(load("phone_hand_artem.jpg")), "phone_hand_artem.y4m")

    # Negative scene with no face / no phone (book).
    write_y4m(canvas_from(load("neg_book.jpg")), "no_face_book.y4m")


if __name__ == "__main__":
    main()
