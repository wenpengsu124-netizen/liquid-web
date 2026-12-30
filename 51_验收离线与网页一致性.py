"""离线网页计算器端到端验收：资产指纹、零外链、术语规范、边界/12h断流/隐私检查 + 20 例真实 2012 测试集整链与离线预测逐位比对。"""
import hashlib
import json
import math
from pathlib import Path
import time

from fastapi.testclient import TestClient
import numpy as np
import pandas as pd

from app import app

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def main() -> None:
    report = {
        "prototype": "临床48小时预后风险评估工具_临床试用版_v2.0.0",
        "verified_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "checks": {},
    }

    # 0. 冻结资产清单与 9 项资产不可变性 SHA-256 校验
    manifest_path = HERE / "frozen_artifacts" / "artifact_manifest_sha256.json"
    expected_manifest_sha = "414f91e4f0cd6f96f6961ae934ae96124f38f6b1d5962f7febab074ae4f3bc1a"
    actual_manifest_sha = hashlib.file_digest(manifest_path.open("rb"), "sha256").hexdigest()
    assert actual_manifest_sha == expected_manifest_sha, f"manifest SHA-256 变动: {actual_manifest_sha}"
    manifest_obj = json.loads(manifest_path.read_text(encoding="utf-8"))
    assert len(manifest_obj["artifacts"]) == 9
    for aname, meta in manifest_obj["artifacts"].items():
        ap = HERE / "frozen_artifacts" / aname
        ah = hashlib.file_digest(ap.open("rb"), "sha256").hexdigest()
        assert ah == meta["sha256"], f"冻结资产 SHA-256 不一致: {aname}"
    report["checks"]["frozen_assets_immutability"] = {
        "status": "PASSED",
        "manifest_sha256": actual_manifest_sha,
        "n_assets": len(manifest_obj["artifacts"]),
    }

    with TestClient(app) as client:
        # 1. 基础路由与零外链 HTML 检验
        r_idx = client.get("/")
        assert r_idx.status_code == 200
        html_txt = r_idx.text
        assert "http://" not in html_txt and "https://" not in html_txt, "前端 HTML 发现外链 CDN"
        r_health = client.get("/api/health")
        assert r_health.status_code == 200 and r_health.json()["artifacts_sha256_verified"] is True
        r_meta = client.get("/api/metadata")
        assert r_meta.status_code == 200 and len(r_meta.json()["models"]) == 5
        r_demo = client.get("/api/demo-cases")
        assert r_demo.status_code == 200 and r_demo.json()["is_synthetic_only"] is True
        demos = r_demo.json()["cases"]
        assert len(demos) == 3 and all(d["is_synthetic"] for d in demos)

        # 对 3 个合成示范原型运行预测并核对相对风险顺序
        demo_preds = {}
        for d in demos:
            st = d["static"]
            rp = client.post("/api/predict", json={
                "Age": st["Age"], "Gender": st["Gender"], "Height": st["Height"],
                "AdmissionWeight": st["AdmissionWeight"], "events": d["events"],
            })
            assert rp.status_code == 200, rp.text
            demo_preds[d["case_id"]] = rp.json()["primary_cfc"]["calibrated_prob"]
        assert demo_preds["high_risk_sepsis"] > demo_preds["low_risk_postop"], f"合成高低风险顺序异常: {demo_preds}"
        expected_demos = {
            "low_risk_postop": 0.018039419379428816,
            "sparse_monitoring": 0.024816792917828435,
            "high_risk_sepsis": 0.9342063945160097,
        }
        for cid, exp_p in expected_demos.items():
            assert abs(demo_preds[cid] - exp_p) < 1e-12, f"合成病例 {cid} 预测变动: {demo_preds[cid]} vs {exp_p}"
        report["checks"]["routes_and_synthetic_demos"] = {"status": "PASSED", "demo_cfc_calibrated": demo_preds}

        # 2. 资格边界、年龄封顶、规则拦截与 CSV 解析测试
        r_u18 = client.post("/api/predict", json={"Age": 16, "Gender": 1, "events": [{"time_hours": 1.0, "parameter": "HR", "value": 80}]})
        assert r_u18.status_code == 422, f"期望 422，实际 {r_u18.status_code}"

        r_edge = client.post("/api/predict", json={
            "Age": 95, "Gender": "F", "Height": 165, "AdmissionWeight": 65,
            "events": [
                {"time_hours": 0.0, "parameter": "Weight", "value": 65.0},      # t=0 体重应被动态通道剔除
                {"time_hours": 1.0, "parameter": "HR", "value": 80.0},
                {"time_hours": 2.0, "parameter": "GCS", "value": 10.5},         # 非整数 GCS 拦截
                {"time_hours": 3.0, "parameter": "HR", "value": 450.0},         # 越界心率拦截
                {"time_hours": 48.0, "parameter": "HR", "value": 85.0},         # 超窗 [0,48h) 拦截
                {"time_hours": 5.0, "parameter": "Temp", "value": 37.0},        # 同时间戳冲突
                {"time_hours": 5.0, "parameter": "Temp", "value": 38.5},        # 同时间戳冲突
            ],
        })
        assert r_edge.status_code == 200, r_edge.text
        edge_j = r_edge.json()
        assert edge_j["static_clean"]["Age"] == 90.0 and edge_j["static_clean"]["age_topcoded"] is True
        assert edge_j["static_clean"]["Gender"] == 0
        assert edge_j["data_audit"]["effective_csr_observations"] == 1
        assert edge_j["data_audit"]["rejected_count"] == 5
        assert edge_j["data_audit"]["conflict_cells_count"] == 1

        # CSV 解析双格式校验
        csv_std = "time_hours,parameter,value\n0.5,HR,82\n1.0,Lactate,1.4\n"
        csv_p12 = "Time,Parameter,Value\n00:00,Age,64\n00:00,Gender,1\n00:00,Weight,78\n01:30,HR,88\n"
        p_std = client.post("/api/parse-csv", json={"csv_text": csv_std})
        p_p12 = client.post("/api/parse-csv", json={"csv_text": csv_p12})
        assert p_std.status_code == 200 and len(p_std.json()["events"]) == 2
        assert p_p12.status_code == 200 and p_p12.json()["static"]["AdmissionWeight"] == 78.0 and len(p_p12.json()["events"]) == 1

        # 稀疏压力测试与全空安全退化校验
        r_stress = client.post("/api/predict", json={
            **demos[1]["static"],
            "events": demos[1]["events"],
            "simulation": {"mask_resprate": True, "random_drop_rate": 0.5, "seed": 4701},
        })
        assert r_stress.status_code == 200
        assert r_stress.json()["data_audit"]["resprate_observed_hours"] == 0
        assert r_stress.json()["data_audit"]["effective_csr_observations"] < len(demos[1]["events"])

        r_empty = client.post("/api/predict", json={"Age": 65, "Gender": 1, "events": []})
        assert r_empty.status_code == 200 and r_empty.json()["data_audit"]["all_dynamic_missing"] is True

        # 连续 12 小时断流窗口校验（early/mid/late/random + 非法值 400 + 全空回退）
        high_demo = demos[1]
        for bo_key, exp_hours in [("early_0_12h", [0, 12]), ("mid_18_30h", [18, 30]), ("late_36_48h", [36, 48])]:
            r_bo = client.post("/api/predict", json={
                **high_demo["static"],
                "events": high_demo["events"],
                "simulation": {"blackout_window": bo_key, "seed": 521201},
            })
            assert r_bo.status_code == 200, r_bo.text
            bo_j = r_bo.json()
            assert bo_j["data_audit"]["blackout_hours"] == exp_hours
            assert bo_j["data_audit"]["blackout_removed_observations"] > 0
            for v_pts in bo_j["trajectories"].values():
                for pt in v_pts:
                    assert not (exp_hours[0] <= pt["t"] < exp_hours[1]), f"断流残留点: {bo_key} {pt}"

        r_bor = client.post("/api/predict", json={
            **high_demo["static"],
            "events": high_demo["events"],
            "simulation": {"blackout_window": "random_12h", "seed": 521201},
        })
        assert r_bor.status_code == 200, r_bor.text
        bor_h = r_bor.json()["data_audit"]["blackout_hours"]
        exp_rand_h0 = int(np.random.RandomState(521201).randint(0, 37))
        assert bor_h == [exp_rand_h0, exp_rand_h0 + 12], f"random_12h 窗口不一致: {bor_h}"
        for v_pts in r_bor.json()["trajectories"].values():
            for pt in v_pts:
                assert not (bor_h[0] <= pt["t"] < bor_h[1]), f"随机断流残留点: {bor_h} {pt}"

        r_bad_bo = client.post("/api/predict", json={
            **high_demo["static"],
            "events": high_demo["events"],
            "simulation": {"blackout_window": "invalid_window"},
        })
        assert r_bad_bo.status_code == 400, f"期望 400，实际 {r_bad_bo.status_code}"

        r_bo_empty = client.post("/api/predict", json={
            "Age": 65, "Gender": 1,
            "events": [{"time_hours": 3.0, "parameter": "HR", "value": 85.0}],
            "simulation": {"blackout_window": "early_0_12h"},
        })
        assert r_bo_empty.status_code == 200 and r_bo_empty.json()["data_audit"]["all_dynamic_missing"] is True

        report["checks"]["edge_rules_csv_stress_and_blackout"] = {"status": "PASSED"}

        # 3. 零外链、术语规范与隐私合规扫描
        for fp in (HERE / "static").rglob("*"):
            if fp.is_file() and fp.suffix in {".html", ".js", ".css"}:
                stxt = fp.read_text(encoding="utf-8")
                assert "http://" not in stxt and "https://" not in stxt, f"前端发现外链 URL: {fp}"

        disallowed_terms = [
            "external validation", "external evaluation", "mimic_external",
            "跨中心", "外部验证", "step 50", "step 51", "第 50 步", "第 51 步", "paper fig. 4",
        ]
        scan_blobs = [
            ("static/index.html", (HERE / "static" / "index.html").read_text(encoding="utf-8")),
            ("static/app.js", (HERE / "static" / "app.js").read_text(encoding="utf-8")),
            ("static/styles.css", (HERE / "static" / "styles.css").read_text(encoding="utf-8")),
            ("/api/metadata", json.dumps(r_meta.json(), ensure_ascii=False)),
            ("/api/demo-cases", json.dumps(r_demo.json(), ensure_ascii=False)),
            ("/api/predict(late_blackout)", json.dumps(client.post("/api/predict", json={
                **high_demo["static"],
                "events": high_demo["events"],
                "simulation": {"mask_resprate": True, "blackout_window": "late_36_48h", "random_drop_rate": 0.75, "seed": 4775},
            }).json(), ensure_ascii=False)),
        ]
        for label, blob in scan_blobs:
            low_blob = blob.lower()
            for term in disallowed_terms:
                assert term not in low_blob, f"术语规范检查未通过：{label} 含禁用词 '{term}'"

        forbidden_tokens = ["stay_id", "subject_id", "hadm_id", "MIMIC_全队列", "2012_内部测试"]
        for folder in [HERE / "frozen_artifacts", HERE / "static"]:
            for fp in folder.rglob("*"):
                if fp.is_file() and fp.suffix in {".json", ".html", ".js", ".css", ".md", ".txt"}:
                    txt = fp.read_text(encoding="utf-8", errors="ignore")
                    for tok in forbidden_tokens:
                        assert tok not in txt, f"隐私审查未通过：{fp} 包含敏感字段 {tok}"
        report["checks"]["zero_cdn_terminology_and_privacy_scan"] = {"status": "PASSED"}

        # 4. 核心端到端一致性质检：20 例真实 2012 内部测试患者整链 HTTP 推理 vs 第 50 步离线预测
        s40_static = pd.read_csv(
            ROOT / "40_两库静态最终输入_v1_20261019_205140_633742" / "2012_静态最终输入_v1.csv",
            na_values=[r"\N"],
        ).set_index("RecordID")
        s50_pred = pd.read_csv(
            ROOT / "第50步_独立校准锁定验证与SCI图表" / "50_最终验证与SCI图表结果_20261209_004931_765376" / "受限逐患者预测_严禁公开" / "2012_内部测试组_逐患者预测.csv"
        ).set_index("RecordID")
        g12 = np.load(ROOT / "44_动态输入重建_20261019_222217_328051" / "2012_动态32项_v2_待整体验收.npz", allow_pickle=False)
        g12_ids = pd.Index(g12["record_ids"])
        test_rids = s50_pred.index.to_numpy()
        test_pos = g12_ids.get_indexer(test_rids)
        has_conf = g12["conflict_mask"][test_pos].sum(axis=(1, 2)) > 0

        # 挑选包含有冲突患者 + 前序患者的 20 例真实内部测试病例
        conf_rids = test_rids[has_conf][:5].tolist()
        rest_rids = [int(r) for r in test_rids[:25] if int(r) not in set(conf_rids)][: (20 - len(conf_rids))]
        sample_rids = conf_rids + rest_rids
        assert len(sample_rids) == 20

        raw_2012_path = next(ROOT.glob("云端*/2012*/2012_纳入队列逐条记录与候选.csv.gz"))
        ev_map = {int(r): [] for r in sample_rids}
        rid_set = set(sample_rids)
        for ch in pd.read_csv(
            raw_2012_path,
            usecols=["RecordID", "minute", "parameter", "candidate32_keep", "candidate32_value"],
            na_values=[r"\N"],
            float_precision="round_trip",
            chunksize=250000,
        ):
            sub = ch[ch["RecordID"].isin(rid_set) & ch["candidate32_keep"].eq(1)]
            for row in sub.itertuples(index=False):
                ev_map[int(row.RecordID)].append({
                    "time_minutes": float(row.minute),
                    "parameter": str(row.parameter),
                    "value": float(row.candidate32_value),
                })

        model_col_pairs = [
            ("CfC_事件_真实时间", "CfC_事件_真实时间"),
            ("LightGBM", "LightGBM"),
            ("LSTM_事件", "LSTM_事件"),
            ("GRUD_事件", "GRUD_事件"),
            ("LR_104特征", "LR_104特征"),
        ]
        max_diffs = {f"{m}_raw": 0.0 for m, _ in model_col_pairs}
        max_diffs.update({f"{m}_cal": 0.0 for m, _ in model_col_pairs})

        for rid in sample_rids:
            st_row = s40_static.loc[rid]
            req_body = {
                "Age": None if pd.isna(st_row["Age"]) else float(st_row["Age"]),
                "Gender": None if pd.isna(st_row["Gender"]) else int(st_row["Gender"]),
                "Height": None if pd.isna(st_row["Height"]) else float(st_row["Height"]),
                "AdmissionWeight": None if pd.isna(st_row["AdmissionWeight"]) else float(st_row["AdmissionWeight"]),
                "events": ev_map[rid],
            }
            res = client.post("/api/predict", json=req_body)
            assert res.status_code == 200, f"RecordID={rid} 预测失败: {res.text}"
            by_m = {x["model"]: x for x in res.json()["all_models"]}
            off_row = s50_pred.loc[rid]
            for api_m, csv_m in model_col_pairs:
                d_raw = abs(float(by_m[api_m]["raw_prob"]) - float(off_row[f"{csv_m}_Raw"]))
                d_cal = abs(float(by_m[api_m]["calibrated_prob"]) - float(off_row[f"{csv_m}_Cal"]))
                max_diffs[f"{api_m}_raw"] = max(max_diffs[f"{api_m}_raw"], d_raw)
                max_diffs[f"{api_m}_cal"] = max(max_diffs[f"{api_m}_cal"], d_cal)

        # 硬性一致性阈值断言
        assert max_diffs["LightGBM_raw"] < 1e-12 and max_diffs["LightGBM_cal"] < 1e-12, max_diffs
        assert max_diffs["LR_104特征_raw"] < 1e-12 and max_diffs["LR_104特征_cal"] < 1e-12, max_diffs
        for nn_m in ["CfC_事件_真实时间", "LSTM_事件", "GRUD_事件"]:
            assert max_diffs[f"{nn_m}_raw"] < 1e-5 and max_diffs[f"{nn_m}_cal"] < 1e-5, max_diffs

        report["checks"]["end_to_end_20_test_parity"] = {
            "status": "PASSED",
            "n_test_patients": 20,
            "n_with_conflict_hours": len(conf_rids),
            "max_abs_diff": max_diffs,
        }

    out_path = HERE / "51_网页一致性验收报告.json"
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("第51步端到端网页一致性验收全部通过！")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
