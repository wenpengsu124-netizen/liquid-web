"""FastAPI 临床 48 小时 ICU 死亡风险计算器服务：加载冻结模型并暴露严格校验的本地 API。"""
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from model_runtime import EligibilityError, ModelRegistry, parse_csv_text

HERE = Path(__file__).resolve().parent
ARTIFACTS_DIR = HERE / "frozen_artifacts"
STATIC_DIR = HERE / "static"


def _build_synthetic_demo_cases() -> List[Dict[str, Any]]:
    """
    构造 3 例纯人工合成虚构临床原型（Synthetic Archetypes）。
    严禁包含任何 PhysioNet 2012 或 MIMIC-IV 真实患者身份或真实观测数据。
    """
    low_events = []
    for h in [0.5, 4.0, 8.0, 12.0, 18.0, 24.0, 30.0, 36.0, 42.0, 46.5]:
        low_events.extend([
            {"time_hours": h, "parameter": "HR", "value": 76.0 if h < 20 else 72.0},
            {"time_hours": h, "parameter": "NIMAP", "value": 82.0 if h < 20 else 85.0},
            {"time_hours": h, "parameter": "RespRate", "value": 16.0},
            {"time_hours": h, "parameter": "Temp", "value": 36.8 if h < 24 else 36.7},
            {"time_hours": h, "parameter": "SaO2", "value": 98.0},
            {"time_hours": h, "parameter": "GCS", "value": 15.0},
        ])
    for h in [2.0, 16.0, 38.0]:
        low_events.extend([
            {"time_hours": h, "parameter": "Creatinine", "value": 0.9},
            {"time_hours": h, "parameter": "BUN", "value": 14.0},
            {"time_hours": h, "parameter": "WBC", "value": 8.4},
            {"time_hours": h, "parameter": "Platelets", "value": 235.0},
            {"time_hours": h, "parameter": "HCT", "value": 39.0},
            {"time_hours": h, "parameter": "Glucose", "value": 112.0},
            {"time_hours": h, "parameter": "Na", "value": 139.0},
            {"time_hours": h, "parameter": "K", "value": 4.1},
            {"time_hours": h, "parameter": "HCO3", "value": 25.0},
        ])
    low_events.extend([
        {"time_hours": 1.0, "parameter": "Lactate", "value": 1.1},
        {"time_hours": 1.0, "parameter": "pH", "value": 7.41},
        {"time_hours": 1.0, "parameter": "PaO2", "value": 115.0},
        {"time_hours": 1.0, "parameter": "PaCO2", "value": 39.0},
        {"time_hours": 1.0, "parameter": "FiO2", "value": 0.30},
    ])

    high_events = []
    sepsis_vitals = [
        (0.5, 118, 56, 28, 38.7, 9, 0.7),
        (3.5, 122, 54, 30, 38.9, 8, 0.7),
        (7.5, 115, 58, 27, 38.6, 8, 0.6),
        (12.0, 112, 60, 26, 38.4, 7, 0.6),
        (18.0, 116, 55, 29, 38.5, 7, 0.65),
        (24.0, 121, 52, 31, 38.8, 6, 0.75),
        (30.0, 119, 53, 30, 38.6, 6, 0.8),
        (36.0, 124, 50, 32, 38.4, 5, 0.8),
        (42.0, 126, 49, 33, 38.1, 5, 0.85),
        (46.5, 128, 48, 34, 35.9, 4, 0.9),
    ]
    for h, hr, map_v, rr, tmp, gcs, fio2 in sepsis_vitals:
        high_events.extend([
            {"time_hours": h, "parameter": "HR", "value": float(hr)},
            {"time_hours": h, "parameter": "MAP", "value": float(map_v)},
            {"time_hours": h, "parameter": "SysABP", "value": float(map_v + 24)},
            {"time_hours": h, "parameter": "DiasABP", "value": float(map_v - 12)},
            {"time_hours": h, "parameter": "RespRate", "value": float(rr)},
            {"time_hours": h, "parameter": "Temp", "value": float(tmp)},
            {"time_hours": h, "parameter": "GCS", "value": float(gcs)},
            {"time_hours": h, "parameter": "FiO2", "value": float(fio2)},
            {"time_hours": h, "parameter": "SaO2", "value": 91.0 if h < 30 else 88.0},
        ])
    for h, lac, cr, bun, bil, plt, wbc, ph, hco3 in [
        (1.5, 3.6, 2.2, 34.0, 2.1, 110.0, 19.5, 7.26, 17.0),
        (14.0, 4.4, 2.8, 44.0, 2.9, 86.0, 22.8, 7.22, 15.0),
        (28.0, 5.2, 3.3, 52.0, 3.6, 68.0, 24.1, 7.19, 13.5),
        (44.0, 6.1, 3.9, 61.0, 4.2, 54.0, 26.4, 7.16, 12.0),
    ]:
        high_events.extend([
            {"time_hours": h, "parameter": "Lactate", "value": lac},
            {"time_hours": h, "parameter": "Creatinine", "value": cr},
            {"time_hours": h, "parameter": "BUN", "value": bun},
            {"time_hours": h, "parameter": "Bilirubin", "value": bil},
            {"time_hours": h, "parameter": "Platelets", "value": plt},
            {"time_hours": h, "parameter": "WBC", "value": wbc},
            {"time_hours": h, "parameter": "pH", "value": ph},
            {"time_hours": h, "parameter": "HCO3", "value": hco3},
            {"time_hours": h, "parameter": "Albumin", "value": 2.1},
            {"time_hours": h, "parameter": "Glucose", "value": 215.0},
            {"time_hours": h, "parameter": "K", "value": 5.3},
            {"time_hours": h, "parameter": "PaO2", "value": 64.0},
            {"time_hours": h, "parameter": "PaCO2", "value": 49.0},
        ])

    sparse_events = [
        {"time_hours": 1.25, "parameter": "HR", "value": 98.0},
        {"time_hours": 1.25, "parameter": "NIMAP", "value": 69.0},
        {"time_hours": 1.25, "parameter": "GCS", "value": 12.0},
        {"time_hours": 2.00, "parameter": "Creatinine", "value": 1.6},
        {"time_hours": 2.00, "parameter": "BUN", "value": 28.0},
        {"time_hours": 2.00, "parameter": "Lactate", "value": 2.2},
        {"time_hours": 11.50, "parameter": "HR", "value": 102.0},
        {"time_hours": 11.50, "parameter": "NIMAP", "value": 66.0},
        {"time_hours": 11.50, "parameter": "Temp", "value": 37.8},
        {"time_hours": 23.00, "parameter": "HR", "value": 95.0},
        {"time_hours": 23.00, "parameter": "GCS", "value": 13.0},
        {"time_hours": 25.00, "parameter": "Creatinine", "value": 1.5},
        {"time_hours": 25.00, "parameter": "WBC", "value": 13.2},
        {"time_hours": 39.20, "parameter": "HR", "value": 93.0},
        {"time_hours": 39.20, "parameter": "NIMAP", "value": 71.0},
        {"time_hours": 45.75, "parameter": "Temp", "value": 37.4},
    ]

    return [
        {
            "case_id": "low_risk_postop",
            "is_synthetic": True,
            "title_en": "Synthetic Low-Risk Postoperative Case",
            "title_zh": "合成低风险术后平稳病例",
            "summary_en": "54-year-old post-operative ICU stay with stable haemodynamics, normal GCS (15), and low lactate (synthetic archetype).",
            "summary_zh": "54岁术后平稳成人 ICU 合成原型：血流动力学稳定、GCS 15分、乳酸正常。",
            "static": {"Age": 54.0, "Gender": 0, "Height": 165.0, "AdmissionWeight": 66.0},
            "events": low_events,
        },
        {
            "case_id": "high_risk_sepsis",
            "is_synthetic": True,
            "title_en": "Synthetic High-Risk Septic Shock Case",
            "title_zh": "合成高风险脓毒症多器官受累病例",
            "summary_en": "76-year-old septic shock ICU stay with worsening hypotension, rising lactate, thrombocytopenia, and declining GCS (synthetic archetype).",
            "summary_zh": "76岁脓毒性休克成人 ICU 合成原型：进行性低血压、高乳酸酸中毒、血小板下降及 GCS 恶化。",
            "static": {"Age": 76.0, "Gender": 1, "Height": 173.0, "AdmissionWeight": 81.0},
            "events": high_events,
        },
        {
            "case_id": "sparse_monitoring",
            "is_synthetic": True,
            "title_en": "Synthetic Sparse Monitoring (No RespRate) Case",
            "title_zh": "合成稀疏监测病例（无 RespRate）",
            "summary_en": "69-year-old irregularly monitored ICU stay missing RespRate and Height to compare model outputs under sparse charting (synthetic archetype).",
            "summary_zh": "69岁不规则稀疏监测成人 ICU 合成原型：完全缺失 RespRate 与身高，用于对比稀疏场景下各模型输出。",
            "static": {"Age": 69.0, "Gender": 1, "Height": None, "AdmissionWeight": 74.0},
            "events": sparse_events,
        },
    ]


class DynamicEventInput(BaseModel):
    time_hours: Optional[float] = Field(default=None, description="相对入 ICU 小时数 [0, 48)")
    time_minutes: Optional[float] = Field(default=None, description="相对入 ICU 分钟数 [0, 2880)")
    time_seconds: Optional[float] = Field(default=None, description="相对入 ICU 秒数 [0, 172800)")
    time_hhmm: Optional[str] = Field(default=None, description="PhysioNet HH:MM 时间格式")
    parameter: str = Field(..., description="统一 32 项动态变量名")
    value: float = Field(..., description="已换算至统一目标单位的数值")


class SimulationInput(BaseModel):
    mask_resprate: bool = Field(default=False, description="完全屏蔽 RespRate 通道（对应论文 Fig. 3d）")
    blackout_window: str = Field(default="none", description="连续 12 小时临床断流窗口 none/early_0_12h/mid_18_30h/late_36_48h/random_12h（对应论文 Supp. Table 12 & Supp. Fig. 4d）")
    random_drop_rate: float = Field(default=0.0, ge=0.0, le=0.75, description="随机丢弃比例 0.0~0.75（对应论文 Fig. 3a–c & Supp. Fig. 4a–c）")
    seed: int = Field(default=4701, ge=0, le=2147483647, description="可复现随机扰动种子")


class PredictRequest(BaseModel):
    Age: Optional[float] = None
    Gender: Optional[Union[int, float, str]] = None
    Height: Optional[float] = None
    AdmissionWeight: Optional[float] = None
    events: List[DynamicEventInput] = Field(default_factory=list)
    simulation: SimulationInput = Field(default_factory=SimulationInput)


class ParseCsvRequest(BaseModel):
    csv_text: str


registry: Optional[ModelRegistry] = None
SYNTHETIC_DEMO_CASES = _build_synthetic_demo_cases()


def get_registry() -> ModelRegistry:
    global registry
    if registry is None:
        registry = ModelRegistry(ARTIFACTS_DIR)
    return registry


@asynccontextmanager
async def lifespan(_app: FastAPI):
    get_registry()
    yield


app = FastAPI(
    title="48-Hour ICU Mortality Risk Calculator (Cross-Database Research Prototype)",
    version="1.2.0",
    lifespan=lifespan,
)

if STATIC_DIR.is_dir():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", include_in_schema=False)
def serve_index():
    index_file = STATIC_DIR / "index.html"
    if not index_file.is_file():
        raise HTTPException(status_code=404, detail="index.html not found")
    return FileResponse(str(index_file))


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    reg = get_registry()
    return {
        "status": "ok",
        "loaded_at": reg.loaded_at,
        "artifacts_sha256_verified": True,
        "models_loaded": [m[0] for m in reg.MODEL_ORDER],
    }


@app.get("/api/metadata")
def get_metadata() -> Dict[str, Any]:
    return get_registry().get_metadata()


@app.get("/api/demo-cases")
def get_demo_cases() -> Dict[str, Any]:
    return {"is_synthetic_only": True, "cases": SYNTHETIC_DEMO_CASES}


@app.post("/api/parse-csv")
def parse_csv_endpoint(req: ParseCsvRequest) -> Dict[str, Any]:
    try:
        return parse_csv_text(req.csv_text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/predict")
def predict_endpoint(req: PredictRequest) -> Dict[str, Any]:
    reg = get_registry()
    raw_events = [ev.model_dump() for ev in req.events]
    try:
        return reg.predict_patient(
            age=req.Age,
            gender=req.Gender,
            height=req.Height,
            admission_weight=req.AdmissionWeight,
            events=raw_events,
            mask_resprate=req.simulation.mask_resprate,
            blackout_window=req.simulation.blackout_window,
            random_drop_rate=req.simulation.random_drop_rate,
            drop_seed=req.simulation.seed,
        )
    except EligibilityError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
