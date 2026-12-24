"""Fetch a small, license-documented Phase 2 prototype fixture set.

- Face fixtures: Wikimedia Commons public-domain / CC0 / CC-BY works (thumbnails).
- Phone fixtures: curated CC0 / Public Domain Mark images found via the Openverse API.
- Negative fixtures: Wikimedia Commons CC0/PD/CC-BY images from object categories.

Downloads are stored in public/fixtures/images (git-ignored). Manifest with source URL,
license and creator is written to public/fixtures/manifest.json.
No file is redistributed in the production app; these are local evaluation fixtures only.
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
FIXTURES = ROOT / "public" / "fixtures"
IMAGES = FIXTURES / "images"
UA = "FocusMindPhase2Prototype/1.0 (local evaluation; contact: local)"
OK_LICENSES = {"Public domain", "CC0", "CC BY 2.0", "CC BY 3.0", "CC BY 4.0", "CC BY-SA 2.0", "CC BY-SA 3.0", "CC BY-SA 4.0"}


def fetch_json(url: str, params: dict | None = None) -> dict:
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)


def download(url: str, dest: Path) -> None:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        dest.write_bytes(r.read())


def strip_html(value: str) -> str:
    return re.sub(r"<[^>]+>", " ", value or "").replace("&amp;", "&").strip()


def commons_imageinfo(titles: list[str]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for i in range(0, len(titles), 20):
        chunk = titles[i : i + 20]
        data = fetch_json(
            "https://commons.wikimedia.org/w/api.php",
            {
                "action": "query",
                "format": "json",
                "titles": "|".join(chunk),
                "prop": "imageinfo",
                "iiprop": "url|size|extmetadata",
                "iiurlwidth": "960",
            },
        )
        # normalize titles map
        norm = {}
        for n in data.get("query", {}).get("normalized", []):
            norm[n["to"]] = n["from"]
        for page in data.get("query", {}).get("pages", {}).values():
            title = page.get("title")
            if "imageinfo" not in page:
                continue
            ii = page["imageinfo"][0]
            em = ii.get("extmetadata", {})
            orig = norm.get(title, title)
            info = {
                "title": orig,
                "descriptionUrl": ii.get("descriptionurl"),
                "thumbUrl": ii.get("thumburl") or ii.get("url"),
                "originalUrl": ii.get("url"),
                "width": ii.get("width"),
                "height": ii.get("height"),
                "license": em.get("LicenseShortName", {}).get("value"),
                "licenseUrl": em.get("LicenseUrl", {}).get("value"),
                "artist": strip_html(em.get("Artist", {}).get("value", "")),
                "credit": strip_html(em.get("Credit", {}).get("value", "")),
                "description": strip_html(em.get("ImageDescription", {}).get("value", ""))[:240],
            }
            out[orig] = info
            out[title] = info
    return out


def category_files(category: str, limit: int = 12) -> list[str]:
    data = fetch_json(
        "https://commons.wikimedia.org/w/api.php",
        {
            "action": "query",
            "format": "json",
            "list": "categorymembers",
            "cmtitle": category,
            "cmtype": "file",
            "cmlimit": str(limit),
        },
    )
    return [m["title"] for m in data.get("query", {}).get("categorymembers", [])]


def main() -> None:
    IMAGES.mkdir(parents=True, exist_ok=True)
    fixtures: list[dict] = []

    # ---- Explicit face fixtures (Wikimedia Commons) ----
    face_requests = [
        (
            "face_open_obama",
            "File:President Barack Obama.jpg",
            "face_open",
            "Official portrait, open eyes, frontal, even lighting (PD, US Government work).",
            True,
        ),
        (
            "face_glasses_rbg",
            "File:Ruth Bader Ginsburg 2016 portrait.jpg",
            "face_glasses",
            "Official portrait with eyeglasses (PD, Supreme Court of the US / photographer Steve Petteway).",
            True,
        ),
        (
            "face_glasses_hawking",
            "File:Stephen Hawking.StarChild.jpg",
            "face_glasses",
            "Small public-domain NASA portrait with glasses; resolution stress case.",
            True,
        ),
        (
            "face_closed_caroline",
            "File:Caroline Veronez 2017 (Unsplash).jpg",
            "face_closed",
            "Closed-eyes candidate (CC0); visual verification required during prototype run.",
            True,
        ),
        (
            "face_closed_dsc",
            "File:DSC 0370 (529701695).jpg",
            "face_closed",
            "File description says 'closed eyes' (CC BY 2.0, Tom Reynolds).",
            True,
        ),
        (
            "face_closed_wellcome",
            "File:A woman's head and shoulders; her eyes are closed and her mo Wellcome V0029470.jpg",
            "face_closed",
            "Historical photograph: woman's eyes closed (CC BY 4.0, Wellcome Collection).",
            True,
        ),
    ]
    infos = commons_imageinfo([t for _, t, *_ in face_requests])
    for fid, title, group, note, expected_face in face_requests:
        info = infos.get(title)
        if not info:
            print("MISSING face title:", title)
            continue
        ext = ".jpg"
        filename = f"{fid}{ext}"
        download(info["thumbUrl"], IMAGES / filename)
        fixtures.append(
            {
                "id": fid,
                "file": f"images/{filename}",
                "group": group,
                "expectedFace": expected_face,
                "expectedPhone": False,
                "note": note,
                "source": "Wikimedia Commons",
                "sourcePage": info["descriptionUrl"],
                "originalUrl": info["originalUrl"],
                "license": info["license"],
                "licenseUrl": info["licenseUrl"],
                "creator": info["artist"] or info["credit"],
                "originalSize": [info["width"], info["height"]],
            }
        )
        print("face", fid, info["license"], info["width"], info["height"])

    # ---- Phone positives (curated Openverse CC0 / PDM results) ----
    phone_requests = [
        (
            "phone_hand_artem",
            "https://live.staticflickr.com/65535/50237687643_8df305f1cb_b.jpg",
            "Man hand holding smartphone (Openverse id 8b8ccc7d-69d7-47c8-8f95-a9169bb7334b)",
            "cc0",
            "Artem Beliaikin",
            "https://www.flickr.com/photos/157635012@N07/50237687643",
        ),
        (
            "phone_burst_hold",
            "https://cdn.stocksnap.io/img-thumbs/960w/4PMYDANTCD.jpg",
            "Holding Smartphone (Openverse id eb259db0-10d4-4655-ba78-d2a3b6bc50b1)",
            "cc0",
            "Burst",
            "https://stocksnap.io/photo/holding-smartphone-4PMYDANTCD",
        ),
        (
            "phone_laptop_woman",
            "https://live.staticflickr.com/65535/49592760667_b3d764fa49_b.jpg",
            "Woman holding smartphone in front of laptop (Openverse id 84c45dc7-6b66-486f-948e-5c8920ca8a21)",
            "pdm",
            "publicitypod",
            "https://www.flickr.com/photos/130413460@N04/49592760667",
        ),
        (
            "phone_purple_shirt",
            "https://live.staticflickr.com/65535/49592760237_a9d39ca869_b.jpg",
            "Woman holding smartphone (Openverse id 2591ce98-5afb-4969-9a35-517dd114e780)",
            "pdm",
            "publicitypod",
            "https://www.flickr.com/photos/130413460@N04/49592760237",
        ),
        (
            "phone_hand_blank",
            "https://live.staticflickr.com/65535/53097224746_7aae752ef7_b.jpg",
            "Female hand holding smartphone with blank screen (Openverse id ad657496-0f57-447f-9507-c6eb49b25c43)",
            "cc0",
            "personalgraphic.official",
            "https://www.flickr.com/photos/198895458@N04/53097224746",
        ),
        (
            "phone_desk_sodahall",
            "https://live.staticflickr.com/7159/6773901135_72798a0a48_b.jpg",
            "Soda Hall abacus with laptop and smartphone - closeup (Openverse id 51badb82-252d-4647-9ae2-d3a9c1108915)",
            "cc0",
            "D Coetzee",
            "https://www.flickr.com/photos/29507259@N02/6773901135",
        ),
    ]
    for fid, url, title, lic, creator, landing in phone_requests:
        filename = f"{fid}.jpg"
        try:
            download(url, IMAGES / filename)
        except Exception as e:
            print("phone download failed", fid, e)
            continue
        fixtures.append(
            {
                "id": fid,
                "file": f"images/{filename}",
                "group": "phone",
                "expectedFace": None,
                "expectedPhone": True,
                "note": title,
                "source": "Openverse API (CC0 / Public Domain Mark search)",
                "sourcePage": landing,
                "originalUrl": url,
                "license": lic,
                "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/" if lic == "cc0" else "https://creativecommons.org/publicdomain/mark/1.0/",
                "creator": creator,
                "selectedBy": "query relevance only; manual annotation not independently verified",
            }
        )
        print("phone", fid, lic)

    # ---- Negative / hard-negative fixtures from Wikimedia categories ----
    neg_categories = [
        ("neg_coffee", "Category:Coffee cups", "coffee cup"),
        ("neg_book", "Category:Open books", "open book"),
        ("neg_calculator", "Category:Calculators", "calculator"),
        ("neg_cat", "Category:Cats", "cat"),
    ]
    for fid_prefix, category, desc in neg_categories:
        try:
            titles = category_files(category, 15)
        except Exception as e:
            print("category error", category, e)
            titles = []
        chosen = None
        for chunk_start in range(0, len(titles), 10):
            infos = commons_imageinfo(titles[chunk_start : chunk_start + 10])
            for title in titles[chunk_start : chunk_start + 10]:
                info = infos.get(title)
                if not info:
                    continue
                if info["license"] not in OK_LICENSES:
                    continue
                if not info["thumbUrl"] or not str(info["title"]).lower().endswith((".jpg", ".jpeg", ".png")):
                    continue
                if (info["width"] or 0) < 500:
                    continue
                chosen = (title, info)
                break
            if chosen:
                break
            time.sleep(0.5)
        if not chosen:
            print("no negative found for", category)
            continue
        title, info = chosen
        fid = fid_prefix
        filename = f"{fid}.jpg"
        try:
            download(info["thumbUrl"], IMAGES / filename)
        except Exception as e:
            print("neg download failed", fid, e)
            continue
        fixtures.append(
            {
                "id": fid,
                "file": f"images/{filename}",
                "group": "negative" if "hard" not in desc else "hard_negative",
                "expectedFace": False,
                "expectedPhone": False,
                "note": f"{desc}; Wikimedia Commons category {category}: {info['title']}",
                "source": "Wikimedia Commons",
                "sourcePage": info["descriptionUrl"],
                "originalUrl": info["originalUrl"],
                "license": info["license"],
                "licenseUrl": info["licenseUrl"],
                "creator": info["artist"] or info["credit"],
                "originalSize": [info["width"], info["height"]],
            }
        )
        print("negative", fid, info["license"], info["title"])
        time.sleep(0.4)

    # Explicit data-quality negative: an Openverse 'smartphone' search result that is visibly a
    # sleeping puppy, not a phone. It was visually inspected and reclassified as a negative.
    try:
        pup_name = "neg_puppy.jpg"
        download("https://live.staticflickr.com/3849/18998496565_d7844460e3.jpg", IMAGES / pup_name)
        fixtures.append(
            {
                "id": "neg_puppy",
                "file": f"images/{pup_name}",
                "group": "negative",
                "expectedFace": False,
                "expectedPhone": False,
                "note": "Openverse search result 'smartphone 354' is visibly a sleeping puppy (reclassified negative after visual inspection).",
                "source": "Openverse API result (public domain mark)",
                "sourcePage": "https://www.flickr.com/photos/125779345@N05/18998496565",
                "originalUrl": "https://live.staticflickr.com/3849/18998496565_d7844460e3.jpg",
                "license": "pdm",
                "licenseUrl": "https://creativecommons.org/publicdomain/mark/1.0/",
                "creator": "phippsannarose",
            }
        )
    except Exception as e:
        print("puppy download failed", e)

    manifest = {
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "purpose": "Phase 2 isolated prototype local evaluation fixtures. Not shipped with the product app.",
        "notes": [
            "Face fixtures: official/public-domain/CC images from Wikimedia Commons.",
            "Phone positives: CC0 / Public Domain Mark images located through the Openverse API; annotation is relevance-based and should be visually confirmed before formal benchmarking.",
            "Negatives: Wikimedia Commons CC0/PD/CC-BY object photos; 'remote control' is a deliberate hard negative.",
        ],
        "fixtures": fixtures,
    }
    FIXTURES.mkdir(parents=True, exist_ok=True)
    (FIXTURES / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print("Wrote", FIXTURES / "manifest.json", "with", len(fixtures), "fixtures")


if __name__ == "__main__":
    main()
