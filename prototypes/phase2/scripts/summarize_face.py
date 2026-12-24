import json
from pathlib import Path

p = Path(__file__).resolve().parents[3] / "research" / "technical-discovery" / "evidence" / "phase2" / "face_results.json"
r = json.loads(p.read_text(encoding="utf-8"))
print("env", r["environment"], "browser", r["browserVersion"], "blocked", r["telemetryGuard"]["blockedOdmlAttempts"])
for key, run in r["imageRuns"].items():
    print("===", key, "initMs", round(run["run"]["initMs"], 1))
    for x in run["results"]:
        s = x.get("summary", {})
        blink = s.get("eyeBlinkAvg")
        ear = s.get("earAvg")
        print(
            f"{x['fixtureId']:22s} {x['variant']:24s} ok={x['ok']} faces={s.get('faceCount')} "
            f"lm={s.get('landmarkCount')} blink={round(blink, 3) if blink is not None else None} "
            f"ear={round(ear, 3) if ear is not None else None} mat={s.get('matrixPresent')} "
            f"ms={round(x.get('inferenceMs', 0), 1)}"
        )
print("=== temporal")
for k, v in r["temporal"]["videoModeFixtureSequences"].items():
    print(k, "init", round(v["run"]["initMs"], 1), "events", v["events"], "prolonged", v["prolongedEventCount"])
    tl = v["timeline"]
    print(
        "  frames",
        len(tl),
        "closed frames",
        sum(1 for f in tl if f["frameType"] == "closed_fixture"),
        "closed face detected",
        sum(1 for f in tl if f["frameType"] == "closed_fixture" and (f["faceCount"] or 0) > 0),
        "open face detected",
        sum(1 for f in tl if f["frameType"] == "open_fixture" and (f["faceCount"] or 0) > 0),
        "open frames",
        sum(1 for f in tl if f["frameType"] == "open_fixture"),
    )
    states = [s["state"] for s in v["detectorStates"]]
    changes = [(i, states[i]) for i in range(len(states)) if i == 0 or states[i] != states[i - 1]]
    print("  state changes", changes[:20])
