(() => {
  "use strict";

  const engine = new window.LiquidEngine(window.LIQ_BUNDLE);

  const I18N = {
    zh: {
      docTitle: "ICU 成人患者 48 小时预后风险评估工具（临床试用版）",
      brandBadge: "48h 临床试用",
      appTitle: "ICU 成人患者 48 小时预后风险评估工具（临床试用版）",
      noticeText: "仅限院内科研试用参考，不作为独立临床诊疗依据；适用对象：入 ICU 满 48 小时仍存活且在科的成人患者（≥ 18 岁）。",
      guideTitle: "如何使用",
      guideHint: "点击折叠 / 展开",
      step1Title: "1. 确认适用对象",
      step1Body: "入 ICU 满 48 小时且仍存活在科的成人患者（≥ 18 岁）；不支持入科 48 小时前的实时预警。",
      step2Title: "2. 录入前 48 小时数据",
      step2Body: "在左侧填写 4 项基线特征（缺失项可留空），通过「手动录入」或「CSV 导入」添加入科 [0, 48) 小时内的监测与检验记录（涵盖 32 项常用 ICU 指标，系统自动校验单位与合理范围）。",
      step3Title: "3. 查看多模型风险评估",
      step3Body: "点击「开始评估风险」，右侧即时展示 5 个已锁定模型的院内死亡预测概率与低/中/高风险分层，供临床团队参考。",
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
      resultsChip: "5 个模型院内死亡风险概率",
      emptyResultText: "请在左侧录入患者信息并点击「开始评估风险」",
      colModel: "模型",
      colProb: "预测院内死亡概率",
      colTier: "风险分层",
      recBadge: "优先参考",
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
      modelGuideFoot: "注：以上推荐依据回顾性跨库验证规律自动匹配，仅作临床试用参考。",
      alertsTitle: "数据异常与提示",
      colRawVal: "原值",
      colReason: "原因",
    },
    en: {
      docTitle: "48-Hour ICU Adult Prognostic Risk Assessment Tool (Clinical Pilot)",
      brandBadge: "48h Pilot",
      appTitle: "48-Hour ICU Adult Prognostic Risk Assessment Tool (Clinical Pilot)",
      noticeText: "For internal research pilot reference only; not an independent clinical decision tool. Eligible: adult ICU patients (≥ 18 yr) alive and in-ICU at 48 hours post-admission.",
      guideTitle: "How to Use",
      guideHint: "Click to collapse / expand",
      step1Title: "1. Confirm Eligibility",
      step1Body: "Adult patients (≥ 18 years) alive and still in the ICU at 48 hours post-admission. Not intended for real-time prediction before hour 48.",
      step2Title: "2. Enter First 48-h Data",
      step2Body: "Fill in the 4 baseline fields on the left (leave blank if missing), then add [0, 48) h observations via Manual Entry or CSV Import (32 standard ICU variables; units and ranges are checked automatically).",
      step3Title: "3. Review Risk Estimates",
      step3Body: "Click 'Estimate Risk' to view predicted in-hospital mortality probabilities and Low / Moderate / High risk tiers across all 5 locked models.",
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
      resultsChip: "5-Model In-Hospital Mortality Risk",
      emptyResultText: "Enter patient data on the left and click 'Estimate Risk'.",
      colModel: "Model",
      colProb: "Predicted Mortality Risk",
      colTier: "Risk Tier",
      recBadge: "Recommended",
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
      modelGuideFoot: "Note: Recommendations are matched automatically from retrospective cross-database findings for clinical pilot reference only.",
      alertsTitle: "Data Quality Notices",
      colRawVal: "Raw Value",
      colReason: "Reason",
    },
  };

  const MODEL_LABELS = {
    CfC_事件_真实时间: { zh: "液态神经网络 (CfC)", en: "Liquid Neural Network (CfC)" },
    LightGBM: { zh: "梯度提升树 (LightGBM)", en: "Gradient-Boosted Trees (LightGBM)" },
    LSTM_事件: { zh: "长短期记忆网络 (LSTM)", en: "LSTM Network" },
    GRUD_事件: { zh: "缺失衰减循环网络 (GRU-D)", en: "GRU-D Network" },
    LR_104特征: { zh: "逻辑回归 (LR)", en: "Logistic Regression (LR)" },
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
      const wNote = r.feature_name === "Weight" ? "；t = 0 h 体重请填入左侧「入科体重」" : "";
      el("ruleHintBar").textContent = `单位：${r.unit} ｜ 有效范围：${loStr} 且 ${hiStr}${intStr}${wNote}`;
    } else {
      const intStr = r.integer_required ? " · integer only" : "";
      const wNote = r.feature_name === "Weight" ? " · enter t = 0 h weight under Admission Weight" : "";
      el("ruleHintBar").textContent = `Unit: ${r.unit} | Valid range: ${loEn} and ${hiEn}${intStr}${wNote}`;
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
        <td>${ev.time_hours.toFixed(2)}</td>
        <td><strong>${escapeHtml(label)}</strong></td>
        <td>${ev.value}</td>
        <td>${escapeHtml(unit)}</td>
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
        zh: `当前监测高度稀疏（覆盖 ${vars} / 32 项指标、${eff} 条记录${lateNoteZh}）：概率稳健性优先参考液态神经网络 (CfC)；若侧重危重患者排序分诊，请同步参考梯度提升树 (LightGBM)。`,
        en: `Highly sparse monitoring (${vars} / 32 variables, ${eff} records${lateNoteEn}): prefer Liquid Neural Network (CfC) for probability stability, and cross-check LightGBM for triage ranking.`,
      };
    }

    if (isLateGap) {
      return {
        recommendedModel: "LSTM_事件",
        isWarn: false,
        zh: "检测到末段 36–48 小时无有效记录：优先参考长短期记忆网络 (LSTM)（对末段数据中断最稳健）；若侧重患者排序可同步参考 LightGBM。",
        en: "No valid records in hours 36–48: prefer LSTM for the best robustness to late monitoring interruptions, and cross-check LightGBM for ranking.",
      };
    }

    if (audit.resprate_observed_hours === 0) {
      return {
        recommendedModel: "LightGBM",
        isWarn: false,
        zh: "当前缺少呼吸频率 (RespRate) 记录，其余监测相对充足：优先参考梯度提升树 (LightGBM)（综合排序最高）；CfC 与 LSTM 受呼吸频率缺失影响最小。",
        en: "Respiratory rate (RespRate) is absent while other monitoring is adequate: prefer LightGBM (highest overall ranking); CfC and LSTM are least sensitive to missing RespRate.",
      };
    }

    return {
      recommendedModel: "LightGBM",
      isWarn: false,
      zh: `当前覆盖 0–48 小时多时段监测（${vars} / 32 项指标，${eff} 条记录）：优先参考梯度提升树 (LightGBM)，综合排序与概率准确度整体最优。`,
      en: `Multi-window 0–48 h monitoring (${vars} / 32 variables, ${eff} records): prefer Gradient-Boosted Trees (LightGBM) for the strongest overall ranking and calibration.`,
    };
  }

  function renderPrediction(data) {
    el("emptyResultState").classList.add("hidden");
    el("resultContent").classList.remove("hidden");

    const audit = data.data_audit || {};
    const rec = evaluateClinicalRegime(audit, data.trajectories || {});
    const banner = el("recommendBanner");
    banner.textContent = state.lang === "zh" ? rec.zh : rec.en;
    banner.className = `recommend-banner${rec.isWarn ? " banner-warn" : ""}`;

    const badgeTxt = I18N[state.lang].recBadge;
    const tbody = el("modelsTableBody");
    tbody.innerHTML = "";
    (data.all_models || []).forEach((m) => {
      const pct = Math.max(0, Math.min(100, m.calibrated_prob * 100));
      const mLabelObj = MODEL_LABELS[m.model];
      const mLabel = mLabelObj ? mLabelObj[state.lang] : m.model;
      const tierCode = (m.risk_tier && m.risk_tier.code) || "low";
      const tLabel = TIER_LABELS[tierCode] ? TIER_LABELS[tierCode][state.lang] : (state.lang === "zh" ? m.risk_tier.zh : m.risk_tier.en);
      const isRec = rec.recommendedModel && m.model === rec.recommendedModel;

      const tr = document.createElement("tr");
      if (isRec) tr.className = "row-recommended";
      tr.innerHTML = `
        <td class="model-name">
          <div class="model-cell-wrap">
            <span>${escapeHtml(mLabel)}</span>
            ${isRec ? `<span class="rec-badge">${escapeHtml(badgeTxt)}</span>` : ""}
          </div>
        </td>
        <td class="prob-cell">
          <div class="prob-row">
            <span class="prob-value">${pct.toFixed(2)}%</span>
            <div class="prob-track"><div class="prob-fill fill-${escapeHtml(tierCode)}" style="width:${pct.toFixed(1)}%"></div></div>
          </div>
        </td>
        <td class="col-right"><span class="tier-pill tier-${escapeHtml(tierCode)}">${escapeHtml(tLabel)}</span></td>
      `;
      tbody.appendChild(tr);
    });

    const eff = audit.effective_csr_observations != null ? audit.effective_csr_observations : 0;
    const vars = audit.observed_variables_count != null ? audit.observed_variables_count : 0;
    el("inputSummaryText").textContent =
      state.lang === "zh"
        ? `本次有效输入：${eff} 条记录，覆盖 ${vars} / 32 项指标。`
        : `Valid input used: ${eff} records across ${vars} / 32 variables.`;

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
        tr.innerHTML = `<td>${escapeHtml(String(r.time))}</td><td>${escapeHtml(String(r.parameter))}</td><td>${escapeHtml(String(r.raw_value))}</td><td>${escapeHtml(String(r.reason))}</td>`;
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
