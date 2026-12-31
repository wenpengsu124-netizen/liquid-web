(() => {
  "use strict";

  const engine = new window.LiquidEngine(window.LIQ_BUNDLE);

  const I18N = {
    zh: {
      docTitle: "ICU 成人患者 48 小时预后风险评估工具",
      appTitle: "ICU 成人患者 48 小时预后风险评估工具",
      navWorkflow: "使用流程",
      navWorkspace: "在线评估",
      navPerf: "验证概况",
      navGuide: "适用说明",
      ctaStartShort: "开始评估 →",
      heroBadge: "48h 预测地标 · 本地推理 · 零数据上传",
      heroTitlePre: "成人 ICU 患者",
      heroTitleAccent: "48 小时预后风险",
      heroTitlePost: "多模型评估工具",
      heroDesc: "融合液态神经网络、循环网络与梯度提升树等 5 个锁定模型，基于入科前 48 小时常规基线与不规则监测记录，辅助临床快速完成院内死亡风险评估与场景化模型参考。",
      ctaStart: "开始评估 →",
      ctaWorkflow: "查看使用流程",
      hStat1: "统一临床指标",
      hStat2: "锁定预测模型",
      hStat3: "跨库验证例数",
      hStat4: "数据上传记录",
      prevReady: "本地推理就绪 · 5 模型",
      prevTagHeader: "已录入特征示意",
      prevTagSub: "示意预览",
      prevListLabel: "多模型风险评估示意（自动标注优先参考）",
      prevAbsentRR: "¬ RespRate 未测",
      prevM1Sub: "梯度提升树 · 优先参考",
      prevM2Sub: "液态神经网络",
      prevM3Sub: "长短期记忆网络",
      prevFoot: "纯本地计算 · 无需登录 · 仅供决策参考",
      fsTitle: "场景自动识别",
      fsK1: "监测指标",
      fsV1: "32 项",
      fsK2: "运行模式",
      fsV2: "本地",
      fsK3: "模型数量",
      wfEyebrow: "使用流程",
      wfTitle: "三步完成 48 小时预后风险评估",
      step1Title: "确认适用对象",
      step1Body: "入 ICU 满 48 小时且仍存活在科的成人患者（≥ 18 岁）；不支持入科 48 小时前的实时预警。",
      step2Title: "录入前 48 小时数据",
      step2Body: "填写 4 项基线特征（缺失可留空），通过手动录入或 CSV 导入添加 [0, 48) 小时内的监测与检验记录，系统自动校验单位与合理范围。",
      step3Title: "获取风险与自动推荐",
      step3Body: "点击「开始评估风险」，右侧同步展示 5 个模型的死亡概率与分层，并根据输入特征自动标注当前场景「优先参考」模型。",
      wsEyebrow: "在线风险评估",
      wsTitle: "免登录即开即用，数据不离开本地设备",
      noticeText: "仅供科研与临床决策参考，不替代临床医师独立判断；适用对象：入 ICU 满 48 小时仍存活且在科的成人患者（≥ 18 岁）。",
      staticTitle: "患者基本基线",
      lblAge: "年龄（岁）",
      phAge: "18 – 90+",
      lblGender: "性别",
      optMissing: "缺失 / 未填",
      optFemale: "女",
      optMale: "男",
      lblHeight: "身高（cm）",
      phHeight: "100 – 250（可留空）",
      lblWeight: "入科体重（kg）",
      phWeight: "20 – 300（可留空）",
      dynTitle: "0–48 小时动态监测与检验记录",
      tabTable: "手动录入",
      tabCsv: "CSV 导入",
      lblTimeHours: "时刻 (h)",
      lblVariable: "指标（32 项）",
      lblValue: "数值",
      phValue: "输入数值",
      btnAddRow: "+ 添加",
      btnSortTime: "按时间排序",
      btnClearRows: "清空记录",
      colTime: "时刻 (h)",
      colParam: "指标",
      colVal: "数值",
      colUnit: "单位",
      colAct: "删除",
      emptyEvents: "暂无记录，请在上方添加或切换至 CSV 导入",
      csvHelp: "支持上传文件或直接粘贴：time_hours,parameter,value 或 Time,Parameter,Value（支持 HH:MM 格式）。",
      btnParseCsv: "解析 CSV 填入列表",
      btnPredict: "开始评估风险",
      btnReset: "清空重置",
      resultsTitle: "预测结果",
      statusWaiting: "等待录入",
      statusDone: "评估完成",
      emptyResultText: "请在左侧录入患者信息并点击「开始评估风险」",
      recBadge: "优先参考",
      alertsTitle: "数据异常与提示",
      colRawVal: "原值",
      colReason: "原因",
      perfEyebrow: "客观验证概况",
      perfTitle: "经大规模同院跨库锁定验证的实证表现",
      perfSub: "以下指标源自 PhysioNet Challenge 2012 Set A 开发校准后、在 MIMIC-IV v2.0 队列上的锁定验证结果（同一医疗中心不同时期与电子病历系统）。",
      b1Unit: "例患者",
      b1Desc: "锁定验证队列含 2,870 例院内死亡（源域 Set A 3,991 例开发与校准），统一 48 小时预测地标。",
      b2Desc: "常规监测下 LightGBM 排序区分度（95% CI 0.822–0.837）与源域校准 Brier（0.0866）整体最优。",
      b3Desc: "75% 极端随机删测（10 种子）下 CfC 主模型校准误差最低；末段 36–48 h 断流下 LSTM 降幅（−0.0102）最小。",
      b4Unit: "数据上传",
      b4Desc: "覆盖 32 项动态指标与 4 项基线，5 个锁定模型在本地浏览器端运行，输入数据不离开当前设备。",
      guideEyebrow: "适用说明",
      modelGuideTitle: "各模型适用场景说明",
      modelGuideHint: "点击展开查看",
      mg1Title: "常规 0–48 小时监测较完整：",
      mg1Body: "优先参考梯度提升树 (LightGBM)，综合风险排序与概率准确度整体最优。",
      mg2Title: "末段 36–48 小时无记录（断流 / 未更新）：",
      mg2Body: "优先参考长短期记忆网络 (LSTM)，对末段数据中断的概率稳健性最好；若侧重患者排序可同步参考 LightGBM。",
      mg3Title: "整体监测高度稀疏（仅少量指标 / 记录）：",
      mg3Body: "侧重预测概率稳健性时优先参考液态神经网络 (CfC)；侧重危重患者排序分诊时，LightGBM 仍保持最高排序区分度。",
      mg4Title: "仅缺失呼吸频率与线性基线对照：",
      mg4Body: "仅缺失呼吸频率时 LightGBM 综合排序仍最高，CfC / LSTM 受呼吸频率缺失影响最小；逻辑回归 (LR) 仅作传统线性基线对照，对数据缺失较为敏感。",
      modelGuideFoot: "注：以上推荐依据回顾性跨库验证规律自动匹配，仅供科研与临床决策参考。",
      footerLeft: "ICU 成人患者 48 小时预后风险评估工具 · 纯本地计算，不上传或存储任何输入信息",
      footerRight: "仅供科研与临床决策参考，不替代临床医师独立判断",
    },
    en: {
      docTitle: "48-Hour ICU Adult Prognostic Risk Assessment Tool",
      appTitle: "48-Hour ICU Adult Prognostic Risk Assessment Tool",
      navWorkflow: "Workflow",
      navWorkspace: "Assess",
      navPerf: "Validation",
      navGuide: "Model Guide",
      ctaStartShort: "Start →",
      heroBadge: "48h Landmark · Local Inference · Zero Upload",
      heroTitlePre: "Adult ICU",
      heroTitleAccent: "48-Hour Prognostic Risk",
      heroTitlePost: "Multi-Model Tool",
      heroDesc: "Integrates 5 locked models—including liquid neural networks, recurrent networks, and boosted trees—to estimate in-hospital mortality risk from first-48-hour baseline and irregular monitoring records with scenario-aware model guidance.",
      ctaStart: "Start Assessment →",
      ctaWorkflow: "View Workflow",
      hStat1: "Clinical Variables",
      hStat2: "Locked Models",
      hStat3: "Validation Cohort",
      hStat4: "Uploaded Records",
      prevReady: "Local Ready · 5 Models",
      prevTagHeader: "Sample Recorded Features",
      prevTagSub: "Schematic",
      prevListLabel: "Multi-model output preview (auto-highlighted)",
      prevAbsentRR: "¬ RespRate absent",
      prevM1Sub: "Boosted Trees · Recommended",
      prevM2Sub: "Liquid Neural Network",
      prevM3Sub: "LSTM Network",
      prevFoot: "Local-only · No login · Decision-support reference",
      fsTitle: "Regime Detection",
      fsK1: "Variables",
      fsV1: "32",
      fsK2: "Execution",
      fsV2: "Local",
      fsK3: "Models",
      wfEyebrow: "3 Steps",
      wfTitle: "Three steps to a 48-hour prognostic estimate",
      step1Title: "Confirm Eligibility",
      step1Body: "Adult patients (≥ 18 yr) alive and still in the ICU at 48 hours post-admission. Not intended for real-time prediction before hour 48.",
      step2Title: "Enter First 48-h Data",
      step2Body: "Fill in the 4 baseline fields (leave blank if missing), then add [0, 48) h records via Manual Entry or CSV Import with automatic range checks.",
      step3Title: "Review Risk & Guidance",
      step3Body: "Click 'Estimate Risk' to view mortality probabilities and risk tiers across all 5 models, with automatic highlighting of the best-matched model.",
      wsEyebrow: "Online Tool",
      wsTitle: "No login required—data never leaves your device",
      noticeText: "For research and clinical decision-support reference only; does not replace independent clinical judgement. Eligible: adult ICU patients (≥ 18 yr) alive and in-ICU at 48 hours post-admission.",
      staticTitle: "Baseline Characteristics",
      lblAge: "Age (years)",
      phAge: "18 – 90+",
      lblGender: "Sex",
      optMissing: "Missing / Blank",
      optFemale: "Female",
      optMale: "Male",
      lblHeight: "Height (cm)",
      phHeight: "100 – 250 (optional)",
      lblWeight: "Admission Weight (kg)",
      phWeight: "20 – 300 (optional)",
      dynTitle: "Dynamic Observations [0, 48 h)",
      tabTable: "Manual Entry",
      tabCsv: "CSV Import",
      lblTimeHours: "Time (h)",
      lblVariable: "Variable (32)",
      lblValue: "Value",
      phValue: "Enter value",
      btnAddRow: "+ Add",
      btnSortTime: "Sort by Time",
      btnClearRows: "Clear All",
      colTime: "Time (h)",
      colParam: "Variable",
      colVal: "Value",
      colUnit: "Unit",
      colAct: "Remove",
      emptyEvents: "No records yet. Add rows above or switch to CSV Import.",
      csvHelp: "Upload a file or paste CSV: time_hours,parameter,value or Time,Parameter,Value (HH:MM supported).",
      btnParseCsv: "Parse CSV to List",
      btnPredict: "Estimate Risk",
      btnReset: "Clear & Reset",
      resultsTitle: "Risk Estimates",
      statusWaiting: "Awaiting input",
      statusDone: "Completed",
      emptyResultText: "Enter patient data on the left and click 'Estimate Risk'.",
      recBadge: "Recommended",
      alertsTitle: "Data Quality Notices",
      colRawVal: "Raw Value",
      colReason: "Reason",
      perfEyebrow: "Key Metrics",
      perfTitle: "Evidence from locked same-hospital cross-database evaluation",
      perfSub: "Metrics reflect models developed and calibrated on PhysioNet Challenge 2012 Set A and locked for evaluation on MIMIC-IV v2.0 (same medical centre across an EHR transition).",
      b1Unit: "patients",
      b1Desc: "Locked validation cohort with 2,870 in-hospital deaths (3,991 Set A stays for development and calibration) at the 48-h landmark.",
      b2Desc: "Under routine monitoring, LightGBM achieved the highest AUROC (95% CI 0.822–0.837) and lowest source-calibrated Brier (0.0866).",
      b3Desc: "Under 75% random removal (10 seeds), CfC led primary-model Brier; under late 36–48 h silence, LSTM showed the smallest ΔAUROC (−0.0102).",
      b4Unit: "uploads",
      b4Desc: "32 dynamic and 4 baseline inputs evaluated locally across 5 locked models in your browser—no records leave your device.",
      guideEyebrow: "Reference",
      modelGuideTitle: "When to Use Each Model",
      modelGuideHint: "Click to expand",
      mg1Title: "Routine 0–48 h monitoring:",
      mg1Body: "Prefer Gradient-Boosted Trees (LightGBM) for the strongest overall ranking and calibration.",
      mg2Title: "Missing late 36–48 h records (interruption / unrecorded):",
      mg2Body: "Prefer LSTM for the best probability stability under late interruptions; cross-check LightGBM for patient ranking.",
      mg3Title: "Highly sparse monitoring (few variables or entries):",
      mg3Body: "Prefer Liquid Neural Network (CfC) for probability stability; LightGBM still keeps the highest ranking discrimination for triage.",
      mg4Title: "Missing respiratory rate & linear baseline:",
      mg4Body: "When only respiratory rate is absent, LightGBM keeps the top ranking while CfC / LSTM are least sensitive; Logistic Regression (LR) serves only as a linear reference and is sensitive to missing data.",
      modelGuideFoot: "Note: Recommendations are matched automatically from retrospective cross-database findings for research and clinical decision-support reference only.",
      footerLeft: "48-Hour ICU Adult Prognostic Risk Assessment Tool · Local computation only, zero data uploaded or stored",
      footerRight: "For research and clinical decision-support reference only; does not replace independent clinical judgement",
    },
  };

  const MODEL_LABELS = {
    CfC_事件_真实时间: { zh: "液态神经网络 (CfC)", en: "Liquid Neural Network (CfC)", subZh: "连续时间闭式门控 · 事件序列", subEn: "Closed-form continuous-time · Event stream" },
    LightGBM: { zh: "梯度提升树 (LightGBM)", en: "Gradient-Boosted Trees (LightGBM)", subZh: "48 小时汇总特征树模型", subEn: "48-h summary feature trees" },
    LSTM_事件: { zh: "长短期记忆网络 (LSTM)", en: "LSTM Network", subZh: "离散步长循环网络 · 有效末步", subEn: "Discrete recurrent · Last valid step" },
    GRUD_事件: { zh: "缺失衰减循环网络 (GRU-D)", en: "GRU-D Network", subZh: "缺失时长指数衰减机制", subEn: "Exponential missingness decay" },
    LR_104特征: { zh: "逻辑回归 (LR)", en: "Logistic Regression (LR)", subZh: "L2 正则化线性基线对照", subEn: "L2-regularised linear baseline" },
  };

  const TIER_LABELS = {
    low: { zh: "低风险 (<8%)", en: "Low (<8%)" },
    moderate: { zh: "中风险 (8–25%)", en: "Moderate (8–25%)" },
    high: { zh: "高风险 (≥25%)", en: "High (≥25%)" },
  };

  const state = {
    lang: "zh",
    rulesByName: {},
    featureRules: [],
    events: [],
    lastResult: null,
  };

  const el = (id) => document.getElementById(id);

  function setLang(lang) {
    state.lang = lang;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    el("langZh").classList.toggle("active", lang === "zh");
    el("langEn").classList.toggle("active", lang === "en");

    const dict = I18N[lang];
    document.title = dict.docTitle;
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const k = node.getAttribute("data-i18n");
      if (dict[k]) node.textContent = dict[k];
    });
    el("inputAge").placeholder = dict.phAge;
    el("inputHeight").placeholder = dict.phHeight;
    el("inputWeight").placeholder = dict.phWeight;
    el("addValue").placeholder = dict.phValue;

    renderParamOptions();
    renderRuleHint();
    renderEventTable();
    if (state.lastResult) renderPrediction(state.lastResult);
  }

  async function init() {
    el("langZh").addEventListener("click", () => setLang("zh"));
    el("langEn").addEventListener("click", () => setLang("en"));
    el("tabTableBtn").addEventListener("click", () => switchTab("table"));
    el("tabCsvBtn").addEventListener("click", () => switchTab("csv"));
    el("addParam").addEventListener("change", renderRuleHint);
    el("btnAddEvent").addEventListener("click", onAddEvent);
    el("addValue").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        onAddEvent();
      }
    });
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

    const meta = engine.metadata();
    state.featureRules = meta.feature_rules || [];
    state.featureRules.forEach((r) => {
      state.rulesByName[r.feature_name] = r;
    });

    setLang("zh");
  }

  function renderParamOptions() {
    const sel = el("addParam");
    const prev = sel.value || "HR";
    sel.innerHTML = "";
    state.featureRules.forEach((r) => {
      const opt = document.createElement("option");
      opt.value = r.feature_name;
      opt.textContent =
        state.lang === "zh"
          ? `${r.cn_name} (${r.feature_name}) [${r.unit}]`
          : `${r.feature_name} [${r.unit}]`;
      sel.appendChild(opt);
    });
    sel.value = state.rulesByName[prev] ? prev : (state.featureRules[0] ? state.featureRules[0].feature_name : "");
  }

  function switchTab(tab) {
    const isTable = tab === "table";
    el("tabTableBtn").classList.toggle("active", isTable);
    el("tabCsvBtn").classList.toggle("active", !isTable);
    el("tabTablePane").classList.toggle("hidden", !isTable);
    el("tabCsvPane").classList.toggle("hidden", isTable);
  }

  function renderRuleHint() {
    const r = state.rulesByName[el("addParam").value];
    if (!r) {
      el("ruleHintBar").textContent = "";
      return;
    }
    const loStr = r.lower_bound === null ? "无下限" : `${r.lower_inclusive ? "≥" : ">"} ${r.lower_bound}`;
    const hiStr = r.upper_bound === null ? "无上限" : `${r.upper_inclusive ? "≤" : "<"} ${r.upper_bound}`;
    const loEn = r.lower_bound === null ? "-∞" : `${r.lower_inclusive ? "≥" : ">"} ${r.lower_bound}`;
    const hiEn = r.upper_bound === null ? "+∞" : `${r.upper_inclusive ? "≤" : "<"} ${r.upper_bound}`;

    if (state.lang === "zh") {
      const intStr = r.integer_required ? "，须为整数" : "";
      const wNote = r.feature_name === "Weight" ? "；t = 0 h 体重请填入「入科体重」" : "";
      el("ruleHintBar").textContent = `单位: ${r.unit} | 范围: ${loStr} 且 ${hiStr}${intStr}${wNote}`;
    } else {
      const intStr = r.integer_required ? " · integer only" : "";
      const wNote = r.feature_name === "Weight" ? " · enter t=0 weight under Admission Weight" : "";
      el("ruleHintBar").textContent = `Unit: ${r.unit} | Range: ${loEn} and ${hiEn}${intStr}${wNote}`;
    }
  }

  function onAddEvent() {
    const t = parseFloat(el("addTime").value);
    const param = el("addParam").value;
    const v = parseFloat(el("addValue").value);
    if (!Number.isFinite(t) || !Number.isFinite(v)) {
      showError(state.lang === "zh" ? "请输入有效的时刻和数值。" : "Please enter valid numeric time and value.");
      return;
    }
    hideError();
    state.events.push({ time_hours: t, parameter: param, value: v });
    el("addValue").value = "";
    el("addValue").focus();
    renderEventTable();
  }

  function renderEventTable() {
    const body = el("eventTableBody");
    body.innerHTML = "";
    el("eventCountText").textContent =
      state.lang === "zh" ? `已录入 ${state.events.length} 条记录` : `${state.events.length} records entered`;
    el("emptyEventsHint").classList.toggle("hidden", state.events.length > 0);

    state.events.forEach((ev, idx) => {
      const rule = state.rulesByName[ev.parameter];
      const unit = rule ? rule.unit : "-";
      const label = rule && state.lang === "zh" ? `${rule.cn_name} (${ev.parameter})` : ev.parameter;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="mono">${ev.time_hours.toFixed(2)}</td>
        <td><strong>${escapeHtml(label)}</strong></td>
        <td class="mono">${ev.value}</td>
        <td class="mono">${escapeHtml(unit)}</td>
        <td class="col-center"><button type="button" class="btn-del" aria-label="Remove">×</button></td>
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
    el("addTime").value = "12.0";
    el("addValue").value = "";
    el("csvTextArea").value = "";
    el("csvFileInput").value = "";
    state.events = [];
    state.lastResult = null;
    renderEventTable();
    el("emptyResultState").classList.remove("hidden");
    el("resultContent").classList.add("hidden");
    el("recommendBanner").classList.add("hidden");
    el("alertsCard").classList.add("hidden");
    el("resultStatusPill").classList.remove("ready");
    el("resultStatusDot").className = "status-dot muted-dot";
    el("resultStatusText").textContent = I18N[state.lang].statusWaiting;
    hideError();
  }

  async function onPredict() {
    hideError();
    const parseOptNum = (val) => (val === "" || val == null ? null : Number(val));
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
    };

    const btn = el("btnPredict");
    btn.disabled = true;
    await new Promise((r) => setTimeout(r, 0));
    try {
      const data = engine.predict(payload);
      state.lastResult = data;
      renderPrediction(data);
    } catch (err) {
      showError(err.message || String(err));
    } finally {
      btn.disabled = false;
    }
  }

  function evaluateClinicalRegime(audit, trajectories) {
    const allTimes = [];
    Object.values(trajectories || {}).forEach((pts) => {
      (pts || []).forEach((pt) => {
        if (pt && Number.isFinite(Number(pt.t))) allTimes.push(Number(pt.t));
      });
    });

    const hasLateObs = allTimes.some((t) => t >= 36.0 && t < 48.0);
    const hasEarlierObs = allTimes.some((t) => t >= 0.0 && t < 36.0);
    const isLateGap = !audit.all_dynamic_missing && hasEarlierObs && !hasLateObs;
    const vars = audit.observed_variables_count != null ? audit.observed_variables_count : 0;
    const eff = audit.effective_csr_observations != null ? audit.effective_csr_observations : 0;
    const isExtremeSparse = !audit.all_dynamic_missing && (vars <= 8 || eff <= 20);

    if (audit.all_dynamic_missing) {
      return {
        recommendedModel: null,
        isWarn: true,
        isLateGap,
        zh: "当前未录入任何 [0, 48 h) 有效动态记录，5 个模型均退化为仅依赖基线特征与人群先验，无优先推荐模型，结果仅供粗略参考。",
        en: "No valid [0, 48 h) dynamic observations entered. All 5 models fall back to baseline features and cohort priors, so no single model is prioritized.",
      };
    }

    if (isExtremeSparse) {
      const lateNoteZh = isLateGap ? "，且末段 36–48 h 无更新" : "";
      const lateNoteEn = isLateGap ? ", with no 36–48 h updates" : "";
      return {
        recommendedModel: "CfC_事件_真实时间",
        isWarn: false,
        isLateGap,
        zh: `当前监测高度稀疏（覆盖 ${vars} / 32 项指标、${eff} 条记录${lateNoteZh}）：概率稳健性优先参考液态神经网络 (CfC)；若侧重危重患者排序分诊，请同步参考梯度提升树 (LightGBM)。`,
        en: `Highly sparse monitoring (${vars} / 32 variables, ${eff} records${lateNoteEn}): prefer Liquid Neural Network (CfC) for probability stability, and cross-check LightGBM for triage ranking.`,
      };
    }

    if (isLateGap) {
      return {
        recommendedModel: "LSTM_事件",
        isWarn: false,
        isLateGap,
        zh: "检测到末段 36–48 小时无有效记录：优先参考长短期记忆网络 (LSTM)（对末段数据中断最稳健）；若侧重患者排序可同步参考 LightGBM。",
        en: "No valid records in hours 36–48: prefer LSTM for the best robustness to late monitoring interruptions, and cross-check LightGBM for ranking.",
      };
    }

    if (audit.resprate_observed_hours === 0) {
      return {
        recommendedModel: "LightGBM",
        isWarn: false,
        isLateGap,
        zh: "当前缺少呼吸频率 (RespRate) 记录，其余监测相对充足：优先参考梯度提升树 (LightGBM)（综合排序最高）；CfC 与 LSTM 受呼吸频率缺失影响最小。",
        en: "Respiratory rate (RespRate) is absent while other monitoring is adequate: prefer LightGBM (highest overall ranking); CfC and LSTM are least sensitive to missing RespRate.",
      };
    }

    return {
      recommendedModel: "LightGBM",
      isWarn: false,
      isLateGap,
      zh: `当前覆盖 0–48 小时多时段监测（${vars} / 32 项指标，${eff} 条记录）：优先参考梯度提升树 (LightGBM)，综合排序与概率准确度整体最优。`,
      en: `Multi-window 0–48 h monitoring (${vars} / 32 variables, ${eff} records): prefer Gradient-Boosted Trees (LightGBM) for the strongest overall ranking and calibration.`,
    };
  }

  function renderFeatureTags(data, rec) {
    const wrap = el("featureTagsWrap");
    wrap.innerHTML = "";
    const trajs = data.trajectories || {};
    const audit = data.data_audit || {};
    const st = data.static_clean || {};
    const presentVars = Object.keys(trajs);
    const maxShow = 10;

    presentVars.slice(0, maxShow).forEach((v) => {
      const rule = state.rulesByName[v];
      const lbl = state.lang === "zh" && rule ? `${rule.cn_name} · ${v}` : v;
      const chip = document.createElement("span");
      chip.className = "tag-pill tag-present mono";
      chip.textContent = lbl;
      wrap.appendChild(chip);
    });

    if (presentVars.length > maxShow) {
      const more = document.createElement("span");
      more.className = "tag-pill tag-overflow mono";
      more.textContent = state.lang === "zh" ? `+${presentVars.length - maxShow} 项` : `+${presentVars.length - maxShow} more`;
      wrap.appendChild(more);
    }

    const absents = [];
    if (audit.resprate_observed_hours === 0) {
      absents.push(state.lang === "zh" ? "¬ RespRate 未测" : "¬ RespRate absent");
    }
    if (rec.isLateGap) {
      absents.push(state.lang === "zh" ? "¬ 36–48h 无更新" : "¬ No 36–48h data");
    }
    if (st.Height == null) {
      absents.push(state.lang === "zh" ? "¬ 身高未填" : "¬ Height missing");
    }
    if (st.AdmissionWeight == null) {
      absents.push(state.lang === "zh" ? "¬ 体重未填" : "¬ Weight missing");
    }

    absents.forEach((txt) => {
      const chip = document.createElement("span");
      chip.className = "tag-pill tag-absent mono";
      chip.textContent = txt;
      wrap.appendChild(chip);
    });
  }

  function renderPrediction(data) {
    el("emptyResultState").classList.add("hidden");
    el("resultContent").classList.remove("hidden");

    el("resultStatusPill").classList.add("ready");
    el("resultStatusDot").className = "status-dot emerald";
    el("resultStatusText").textContent = I18N[state.lang].statusDone;

    const audit = data.data_audit || {};
    const rec = evaluateClinicalRegime(audit, data.trajectories || {});
    renderFeatureTags(data, rec);

    const banner = el("recommendBanner");
    banner.textContent = state.lang === "zh" ? rec.zh : rec.en;
    banner.className = `recommend-banner${rec.isWarn ? " banner-warn" : ""}`;

    const badgeTxt = I18N[state.lang].recBadge;
    const list = el("modelsList");
    list.innerHTML = "";
    (data.all_models || []).forEach((m, idx) => {
      const pct = Math.max(0, Math.min(100, m.calibrated_prob * 100));
      const metaObj = MODEL_LABELS[m.model] || {};
      const mLabel = metaObj[state.lang] || m.model;
      const mSub = state.lang === "zh" ? (metaObj.subZh || "") : (metaObj.subEn || "");
      const tierCode = (m.risk_tier && m.risk_tier.code) || "low";
      const tLabel = TIER_LABELS[tierCode] ? TIER_LABELS[tierCode][state.lang] : (state.lang === "zh" ? m.risk_tier.zh : m.risk_tier.en);
      const isRec = rec.recommendedModel && m.model === rec.recommendedModel;

      const card = document.createElement("div");
      card.className = `model-card${isRec ? " is-rec" : ""}`;
      card.innerHTML = `
        <div class="model-card-top">
          <div class="model-card-left">
            <span class="rank-num mono${isRec ? " active" : ""}">${idx + 1}</span>
            <div>
              <div class="model-title-row">
                <span class="model-title">${escapeHtml(mLabel)}</span>
                ${isRec ? `<span class="rec-badge">${escapeHtml(badgeTxt)}</span>` : ""}
              </div>
              <span class="model-sub">${escapeHtml(mSub)}</span>
            </div>
          </div>
          <div class="model-card-right">
            <span class="prob-value mono">${pct.toFixed(2)}%</span>
            <span class="tier-pill tier-${escapeHtml(tierCode)}">${escapeHtml(tLabel)}</span>
          </div>
        </div>
        <div class="prob-track"><div class="prob-fill fill-${escapeHtml(tierCode)}" style="width:${pct.toFixed(1)}%"></div></div>
      `;
      list.appendChild(card);
    });

    const eff = audit.effective_csr_observations != null ? audit.effective_csr_observations : 0;
    const vars = audit.observed_variables_count != null ? audit.observed_variables_count : 0;
    el("inputSummaryText").textContent =
      state.lang === "zh"
        ? `有效观测 ${eff} 条 · 覆盖 ${vars} / 32 项指标 · 本地推理完成`
        : `${eff} valid observations · ${vars} / 32 variables · computed locally`;

    renderAlerts(data.warnings || [], audit);
  }

  function formatClinicalAlert(w, audit) {
    const code = w && w.code;
    if (code === "landmark_and_calibration_scope") return null;
    if (code === "all_dynamic_missing") {
      return {
        level: "danger",
        text:
          state.lang === "zh"
            ? "未录入有效的 0–48 小时动态监测指标，当前结果仅基于基线特征估计。"
            : "No valid [0, 48 h) dynamic observations entered; estimates rely on baseline features only.",
      };
    }
    if (code === "high_sparsity") {
      const vars = audit && audit.observed_variables_count != null ? audit.observed_variables_count : 0;
      const missPct = audit && audit.grid_missing_rate_pct != null ? audit.grid_missing_rate_pct.toFixed(1) : null;
      return {
        level: "warning",
        text:
          state.lang === "zh"
            ? `48 小时监测网格空缺较多${missPct ? `（空缺率 ${missPct}%，` : "（"}覆盖 ${vars} / 32 项指标），补充更多连续记录可提升评估稳定度。`
            : `High 48-h grid sparsity${missPct ? ` (${missPct}% empty, ` : " ("}${vars} / 32 variables observed). Adding more continuous entries improves stability.`,
      };
    }
    if (code === "resprate_absent") {
      return {
        level: "info",
        text:
          state.lang === "zh"
            ? "未录入呼吸频率（RespRate），系统已按缺失项处理。"
            : "Respiratory rate (RespRate) was not entered and is handled as missing.",
      };
    }
    return {
      level: w.level || "warning",
      text: state.lang === "zh" ? w.zh : w.en,
    };
  }

  function renderAlerts(warnings, audit) {
    const rejected = (audit && audit.rejected_records) || [];
    const card = el("alertsCard");
    const wList = el("warningsList");
    const rWrap = el("rejectedWrap");
    const rBody = el("rejectedBody");
    wList.innerHTML = "";
    rBody.innerHTML = "";

    const clinicalWarnings = warnings
      .map((w) => formatClinicalAlert(w, audit))
      .filter((item) => item !== null);
    const hasWarnings = clinicalWarnings.length > 0;
    const hasRejected = rejected.length > 0;
    if (!hasWarnings && !hasRejected) {
      card.classList.add("hidden");
      return;
    }

    card.classList.remove("hidden");
    clinicalWarnings.forEach((item) => {
      const div = document.createElement("div");
      div.className = `warn-item warn-${item.level}`;
      div.textContent = item.text;
      wList.appendChild(div);
    });

    if (hasRejected) {
      rWrap.classList.remove("hidden");
      el("rejectedSummary").textContent =
        state.lang === "zh"
          ? `以下 ${rejected.length} 条异常记录未纳入计算：`
          : `${rejected.length} invalid or conflicting records were excluded:`;
      rejected.forEach((r) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td class="mono">${escapeHtml(String(r.time))}</td><td>${escapeHtml(String(r.parameter))}</td><td class="mono">${escapeHtml(String(r.raw_value))}</td><td>${escapeHtml(String(r.reason))}</td>`;
        rBody.appendChild(tr);
      });
    } else {
      rWrap.classList.add("hidden");
    }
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
