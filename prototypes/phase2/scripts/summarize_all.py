import json
import statistics
from pathlib import Path

EV = Path(__file__).resolve().parents[3] / "research" / "technical-discovery" / "evidence" / "phase2"


def stats(values):
    if not values:
        return None
    s = sorted(values)
    p95 = s[min(len(s) - 1, int(round(0.95 * (len(s) - 1))))]
    return {
        "n": len(s),
        "min": round(s[0], 2),
        "median": round(statistics.median(s), 2),
        "mean": round(sum(s) / len(s), 2),
        "p95": round(p95, 2),
        "max": round(s[-1], 2),
    }


face = json.loads((EV / "face_results.json").read_text(encoding="utf-8"))
print("FACE environment:", face["environment"])
print("FACE telemetry:", face["telemetryGuard"], "pageErrors:", face["pageErrors"])
for key, run in face["imageRuns"].items():
    rows = run["results"]
    oks = [r for r in rows if r["ok"]]
    face_imgs = [r for r in oks if not r["fixtureId"].startswith("neg_")]
    neg_imgs = [r for r in oks if r["fixtureId"].startswith("neg_")]
    all_ms = [r["inferenceMs"] for r in oks]
    steady_ms = all_ms[1:]  # drop first detection warm-up
    print(f"FACE {key}: initMs={run['run']['initMs']:.1f} rows={len(rows)} ok={len(oks)} face_imgs={len(face_imgs)} face_detected={sum(1 for r in face_imgs if r['summary']['faceCount']>0)} neg_imgs={len(neg_imgs)} neg_false_faces={sum(1 for r in neg_imgs if r['summary']['faceCount']>0)}")
    print("  all inferenceMs", stats(all_ms), "steady(excl first)", stats(steady_ms))
    missed = [(r["fixtureId"], r["variant"]) for r in face_imgs if r["summary"]["faceCount"] == 0]
    if missed:
        print("  missed face images:", missed)
    per = {}
    for r in face_imgs:
        s = r["summary"]
        if s["faceCount"] > 0:
            per.setdefault(r["fixtureId"], []).append((r["variant"], round(s["eyeBlinkAvg"], 4), round(s["earAvg"], 4)))
    for fid, vals in per.items():
        print("   ", fid, vals)

print("TEMPORAL config", face["temporal"]["config"])
for k, v in face["temporal"]["videoModeFixtureSequences"].items():
    if "error" in v:
        print("TEMPORAL", k, "ERROR", v["error"])
        continue
    ms = [f["inferenceMs"] for f in v["timeline"] if f["ok"] and f.get("inferenceMs") is not None]
    face_frames = sum(1 for f in v["timeline"] if (f.get("faceCount") or 0) > 0)
    print(f"TEMPORAL {k}: initMs={v['run']['initMs']:.1f} frames={len(v['timeline'])} faceFrames={face_frames} events={v['events']} inferenceMs={stats(ms)}")
for t in face["temporal"]["syntheticDetectorTests"]:
    print("SYNTH", t["name"], "pass=", t["pass"], "events=", t["events"], "prolonged=", t["prolongedEvents"])

bench = json.loads((EV / "phone_benchmark_results.json").read_text(encoding="utf-8"))
print("\nPHONE BENCHMARKS")
for c in bench["configs"]:
    print(f"BENCH {c['id']} browser={c['browserName']} {c['browserVersion']} error={c['error']} initMs={round(c['init']['initMs'],1) if c['init'] else None} detect={c['durationStats']} heartbeat={c['heartbeat']}")
    pm = c["processMemory"]
    print("  process baseline", pm["baselineBeforeModel"], "during", pm["during"], "after", pm["after"])
    print("  jsHeap", c["jsHeap"])
    print("  telemetry", c["telemetry"], "pageErrors", c["pageErrors"])

acc = json.loads((EV / "phone_accuracy_results.json").read_text(encoding="utf-8"))
print("\nPHONE ACCURACY")
for c in acc["configs"]:
    best = max(c["metrics"], key=lambda m: m["f1"])
    print(f"ACC {c['id']} error={c['error']} browser={c['browserName']} {c['browserVersion']} initMs={round(c['init']['initMs'],1) if c['init'] else None} wallMs={c['wallMs']} telemetry={c['telemetry']}")
    for th in [0.1, 0.2, 0.3, 0.5]:
        m = next(x for x in c["metrics"] if x["threshold"] == th)
        print("   ", m)
    print("    best", best)

cam = json.loads((EV / "camera_results.json").read_text(encoding="utf-8"))
print("\nCAMERA")
for s in cam["scenarios"]:
    print("CAM", s["scenario"], "keys", list(s.keys()))
    if s["scenario"] == "fake_camera_granted_lifecycle":
        act = s.get("active", {})
        print("   active tracks", [(t["label"], t["readyState"], t["settings"].get("width"), t["settings"].get("height"), t["settings"].get("frameRate")) for t in act.get("stream", {}).get("tracks", [])], "videoInfo", s.get("videoInfo"), "cleanup", s.get("cleanup"), "external", s.get("externalRequests"))
    if s["scenario"] == "real_integrated_camera_edge_headless":
        print("   videoInfo", s.get("videoInfo"), "final phase", s.get("finalState", {}).get("phase"), "error", s.get("finalState", {}).get("error"))
