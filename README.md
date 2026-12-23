# 48-Hour ICU In-Hospital Mortality Risk Calculator (Offline Research Prototype)

Zero-CDN, bilingual (English / Chinese) offline FastAPI web calculator bundling five frozen seed-4701 models (`CfC`, `LightGBM`, `LSTM`, `GRU-D`, `Logistic Regression`), harmonisation rules, and source-domain Platt calibrators trained on **PhysioNet Challenge 2012 Set A** (`n = 3,991`) and evaluated across **MIMIC-IV v2.0** (`n = 24,350`, same academic medical centre: Beth Israel Deaconess Medical Center).

> **Research Demonstration Only:** Not a certified clinical medical device. Restricted to adult ICU patients (`Age >= 18`) remaining alive and in-ICU at 48 hours post-admission; does not support real-time prediction prior to hour 48. Zero patient-level records are bundled.

## Features
- **SHA-256 Startup Verification:** Verifies all 9 frozen assets in `frozen_artifacts/` against `artifact_manifest_sha256.json` on startup.
- **Zero-Dependency Inference for Tabular Baselines:** Pure-Python LightGBM tree traversal (`152` trees) and pure-NumPy L2 logistic regression alongside PyTorch CPU sequence inference (`CfC`, `LSTM`, `GRU-D`).
- **Interactive Stress-Testing & Trajectory Explorer:** Supports `RespRate` channel masking, `0%–75%` random observation dropout with configurable seed, contiguous 12-hour clinical feed blackouts (`early_0_12h`, `mid_18_30h`, `late_36_48h`, `random_12h`), `0–48 h` SVG trajectory visualisation, and an empirical model-selection & local calibration guide.
- **Synthetic Clinical Archetypes:** Three wholly synthetic demonstration cases (`low_risk_postop`, `sparse_monitoring`, `high_risk_sepsis`) plus CSV import (`time_hours,parameter,value` and PhysioNet `Time,Parameter,Value`).

## Quick Start

```powershell
pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

Then open `http://127.0.0.1:8000` in your browser (or double-click `启动临床风险计算器网页.bat` on Windows).
