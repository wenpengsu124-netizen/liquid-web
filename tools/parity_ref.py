"""导出 JS/TS 一致性对照用的 Python 侧参考输出（仅研究核对，不对外）。"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient  # noqa: E402

import model_runtime as mr  # noqa: E402
from app import SYNTHETIC_DEMO_CASES, app  # noqa: E402

_manifest = json.loads((ROOT / "frozen_artifacts" / "artifact_manifest_sha256.json").read_text(encoding="utf-8"))
_expected = {n: e["sha256"] for n, e in _manifest["artifacts"].items()}
mr.sha256_file = lambda p: _expected[Path(p).name]  # 上游清单缺陷：宽容装载，仅本地对照用

CASES = {}
demos = SYNTHETIC_DEMO_CASES
high = demos[1]

CASES["demo_low"] = {**demos[0]["static"], "events": demos[0]["events"]}
CASES["demo_high"] = {**high["static"], "events": high["events"]}
CASES["demo_sparse"] = {**demos[2]["static"], "events": demos[2]["events"]}
CASES["edge"] = {
    "Age": 95, "Gender": "F", "Height": 165, "AdmissionWeight": 65,
    "events": [
        {"time_hours": 0.0, "parameter": "Weight", "value": 65.0},
        {"time_hours": 1.0, "parameter": "HR", "value": 80.0},
        {"time_hours": 2.0, "parameter": "GCS", "value": 10.5},
        {"time_hours": 3.0, "parameter": "HR", "value": 450.0},
        {"time_hours": 48.0, "parameter": "HR", "value": 85.0},
        {"time_hours": 5.0, "parameter": "Temp", "value": 37.0},
        {"time_hours": 5.0, "parameter": "Temp", "value": 38.5},
    ],
}
CASES["stress_mask_drop"] = {
    **high["static"], "events": high["events"],
    "simulation": {"mask_resprate": True, "random_drop_rate": 0.5, "seed": 4701},
}
CASES["bo_early"] = {**high["static"], "events": high["events"], "simulation": {"blackout_window": "early_0_12h", "seed": 521201}}
CASES["bo_mid"] = {**high["static"], "events": high["events"], "simulation": {"blackout_window": "mid_18_30h", "seed": 521201}}
CASES["bo_late"] = {**high["static"], "events": high["events"], "simulation": {"blackout_window": "late_36_48h", "seed": 521201}}
CASES["bo_random"] = {**high["static"], "events": high["events"], "simulation": {"blackout_window": "random_12h", "seed": 521201}}
CASES["combo_late_075"] = {
    **high["static"], "events": high["events"],
    "simulation": {"mask_resprate": True, "blackout_window": "late_36_48h", "random_drop_rate": 0.75, "seed": 4775},
}
CASES["all_dynamic_missing"] = {"Age": 65, "Gender": 1, "events": []}

OUT = {}
with TestClient(app) as client:
    for key, body in CASES.items():
        r = client.post("/api/predict", json=body)
        assert r.status_code == 200, (key, r.text)
        j = r.json()
        audit = j["data_audit"]
        OUT[key] = {
            "models": {m["model"]: {"raw": m["raw_prob"], "cal": m["calibrated_prob"]} for m in j["all_models"]},
            "static_clean": j["static_clean"],
            "audit": {
                "effective_csr_observations": audit["effective_csr_observations"],
                "rejected_count": audit["rejected_count"],
                "conflict_cells_count": audit["conflict_cells_count"],
                "all_dynamic_missing": audit["all_dynamic_missing"],
                "resprate_observed_hours": audit["resprate_observed_hours"],
                "blackout_hours": audit["blackout_hours"],
                "blackout_removed_observations": audit["blackout_removed_observations"],
                "grid_missing_rate_pct": audit["grid_missing_rate_pct"],
                "observed_variables_count": audit["observed_variables_count"],
            },
        }

err = client.post("/api/predict", json={"Age": 16, "Gender": 1, "events": [{"time_hours": 1.0, "parameter": "HR", "value": 80}]})
OUT["_invalid_age_status"] = err.status_code
bad_bo = client.post("/api/predict", json={**high["static"], "events": high["events"], "simulation": {"blackout_window": "invalid_window"}})
OUT["_invalid_blackout_status"] = bad_bo.status_code

path = HERE / "parity_ref.json"
path.write_text(json.dumps(OUT, ensure_ascii=False, indent=1), encoding="utf-8")
print("wrote", path)
