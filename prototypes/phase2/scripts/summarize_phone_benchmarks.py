import json
from pathlib import Path

p = Path(__file__).resolve().parents[3] / "research" / "technical-discovery" / "evidence" / "phase2" / "phone_benchmark_results.json"
r = json.loads(p.read_text(encoding="utf-8"))
for c in r["configs"]:
    print("===", c["id"], "browser", c["browserName"], c["browserVersion"], "error", c["error"])
    print("  env", c["environment"])
    print("  init", c["init"])
    print("  detectMs", c["detectMs"], "stats", c["durationStats"])
    print("  heartbeat", c["heartbeat"])
    print("  jsHeap", c["jsHeap"])
    pm = c["processMemory"]
    print("  processMemory baseline", pm["baselineBeforeModel"], "during", pm["during"], "after", pm["after"])
    print("  telemetry", c["telemetry"], "pageErrors", c["pageErrors"])
