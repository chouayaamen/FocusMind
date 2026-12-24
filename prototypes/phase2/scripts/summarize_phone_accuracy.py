import json
from pathlib import Path

p = Path(__file__).resolve().parents[3] / "research" / "technical-discovery" / "evidence" / "phase2" / "phone_accuracy_results.json"
r = json.loads(p.read_text(encoding="utf-8"))
for c in r["configs"]:
    print("===", c["id"], "error", c["error"], "initMs", round(c["init"]["initMs"], 1) if c["init"] else None, "wallSec", round(c["wallMs"] / 1000, 1))
    for p in c["perFixture"]:
        top = ", ".join(f"{d['label']}:{d['score']}" for d in p["topLabels"][:3])
        print(f"  {p['fixtureId']:22s} expPhone={str(p['expectedPhone']):5s} phoneMax={p['phoneMaxScore']:.4f} ms={p['detectMs']} | {top}")
    print("  metrics:")
    for m in c["metrics"]:
        if m["threshold"] in (0.1, 0.2, 0.3, 0.4, 0.5, 0.6):
            print(f"    t={m['threshold']}: prec={m['precision']} rec={m['recall']} f1={m['f1']} tp={m['tp']} fp={m['fp']} tn={m['tn']} fn={m['fn']}")
