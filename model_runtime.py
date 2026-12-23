"""临床 48 小时 ICU 死亡风险计算器核心运行时：零外链、纯本地资产校验、数据清洗与 5 模型一致推理引擎。"""
from collections import defaultdict
import csv
import hashlib
import io
import json
import math
import re
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import torch.nn.functional as F

STATIC_COLS = ["Age", "Gender", "Height", "AdmissionWeight"]
STATIC_MISSING_COLS = [f"{c}_missing" for c in STATIC_COLS]

# 严格遵循第 44/49/50 步 ASCII 排序之 32 项动态变量（不可改为不区分大小写排序）
FEATURE_NAMES = [
    "ALP", "ALT", "AST", "Albumin", "BUN", "Bilirubin", "Cholesterol", "Creatinine",
    "DiasABP", "FiO2", "GCS", "Glucose", "HCO3", "HCT", "HR", "K",
    "Lactate", "MAP", "NIDiasABP", "NIMAP", "NISysABP", "Na", "PaCO2", "PaO2",
    "Platelets", "RespRate", "SaO2", "SysABP", "Temp", "WBC", "Weight", "pH",
]
FEATURE_TO_IDX = {name: i for i, name in enumerate(FEATURE_NAMES)}
VALID_BLACKOUT_WINDOWS = {"none", "early_0_12h", "mid_18_30h", "late_36_48h", "random_12h"}

FEATURE_CN_LABELS = {
    "ALP": "碱性磷酸酶", "ALT": "丙氨酸氨基转移酶", "AST": "天门冬氨酸氨基转移酶",
    "Albumin": "白蛋白", "BUN": "血尿素氮", "Bilirubin": "总胆红素",
    "Cholesterol": "胆固醇", "Creatinine": "肌酐", "DiasABP": "有创舒张压",
    "FiO2": "吸入氧浓度", "GCS": "格拉斯哥昏迷评分", "Glucose": "血糖",
    "HCO3": "碳酸氢根", "HCT": "红细胞压积", "HR": "心率", "K": "血钾",
    "Lactate": "乳酸", "MAP": "有创平均动脉压", "NIDiasABP": "无创舒张压",
    "NIMAP": "无创平均动脉压", "NISysABP": "无创收缩压", "Na": "血钠",
    "PaCO2": "动脉二氧化碳分压", "PaO2": "动脉氧分压", "Platelets": "血小板计数",
    "RespRate": "呼吸频率", "SaO2": "动脉血氧饱和度", "SysABP": "有创收缩压",
    "Temp": "体温", "WBC": "白细胞计数", "Weight": "动态体重", "pH": "动脉血 pH",
}


class EligibilityError(ValueError):
    """患者不符合成人（>= 18岁）ICU 纳入资格时抛出，映射为 HTTP 422。"""


def sha256_file(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def safe_logit(p: np.ndarray, eps: float = 1e-6) -> np.ndarray:
    pc = np.clip(np.asarray(p, dtype=np.float64), eps, 1.0 - eps)
    return np.log(pc / (1.0 - pc))


def safe_expit(x: np.ndarray) -> np.ndarray:
    xc = np.clip(np.asarray(x, dtype=np.float64), -35.0, 35.0)
    return 1.0 / (1.0 + np.exp(-xc))


def apply_platt_calibrator(prob: float, cal: Dict[str, Any]) -> float:
    s = float(safe_logit(np.array([prob], dtype=np.float64))[0])
    val = float(cal["intercept"]) + float(cal["slope"]) * s
    return float(safe_expit(np.array([val], dtype=np.float64))[0])


def risk_tier(prob_cal: float) -> Dict[str, str]:
    """仅作科研可视化示意分层，不代表临床治疗决策阈值。"""
    if prob_cal < 0.08:
        return {"code": "low", "en": "Low (Research Stratum < 8%)", "zh": "较低风险（科研示意 < 8%）"}
    if prob_cal < 0.25:
        return {"code": "moderate", "en": "Moderate (Research Stratum 8-25%)", "zh": "中等风险（科研示意 8–25%）"}
    return {"code": "high", "en": "High (Research Stratum >= 25%)", "zh": "较高风险（科研示意 >= 25%）"}


def parse_time_to_seconds(ev: Dict[str, Any]) -> Tuple[Optional[int], str]:
    """支持 time_seconds / time_minutes / time_hours / time_hhmm 解析为相对入科秒数。"""
    if ev.get("time_seconds") is not None and str(ev.get("time_seconds")).strip() != "":
        sec = float(ev["time_seconds"])
        if not math.isfinite(sec):
            raise ValueError("time_seconds 非法")
        return int(round(sec)), f"{sec}s"
    if ev.get("time_minutes") is not None and str(ev.get("time_minutes")).strip() != "":
        mins = float(ev["time_minutes"])
        if not math.isfinite(mins):
            raise ValueError("time_minutes 非法")
        return int(round(mins * 60.0)), f"{mins}m"
    if ev.get("time_hours") is not None and str(ev.get("time_hours")).strip() != "":
        hrs = float(ev["time_hours"])
        if not math.isfinite(hrs):
            raise ValueError("time_hours 非法")
        return int(round(hrs * 3600.0)), f"{hrs}h"
    if ev.get("time_hhmm") is not None and str(ev.get("time_hhmm")).strip() != "":
        raw = str(ev["time_hhmm"]).strip()
        m = re.fullmatch(r"(-?\d+):(\d{1,2})(?::(\d{1,2}))?", raw)
        if not m:
            raise ValueError(f"无法识别的 HH:MM 时间格式: {raw}")
        hh = int(m.group(1))
        mm = int(m.group(2))
        ss = int(m.group(3) or 0)
        if mm >= 60 or ss >= 60:
            raise ValueError(f"分钟或秒超出 0-59: {raw}")
        sign = -1 if hh < 0 else 1
        return sign * (abs(hh) * 3600 + mm * 60 + ss), raw
    raise ValueError("缺少时间字段（请提供 time_hours / time_minutes / time_seconds / time_hhmm）")


def _parse_gender(val: Any) -> Tuple[float, Optional[str]]:
    if val is None or (isinstance(val, str) and val.strip() == ""):
        return float("nan"), None
    if isinstance(val, (int, float)):
        if math.isnan(float(val)):
            return float("nan"), None
        if float(val) in (0.0, 1.0):
            return float(int(val)), None
        return float("nan"), f"Gender 取值 '{val}' 不在 0(女)/1(男) 编码内，已按缺失处理。"
    s = str(val).strip().lower()
    if s in {"0", "0.0", "f", "female", "woman", "女"}:
        return 0.0, None
    if s in {"1", "1.0", "m", "male", "man", "男"}:
        return 1.0, None
    return float("nan"), f"Gender 取值 '{val}' 无法识别，已按缺失处理。"


def harmonize_static(
    age: Optional[float],
    gender: Any,
    height: Optional[float],
    admission_weight: Optional[float],
    static_rules: dict,
) -> Tuple[pd.DataFrame, Dict[str, Any], List[Dict[str, str]], List[Dict[str, Any]]]:
    """按第 40 步静态规则校验年龄、性别、身高、入科体重并返回单行 DataFrame 与审计信息。"""
    warnings: List[Dict[str, str]] = []
    rejected: List[Dict[str, Any]] = []
    age_cap = float(static_rules.get("age_cap", 90))
    h_lo, h_hi = static_rules["ranges"]["Height"]
    w_lo, w_hi = static_rules["ranges"]["AdmissionWeight"]

    age_val = float("nan")
    age_topcoded = False
    if age is not None and not (isinstance(age, str) and str(age).strip() == ""):
        af = float(age)
        if math.isfinite(af):
            if af < 18.0:
                raise EligibilityError(
                    f"Age={af:g} < 18: 本模型仅适用于成人 ICU 队列（>= 18 岁） / Model applies only to adult ICU patients (age >= 18)."
                )
            if af > age_cap:
                age_val = age_cap
                age_topcoded = True
                warnings.append({
                    "level": "info",
                    "code": "age_topcoded",
                    "en": f"Input age {af:g} yr was top-coded to {age_cap:g} yr per PhysioNet 2012 & MIMIC-IV de-identification rules.",
                    "zh": f"输入年龄 {af:g} 岁已按两库脱敏封顶规则自动编码为 {age_cap:g} 岁。",
                })
            else:
                age_val = af
        else:
            rejected.append({"time": "baseline", "parameter": "Age", "raw_value": str(age), "reason": "非有限数值"})

    g_val, g_warn = _parse_gender(gender)
    if g_warn:
        rejected.append({"time": "baseline", "parameter": "Gender", "raw_value": str(gender), "reason": g_warn})
        warnings.append({"level": "warning", "code": "invalid_gender", "en": "Unrecognized Gender input treated as missing.", "zh": g_warn})

    h_val = float("nan")
    if height is not None and not (isinstance(height, str) and str(height).strip() == ""):
        hf = float(height)
        if math.isfinite(hf) and h_lo <= hf <= h_hi:
            h_val = hf
        else:
            reason = f"身高 {height} cm 超出有效范围 [{h_lo}, {h_hi}]，已按缺失处理。"
            rejected.append({"time": "baseline", "parameter": "Height", "raw_value": str(height), "reason": reason})
            warnings.append({
                "level": "warning",
                "code": "height_out_of_range",
                "en": f"Height {height} cm is outside [{h_lo}, {h_hi}] cm and was set to missing.",
                "zh": reason,
            })

    w_val = float("nan")
    if admission_weight is not None and not (isinstance(admission_weight, str) and str(admission_weight).strip() == ""):
        wf = float(admission_weight)
        if math.isfinite(wf) and w_lo <= wf <= w_hi:
            w_val = wf
        else:
            reason = f"入科体重 {admission_weight} kg 超出有效范围 [{w_lo}, {w_hi}]，已按缺失处理。"
            rejected.append({"time": "baseline", "parameter": "AdmissionWeight", "raw_value": str(admission_weight), "reason": reason})
            warnings.append({
                "level": "warning",
                "code": "weight_out_of_range",
                "en": f"AdmissionWeight {admission_weight} kg is outside [{w_lo}, {w_hi}] kg and was set to missing.",
                "zh": reason,
            })

    row = {
        "Age": age_val,
        "Gender": g_val,
        "Height": h_val,
        "AdmissionWeight": w_val,
        "Age_missing": 1.0 if math.isnan(age_val) else 0.0,
        "Gender_missing": 1.0 if math.isnan(g_val) else 0.0,
        "Height_missing": 1.0 if math.isnan(h_val) else 0.0,
        "AdmissionWeight_missing": 1.0 if math.isnan(w_val) else 0.0,
    }
    static_df = pd.DataFrame([row], index=pd.Index([0], name="RecordID"))
    static_clean = {
        "Age": None if math.isnan(age_val) else age_val,
        "Gender": None if math.isnan(g_val) else int(g_val),
        "Height": None if math.isnan(h_val) else h_val,
        "AdmissionWeight": None if math.isnan(w_val) else w_val,
        "age_topcoded": age_topcoded,
    }
    return static_df, static_clean, warnings, rejected


def _check_domain_rule(rule: dict, val: float) -> Optional[str]:
    lo = rule.get("lower_bound")
    lo_inc = int(rule.get("lower_inclusive", 0))
    hi = rule.get("upper_bound")
    hi_inc = int(rule.get("upper_inclusive", 0))
    int_req = int(rule.get("integer_required", 0))
    unit = rule.get("target_unit", "")

    if lo is not None:
        if (lo_inc == 1 and val < float(lo)) or (lo_inc == 0 and val <= float(lo)):
            op = ">=" if lo_inc == 1 else ">"
            return f"数值 {val:g} 违反下界约束 ({op} {lo:g} {unit})"
    if hi is not None:
        if (hi_inc == 1 and val > float(hi)) or (hi_inc == 0 and val >= float(hi)):
            op = "<=" if hi_inc == 1 else "<"
            return f"数值 {val:g} 违反上界约束 ({op} {hi:g} {unit})"
    if int_req == 1 and val != round(val):
        return f"数值 {val:g} 必须为整数 ({unit})"
    return None


def compute_channel_deltas_and_dt_batch(
    times_hours: np.ndarray,
    observed_mask: np.ndarray,
    lengths: np.ndarray,
) -> Tuple[np.ndarray, np.ndarray]:
    b_size, max_len, n_feat = observed_mask.shape
    dt_hours = np.zeros((b_size, max_len), dtype=np.float32)
    delta_hours = np.zeros((b_size, max_len, n_feat), dtype=np.float32)
    if b_size == 0 or max_len == 0:
        return dt_hours, delta_hours

    lens = lengths.astype(np.int64)
    t64 = times_hours.astype(np.float64)
    obs = observed_mask.astype(bool)

    dt0 = np.maximum(0.0, t64[:, 0])
    dt_hours[:, 0] = dt0.astype(np.float32)
    cur_delta = np.repeat(dt0[:, None], n_feat, axis=1)
    delta_hours[:, 0, :] = cur_delta.astype(np.float32)

    for k in range(1, max_len):
        vk = k < lens
        if not np.any(vk):
            break
        step_dt = np.where(vk, t64[:, k] - t64[:, k - 1], 0.0)
        if np.any(step_dt[vk] <= 0):
            raise ValueError("事件序列时间未严格递增")
        dt_hours[:, k] = step_dt.astype(np.float32)
        next_delta = np.where(obs[:, k - 1, :], step_dt[:, None], cur_delta + step_dt[:, None])
        cur_delta = np.where(vk[:, None], next_delta, 0.0)
        delta_hours[:, k, :] = cur_delta.astype(np.float32)

    return dt_hours, delta_hours


def build_tabular_104(
    static_df: pd.DataFrame,
    values_48: np.ndarray,
    mask_48: np.ndarray,
    feature_names: List[str],
) -> pd.DataFrame:
    records = static_df.index
    obs = mask_48.astype(bool)
    inputs = static_df.loc[records, STATIC_COLS + STATIC_MISSING_COLS].copy()
    count = obs.sum(axis=1)
    sums = np.where(obs, values_48, 0.0).sum(axis=1)
    means = np.divide(sums, count, out=np.full_like(sums, np.nan, dtype=np.float64), where=count > 0)
    last_hour = 47 - obs[:, ::-1, :].argmax(axis=1)
    last = np.take_along_axis(values_48, last_hour[:, None, :], axis=1)[:, 0, :].astype(np.float64)
    last[count == 0] = np.nan
    for suffix, block in [("均值", means), ("末值", last), ("观测小时数", count)]:
        part = pd.DataFrame(block, index=records, columns=[f"{n}_{suffix}" for n in feature_names])
        inputs = pd.concat([inputs, part], axis=1)
    return inputs


def harmonize_dynamic_events(
    events: List[Dict[str, Any]],
    rules_map: Dict[str, dict],
    mask_resprate: bool = False,
    blackout_window: str = "none",
    random_drop_rate: float = 0.0,
    drop_seed: int = 4701,
) -> Dict[str, Any]:
    """
    从原始事件流同步构建 CSR 事件序列与 48×32 小时网格，严格对齐研究锁定规则。
    注意：48h 网格数值写入 dtype=np.float32，与锁定验证 NPZ 保持机器精度逐位一致。
    """
    if blackout_window not in VALID_BLACKOUT_WINDOWS:
        raise ValueError(f"Unsupported blackout_window: {blackout_window}")
    rejected: List[Dict[str, Any]] = []
    accepted_rows: List[Tuple[int, int, float]] = []  # (rel_sec, feat_idx, val)

    for ev in events:
        param = str(ev.get("parameter", "")).strip()
        raw_val_obj = ev.get("value")
        try:
            rel_sec, time_label = parse_time_to_seconds(ev)
        except ValueError as exc:
            rejected.append({"time": str(ev.get("time_hours", ev.get("time_hhmm", "?"))), "parameter": param, "raw_value": str(raw_val_obj), "reason": str(exc)})
            continue

        if param not in FEATURE_TO_IDX:
            rejected.append({"time": time_label, "parameter": param, "raw_value": str(raw_val_obj), "reason": "不在统一 32 项动态变量表中"})
            continue

        try:
            val = float(raw_val_obj)
        except (TypeError, ValueError):
            rejected.append({"time": time_label, "parameter": param, "raw_value": str(raw_val_obj), "reason": "非数值输入"})
            continue

        if not math.isfinite(val):
            rejected.append({"time": time_label, "parameter": param, "raw_value": str(raw_val_obj), "reason": "NaN 或无穷大"})
            continue

        if rel_sec < 0 or rel_sec >= 172800:
            rejected.append({"time": time_label, "parameter": param, "raw_value": str(val), "reason": "时间超出 [0, 48h) 左闭右开窗口"})
            continue

        if param == "Weight" and rel_sec == 0:
            rejected.append({"time": time_label, "parameter": param, "raw_value": str(val), "reason": "第0分钟 Weight 归入静态 AdmissionWeight，不重复入动态通道"})
            continue

        domain_err = _check_domain_rule(rules_map[param], val)
        if domain_err is not None:
            rejected.append({"time": time_label, "parameter": param, "raw_value": str(val), "reason": domain_err})
            continue

        accepted_rows.append((int(rel_sec), FEATURE_TO_IDX[param], float(val)))

    # 1. 按 (rel_sec, feat_idx) 统计同时间戳数值冲突；同时按 (hour, feat_idx) 维护 48h 网格语义
    ts_groups: Dict[Tuple[int, int], List[float]] = defaultdict(list)
    hr_groups: Dict[Tuple[int, int], List[Tuple[int, float]]] = defaultdict(list)
    for rel_sec, f_idx, val in accepted_rows:
        ts_groups[(rel_sec, f_idx)].append(val)
        hr_groups[(rel_sec // 3600, f_idx)].append((rel_sec, val))

    # 2. 构建无扰动 48h 网格（严格还原动态逐值复核：取每小时最大 rel_sec，若该时刻冲突则置 conflict=1 & NaN）
    grid_vals = np.full((1, 48, 32), np.nan, dtype=np.float32)
    grid_mask = np.zeros((1, 48, 32), dtype=np.uint8)
    grid_conf = np.zeros((1, 48, 32), dtype=np.uint8)
    for (h, f_idx), items in hr_groups.items():
        max_sec = max(s for s, _ in items)
        vals_at_max = [v for s, v in items if s == max_sec]
        vmin, vmax = min(vals_at_max), max(vals_at_max)
        if vmin != vmax:
            grid_conf[0, h, f_idx] = 1
        else:
            grid_vals[0, h, f_idx] = np.float32(vmin)
            grid_mask[0, h, f_idx] = 1

    # 3. CSR 有效非冲突单元格（按 rel_sec 升序排列）
    csr_cells: List[Tuple[int, int, float]] = []
    conflict_cells_count = 0
    for (rel_sec, f_idx), vals_list in sorted(ts_groups.items()):
        vmin, vmax = min(vals_list), max(vals_list)
        if vmin != vmax:
            conflict_cells_count += 1
            rejected.append({
                "time": f"{rel_sec / 3600.0:.2f}h",
                "parameter": FEATURE_NAMES[f_idx],
                "raw_value": f"{vmin:g} vs {vmax:g}",
                "reason": "同时间戳同变量存在并列不同数值冲突，已置空丢弃",
            })
        else:
            csr_cells.append((rel_sec, f_idx, float(vmin)))

    # 4. 如果启用交互式稀疏/断流/缺失压力测试，则在 CSR 有效单元与 48h 网格上同步施加扰动
    pre_perturb_csr_count = len(csr_cells)
    blackout_hours: Optional[List[int]] = None
    blackout_removed_obs = 0
    if mask_resprate or blackout_window != "none" or random_drop_rate > 0.0:
        rr_idx = FEATURE_TO_IDX["RespRate"]
        kept_cells = list(csr_cells)
        if mask_resprate:
            kept_cells = [c for c in kept_cells if c[1] != rr_idx]
        if blackout_window != "none":
            if blackout_window == "early_0_12h":
                bo_start_h, bo_end_h = 0, 12
            elif blackout_window == "mid_18_30h":
                bo_start_h, bo_end_h = 18, 30
            elif blackout_window == "late_36_48h":
                bo_start_h, bo_end_h = 36, 48
            else:
                h0 = int(np.random.RandomState(int(drop_seed)).randint(0, 37))
                bo_start_h, bo_end_h = h0, h0 + 12
            blackout_hours = [bo_start_h, bo_end_h]
            bo_start_sec, bo_end_sec = bo_start_h * 3600, bo_end_h * 3600
            filtered_cells = [c for c in kept_cells if not (bo_start_sec <= c[0] < bo_end_sec)]
            blackout_removed_obs = len(kept_cells) - len(filtered_cells)
            kept_cells = filtered_cells
        if random_drop_rate > 0.0 and len(kept_cells) > 0:
            rng = np.random.RandomState(int(drop_seed))
            keep_flags = rng.rand(len(kept_cells)) >= float(random_drop_rate)
            if not np.any(keep_flags):
                keep_flags[int(rng.randint(0, len(kept_cells)))] = True
            kept_cells = [c for c, kf in zip(kept_cells, keep_flags) if kf]
        csr_cells = kept_cells

        # 同步回投到 48h 网格（保留原 conflict_mask == 1 的位置不复活）
        grid_vals = np.full((1, 48, 32), np.nan, dtype=np.float32)
        grid_mask = np.zeros((1, 48, 32), dtype=np.uint8)
        for rel_sec, f_idx, val in csr_cells:
            h = rel_sec // 3600
            if grid_conf[0, h, f_idx] == 0:
                grid_vals[0, h, f_idx] = np.float32(val)
                grid_mask[0, h, f_idx] = 1

    # 5. 构建时间步张量 (1, T, 32)
    unique_secs = sorted({c[0] for c in csr_cells})
    all_obs_dropped = len(unique_secs) == 0
    if all_obs_dropped:
        seq_values = np.full((1, 1, 32), np.nan, dtype=np.float32)
        seq_mask = np.zeros((1, 1, 32), dtype=np.uint8)
        seq_times = np.zeros((1, 1), dtype=np.float32)
        lengths = np.array([1], dtype=np.int32)
    else:
        sec_to_step = {s: i for i, s in enumerate(unique_secs)}
        n_steps = len(unique_secs)
        seq_values = np.full((1, n_steps, 32), np.nan, dtype=np.float32)
        seq_mask = np.zeros((1, n_steps, 32), dtype=np.uint8)
        for rel_sec, f_idx, val in csr_cells:
            st_i = sec_to_step[rel_sec]
            seq_values[0, st_i, f_idx] = np.float32(val)
            seq_mask[0, st_i, f_idx] = 1
        seq_times = (np.asarray(unique_secs, dtype=np.float64) / 3600.0).astype(np.float32)[None, :]
        lengths = np.array([n_steps], dtype=np.int32)

    dt_hours, delta_hours = compute_channel_deltas_and_dt_batch(seq_times, seq_mask, lengths)
    seq_dict = {
        "values": seq_values,
        "observed_mask": seq_mask,
        "times_hours": seq_times,
        "dt_hours": dt_hours,
        "delta_hours": delta_hours,
        "lengths": lengths,
    }

    # 6. 提取前端轨迹绘制所需的清洁点序列
    trajectories: Dict[str, List[Dict[str, float]]] = {}
    for rel_sec, f_idx, val in csr_cells:
        fname = FEATURE_NAMES[f_idx]
        trajectories.setdefault(fname, []).append({"t": round(rel_sec / 3600.0, 4), "v": float(val)})

    obs_vars = int((grid_mask[0].sum(axis=0) > 0).sum())
    obs_hour_cells = int(grid_mask.sum())
    rr_hours = int(grid_mask[0, :, FEATURE_TO_IDX["RespRate"]].sum())

    return {
        "seq_dict": seq_dict,
        "grid_values": grid_vals,
        "grid_mask": grid_mask,
        "grid_conflict": grid_conf,
        "trajectories": trajectories,
        "audit": {
            "received_events": len(events),
            "accepted_raw_rows": len(accepted_rows),
            "pre_perturbation_csr_observations": pre_perturb_csr_count,
            "effective_csr_observations": len(csr_cells),
            "blackout_window": blackout_window,
            "blackout_hours": blackout_hours,
            "blackout_removed_observations": blackout_removed_obs,
            "unique_event_steps": 0 if all_obs_dropped else int(lengths[0]),
            "rejected_count": len(rejected),
            "conflict_cells_count": conflict_cells_count,
            "observed_variables_count": obs_vars,
            "observed_hour_cells": obs_hour_cells,
            "grid_missing_rate_pct": round((1.0 - obs_hour_cells / (48.0 * 32.0)) * 100.0, 2),
            "resprate_observed_hours": rr_hours,
            "all_dynamic_missing": all_obs_dropped,
            "rejected_records": rejected[:60],
        },
    }


def parse_csv_text(csv_text: str) -> Dict[str, Any]:
    """解析 3 列标准时间序列 CSV（支持 time_hours,parameter,value 与 PhysioNet Time,Parameter,Value）。"""
    text = csv_text.strip()
    if not text:
        raise ValueError("CSV 内容为空")

    reader = csv.reader(io.StringIO(text))
    rows = [r for r in reader if any(c.strip() for c in r)]
    if not rows:
        raise ValueError("CSV 未解析到有效行")

    header = [c.strip().lower() for c in rows[0]]
    start_idx = 0
    col_map = {"time": 0, "param": 1, "val": 2}
    is_hhmm = False

    if any(k in header for k in ["time", "time_hours", "time_minutes", "time_seconds", "minute", "parameter", "feature_name", "value"]):
        start_idx = 1
        for i, h in enumerate(header):
            if h in {"time", "time_hours", "time_minutes", "time_seconds", "minute", "time_hhmm"}:
                col_map["time"] = i
                if h == "time":
                    is_hhmm = True
            elif h in {"parameter", "param", "feature_name", "variable", "var"}:
                col_map["param"] = i
            elif h in {"value", "val"}:
                col_map["val"] = i

    static_out: Dict[str, Any] = {}
    events_out: List[Dict[str, Any]] = []
    skipped = 0
    for r in rows[start_idx:]:
        if len(r) < 3:
            skipped += 1
            continue
        t_raw = r[col_map["time"]].strip()
        p_raw = r[col_map["param"]].strip()
        v_raw = r[col_map["val"]].strip()
        if not t_raw or not p_raw or v_raw in {"", "NaN", "nan", "NA", r"\N"}:
            skipped += 1
            continue

        # 识别静态变量行（如 PhysioNet 2012 00:00 的 Age/Gender/Height/Weight=-1）
        if p_raw in {"Age", "Gender", "Height", "AdmissionWeight"}:
            vf = float(v_raw)
            if vf >= 0:
                static_out[p_raw] = int(vf) if p_raw == "Gender" and vf in (0.0, 1.0) else vf
            continue
        if p_raw == "Weight" and t_raw in {"00:00", "0", "0.0"}:
            vf = float(v_raw)
            if vf >= 0 and "AdmissionWeight" not in static_out:
                static_out["AdmissionWeight"] = vf
            continue

        try:
            val_f = float(v_raw)
        except ValueError:
            skipped += 1
            continue

        if ":" in t_raw or is_hhmm:
            if ":" in t_raw:
                events_out.append({"time_hhmm": t_raw, "parameter": p_raw, "value": val_f})
            else:
                events_out.append({"time_hours": float(t_raw), "parameter": p_raw, "value": val_f})
        else:
            t_f = float(t_raw)
            if "minute" in header:
                events_out.append({"time_minutes": t_f, "parameter": p_raw, "value": val_f})
            elif "time_seconds" in header:
                events_out.append({"time_seconds": t_f, "parameter": p_raw, "value": val_f})
            else:
                events_out.append({"time_hours": t_f, "parameter": p_raw, "value": val_f})

    return {"static": static_out, "events": events_out, "skipped_rows": skipped}


class PurePythonLGBM:
    """零 lightgbm 包依赖的 LightGBM v4 文本树解析推理器，经实测与原生 LightGBM 误差 <= 2e-16。"""

    def __init__(self, feature_names: List[str], trees: List[dict]) -> None:
        self.feature_names = feature_names
        self.trees = trees
        self.n_params = sum(len(t["leaf_value"]) for t in trees)

    @classmethod
    def from_text_file(cls, path: Path) -> "PurePythonLGBM":
        txt = path.read_text(encoding="utf-8")
        feature_names: List[str] = []
        blocks: List[Dict[str, str]] = []
        cur: Optional[Dict[str, str]] = None
        for line in txt.splitlines():
            if line.startswith("feature_names=") and cur is None:
                feature_names = line.split("=", 1)[1].split()
            elif line.startswith("Tree="):
                cur = {}
                blocks.append(cur)
            elif line == "end of trees":
                break
            elif cur is not None and "=" in line:
                k, v = line.split("=", 1)
                cur[k] = v

        trees: List[dict] = []
        for b in blocks:
            if int(b["num_leaves"]) == 1:
                trees.append({"single": True, "leaf_value": [float(b["leaf_value"])]})
            else:
                trees.append({
                    "single": False,
                    "split_feature": [int(x) for x in b["split_feature"].split()],
                    "threshold": [float(x) for x in b["threshold"].split()],
                    "decision_type": [int(x) for x in b["decision_type"].split()],
                    "left_child": [int(x) for x in b["left_child"].split()],
                    "right_child": [int(x) for x in b["right_child"].split()],
                    "leaf_value": [float(x) for x in b["leaf_value"].split()],
                })
        return cls(feature_names=feature_names, trees=trees)

    def predict_proba(self, x_row: np.ndarray) -> float:
        score = 0.0
        for t in self.trees:
            if t["single"]:
                score += t["leaf_value"][0]
                continue
            node = 0
            sf = t["split_feature"]
            th = t["threshold"]
            dt = t["decision_type"]
            lc = t["left_child"]
            rc = t["right_child"]
            lv = t["leaf_value"]
            while node >= 0:
                val = float(x_row[sf[node]])
                d = dt[node]
                mtype = (d >> 2) & 3
                default_left = (d & 2) != 0
                if math.isnan(val):
                    if mtype == 2:
                        node = lc[node] if default_left else rc[node]
                        continue
                    val = 0.0
                elif mtype == 1 and val == 0.0:
                    node = lc[node] if default_left else rc[node]
                    continue
                node = lc[node] if val <= th[node] else rc[node]
            score += lv[~node]
        return float(1.0 / (1.0 + math.exp(-max(-35.0, min(35.0, score)))))


class PureNumpyLR:
    """零 scikit-learn 依赖的 L2 逻辑回归推理器，严格按 JSON 特征顺序、中位数填补与标准化执行。"""

    def __init__(self, feature_order: List[str], medians: np.ndarray, mean: np.ndarray, scale: np.ndarray, coef: np.ndarray, intercept: float) -> None:
        self.feature_order = feature_order
        self.medians = medians
        self.mean = mean
        self.scale = scale
        self.coef = coef
        self.intercept = intercept
        self.n_params = int(len(coef) + 1)

    @classmethod
    def from_json_file(cls, path: Path) -> "PureNumpyLR":
        d = json.loads(path.read_text(encoding="utf-8"))
        return cls(
            feature_order=list(d["特征顺序"]),
            medians=np.asarray(d["开发组中位数"], dtype=np.float64),
            mean=np.asarray(d["标准化均值"], dtype=np.float64),
            scale=np.asarray(d["标准化除数"], dtype=np.float64),
            coef=np.asarray(d["回归系数"], dtype=np.float64),
            intercept=float(d["截距"][0]),
        )

    def predict_proba(self, x_row: np.ndarray) -> float:
        x_imp = np.where(np.isnan(x_row), self.medians, x_row)
        x_z = (x_imp - self.mean) / self.scale
        logit = float(np.dot(x_z, self.coef) + self.intercept)
        return float(1.0 / (1.0 + math.exp(-max(-35.0, min(35.0, logit)))))


class FoldSequencePreprocessor:
    def __init__(self) -> None:
        self.static_medians: Optional[np.ndarray] = None
        self.static_mean: Optional[np.ndarray] = None
        self.static_scale: Optional[np.ndarray] = None
        self.dyn_mean: Optional[np.ndarray] = None
        self.dyn_scale: Optional[np.ndarray] = None

    @classmethod
    def from_dict(cls, d: dict) -> "FoldSequencePreprocessor":
        obj = cls()
        obj.static_medians = np.asarray(d["static_medians"], dtype=np.float32)
        obj.static_mean = np.asarray(d["static_mean"], dtype=np.float32)
        obj.static_scale = np.asarray(d["static_scale"], dtype=np.float32)
        obj.dyn_mean = np.asarray(d["dyn_mean"], dtype=np.float32)
        obj.dyn_scale = np.asarray(d["dyn_scale"], dtype=np.float32)
        return obj

    def transform_batch(
        self,
        static_sub: pd.DataFrame,
        seq_chunk: Dict[str, np.ndarray],
        constant_dt: bool = False,
        mask_only: bool = False,
    ) -> Dict[str, np.ndarray]:
        s_num = static_sub[STATIC_COLS].to_numpy(dtype=np.float32)
        s_miss = static_sub[STATIC_MISSING_COLS].to_numpy(dtype=np.float32)
        s_filled = np.where(np.isnan(s_num), self.static_medians[None, :], s_num)
        s_z = (s_filled - self.static_mean[None, :]) / self.static_scale[None, :]
        if mask_only:
            s_z = np.zeros_like(s_z, dtype=np.float32)
        static_vec = np.concatenate([s_z, s_miss], axis=1).astype(np.float32)

        vals = seq_chunk["values"]
        mask = seq_chunk["observed_mask"].astype(np.float32)
        lengths = seq_chunk["lengths"].astype(np.int64)
        dt = seq_chunk["dt_hours"].astype(np.float32).copy()
        delta = seq_chunk["delta_hours"].astype(np.float32)

        b_size, max_len, n_feat = vals.shape
        z_obs = np.where(mask == 1.0, (vals - self.dyn_mean[None, None, :]) / self.dyn_scale[None, None, :], 0.0).astype(np.float32)
        z_ffill = np.zeros((b_size, max_len, n_feat), dtype=np.float32)
        z_last_prev = np.zeros((b_size, max_len, n_feat), dtype=np.float32)

        if not mask_only:
            last_v = np.zeros((b_size, n_feat), dtype=np.float32)
            for k in range(max_len):
                vk = (k < lengths)[:, None]
                if not np.any(vk):
                    break
                z_last_prev[:, k, :] = np.where(vk, last_v, 0.0)
                obs_k = vk & (mask[:, k, :] == 1.0)
                last_v = np.where(obs_k, z_obs[:, k, :], last_v)
                z_ffill[:, k, :] = np.where(vk, last_v, 0.0)
        else:
            z_obs = np.zeros_like(z_obs, dtype=np.float32)

        if constant_dt:
            steps = np.arange(max_len)[None, :] < lengths[:, None]
            dt = np.where(steps, 1.0, 0.0).astype(np.float32)

        return {
            "z_obs": z_obs,
            "z_ffill": z_ffill,
            "z_last_prev": z_last_prev,
            "mask": mask,
            "dt": dt,
            "delta": delta,
            "lengths": lengths,
            "static": static_vec,
        }


class CorrectedLSTMClassifier(nn.Module):
    def __init__(self, dyn_dim: int = 32, static_dim: int = 8, hidden_size: int = 64, num_layers: int = 1, dropout: float = 0.2) -> None:
        super().__init__()
        in_dim = dyn_dim * 2 + static_dim
        rnn_drop = dropout if num_layers > 1 else 0.0
        self.lstm = nn.LSTM(input_size=in_dim, hidden_size=hidden_size, num_layers=num_layers, batch_first=True, dropout=rnn_drop)
        self.norm = nn.LayerNorm(hidden_size)
        self.drop = nn.Dropout(dropout)
        self.head = nn.Linear(hidden_size + static_dim, 1)

    def forward(self, z_ffill: torch.Tensor, mask: torch.Tensor, static: torch.Tensor, lengths: torch.Tensor) -> torch.Tensor:
        T = int(lengths.max().item())
        st_seq = static.unsqueeze(1).expand(-1, T, -1)
        x = torch.cat([z_ffill[:, :T, :], mask[:, :T, :], st_seq], dim=-1)
        out, _ = self.lstm(x)
        last_h = out[torch.arange(x.size(0), device=x.device), lengths - 1, :]
        last_h = self.drop(self.norm(last_h))
        return self.head(torch.cat([last_h, static], dim=-1)).squeeze(-1)


@torch.jit.script
def _cfc_unroll(
    x_seq: torch.Tensor, dt_seq: torch.Tensor, valid_step: torch.Tensor,
    w_b0: torch.Tensor, b_b0: torch.Tensor, use_b1: bool, w_b1: torch.Tensor, b_b1: torch.Tensor,
    use_gelu: bool, drop_p: float, training: bool,
    w_ff1: torch.Tensor, b_ff1: torch.Tensor, w_ff2: torch.Tensor, b_ff2: torch.Tensor,
    w_ta: torch.Tensor, b_ta: torch.Tensor, w_tb: torch.Tensor, b_tb: torch.Tensor, hidden_size: int,
) -> torch.Tensor:
    B, T, _ = x_seq.shape
    h = torch.zeros(B, hidden_size, dtype=x_seq.dtype, device=x_seq.device)
    for t in range(T):
        xh = torch.cat([x_seq[:, t, :], h], dim=-1)
        g = F.linear(xh, w_b0, b_b0)
        g = F.gelu(g) if use_gelu else F.silu(g)
        if drop_p > 0.0 and training:
            g = F.dropout(g, p=drop_p, training=training)
        if use_b1:
            g = F.linear(g, w_b1, b_b1)
            g = F.gelu(g) if use_gelu else F.silu(g)
            if drop_p > 0.0 and training:
                g = F.dropout(g, p=drop_p, training=training)
        ff1 = torch.tanh(F.linear(g, w_ff1, b_ff1))
        ff2 = torch.tanh(F.linear(g, w_ff2, b_ff2))
        ta = F.linear(g, w_ta, b_ta)
        tb = F.linear(g, w_tb, b_tb)
        dt_t = dt_seq[:, t : t + 1]
        t_interp = torch.sigmoid(ta * dt_t + tb)
        h_new = ff1 * (1.0 - t_interp) + t_interp * ff2
        h = torch.where(valid_step[:, t : t + 1], h_new, h)
    return h


class CfCClassifier(nn.Module):
    def __init__(self, dyn_dim: int = 32, static_dim: int = 8, hidden_size: int = 64, backbone_units: int = 64, backbone_layers: int = 1, backbone_act: str = "silu", dropout: float = 0.2) -> None:
        super().__init__()
        in_dim = dyn_dim * 2 + static_dim
        self.hidden_size = hidden_size
        self.backbone_layers = backbone_layers
        self.use_gelu = backbone_act == "gelu"
        self.dropout_p = dropout
        self.b0 = nn.Linear(in_dim + hidden_size, backbone_units)
        self.b1 = nn.Linear(backbone_units, backbone_units) if backbone_layers > 1 else nn.Linear(1, 1)
        self.ff1 = nn.Linear(backbone_units, hidden_size)
        self.ff2 = nn.Linear(backbone_units, hidden_size)
        self.time_a = nn.Linear(backbone_units, hidden_size)
        self.time_b = nn.Linear(backbone_units, hidden_size)
        self.norm = nn.LayerNorm(hidden_size)
        self.drop = nn.Dropout(dropout)
        self.head = nn.Linear(hidden_size + static_dim, 1)

    def forward(self, z_ffill: torch.Tensor, mask: torch.Tensor, dt: torch.Tensor, static: torch.Tensor, lengths: torch.Tensor) -> torch.Tensor:
        T = int(lengths.max().item())
        st_seq = static.unsqueeze(1).expand(-1, T, -1)
        x_seq = torch.cat([z_ffill[:, :T, :], mask[:, :T, :], st_seq], dim=-1)
        valid_step = torch.arange(T, device=x_seq.device).unsqueeze(0) < lengths.unsqueeze(1)
        h_last = _cfc_unroll(
            x_seq, dt[:, :T], valid_step,
            self.b0.weight, self.b0.bias, self.backbone_layers > 1, self.b1.weight, self.b1.bias,
            self.use_gelu, self.dropout_p, self.training,
            self.ff1.weight, self.ff1.bias, self.ff2.weight, self.ff2.bias,
            self.time_a.weight, self.time_a.bias, self.time_b.weight, self.time_b.bias, self.hidden_size,
        )
        h_last = self.drop(self.norm(h_last))
        return self.head(torch.cat([h_last, static], dim=-1)).squeeze(-1)


@torch.jit.script
def _grud_unroll(
    z_obs: torch.Tensor, z_last_prev: torch.Tensor, mask: torch.Tensor, delta: torch.Tensor,
    dt_seq: torch.Tensor, static_seq: torch.Tensor, valid_step: torch.Tensor,
    w_dx: torch.Tensor, b_dx: torch.Tensor, w_dh: torch.Tensor, b_dh: torch.Tensor,
    w_zr: torch.Tensor, b_zr: torch.Tensor, w_n: torch.Tensor, b_n: torch.Tensor, hidden_size: int,
) -> torch.Tensor:
    B, T, _ = z_obs.shape
    h = torch.zeros(B, hidden_size, dtype=z_obs.dtype, device=z_obs.device)
    for t in range(T):
        gamma_x = torch.exp(-torch.clamp(F.relu(delta[:, t, :] * w_dx + b_dx), max=50.0))
        m_t = mask[:, t, :]
        x_hat = m_t * z_obs[:, t, :] + (1.0 - m_t) * (gamma_x * z_last_prev[:, t, :])
        dt_t = dt_seq[:, t : t + 1]
        gamma_h = torch.exp(-torch.clamp(F.relu(F.linear(dt_t, w_dh, b_dh)), max=50.0))
        h_hat = gamma_h * h
        inp = torch.cat([x_hat, m_t, static_seq[:, t, :]], dim=-1)
        gates = torch.sigmoid(F.linear(torch.cat([inp, h_hat], dim=-1), w_zr, b_zr))
        z_gate, r_gate = gates.chunk(2, dim=-1)
        n_cand = torch.tanh(F.linear(torch.cat([inp, r_gate * h_hat], dim=-1), w_n, b_n))
        h_new = (1.0 - z_gate) * h_hat + z_gate * n_cand
        h = torch.where(valid_step[:, t : t + 1], h_new, h)
    return h


class GRUDClassifier(nn.Module):
    def __init__(self, dyn_dim: int = 32, static_dim: int = 8, hidden_size: int = 64, dropout: float = 0.2) -> None:
        super().__init__()
        self.hidden_size = hidden_size
        in_dim = dyn_dim * 2 + static_dim
        self.w_dx = nn.Parameter(torch.zeros(dyn_dim))
        self.b_dx = nn.Parameter(torch.zeros(dyn_dim))
        self.dh = nn.Linear(1, hidden_size)
        self.zr = nn.Linear(in_dim + hidden_size, hidden_size * 2)
        self.n_proj = nn.Linear(in_dim + hidden_size, hidden_size)
        self.norm = nn.LayerNorm(hidden_size)
        self.drop = nn.Dropout(dropout)
        self.head = nn.Linear(hidden_size + static_dim, 1)

    def forward(self, z_obs: torch.Tensor, z_last_prev: torch.Tensor, mask: torch.Tensor, delta: torch.Tensor, dt: torch.Tensor, static: torch.Tensor, lengths: torch.Tensor) -> torch.Tensor:
        T = int(lengths.max().item())
        st_seq = static.unsqueeze(1).expand(-1, T, -1)
        valid_step = torch.arange(T, device=z_obs.device).unsqueeze(0) < lengths.unsqueeze(1)
        h_last = _grud_unroll(
            z_obs[:, :T, :], z_last_prev[:, :T, :], mask[:, :T, :], delta[:, :T, :], dt[:, :T], st_seq, valid_step,
            self.w_dx, self.b_dx, self.dh.weight, self.dh.bias, self.zr.weight, self.zr.bias, self.n_proj.weight, self.n_proj.bias, self.hidden_size,
        )
        h_last = self.drop(self.norm(h_last))
        return self.head(torch.cat([h_last, static], dim=-1)).squeeze(-1)


class ModelRegistry:
    """加载并严格校验冻结模型、清洗规则、源域校准器与锁定跨数据库验证基准。"""

    MODEL_ORDER = [
        ("CfC_事件_真实时间", "主分析_CfC_事件_真实时间_seed4701", "主分析_CfC_事件_真实时间_seed4701.pt", "CfC"),
        ("LightGBM", "主分析_LightGBM_seed4701", "主分析_LightGBM_seed4701.lgb.txt", "LightGBM"),
        ("LSTM_事件", "主分析_LSTM_事件_seed4701", "主分析_LSTM_事件_seed4701.pt", "LSTM"),
        ("GRUD_事件", "主分析_GRUD_事件_seed4701", "主分析_GRUD_事件_seed4701.pt", "GRUD"),
        ("LR_104特征", "主分析_LR_104特征_seed4701", "主分析_LR_104特征_seed4701.json", "LR"),
    ]

    def __init__(self, artifacts_dir: Path) -> None:
        self.artifacts_dir = artifacts_dir
        self.loaded_at = time.strftime("%Y-%m-%d %H:%M:%S")
        manifest_path = artifacts_dir / "artifact_manifest_sha256.json"
        if not manifest_path.is_file():
            raise FileNotFoundError(f"缺少部署资产清单: {manifest_path}")
        self.manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

        # 启动前逐项 SHA-256 校验，防止文件损坏或篡改
        for name, entry in self.manifest["artifacts"].items():
            fp = artifacts_dir / name
            if not fp.is_file():
                raise FileNotFoundError(f"缺少冻结资产: {fp}")
            actual = sha256_file(fp)
            if actual != entry["sha256"]:
                raise ValueError(f"冻结资产 SHA-256 校验失败: {name}")

        self.static_rules = json.loads((artifacts_dir / "静态清洗规则_v1.json").read_text(encoding="utf-8-sig"))
        rules_list = json.loads((artifacts_dir / "统一动态数值规则_v2.json").read_text(encoding="utf-8-sig"))
        self.rules_list = rules_list
        self.rules_map = {r["feature_name"]: r for r in rules_list}
        self.calibrators = json.loads((artifacts_dir / "源域逻辑校准器参数_主分析4701.json").read_text(encoding="utf-8"))
        self.benchmarks = json.loads((artifacts_dir / "验证基准摘要_Step50.json").read_text(encoding="utf-8"))

        # 加载 5 个冻结模型（CPU 模式）
        self.deep_models: Dict[str, Tuple[nn.Module, FoldSequencePreprocessor, dict]] = {}
        self.model_params: Dict[str, int] = {}

        for mname, _, fname, fam in self.MODEL_ORDER:
            fpath = artifacts_dir / fname
            if fam in {"CfC", "LSTM", "GRUD"}:
                bundle = torch.load(fpath, map_location="cpu", weights_only=False)
                cfg = bundle["config"]
                if fam == "CfC":
                    model = CfCClassifier(
                        hidden_size=cfg["hidden_size"],
                        backbone_units=cfg["backbone_units"],
                        backbone_layers=cfg["backbone_layers"],
                        backbone_act=cfg["backbone_act"],
                        dropout=cfg["dropout"],
                    )
                elif fam == "LSTM":
                    model = CorrectedLSTMClassifier(
                        hidden_size=cfg["hidden_size"],
                        num_layers=cfg["num_layers"],
                        dropout=cfg["dropout"],
                    )
                else:
                    model = GRUDClassifier(
                        hidden_size=cfg["hidden_size"],
                        dropout=cfg["dropout"],
                    )
                model.load_state_dict(bundle["state_dict"])
                model.eval()
                prep = FoldSequencePreprocessor.from_dict(bundle["preprocessor"])
                self.deep_models[mname] = (model, prep, bundle)
                self.model_params[mname] = sum(p.numel() for p in model.parameters())
            elif fam == "LightGBM":
                self.lgb_model = PurePythonLGBM.from_text_file(fpath)
                self.model_params[mname] = self.lgb_model.n_params
            elif fam == "LR":
                self.lr_model = PureNumpyLR.from_json_file(fpath)
                self.model_params[mname] = self.lr_model.n_params

    def get_metadata(self) -> Dict[str, Any]:
        rule_items = [
            {
                "feature_name": fn,
                "cn_name": FEATURE_CN_LABELS.get(fn, fn),
                "unit": self.rules_map[fn].get("target_unit", ""),
                "lower_bound": self.rules_map[fn].get("lower_bound"),
                "lower_inclusive": int(self.rules_map[fn].get("lower_inclusive", 0)),
                "upper_bound": self.rules_map[fn].get("upper_bound"),
                "upper_inclusive": int(self.rules_map[fn].get("upper_inclusive", 0)),
                "integer_required": int(self.rules_map[fn].get("integer_required", 0)),
            }
            for fn in FEATURE_NAMES
        ]
        models_meta = []
        for mname, cal_key, fname, fam in self.MODEL_ORDER:
            models_meta.append({
                "model": mname,
                "family": fam,
                "artifact_file": fname,
                "sha256_short": self.manifest["artifacts"][fname]["sha256"][:16],
                "sha256": self.manifest["artifacts"][fname]["sha256"],
                "n_params": self.model_params[mname],
                "calibrator": self.calibrators[cal_key],
            })
        sanitized_t3 = [
            {**row, "cohort": "MIMIC_CrossDatabase"} if row.get("cohort") == "MIMIC_External" else dict(row)
            for row in self.benchmarks.get("table3_missingness_robustness", [])
        ]
        sanitized_benchmarks = {
            "source": "Locked Cross-Database Evaluation (PhysioNet 2012 Test n=798 & MIMIC-IV v2.0 n=24,350, same medical centre [BIDMC], zero patient rows)",
            "table2_discrimination_calibration": self.benchmarks.get("table2_discrimination_calibration", []),
            "table3_missingness_robustness": sanitized_t3,
            "table6_complexity_latency": self.benchmarks.get("table6_complexity_latency", []),
        }
        return {
            "version": self.manifest["version"],
            "prototype_version": "1.2.0",
            "loaded_at": self.loaded_at,
            "artifacts_sha256_verified": True,
            "landmark_hours": 48,
            "eligibility": "Adults >= 18 years remaining alive and in-ICU at 48 hours post-admission",
            "static_rules": self.static_rules,
            "feature_rules": rule_items,
            "models": models_meta,
            "benchmarks": sanitized_benchmarks,
        }

    def predict_patient(
        self,
        age: Optional[float],
        gender: Any,
        height: Optional[float],
        admission_weight: Optional[float],
        events: List[Dict[str, Any]],
        mask_resprate: bool = False,
        blackout_window: str = "none",
        random_drop_rate: float = 0.0,
        drop_seed: int = 4701,
    ) -> Dict[str, Any]:
        # 1. 静态基线清洗与资格验证
        static_df, static_clean, warnings, static_rejected = harmonize_static(
            age, gender, height, admission_weight, self.static_rules
        )

        # 2. 动态事件清洗、扰动模拟与双表示构造
        dyn = harmonize_dynamic_events(
            events,
            self.rules_map,
            mask_resprate=mask_resprate,
            blackout_window=blackout_window,
            random_drop_rate=random_drop_rate,
            drop_seed=drop_seed,
        )
        audit = dyn["audit"]
        audit["rejected_records"] = (static_rejected + audit["rejected_records"])[:60]
        audit["rejected_count"] += len(static_rejected)

        # 3. 临床适用的范围与缺失告警
        if audit["all_dynamic_missing"]:
            warnings.append({
                "level": "danger",
                "code": "all_dynamic_missing",
                "en": "No valid dynamic physiological observations in [0, 48h). Sequence models evaluate a zero-masked t=0 anchor step and tabular models record zero counts, falling back to static baseline and source-cohort priors.",
                "zh": "[0, 48h) 窗口内无有效动态观测：序列模型退化为 t=0 全零掩码锚点步，表格模型计零观测次数，预测仅依赖静态基线与开发集先验均值。",
            })
        elif audit["grid_missing_rate_pct"] >= 85.0:
            warnings.append({
                "level": "warning",
                "code": "high_sparsity",
                "en": f"High observation sparsity ({audit['grid_missing_rate_pct']:.1f}% hourly cells missing; {audit['observed_variables_count']}/32 variables observed). Across 10 random 75%-loss seeds in MIMIC-IV, CfC showed the smallest AUROC decline (−0.0318 mean) and lowest primary-model calibrated Brier (0.0928; 48-h grid LSTM 0.0925), while LightGBM retained the highest absolute AUROC (0.7844).",
                "zh": f"观测高度稀疏（小时网格缺失率 {audit['grid_missing_rate_pct']:.1f}%，仅覆盖 {audit['observed_variables_count']}/32 项指标）。在 MIMIC-IV 10 种子随机 75% 删测下，CfC 的 AUROC 降幅最小（均值 −0.0318）且在 5 个主模型中校准 Brier 最低（0.0928；48h 网格 LSTM 为 0.0925），而 LightGBM 仍保持最高绝对 AUROC（0.7844）。",
            })

        if audit["resprate_observed_hours"] == 0:
            warnings.append({
                "level": "info",
                "code": "resprate_absent",
                "en": "RespRate is unmeasured or masked (27.56% Set A vs 99.72% MIMIC-IV documentation shift). In locked MIMIC-IV evaluation, masking RespRate preserved CfC (+0.0042 AUROC to 0.8014) and LSTM (+0.0006), whereas LightGBM dipped slightly (−0.0066, retaining 0.8231 absolute AUROC).",
                "zh": "RespRate 未观测或被屏蔽（模拟 Set A 27.56% 与 MIMIC-IV 99.72% 的记录偏移）。MIMIC-IV 锁定验证表明，屏蔽 RespRate 后 CfC（+0.0042 AUROC 至 0.8014）与 LSTM（+0.0006）保持稳健，LightGBM 略降（−0.0066，但绝对 AUROC 仍达 0.8231）。",
            })

        if mask_resprate or blackout_window != "none" or random_drop_rate > 0.0:
            parts_en = [f"mask_resprate={mask_resprate}"]
            parts_zh = [f"屏蔽 RespRate={mask_resprate}"]
            bo_h = audit["blackout_hours"]
            if blackout_window != "none" and bo_h is not None:
                parts_en.append(f"blackout={blackout_window} [{bo_h[0]}–{bo_h[1]}h, dropped {audit['blackout_removed_observations']} obs]")
                parts_zh.append(f"连续断流={bo_h[0]}–{bo_h[1]}h（移除 {audit['blackout_removed_observations']} 条）")
            parts_en.append(f"random_drop={int(round(random_drop_rate * 100))}% (seed={drop_seed})")
            parts_zh.append(f"随机丢弃={int(round(random_drop_rate * 100))}%（种子 {drop_seed}）")
            warnings.append({
                "level": "info",
                "code": "stress_simulation_active",
                "en": f"Synchronised observation stress test active ({'; '.join(parts_en)}).",
                "zh": f"已开启同步观测压力测试（{'；'.join(parts_zh)}）。",
            })
            if bo_h is not None and bo_h[1] == 48:
                warnings.append({
                    "level": "warning",
                    "code": "late_blackout_impact",
                    "en": "Late-window blackout ends at landmark hour 48. In locked MIMIC-IV tests, silencing hours 36–48 h removed the fewest observations (21.23%) yet degraded every model most (LightGBM AUROC 0.8156 [−0.0141]; event LSTM ΔAUROC −0.0102, Brier 0.0894 vs CfC −0.0125, Brier 0.0907).",
                    "zh": "末段断流覆盖第 48 小时预测地标前夕。MIMIC-IV 锁定测试表明，36–48h 断流移除观测最少（21.23%），却对所有模型打击最大（LightGBM AUROC 0.8156 [−0.0141]；事件 LSTM ΔAUROC −0.0102、Brier 0.0894，优于 CfC −0.0125、Brier 0.0907）。",
                })

        warnings.append({
            "level": "note",
            "code": "landmark_and_calibration_scope",
            "en": "Landmark = 48 h post-ICU admission (does not support real-time alerts before hour 48). Probabilities use locked PhysioNet 2012 source Platt calibration (n = 599); local updating in new clinical settings should match model logit geometry (LightGBM: intercept-only suffices; CfC: joint intercept-and-slope shrinkage required).",
            "zh": "预测时点固定为入 ICU 第 48 小时（不支持 48 小时前逐小时实时预警）；概率经 2012 源域校准组 (n=599) Platt 校准。迁移至新临床环境时应按模型特性本地再校准（LightGBM 仅需更新截距；CfC 需联合更新截距与斜率）。",
        })

        # 4. 构造 104 维汇总表（仅在需要时精确按模型特征顺序索引）
        tab_df = build_tabular_104(static_df, dyn["grid_values"], dyn["grid_mask"], FEATURE_NAMES)
        tab_lgb_x = tab_df[self.lgb_model.feature_names].iloc[0].to_numpy(dtype=np.float64)
        tab_lr_x = tab_df[self.lr_model.feature_order].iloc[0].to_numpy(dtype=np.float64)

        # 5. 逐模型定时推理与源域校准
        model_results: List[Dict[str, Any]] = []
        by_name: Dict[str, Dict[str, Any]] = {}
        with torch.no_grad():
            for mname, cal_key, fname, fam in self.MODEL_ORDER:
                t_start = time.perf_counter()
                if fam in {"CfC", "LSTM", "GRUD"}:
                    model, prep, bundle_meta = self.deep_models[mname]
                    tr = prep.transform_batch(
                        static_df,
                        dyn["seq_dict"],
                        constant_dt=bool(bundle_meta.get("constant_dt", False)),
                        mask_only=bool(bundle_meta.get("mask_only", False)),
                    )
                    st_t = torch.from_numpy(tr["static"])
                    len_t = torch.from_numpy(tr["lengths"])
                    if fam == "CfC":
                        logit_t = model(torch.from_numpy(tr["z_ffill"]), torch.from_numpy(tr["mask"]), torch.from_numpy(tr["dt"]), st_t, len_t)
                    elif fam == "LSTM":
                        logit_t = model(torch.from_numpy(tr["z_ffill"]), torch.from_numpy(tr["mask"]), st_t, len_t)
                    else:
                        logit_t = model(
                            torch.from_numpy(tr["z_obs"]),
                            torch.from_numpy(tr["z_last_prev"]),
                            torch.from_numpy(tr["mask"]),
                            torch.from_numpy(tr["delta"]),
                            torch.from_numpy(tr["dt"]),
                            st_t,
                            len_t,
                        )
                    p_raw = float(torch.sigmoid(logit_t).item())
                elif fam == "LightGBM":
                    p_raw = self.lgb_model.predict_proba(tab_lgb_x)
                else:
                    p_raw = self.lr_model.predict_proba(tab_lr_x)
                elapsed_ms = (time.perf_counter() - t_start) * 1000.0

                cal = self.calibrators[cal_key]
                p_cal = apply_platt_calibrator(p_raw, cal)
                res = {
                    "model": mname,
                    "family": fam,
                    "raw_prob": float(p_raw),
                    "calibrated_prob": float(p_cal),
                    "calibrated_pct": round(p_cal * 100.0, 2),
                    "raw_pct": round(p_raw * 100.0, 2),
                    "risk_tier": risk_tier(p_cal),
                    "inference_ms": round(elapsed_ms, 3),
                    "n_params": self.model_params[mname],
                    "sha256_short": self.manifest["artifacts"][fname]["sha256"][:12],
                    "calibrator_intercept": round(float(cal["intercept"]), 4),
                    "calibrator_slope": round(float(cal["slope"]), 4),
                }
                model_results.append(res)
                by_name[mname] = res

        return {
            "static_clean": static_clean,
            "primary_cfc": by_name["CfC_事件_真实时间"],
            "comparator_lgbm": by_name["LightGBM"],
            "all_models": model_results,
            "data_audit": audit,
            "warnings": warnings,
            "trajectories": dyn["trajectories"],
            "provenance": {
                "prototype": "Offline Locked 48-h ICU Mortality Risk Calculator (Research Verification Prototype)",
                "version": "1.2.0",
                "seed": 4701,
                "development_cohort": "PhysioNet Challenge 2012 Set A (development n=2,594; calibration n=599; internal test n=798)",
                "cross_database_cohort": "MIMIC-IV v2.0 (n=24,350, 2,870 deaths; same medical centre, BIDMC)",
                "calibration_cohort": "PhysioNet 2012 Calibration Split (n=599, deaths=83)",
                "artifacts_manifest_sha256_verified": True,
            },
        }
