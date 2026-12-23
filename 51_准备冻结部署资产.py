"""第 51 步资产准备脚本：从第 40/44/49/50 步冻结产物校验并复制零患者级数据的部署资产。"""
from datetime import datetime
import hashlib
import json
import shutil
from pathlib import Path
from typing import Dict

import pandas as pd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ARTIFACTS_DIR = HERE / "frozen_artifacts"


def sha256_file(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def main() -> None:
    s40 = ROOT / "40_两库静态最终输入_v1_20261019_205140_633742"
    s44 = ROOT / "44_动态输入重建_20261019_222217_328051"
    s49 = ROOT / "第49步_多模型开发与时间机制" / "49_多模型开发结果_20261208_041131_855307"
    s50 = ROOT / "第50步_独立校准锁定验证与SCI图表" / "50_最终验证与SCI图表结果_20261209_004931_765376"

    s40_hashes = json.loads((s40 / "输出文件SHA256.json").read_text(encoding="utf-8-sig"))
    s44_hashes = json.loads((s44 / "输出文件SHA256.json").read_text(encoding="utf-8-sig"))
    s49_hashes = json.loads((s49 / "输出SHA256.json").read_text(encoding="utf-8"))
    s50_hashes = json.loads((s50 / "输出SHA256.json").read_text(encoding="utf-8"))

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    manifest_entries: Dict[str, dict] = {}

    def copy_verified(src: Path, dst_name: str, expected_sha: str) -> None:
        if not src.is_file():
            raise FileNotFoundError(f"缺少上游资产: {src}")
        actual_src_sha = sha256_file(src)
        if actual_src_sha.lower() != expected_sha.lower():
            raise ValueError(f"上游 SHA-256 校验失败: {src} ({actual_src_sha} != {expected_sha})")
        dst = ARTIFACTS_DIR / dst_name
        shutil.copy2(src, dst)
        actual_dst_sha = sha256_file(dst)
        if actual_dst_sha != actual_src_sha:
            raise ValueError(f"复制后 SHA-256 不一致: {dst}")
        manifest_entries[dst_name] = {
            "sha256": actual_dst_sha,
            "size_bytes": dst.stat().st_size,
            "source_relative": src.relative_to(ROOT).as_posix(),
            "source_sha256": actual_src_sha,
        }

    # 1. 复制第49步5个主分析 seed4701 冻结模型
    model_files = [
        "主分析_CfC_事件_真实时间_seed4701.pt",
        "主分析_LSTM_事件_seed4701.pt",
        "主分析_GRUD_事件_seed4701.pt",
        "主分析_LightGBM_seed4701.lgb.txt",
        "主分析_LR_104特征_seed4701.json",
    ]
    for fn in model_files:
        copy_verified(s49 / "冻结模型" / fn, fn, s49_hashes[f"冻结模型/{fn}"])

    # 2. 复制第40步静态规则与第44步动态规则
    copy_verified(s40 / "40_静态清洗规则_v1.json", "静态清洗规则_v1.json", s40_hashes["40_静态清洗规则_v1.json"])
    copy_verified(s44 / "统一动态数值规则_v2_待整体验收.json", "统一动态数值规则_v2.json", s44_hashes["统一动态数值规则_v2_待整体验收.json"])

    # 3. 提取第50步源域 Platt 校准器（仅主分析 seed4701 的 5 个核心模型）
    cal_rel = "受限逐患者预测_严禁公开/源域逻辑校准器参数.json"
    cal_src = s50 / cal_rel
    if sha256_file(cal_src).lower() != s50_hashes[cal_rel].lower():
        raise ValueError("第50步源域逻辑校准器参数.json SHA-256 校验失败")
    cal_all = json.loads(cal_src.read_text(encoding="utf-8"))
    target_cal_keys = [
        "主分析_CfC_事件_真实时间_seed4701",
        "主分析_LightGBM_seed4701",
        "主分析_LSTM_事件_seed4701",
        "主分析_GRUD_事件_seed4701",
        "主分析_LR_104特征_seed4701",
    ]
    cal_subset = {k: cal_all[k] for k in target_cal_keys}
    cal_dst = ARTIFACTS_DIR / "源域逻辑校准器参数_主分析4701.json"
    cal_dst.write_text(json.dumps(cal_subset, ensure_ascii=False, indent=2), encoding="utf-8")
    manifest_entries[cal_dst.name] = {
        "sha256": sha256_file(cal_dst),
        "size_bytes": cal_dst.stat().st_size,
        "source_relative": cal_src.relative_to(ROOT).as_posix(),
        "source_sha256": s50_hashes[cal_rel],
    }

    # 4. 提取第50步公开聚合验证基准摘要（无患者级行）
    pub_dir = s50 / "公开论文图表与汇总表"
    t2_rel = "公开论文图表与汇总表/表2_核心模型区分度与校准重抽样置信区间.csv"
    t3_rel = "公开论文图表与汇总表/表3_受控观测缺失与通道移除稳健性表.csv"
    t6_rel = "公开论文图表与汇总表/表6_模型复杂度与单病例CPU推理延迟表.csv"
    for r_key in [t2_rel, t3_rel, t6_rel]:
        if sha256_file(s50 / r_key).lower() != s50_hashes[r_key].lower():
            raise ValueError(f"第50步聚合表 SHA-256 校验失败: {r_key}")

    t2_df = pd.read_csv(pub_dir / "表2_核心模型区分度与校准重抽样置信区间.csv")
    t3_df = pd.read_csv(pub_dir / "表3_受控观测缺失与通道移除稳健性表.csv")
    t6_df = pd.read_csv(pub_dir / "表6_模型复杂度与单病例CPU推理延迟表.csv")

    benchmark_payload = {
        "source": "Step 50 Locked Evaluation (2012 Test n=798 & MIMIC-IV n=24,350, zero patient rows)",
        "table2_discrimination_calibration": t2_df.to_dict(orient="records"),
        "table3_missingness_robustness": t3_df[t3_df["cohort"] == "MIMIC_External"].to_dict(orient="records"),
        "table6_complexity_latency": t6_df.to_dict(orient="records"),
    }
    bm_dst = ARTIFACTS_DIR / "验证基准摘要_Step50.json"
    bm_dst.write_text(json.dumps(benchmark_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    manifest_entries[bm_dst.name] = {
        "sha256": sha256_file(bm_dst),
        "size_bytes": bm_dst.stat().st_size,
        "source_relative": "50_最终验证与SCI图表结果_20261209_004931_765376/公开论文图表与汇总表/{表2,表3,表6}",
        "source_sha256": {r_key: s50_hashes[r_key] for r_key in [t2_rel, t3_rel, t6_rel]},
    }

    manifest = {
        "version": "step51_frozen_deployment_v1",
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "privacy_guarantee": "Zero patient-level records from PhysioNet 2012 or MIMIC-IV bundled.",
        "artifacts": manifest_entries,
    }
    manifest_path = ARTIFACTS_DIR / "artifact_manifest_sha256.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"第51步冻结部署资产准备完毕，共校验并写入 {len(manifest_entries)} 项资产。")
    for k, v in manifest_entries.items():
        print(f"  - {k}: sha256={v['sha256'][:16]}... ({v['size_bytes']} bytes)")


if __name__ == "__main__":
    main()
