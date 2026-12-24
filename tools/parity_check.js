/* JS 浏览器引擎 vs Python 参考输出逐模型比对（本地研究核对）。 */
const fs = require("fs");
const path = require("path");

require("../web/liquid_bundle.js");
const { LiquidEngine } = require("../web/liquid_engine.js");

const engine = new LiquidEngine(globalThis.LIQ_BUNDLE);
const ref = JSON.parse(fs.readFileSync(path.join(__dirname, "parity_ref.json"), "utf8"));

const demoStatic = engine.demoCases().cases;
const cases = {
  demo_low: { ...demoStatic[0].static, events: demoStatic[0].events },
  demo_high: { ...demoStatic[1].static, events: demoStatic[1].events },
  demo_sparse: { ...demoStatic[2].static, events: demoStatic[2].events },
  edge: {
    Age: 95, Gender: "F", Height: 165, AdmissionWeight: 65,
    events: [
      { time_hours: 0.0, parameter: "Weight", value: 65.0 },
      { time_hours: 1.0, parameter: "HR", value: 80.0 },
      { time_hours: 2.0, parameter: "GCS", value: 10.5 },
      { time_hours: 3.0, parameter: "HR", value: 450.0 },
      { time_hours: 48.0, parameter: "HR", value: 85.0 },
      { time_hours: 5.0, parameter: "Temp", value: 37.0 },
      { time_hours: 5.0, parameter: "Temp", value: 38.5 },
    ],
  },
  stress_mask_drop: {
    ...demoStatic[1].static, events: demoStatic[1].events,
    simulation: { mask_resprate: true, random_drop_rate: 0.5, seed: 4701 },
  },
  bo_early: { ...demoStatic[1].static, events: demoStatic[1].events, simulation: { blackout_window: "early_0_12h", seed: 521201 } },
  bo_mid: { ...demoStatic[1].static, events: demoStatic[1].events, simulation: { blackout_window: "mid_18_30h", seed: 521201 } },
  bo_late: { ...demoStatic[1].static, events: demoStatic[1].events, simulation: { blackout_window: "late_36_48h", seed: 521201 } },
  bo_random: { ...demoStatic[1].static, events: demoStatic[1].events, simulation: { blackout_window: "random_12h", seed: 521201 } },
  combo_late_075: {
    ...demoStatic[1].static, events: demoStatic[1].events,
    simulation: { mask_resprate: true, blackout_window: "late_36_48h", random_drop_rate: 0.75, seed: 4775 },
  },
  all_dynamic_missing: { Age: 65, Gender: 1, events: [] },
};

const EXPECTED_DEMOS = {
  demo_low: 0.018039419379428816,
  demo_high: 0.9342063945160097,
  demo_sparse: 0.024816792917828435,
};

const maxDiff = {};
const issues = [];
for (const [key, body] of Object.entries(cases)) {
  let out;
  try {
    out = engine.predict(body);
  } catch (e) {
    issues.push(`${key}: threw ${e.status || ""} ${e.message}`);
    continue;
  }
  const r = ref[key];
  const by = {};
  out.all_models.forEach((m) => { by[m.model] = m; });
  for (const [model, v] of Object.entries(r.models)) {
    for (const f of ["raw", "cal"]) {
      const d = Math.abs(by[model][f === "raw" ? "raw_prob" : "calibrated_prob"] - v[f]);
      const kk = `${model}.${f}`;
      maxDiff[kk] = Math.max(maxDiff[kk] || 0, d);
    }
  }
  for (const f of ["effective_csr_observations", "rejected_count", "conflict_cells_count", "all_dynamic_missing", "resprate_observed_hours", "grid_missing_rate_pct", "observed_variables_count"]) {
    if (out.data_audit[f] !== r.audit[f]) issues.push(`${key}.audit.${f}: js=${JSON.stringify(out.data_audit[f])} py=${JSON.stringify(r.audit[f])}`);
  }
  if (JSON.stringify(out.data_audit.blackout_hours) !== JSON.stringify(r.audit.blackout_hours)) {
    issues.push(`${key}.blackout_hours js=${JSON.stringify(out.data_audit.blackout_hours)} py=${JSON.stringify(r.audit.blackout_hours)}`);
  }
  if (out.data_audit.blackout_removed_observations !== r.audit.blackout_removed_observations) {
    issues.push(`${key}.blackout_removed js=${out.data_audit.blackout_removed_observations} py=${r.audit.blackout_removed_observations}`);
  }
  for (const f of ["Age", "Gender", "Height", "AdmissionWeight", "age_topcoded"]) {
    if (out.static_clean[f] !== r.static_clean[f]) issues.push(`${key}.static.${f}: js=${JSON.stringify(out.static_clean[f])} py=${JSON.stringify(r.static_clean[f])}`);
  }
  if (EXPECTED_DEMOS[key]) {
    const d = Math.abs(out.primary_cfc.calibrated_prob - EXPECTED_DEMOS[key]);
    if (d > 1e-5) issues.push(`${key}: cfc cal diff vs 51-report ${d}`);
  }
}

let errStatus = null;
try { engine.predict({ Age: 16, Gender: 1, events: [{ time_hours: 1.0, parameter: "HR", value: 80 }] }); } catch (e) { errStatus = e.status; }
if (errStatus !== ref._invalid_age_status) issues.push(`invalid age status js=${errStatus} py=${ref._invalid_age_status}`);
errStatus = null;
try { engine.predict({ ...demoStatic[1].static, events: demoStatic[1].events, simulation: { blackout_window: "invalid_window" } }); } catch (e) { errStatus = e.status; }
if (errStatus !== ref._invalid_blackout_status) issues.push(`invalid blackout status js=${errStatus} py=${ref._invalid_blackout_status}`);

const treeLike = Object.entries(maxDiff).filter(([k]) => k.startsWith("LightGBM") || k.startsWith("LR_"));
const nn = Object.entries(maxDiff).filter(([k]) => !(k.startsWith("LightGBM") || k.startsWith("LR_")));
const fmt = (arr) => arr.map(([k, v]) => `${k}=${v.toExponential(2)}`).join(" ");
console.log("max |Δ| 树/LR:", fmt(treeLike));
console.log("max |Δ| 序列网络:", fmt(nn));
console.log("issues:", issues.length ? "\n - " + issues.join("\n - ") : "none");
process.exit(issues.length ? 1 : 0);
