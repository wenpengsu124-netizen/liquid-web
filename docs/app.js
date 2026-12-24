(() => {
  "use strict";

  const engine = new window.LiquidEngine(window.LIQ_BUNDLE);

  const I18N = {
    en: {
      appTitle: "48-Hour ICU In-Hospital Mortality Risk Calculator",
      appSubtitle: "Frozen Models Trained on PhysioNet Challenge 2012 (Set A) · Locked Cross-Database Evaluation on MIMIC-IV v2.0 (n = 24,350, Same Medical Centre)",
      btnProvenance: "SHA-256 & Calibration Audit",
      disclaimerText: "Research Demonstration Only — Not a Certified Medical Device. Restricted to adult ICU patients (>= 18 yr) alive & in-ICU at 48 hours post-admission. Does not support real-time prediction prior to 48 hours.",
      demoTitle: "1. Synthetic Clinical Archetypes (Zero Real Patient Data)",
      syntheticTag: "Synthetic Only",
      demoDesc: "One-click synthetic prototypes illustrating low-risk recovery, high-risk septic shock, and sparse monitoring without RespRate.",
      staticTitle: "2. Static Baseline Characteristics",
      staticRuleTag: "Age >= 18 (90+ cap)",
      lblAge: "Age (yr)",
      lblGender: "Sex",
      optMissing: "Missing",
      optFemale: "0 — Female",
      optMale: "1 — Male",
      lblHeight: "Height (cm)",
      lblWeight: "Admission Weight (kg)",
      staticWeightNote: "Methodological note: PhysioNet 2012 uses t = 0 h admission weight, whereas MIMIC-IV allows [-6 h, +48 h) prior to landmark (sensitivity |ΔAUROC| <= 0.001827). Leave blank if unavailable.",
      dynTitle: "3. Dynamic Observations [0, 48 h)",
      tabTable: "Event Table",
      tabCsv: "CSV Import",
      lblTimeHours: "Time (h, [0, 48))",
      lblVariable: "Variable (32 harmonized)",
      lblValue: "Value",
      btnAddRow: "+ Add Row",
      btnSortTime: "Sort by Time",
      btnClearRows: "Clear Events",
      colTime: "Time (h)",
      colParam: "Variable",
      colVal: "Value",
      colUnit: "Unit",
      colAct: "Action",
      csvHelp: "Paste CSV or select a local file supporting time_hours,parameter,value or PhysioNet Time,Parameter,Value (HH:MM).",
      btnParseCsv: "Parse CSV -> Form",
      stressTitle: "4. Missingness & 12-h Blackout Stress Test (Paper Fig. 3 & Supp. Fig. 4)",
      stressTag: "Synchronised Perturbation",
      chkMaskRR: "Mask entire RespRate channel (simulates 27.56% vs 99.72% shift)",
      lblBlackout: "Contiguous 12-hour clinical feed blackout",
      boNone: "None (Full 0–48 h feed)",
      boEarly: "Early (0–12 h)",
      boMid: "Mid (18–30 h)",
      boLate: "Late (36–48 h — highest impact)",
      boRandom: "Random 12 h (uses seed below)",
      lblDropRate: "Random dynamic observation dropout",
      lblSimSeed: "Perturbation seed",
      simSeedNote: "Paper primary draws: 4725 (25%), 4750 (50%), 4775 (75%); random 12-h blackout seed: 521201.",
      drop0: "0% (Full input)",
      btnPredict: "Run 48-Hour Risk Prediction (All 5 Frozen Models)",
      btnReset: "Reset",
      auditTitle: "Input Data Quality & Harmonisation Audit",
      mReceived: "Received",
      mEffective: "Effective CSR Obs",
      mVars: "Vars Covered",
      mMissing: "Grid Sparsity",
      mRejected: "Rejected / Conflicts",
      viewRejected: "Inspect rejected / conflicted records",
      colReason: "Audit Reason",
      cfcKicker: "Continuous-Time Neural ODE/CfC",
      lgbKicker: "Top Transfer Discrimination Baseline",
      lblCalProb: "Source-Calibrated Risk",
      lblRawProb: "Uncalibrated Prob",
      lblLatency: "CPU Latency",
      compareTitle: "All 5 Frozen Models & Locked Cross-Database Benchmarks",
      compareTag: "Seed 4701 · 2012 Platt Calibrator",
      colModel: "Model",
      colCalRisk: "Calibrated Risk",
      colRawRisk: "Raw Risk",
      colLatency: "CPU (ms)",
      colParams: "Params",
      colTestAuc: "2012 Test AUROC",
      colMimicAuc: "MIMIC-IV AUROC (n=24,350)",
      colMimicBrier: "MIMIC Cal. Brier",
      guideTitle: "Empirical Model-Selection & Calibration Guide (Paper Table 5)",
      guideTag: "MIMIC-IV v2.0 · 10-Seed & Blackout Summary",
      guideDesc: "Reflects locked single-centre cross-database evaluation from PhysioNet 2012 Set A to MIMIC-IV v2.0 at hour 48 rather than prospective clinical utility. Active stress regimes highlight below.",
      colScenario: "Clinical Regime / Priority",
      colLeader: "Observed Leader",
      colEvidence: "Locked MIMIC-IV Evidence",
      colCalCaveat: "Local Calibration & Key Caveat",
      trajTitle: "0–48 h Irregular Physiological Trajectory Explorer",
      lblInspectVar: "Variable:",
      provModalTitle: "Frozen Model Provenance & Calibration Audit",
    },
    zh: {
      appTitle: "ICU 48小时院内死亡风险计算器（多模型锁定验证原型）",
      appSubtitle: "基于 PhysioNet Challenge 2012 A 组开发与校准 · 同院跨时期/跨系统 MIMIC-IV v2.0（n = 24,350）锁定迁移验证",
      btnProvenance: "模型指纹与校准参数溯源",
      disclaimerText: "仅供 SCI 科研与审稿演示，非临床医疗器械。严格限定入 ICU 第48小时仍存活在院的成人患者（>= 18岁），不支持第48小时前逐小时实时预警。",
      demoTitle: "1. 纯合成临床原型病例（严禁且不含任何真实患者数据）",
      syntheticTag: "纯合成原型",
      demoDesc: "点击一键填充低风险术后、高风险脓毒症休克或缺失 RespRate 的高稀疏监测原型病例。",
      staticTitle: "2. 静态基线特征",
      staticRuleTag: "成人 >= 18岁（>90封顶）",
      lblAge: "年龄（岁）",
      lblGender: "性别",
      optMissing: "缺失",
      optFemale: "0 — 女性",
      optMale: "1 — 男性",
      lblHeight: "身高（cm）",
      lblWeight: "入科体重（kg）",
      staticWeightNote: "方法学口径提示：2012 采用入科 t = 0 h 体重，MIMIC-IV 允许 [-6 h, +48 h) 取值（边界敏感性 |ΔAUROC| <= 0.001827）；若无实测请留空。",
      dynTitle: "3. 0–48 小时动态生理观测事件 [0, 48 h)",
      tabTable: "交互表格录入",
      tabCsv: "CSV 批量导入",
      lblTimeHours: "时刻（h, [0,48)）",
      lblVariable: "生理变量（32项统一标准）",
      lblValue: "数值",
      btnAddRow: "+ 添加记录",
      btnSortTime: "按时间排序",
      btnClearRows: "清空记录",
      colTime: "时刻 (h)",
      colParam: "变量名",
      colVal: "数值",
      colUnit: "统一单位",
      colAct: "操作",
      csvHelp: "支持粘贴或上传本地 CSV：time_hours,parameter,value 或 PhysioNet 原生 Time,Parameter,Value (HH:MM)。",
      btnParseCsv: "解析 CSV 并回填表单",
      stressTitle: "4. 监测缺失与 12 小时断流压力测试（对应论文 Fig. 3 与 Supp. Fig. 4）",
      stressTag: "CSR 与网格同步扰动",
      chkMaskRR: "完全屏蔽 RespRate 通道（模拟 27.56% vs 99.72% 记录偏移）",
      lblBlackout: "连续 12 小时临床数据断流窗口",
      boNone: "无断流（完整 0–48 h 数据）",
      boEarly: "早期断流（0–12 h）",
      boMid: "中期断流（18–30 h）",
      boLate: "末段断流（36–48 h — 影响最大）",
      boRandom: "随机 12 h 断流（使用下方种子）",
      lblDropRate: "随机丢弃动态观测单元比例",
      lblSimSeed: "扰动随机种子",
      simSeedNote: "论文主抽样种子：4725（25%）、4750（50%）、4775（75%）；随机 12h 断流种子：521201。",
      drop0: "0%（完整输入）",
      btnPredict: "运行第 48 小时风险预测（全部 5 个冻结模型）",
      btnReset: "重置",
      auditTitle: "输入清洗与合规审计结果",
      mReceived: "接收记录数",
      mEffective: "有效事件观测",
      mVars: "覆盖变量",
      mMissing: "小时网格缺失率",
      mRejected: "拒绝 / 冲突",
      viewRejected: "展开查看被拒绝或同时间戳冲突记录",
      colReason: "审计原因",
      cfcKicker: "闭式连续时间液态神经网络",
      lgbKicker: "跨库区分度最高对照组",
      lblCalProb: "源域校准死亡概率",
      lblRawProb: "未校准原始概率",
      lblLatency: "单病例 CPU 耗时",
      compareTitle: "全部 5 个冻结模型实时预测与同院跨数据库锁定验证基准",
      compareTag: "种子 4701 · 2012 独立校准组锁定",
      colModel: "模型",
      colCalRisk: "校准后风险",
      colRawRisk: "原始风险",
      colLatency: "耗时 (ms)",
      colParams: "参数量",
      colTestAuc: "2012 内部测试 AUROC",
      colMimicAuc: "MIMIC-IV AUROC (n=24,350)",
      colMimicBrier: "MIMIC 校准 Brier",
      guideTitle: "场景化模型选型与本地校准实证指南（对应论文 Table 5）",
      guideTag: "MIMIC-IV v2.0 · 10种子与断流汇总",
      guideDesc: "仅反映同一医疗中心（BIDMC）PhysioNet 2012 Set A 至 MIMIC-IV v2.0 第 48 小时地标的锁定验证结论，不代表前瞻性临床效用；当前激活的压力测试场景会高亮显示。",
      colScenario: "临床场景 / 优化目标",
      colLeader: "实证领先模型",
      colEvidence: "MIMIC-IV 锁定实测证据",
      colCalCaveat: "本地校准要求与核心边界",
      trajTitle: "0–48 小时不规则生理时间序列轨迹图",
      lblInspectVar: "选择查看变量：",
      provModalTitle: "冻结模型 SHA-256 指纹与源域校准参数溯源",
    },
  };

  const SCENARIO_GUIDE = [
    {
      id: "routine",
      en: [
        "Routine triage / ranking under complete monitoring",
        "LightGBM (48-h summaries)",
        "Highest AUROC (0.8297), AP (0.4050), lowest source-cal. Brier (0.0866) & preloaded latency (0.62 ms)",
        "Intercept-only local update suffices (0.0872 → 0.0861; raw slope 1.022)",
      ],
      zh: [
        "常规完整监测下的患者风险排序 / 分诊",
        "LightGBM（48h 汇总树）",
        "AUROC 0.8297、AP 0.4050、源域校准 Brier 0.0866 及预加载耗时 0.62 ms 均最优",
        "原始斜率接近 1（1.022），仅更新截距即可改善 Brier（0.0872 → 0.0861）",
      ],
    },
    {
      id: "dense_seq",
      en: [
        "Dense charting when a neural sequence model is desired",
        "LSTM (48-h hourly grid)",
        "Beat event-level LSTM (0.8172 vs 0.8100, +0.0072) and event-level CfC (0.7972)",
        "Needs intercept + slope updating; aggregates away sub-hour intervals",
      ],
      zh: [
        "高频密集记录且需采用神经序列模型",
        "LSTM（48h 小时网格）",
        "优于事件级 LSTM（0.8172 vs 0.8100，+0.0072）与事件级 CfC（0.7972）",
        "需联合更新截距与斜率；小时聚合会舍弃亚小时间隔信息",
      ],
    },
    {
      id: "drop75",
      en: [
        "Extreme 75% random loss prioritising Brier accuracy",
        "CfC (primary 5); 48-h grid LSTM (overall)",
        "10 seeds: CfC smallest |ΔAUROC| (8/10, −0.0318), lowest primary Brier (0.0928, 10/10); AP tied LSTM 5–5 (0.3384 vs 0.3375); grid LSTM Brier 0.0925",
        "LightGBM leads residual AUROC (10/10, 0.7844 vs 0.7653 CfC). CfC raw slope 0.608: intercept-only worsens Brier (0.0916 → 0.0932); joint update (b=0.6870) lowers to 0.0885",
      ],
      zh: [
        "75% 极端随机删测下优先考虑 Brier 概率精度",
        "CfC（5 个主模型）；48h 网格 LSTM（全变体）",
        "10 种子：CfC |ΔAUROC| 最小（8/10，−0.0318）、主模型 Brier 最低（0.0928，10/10）；AP 与 LSTM 5–5 平局（0.3384 vs 0.3375）；网格 LSTM Brier 0.0925",
        "残余 AUROC 仍由 LightGBM 领先（10/10，0.7844 vs 0.7653）。CfC 原始斜率 0.608，仅调截距恶化 Brier（0.0916 → 0.0932），须联合收缩（b=0.6870 → 0.0885）",
      ],
    },
    {
      id: "blackout_late",
      en: [
        "Contiguous late 12-h feed blackout (36–48 h)",
        "LightGBM (AUROC); event LSTM (ΔAUROC & Brier)",
        "LightGBM AUROC 0.8156 (−0.0141); event LSTM ΔAUROC −0.0102 & Brier 0.0894 vs CfC −0.0125 & Brier 0.0907",
        "Late silence hurt every model most despite removing fewer obs (21.23% vs 30.51% in 0–12 h)",
      ],
      zh: [
        "连续末段 12 小时数据断流（36–48 h）",
        "LightGBM（AUROC）；事件 LSTM（降幅与 Brier）",
        "LightGBM AUROC 0.8156（−0.0141）；事件 LSTM ΔAUROC −0.0102、Brier 0.0894（优于 CfC −0.0125、0.0907）",
        "尽管 36–48 h 删测最少（21.23% vs 0–12 h 30.51%），却对所有模型打击最大",
      ],
    },
    {
      id: "mask_rr",
      en: [
        "Single-channel RespRate workflow surge (27.56% → 99.72%)",
        "CfC (or hourly-grid LSTM)",
        "Masking RespRate raised CfC (+0.0042 to 0.8014) and preserved LSTM (+0.0006); LightGBM −0.0066",
        "LightGBM still held higher absolute AUROC without RespRate (0.8231 vs 0.8014)",
      ],
      zh: [
        "单通道 RespRate 开单频率骤变（27.56% → 99.72%）",
        "CfC（或 48h 网格 LSTM）",
        "屏蔽 RespRate 后 CfC 上升 +0.0042（至 0.8014）、LSTM +0.0006；LightGBM −0.0066",
        "即使移除 RespRate，LightGBM 绝对 AUROC 仍更高（0.8231 vs 0.8014）",
      ],
    },
    {
      id: "linear_lr",
      en: [
        "Interpretable linear benchmark (LR, 104 features)",
        "Logistic regression (LR)",
        "0.7811 AUROC; drops −0.0684 (−0.0714 10-seed) at 75% loss; explicit count-only AUROC 0.7291",
        "Needs large local intercept shift (+0.8244); brittle when missingness shifts",
      ],
      zh: [
        "高可解释线性基线对照（LR，104 特征）",
        "逻辑回归（LR）",
        "AUROC 0.7811；75% 删测下跌 −0.0684（10 种子 −0.0714）；仅凭计数特征 AUROC 达 0.7291",
        "本地需大幅平移截距（+0.8244）；缺失机制变化时最脆弱",
      ],
    },
  ];

  const state = {
    lang: "en",
    metadata: null,
    rulesByName: {},
    demoCases: [],
    events: [],
    lastResult: null,
    selectedTrajVar: null,
  };

  const el = (id) => document.getElementById(id);

  function setLang(lang) {
    state.lang = lang;
    el("langEn").classList.toggle("active", lang === "en");
    el("langZh").classList.toggle("active", lang === "zh");
    const dict = I18N[lang];
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const k = node.getAttribute("data-i18n");
      if (dict[k]) node.textContent = dict[k];
    });
    renderDemoButtons();
    renderRuleHint();
    renderEventTable();
    renderScenarioGuide();
    updateIntegrityBadge();
    if (state.lastResult) renderPrediction(state.lastResult);
  }

  function updateIntegrityBadge() {
    const meta = state.metadata || {};
    const integ = meta.integrity || {};
    let txt;
    if (meta.artifacts_sha256_verified) {
      txt = state.lang === "zh" ? "SHA-256 已核验 · Seed 4701" : "SHA-256 Verified · Seed 4701";
    } else {
      const ratio = `${integ.n_matched}/${integ.n_assets}`;
      txt = state.lang === "zh"
        ? `离线权重包 · ${ratio} 上游指纹一致 · Seed 4701`
        : `Offline Bundle · ${ratio} upstream fingerprints match · Seed 4701`;
    }
    el("healthBadge").textContent = txt;
  }

  async function init() {
    el("langEn").addEventListener("click", () => setLang("en"));
    el("langZh").addEventListener("click", () => setLang("zh"));

    el("tabTableBtn").addEventListener("click", () => switchTab("table"));
    el("tabCsvBtn").addEventListener("click", () => switchTab("csv"));
    el("addParam").addEventListener("change", renderRuleHint);
    el("btnAddEvent").addEventListener("click", onAddEvent);
    el("btnSortEvents").addEventListener("click", () => {
      state.events.sort((a, b) => a.time_hours - b.time_hours);
      renderEventTable();
    });
    el("btnClearEvents").addEventListener("click", () => {
      state.events = [];
      renderEventTable();
    });
    el("csvFileInput").addEventListener("change", onCsvFileChosen);
    el("btnParseCsv").addEventListener("click", onParseCsv);
    el("btnPredict").addEventListener("click", onPredict);
    el("btnResetAll").addEventListener("click", onReset);
    el("chkMaskRespRate").addEventListener("change", renderScenarioGuide);
    el("selBlackout").addEventListener("change", renderScenarioGuide);
    el("selDropRate").addEventListener("change", renderScenarioGuide);
    el("trajVarSelect").addEventListener("change", () => {
      state.selectedTrajVar = el("trajVarSelect").value;
      if (state.lastResult) renderTrajectoryPlot(state.lastResult.trajectories, state.lastResult.data_audit);
    });

    el("btnProvenance").addEventListener("click", openProvenance);
    el("btnCloseProv").addEventListener("click", () => el("provModal").classList.add("hidden"));
    el("provBackdrop").addEventListener("click", () => el("provModal").classList.add("hidden"));

    state.metadata = engine.metadata();
    state.demoCases = engine.demoCases().cases || [];
    updateIntegrityBadge();

    const addParamSel = el("addParam");
    addParamSel.innerHTML = "";
    state.metadata.feature_rules.forEach((r) => {
      state.rulesByName[r.feature_name] = r;
      const opt = document.createElement("option");
      opt.value = r.feature_name;
      opt.textContent = `${r.feature_name} (${r.cn_name}) [${r.unit}]`;
      addParamSel.appendChild(opt);
    });
    addParamSel.value = "HR";
    renderRuleHint();
    renderDemoButtons();
    renderScenarioGuide();

    // 默认加载第 1 个合成原型病例并立即跑一次预测
    if (state.demoCases.length > 0) {
      loadDemoCase(state.demoCases[0]);
      await onPredict();
    }
  }

  function switchTab(tab) {
    const isTable = tab === "table";
    el("tabTableBtn").classList.toggle("active", isTable);
    el("tabCsvBtn").classList.toggle("active", !isTable);
    el("tabTablePane").classList.toggle("hidden", !isTable);
    el("tabCsvPane").classList.toggle("hidden", isTable);
  }

  function renderRuleHint() {
    const param = el("addParam").value;
    const r = state.rulesByName[param];
    if (!r) return;
    const loStr = r.lower_bound === null ? "-inf" : `${r.lower_inclusive ? ">=" : ">"} ${r.lower_bound}`;
    const hiStr = r.upper_bound === null ? "+inf" : `${r.upper_inclusive ? "<=" : "<"} ${r.upper_bound}`;
    const intStr = r.integer_required ? (state.lang === "zh" ? " · 仅整数" : " · Integer only") : "";
    const wNote = param === "Weight" ? (state.lang === "zh" ? " · 注：t=0 动态体重归入静态体重" : " · Note: t=0 weight belongs to Static AdmissionWeight") : "";
    el("ruleHintBar").textContent = `${param} (${r.cn_name}) | Unit: ${r.unit} | Valid: (${loStr}, ${hiStr})${intStr}${wNote}`;
  }

  function renderDemoButtons() {
    const wrap = el("demoButtons");
    wrap.innerHTML = "";
    state.demoCases.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "demo-btn";
      const title = state.lang === "zh" ? c.title_zh : c.title_en;
      const summary = state.lang === "zh" ? c.summary_zh : c.summary_en;
      btn.innerHTML = `<strong>${escapeHtml(title)}</strong><span>${escapeHtml(summary)}</span>`;
      btn.addEventListener("click", async () => {
        loadDemoCase(c);
        await onPredict();
      });
      wrap.appendChild(btn);
    });
  }

  function loadDemoCase(c) {
    const st = c.static || {};
    el("inputAge").value = st.Age != null ? st.Age : "";
    el("inputGender").value = st.Gender != null ? String(st.Gender) : "";
    el("inputHeight").value = st.Height != null ? st.Height : "";
    el("inputWeight").value = st.AdmissionWeight != null ? st.AdmissionWeight : "";
    el("chkMaskRespRate").checked = false;
    el("selBlackout").value = "none";
    el("selDropRate").value = "0";
    el("inputSimSeed").value = "4701";
    renderScenarioGuide();
    state.events = (c.events || []).map((ev) => ({
      time_hours: Number(ev.time_hours),
      parameter: ev.parameter,
      value: Number(ev.value),
    }));
    renderEventTable();
  }

  function onAddEvent() {
    const t = parseFloat(el("addTime").value);
    const param = el("addParam").value;
    const v = parseFloat(el("addValue").value);
    if (!Number.isFinite(t) || !Number.isFinite(v)) {
      showError(state.lang === "zh" ? "请输入有效的时间与数值。" : "Please enter finite time and numeric value.");
      return;
    }
    hideError();
    state.events.push({ time_hours: t, parameter: param, value: v });
    renderEventTable();
  }

  function renderEventTable() {
    const body = el("eventTableBody");
    body.innerHTML = "";
    el("eventCountText").textContent =
      state.lang === "zh" ? `当前缓冲区共 ${state.events.length} 条观测` : `${state.events.length} events in buffer`;

    state.events.forEach((ev, idx) => {
      const rule = state.rulesByName[ev.parameter];
      const unit = rule ? rule.unit : "-";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${ev.time_hours.toFixed(2)}</td>
        <td><strong>${escapeHtml(ev.parameter)}</strong></td>
        <td>${ev.value}</td>
        <td>${escapeHtml(unit)}</td>
        <td><button type="button" class="btn-del" title="Remove">×</button></td>
      `;
      tr.querySelector("button").addEventListener("click", () => {
        state.events.splice(idx, 1);
        renderEventTable();
      });
      body.appendChild(tr);
    });
  }

  function onCsvFileChosen(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      el("csvTextArea").value = String(reader.result || "");
    };
    reader.readAsText(file);
  }

  async function onParseCsv() {
    hideError();
    try {
      const data = engine.parseCsv(el("csvTextArea").value);
      const st = data.static || {};
      if (st.Age != null) el("inputAge").value = st.Age;
      if (st.Gender != null) el("inputGender").value = String(st.Gender);
      if (st.Height != null) el("inputHeight").value = st.Height;
      if (st.AdmissionWeight != null) el("inputWeight").value = st.AdmissionWeight;
      state.events = (data.events || []).map((ev) => {
        let th = ev.time_hours;
        if (th == null && ev.time_minutes != null) th = ev.time_minutes / 60.0;
        else if (th == null && ev.time_seconds != null) th = ev.time_seconds / 3600.0;
        else if (th == null && ev.time_hhmm != null) {
          const parts = String(ev.time_hhmm).split(":");
          th = Number(parts[0]) + Number(parts[1]) / 60.0;
        }
        return { time_hours: Number(th), parameter: ev.parameter, value: Number(ev.value) };
      });
      switchTab("table");
      renderEventTable();
    } catch (err) {
      showError(err.message);
    }
  }

  function onReset() {
    el("inputAge").value = "";
    el("inputGender").value = "";
    el("inputHeight").value = "";
    el("inputWeight").value = "";
    el("chkMaskRespRate").checked = false;
    el("selBlackout").value = "none";
    el("selDropRate").value = "0";
    el("inputSimSeed").value = "4701";
    state.events = [];
    renderEventTable();
    renderScenarioGuide();
    hideError();
  }

  async function onPredict() {
    hideError();
    const parseOptNum = (val) => (val === "" || val == null ? null : Number(val));
    const seedParsed = parseInt(el("inputSimSeed").value, 10);
    const simSeed = Number.isFinite(seedParsed) && seedParsed >= 0 ? seedParsed : 4701;
    const payload = {
      Age: parseOptNum(el("inputAge").value),
      Gender: el("inputGender").value === "" ? null : el("inputGender").value,
      Height: parseOptNum(el("inputHeight").value),
      AdmissionWeight: parseOptNum(el("inputWeight").value),
      events: state.events.map((ev) => ({
        time_hours: ev.time_hours,
        parameter: ev.parameter,
        value: ev.value,
      })),
      simulation: {
        mask_resprate: el("chkMaskRespRate").checked,
        blackout_window: el("selBlackout").value || "none",
        random_drop_rate: Number(el("selDropRate").value || 0),
        seed: simSeed,
      },
    };

    el("btnPredict").disabled = true;
    await new Promise((r) => setTimeout(r, 0));
    try {
      const data = engine.predict(payload);
      state.lastResult = data;
      renderPrediction(data);
    } catch (err) {
      showError(err.message || String(err));
    } finally {
      el("btnPredict").disabled = false;
    }
  }

  function renderPrediction(data) {
    const audit = data.data_audit;
    el("mRec").textContent = String(audit.received_events);
    el("mEff").textContent = String(audit.effective_csr_observations);
    el("mVar").textContent = `${audit.observed_variables_count} / 32`;
    el("mSparsity").textContent = `${audit.grid_missing_rate_pct.toFixed(1)}%`;
    el("mRej").textContent = `${audit.rejected_count} / ${audit.conflict_cells_count}`;
    el("auditStatusTag").textContent =
      audit.all_dynamic_missing
        ? (state.lang === "zh" ? "无动态观测" : "No Dynamic Obs")
        : (state.lang === "zh" ? "已清洗对齐" : "Harmonized");

    const wList = el("warningsList");
    wList.innerHTML = "";
    (data.warnings || []).forEach((w) => {
      const div = document.createElement("div");
      div.className = `warn-item warn-${w.level || "info"}`;
      div.textContent = state.lang === "zh" ? w.zh : w.en;
      wList.appendChild(div);
    });

    const rejBox = el("rejectedDetails");
    const rejBody = el("rejectedBody");
    rejBody.innerHTML = "";
    if (audit.rejected_records && audit.rejected_records.length > 0) {
      rejBox.classList.remove("hidden");
      audit.rejected_records.forEach((r) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td>${escapeHtml(String(r.time))}</td><td>${escapeHtml(String(r.parameter))}</td><td>${escapeHtml(String(r.raw_value))}</td><td>${escapeHtml(String(r.reason))}</td>`;
        rejBody.appendChild(tr);
      });
    } else {
      rejBox.classList.add("hidden");
    }

    // Hero cards: CfC & LightGBM
    renderHeroModel("cfc", data.primary_cfc, "#B64342");
    renderHeroModel("lgb", data.comparator_lgbm, "#0F4D92");

    // 5-Model comparison table joined with locked cross-database benchmarks
    const bmMap = buildBenchmarkLookup();
    const tbody = el("modelsTableBody");
    tbody.innerHTML = "";
    (data.all_models || []).forEach((m) => {
      const bm = bmMap[m.model] || {};
      const tr = document.createElement("tr");
      if (m.model === "CfC_事件_真实时间") tr.className = "row-highlight";
      tr.innerHTML = `
        <td><strong>${escapeHtml(displayModelName(m.model))}</strong></td>
        <td><strong>${(m.calibrated_prob * 100).toFixed(2)}%</strong></td>
        <td>${(m.raw_prob * 100).toFixed(2)}%</td>
        <td>${m.inference_ms.toFixed(2)}</td>
        <td>${m.n_params.toLocaleString()}</td>
        <td>${bm.test2012_auroc ? bm.test2012_auroc.toFixed(4) : "-"}</td>
        <td>${bm.mimic_auroc ? `${bm.mimic_auroc.toFixed(4)} [${bm.mimic_lo.toFixed(3)}, ${bm.mimic_hi.toFixed(3)}]` : "-"}</td>
        <td>${bm.mimic_brier ? bm.mimic_brier.toFixed(4) : "-"}</td>
      `;
      tbody.appendChild(tr);
    });

    // Scenario guide & Trajectory explorer
    renderScenarioGuide();
    renderTrajectorySelector(data.trajectories || {});
    renderTrajectoryPlot(data.trajectories || {}, audit);
  }

  function renderScenarioGuide() {
    const tbody = el("scenarioGuideBody");
    if (!tbody) return;
    const maskRR = el("chkMaskRespRate") ? el("chkMaskRespRate").checked : false;
    const bo = el("selBlackout") ? el("selBlackout").value : "none";
    const drop = el("selDropRate") ? Number(el("selDropRate").value || 0) : 0;
    const activeIds = new Set();
    if (!maskRR && bo === "none" && drop === 0) activeIds.add("routine");
    if (maskRR) activeIds.add("mask_rr");
    if (bo === "late_36_48h" || (bo === "random_12h" && state.lastResult && state.lastResult.data_audit && state.lastResult.data_audit.blackout_hours && state.lastResult.data_audit.blackout_hours[1] === 48)) {
      activeIds.add("blackout_late");
    }
    if (drop >= 0.75) activeIds.add("drop75");

    tbody.innerHTML = "";
    SCENARIO_GUIDE.forEach((item) => {
      const cols = state.lang === "zh" ? item.zh : item.en;
      const tr = document.createElement("tr");
      if (activeIds.has(item.id)) tr.className = "row-active-regime";
      tr.innerHTML = cols.map((txt, idx) => (idx === 0 ? `<td><strong>${escapeHtml(txt)}</strong></td>` : `<td>${escapeHtml(txt)}</td>`)).join("");
      tbody.appendChild(tr);
    });
  }

  function renderHeroModel(prefix, m, color) {
    el(`${prefix}CalProb`).textContent = `${(m.calibrated_prob * 100).toFixed(2)}%`;
    el(`${prefix}RawProb`).textContent = `${(m.raw_prob * 100).toFixed(2)}%`;
    el(`${prefix}Latency`).textContent = `${m.inference_ms.toFixed(2)} ms`;
    const badge = el(`${prefix}TierBadge`);
    badge.className = `tier-badge tier-${m.risk_tier.code}`;
    badge.textContent = state.lang === "zh" ? m.risk_tier.zh : m.risk_tier.en;
    el(`${prefix}Gauge`).innerHTML = buildGaugeSvg(m.calibrated_prob, color);
  }

  function buildGaugeSvg(prob, color) {
    const p = Math.max(0, Math.min(1, prob));
    const r = 56;
    const cx = 74;
    const cy = 68;
    const totalLen = Math.PI * r;
    const dash = totalLen * p;
    return `
      <svg width="148" height="82" viewBox="0 0 148 82" aria-label="Risk Gauge">
        <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="#E5ECF5" stroke-width="11" stroke-linecap="round"/>
        <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round"
              stroke-dasharray="${dash.toFixed(2)} ${totalLen.toFixed(2)}"/>
        <text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="18" font-weight="700" fill="#101828">${(p * 100).toFixed(1)}%</text>
        <text x="16" y="80" font-size="10" fill="#64748B">0%</text>
        <text x="116" y="80" font-size="10" fill="#64748B">100%</text>
      </svg>
    `;
  }

  function renderTrajectorySelector(trajs) {
    const vars = Object.keys(trajs);
    const sel = el("trajVarSelect");
    const chips = el("trajChips");
    sel.innerHTML = "";
    chips.innerHTML = "";

    if (vars.length === 0) {
      state.selectedTrajVar = null;
      return;
    }
    if (!state.selectedTrajVar || !trajs[state.selectedTrajVar]) {
      state.selectedTrajVar = trajs.HR ? "HR" : (trajs.Lactate ? "Lactate" : vars[0]);
    }
    vars.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = `${v} (${trajs[v].length})`;
      sel.appendChild(opt);

      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `traj-chip${v === state.selectedTrajVar ? " active" : ""}`;
      chip.textContent = `${v} (${trajs[v].length})`;
      chip.addEventListener("click", () => {
        state.selectedTrajVar = v;
        sel.value = v;
        renderTrajectorySelector(trajs);
        renderTrajectoryPlot(trajs, state.lastResult ? state.lastResult.data_audit : null);
      });
      chips.appendChild(chip);
    });
    sel.value = state.selectedTrajVar;
  }

  function renderTrajectoryPlot(trajs, audit) {
    const wrap = el("trajSvgWrap");
    const boHours = audit && Array.isArray(audit.blackout_hours) && audit.blackout_hours.length === 2 ? audit.blackout_hours : null;
    const vname = state.selectedTrajVar;
    const hasPts = Boolean(vname && trajs[vname] && trajs[vname].length > 0);
    if (!hasPts && !boHours) {
      wrap.innerHTML = `<p class="muted-text">${state.lang === "zh" ? "当前无有效动态观测轨迹可绘制。" : "No valid dynamic observations available for trajectory plotting."}</p>`;
      return;
    }
    const pts = hasPts ? trajs[vname] : [];
    const rule = hasPts ? state.rulesByName[vname] : null;
    const unit = rule ? rule.unit : "";

    const W = 740;
    const H = 205;
    const padL = 52;
    const padR = 26;
    const padT = 22;
    const padB = 34;
    const pw = W - padL - padR;
    const ph = H - padT - padB;

    let yMin = 0;
    let yMax = 1;
    if (hasPts) {
      const ys = pts.map((p) => p.v);
      yMin = Math.min(...ys);
      yMax = Math.max(...ys);
      if (yMin === yMax) {
        const pad = Math.max(1.0, Math.abs(yMin) * 0.12);
        yMin -= pad;
        yMax += pad;
      } else {
        const span = yMax - yMin;
        yMin -= span * 0.14;
        yMax += span * 0.14;
      }
    }

    const sx = (t) => padL + (t / 48.0) * pw;
    const sy = (v) => padT + ph - ((v - yMin) / (yMax - yMin)) * ph;

    const xTicks = [0, 8, 16, 24, 32, 40, 48];
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMin + f * (yMax - yMin));

    let gridSvg = "";
    xTicks.forEach((xt) => {
      const xx = sx(xt).toFixed(1);
      gridSvg += `<line x1="${xx}" y1="${padT}" x2="${xx}" y2="${padT + ph}" stroke="#E6ECF5" stroke-dasharray="2,2"/>`;
      gridSvg += `<text x="${xx}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="#5A6678">${xt}h</text>`;
    });
    if (hasPts) {
      yTicks.forEach((yt) => {
        const yy = sy(yt).toFixed(1);
        gridSvg += `<line x1="${padL}" y1="${yy}" x2="${padL + pw}" y2="${yy}" stroke="#EEF2F7"/>`;
        gridSvg += `<text x="${padL - 6}" y="${Number(yy) + 3.5}" text-anchor="end" font-size="10" fill="#5A6678">${yt.toFixed(1)}</text>`;
      });
    }

    let blackoutSvg = "";
    if (boHours) {
      const bx0 = sx(boHours[0]);
      const bx1 = sx(boHours[1]);
      const bw = Math.max(0, bx1 - bx0);
      const boLabel = state.lang === "zh" ? `断流 ${boHours[0]}–${boHours[1]}h` : `Blackout ${boHours[0]}–${boHours[1]}h`;
      const labelX = (bx0 + bx1) / 2;
      blackoutSvg = `
        <rect x="${bx0.toFixed(1)}" y="${padT}" width="${bw.toFixed(1)}" height="${ph}" fill="rgba(182, 67, 66, 0.11)"/>
        <line x1="${bx0.toFixed(1)}" y1="${padT}" x2="${bx0.toFixed(1)}" y2="${padT + ph}" stroke="#B64342" stroke-width="1" stroke-dasharray="3,2"/>
        <line x1="${bx1.toFixed(1)}" y1="${padT}" x2="${bx1.toFixed(1)}" y2="${padT + ph}" stroke="#B64342" stroke-width="1" stroke-dasharray="3,2"/>
        <text x="${labelX.toFixed(1)}" y="${padT + 14}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#8C2A29">${escapeHtml(boLabel)}</text>
      `;
    }

    let dataSvg = "";
    let titleTxt = "";
    if (hasPts) {
      const polyPts = pts.map((p) => `${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`).join(" ");
      const dots = pts
        .map(
          (p) =>
            `<circle cx="${sx(p.t).toFixed(1)}" cy="${sy(p.v).toFixed(1)}" r="3.8" fill="#B64342" stroke="#FFFFFF" stroke-width="1"><title>${escapeHtml(vname)} @ ${p.t}h = ${p.v} ${escapeHtml(unit)}</title></circle>`
        )
        .join("");
      dataSvg = `<polyline fill="none" stroke="#B64342" stroke-width="1.8" points="${polyPts}"/>${dots}`;
      titleTxt = `${escapeHtml(vname)} (${escapeHtml(unit)}) — ${pts.length} pts`;
    } else {
      const emptyTxt = state.lang === "zh" ? "断流或扰动后当前无剩余有效动态观测" : "No dynamic observations remain after blackout / perturbation";
      dataSvg = `<text x="${(padL + pw / 2).toFixed(1)}" y="${(padT + ph / 2).toFixed(1)}" text-anchor="middle" font-size="11.5" fill="#5A6678">${escapeHtml(emptyTxt)}</text>`;
      titleTxt = state.lang === "zh" ? "0–48h 观测窗口（无剩余点）" : "0–48 h window (0 remaining pts)";
    }

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" style="max-width:${W}px;">
        ${blackoutSvg}
        ${gridSvg}
        <line x1="${sx(48).toFixed(1)}" y1="${padT - 4}" x2="${sx(48).toFixed(1)}" y2="${padT + ph}" stroke="#0F4D92" stroke-width="1.4" stroke-dasharray="4,3"/>
        <text x="${sx(48).toFixed(1) - 4}" y="${padT + ph - 6}" text-anchor="end" font-size="10" font-weight="600" fill="#0F4D92">48h Landmark</text>
        ${dataSvg}
        <text x="${padL}" y="13" font-size="11.5" font-weight="700" fill="#1B2430">${titleTxt}</text>
      </svg>
    `;
  }

  function buildBenchmarkLookup() {
    const map = {};
    if (!state.metadata || !state.metadata.benchmarks) return map;
    const t2 = state.metadata.benchmarks.table2_discrimination_calibration || [];
    t2.forEach((row) => {
      if (row["概率状态"] !== "源域校准概率") return;
      const m = row["模型"];
      map[m] = map[m] || {};
      if (row["队列"] === "2012_锁定内部测试组") {
        map[m].test2012_auroc = Number(row["AUROC_点估计"]);
      } else if (row["队列"] === "MIMIC-IV_全队列(24350)") {
        map[m].mimic_auroc = Number(row["AUROC_点估计"]);
        map[m].mimic_lo = Number(row["AUROC_95CI_下限"]);
        map[m].mimic_hi = Number(row["AUROC_95CI_上限"]);
        map[m].mimic_brier = Number(row["Brier_点估计"]);
      }
    });
    return map;
  }

  function displayModelName(m) {
    const names = {
      CfC_事件_真实时间: "CfC (Event, Real dt)",
      LightGBM: "LightGBM (104-feat)",
      LSTM_事件: "LSTM (Event, Corrected)",
      GRUD_事件: "GRU-D (Event, Decay)",
      LR_104特征: "Logistic Regression (104-feat)",
    };
    return names[m] || m;
  }

  function openProvenance() {
    if (!state.metadata) return;
    const rows = state.metadata.models
      .map(
        (m) => `
      <tr>
        <td><strong>${escapeHtml(displayModelName(m.model))}</strong></td>
        <td><code>${escapeHtml(m.sha256_short)}</code></td>
        <td>${m.n_params.toLocaleString()}</td>
        <td>${Number(m.calibrator.intercept).toFixed(4)}</td>
        <td>${Number(m.calibrator.slope).toFixed(4)}</td>
      </tr>`
      )
      .join("");
    const isZh = state.lang === "zh";
    el("provContent").innerHTML = isZh
      ? `
      <p><strong>资产包版本：</strong><code>${escapeHtml(state.metadata.version)}</code> | <strong>原型版本：</strong><code>${escapeHtml(state.metadata.prototype_version || "1.2.0")}</code> | <strong>加载时间：</strong>${escapeHtml(state.metadata.loaded_at)} | <strong>SHA-256 校验：</strong>${state.metadata.artifacts_sha256_verified ? "通过（9/9）" : `部分一致（${state.metadata.integrity.n_matched}/${state.metadata.integrity.n_assets} 项与上游清单一致，其余为上游发布缺陷，已如实标注）`}</p>
      <p><strong>适用范围与验证定位：</strong>入 ICU 第 48 小时仍存活在院的成人患者（&ge; 18 岁）。PhysioNet 2012 Set A 与 MIMIC-IV v2.0 均来自 Beth Israel Deaconess Medical Center（BIDMC），属同院跨数据库/跨工作流锁定验证，而非独立多中心队列验证。</p>
      <p><strong>静态与动态体重口径边界（论文 Supp. Tables 1 &amp; 12c）：</strong>静态 AdmissionWeight 在 2012 取 t = 0 h，在 MIMIC-IV 允许 [−6 h, +48 h)（屏蔽 &gt;6 h 的 606 例或全部入科后 2,587 例时 |&Delta;AUROC| &le; 0.001827；无静态体重重拟合 CfC 为 0.7972 → 0.7975）。动态 Weight 在 2012 及本网页入口剔除 t = 0，而 MIMIC-IV 队列 Daily Weight 覆盖 [0, 48 h)（含 23 例 t = 0，剔除后 |&Delta;AUROC| &le; 0.000012）。</p>
      <table class="data-table compact">
        <thead>
          <tr><th>模型</th><th>冻结资产 SHA-256</th><th>参数量</th><th>Platt 截距</th><th>Platt 斜率</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      `
      : `
      <p><strong>Asset Bundle:</strong> <code>${escapeHtml(state.metadata.version)}</code> | <strong>Prototype:</strong> <code>${escapeHtml(state.metadata.prototype_version || "1.2.0")}</code> | <strong>Loaded:</strong> ${escapeHtml(state.metadata.loaded_at)} | <strong>SHA-256 Verified:</strong> ${state.metadata.artifacts_sha256_verified ? "True (9/9)" : `Partial (${state.metadata.integrity.n_matched}/${state.metadata.integrity.n_assets} assets match the upstream manifest; the remainder are upstream release defects, disclosed as-is)`}</p>
      <p><strong>Eligibility &amp; Validation Scope:</strong> ${escapeHtml(state.metadata.eligibility)}. PhysioNet Challenge 2012 Set A and MIMIC-IV v2.0 originate from the same academic medical centre (BIDMC), representing locked same-hospital cross-database transfer rather than independent multi-centre validation.</p>
      <p><strong>Weight-Timing Policy &amp; Sensitivity Bounds (Supp. Tables 1 &amp; 12c):</strong> Static AdmissionWeight uses t = 0 h in Set A and [−6 h, +48 h) in MIMIC-IV (masking 606 weights &gt;6 h or all 2,587 post-admission weights shifted AUROC by &le; 0.001827; no-weight refit CfC 0.7972 vs 0.7975). Dynamic Weight excludes t = 0 in Set A and this single-patient web entry, whereas MIMIC-IV Daily Weight spanned [0, 48 h) including 23 t = 0 stays (|&Delta;AUROC| &le; 0.000012).</p>
      <table class="data-table compact">
        <thead>
          <tr><th>Model</th><th>Artifact SHA-256</th><th>Params</th><th>Platt Intercept</th><th>Platt Slope</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      `;
    el("provModal").classList.remove("hidden");
  }

  function showError(msg) {
    const b = el("errorBanner");
    b.textContent = msg;
    b.classList.remove("hidden");
  }

  function hideError() {
    el("errorBanner").classList.add("hidden");
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
