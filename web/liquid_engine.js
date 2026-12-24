/* 浏览器端推理引擎：model_runtime.py 的纯 JS 移植（同一清洗规则 / 同一冻结权重 / 同一校准器）。
 * 无任何外部依赖与网络请求；模型权重来自 liquid_bundle.js（float32 Base64）。
 */
(function (root) {
  "use strict";

  const FEATURE_NAMES = [
    "ALP", "ALT", "AST", "Albumin", "BUN", "Bilirubin", "Cholesterol", "Creatinine",
    "DiasABP", "FiO2", "GCS", "Glucose", "HCO3", "HCT", "HR", "K",
    "Lactate", "MAP", "NIDiasABP", "NIMAP", "NISysABP", "Na", "PaCO2", "PaO2",
    "Platelets", "RespRate", "SaO2", "SysABP", "Temp", "WBC", "Weight", "pH",
  ];
  const FEATURE_TO_IDX = {};
  FEATURE_NAMES.forEach((n, i) => { FEATURE_TO_IDX[n] = i; });
  const STATIC_COLS = ["Age", "Gender", "Height", "AdmissionWeight"];
  const STATIC_MISSING_COLS = STATIC_COLS.map((c) => `${c}_missing`);
  const VALID_BLACKOUT_WINDOWS = new Set(["none", "early_0_12h", "mid_18_30h", "late_36_48h", "random_12h"]);
  const N_HOURS = 48;
  const N_FEAT = 32;
  const WINDOW_SECONDS = 172800;

  const f32 = Math.fround;

  function pyRound(x) {
    if (!Number.isFinite(x)) return x;
    const fl = Math.floor(x);
    const diff = x - fl;
    if (diff > 0.5) return fl + 1;
    if (diff < 0.5) return fl;
    return fl % 2 === 0 ? fl : fl + 1;
  }

  function roundTo(x, nd) {
    const s = Math.pow(10, nd);
    return pyRound(x * s) / s;
  }

  function fmtG(x) {
    if (Number.isNaN(x)) return "nan";
    if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
    if (x === 0) return "0";
    const a = Math.abs(x);
    if (a >= 1e6 || a < 1e-4) {
      let s = x.toExponential(5);
      let [m, e] = s.split("e");
      m = m.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
      const ex = Number(e);
      return m + "e" + (ex >= 0 ? "+" : "-") + String(Math.abs(ex)).padStart(2, "0");
    }
    let s = x.toPrecision(6);
    return s.indexOf(".") >= 0 ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
  }

  function pyFloatStr(x) {
    if (Number.isNaN(x)) return "nan";
    if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
    if (Number.isInteger(x) && Math.abs(x) < 1e16) return String(x) + ".0";
    return String(x);
  }

  function sigmoid(x) { return 1.0 / (1.0 + Math.exp(-x)); }
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function safeLogit(p) {
    const pc = clamp(p, 1e-6, 1 - 1e-6);
    return Math.log(pc / (1.0 - pc));
  }
  function safeExpit(x) { return 1.0 / (1.0 + Math.exp(-clamp(x, -35.0, 35.0))); }
  function silu(x) { return x / (1.0 + Math.exp(-x)); }
  function gelu(x) {
    return 0.5 * x * (1.0 + Math.tanh(Math.sqrt(2.0 / Math.PI) * (x + 0.044715 * x * x * x)));
  }

  class EngineError extends Error {
    constructor(status, message) { super(message); this.status = status; }
  }

  /* ---------- numpy RandomState (MT19937) 兼容实现 ---------- */
  class MT19937 {
    constructor(seed) {
      this.mt = new Uint32Array(624);
      this.mti = 624;
      this._seed(seed >>> 0);
    }
    _seed(s) {
      const mt = this.mt;
      mt[0] = s >>> 0;
      for (let i = 1; i < 624; i++) {
        const prev = mt[i - 1];
        mt[i] = (Math.imul(1812433253, prev ^ (prev >>> 30)) + i) >>> 0;
      }
      this.mti = 624;
    }
    _gen() {
      const mt = this.mt;
      if (this.mti >= 624) {
        for (let i = 0; i < 624; i++) {
          const y = (mt[i] & 0x80000000) | (mt[(i + 1) % 624] & 0x7fffffff);
          let v = mt[(i + 397) % 624] ^ (y >>> 1);
          if (y & 1) v ^= 0x9908b0df;
          mt[i] = v >>> 0;
        }
        this.mti = 0;
      }
      let y = mt[this.mti++];
      y ^= y >>> 11;
      y ^= (y << 7) & 0x9d2c5680;
      y ^= (y << 15) & 0xefc60000;
      y ^= y >>> 18;
      return y >>> 0;
    }
    rand() {
      const a = this._gen();
      const b = this._gen();
      return ((a >>> 5) * 67108864.0 + (b >>> 6)) / 9007199254740992.0;
    }
    randint(low, high) {
      const mx = high - low - 1;
      let mask = mx | (mx >>> 1);
      mask |= mask >>> 2;
      mask |= mask >>> 4;
      mask |= mask >>> 8;
      mask |= mask >>> 16;
      mask >>>= 0;
      for (;;) {
        const v = (this._gen() & mask) >>> 0;
        if (v <= mx) return low + v;
      }
    }
  }

  /* ---------- LightGBM 文本树推理 ---------- */
  class PureLGBM {
    constructor(featureNames, trees) {
      this.featureNames = featureNames;
      this.trees = trees;
      this.nParams = trees.reduce((acc, t) => acc + t.leaf_value.length, 0);
    }
    static fromText(text) {
      let featureNames = [];
      const blocks = [];
      let cur = null;
      for (const line of text.split(/\r?\n/)) {
        if (line.startsWith("feature_names=") && cur === null) {
          featureNames = line.slice("feature_names=".length).trim().split(/\s+/).filter(Boolean);
        } else if (line.startsWith("Tree=")) {
          cur = {};
          blocks.push(cur);
        } else if (line === "end of trees") {
          break;
        } else if (cur !== null && line.indexOf("=") >= 0) {
          const i = line.indexOf("=");
          cur[line.slice(0, i)] = line.slice(i + 1);
        }
      }
      const trees = blocks.map((b) => {
        if (Number(b.num_leaves) === 1) {
          return { single: true, leaf_value: [Number(b.leaf_value)] };
        }
        return {
          single: false,
          split_feature: b.split_feature.trim().split(/\s+/).map(Number),
          threshold: b.threshold.trim().split(/\s+/).map(Number),
          decision_type: b.decision_type.trim().split(/\s+/).map(Number),
          left_child: b.left_child.trim().split(/\s+/).map(Number),
          right_child: b.right_child.trim().split(/\s+/).map(Number),
          leaf_value: b.leaf_value.trim().split(/\s+/).map(Number),
        };
      });
      return new PureLGBM(featureNames, trees);
    }
    predictProba(xRow) {
      let score = 0.0;
      for (const t of this.trees) {
        if (t.single) { score += t.leaf_value[0]; continue; }
        let node = 0;
        const sf = t.split_feature, th = t.threshold, dt = t.decision_type;
        const lc = t.left_child, rc = t.right_child;
        while (node >= 0) {
          let val = xRow[sf[node]];
          const d = dt[node];
          const mtype = (d >> 2) & 3;
          const defaultLeft = (d & 2) !== 0;
          if (Number.isNaN(val)) {
            if (mtype === 2) { node = defaultLeft ? lc[node] : rc[node]; continue; }
            val = 0.0;
          } else if (mtype === 1 && val === 0.0) {
            node = defaultLeft ? lc[node] : rc[node];
            continue;
          }
          node = val <= th[node] ? lc[node] : rc[node];
        }
        score += t.leaf_value[~node];
      }
      return 1.0 / (1.0 + Math.exp(-clamp(score, -35.0, 35.0)));
    }
  }

  /* ---------- L2 逻辑回归 ---------- */
  class PureLR {
    constructor(d) {
      this.featureOrder = d["特征顺序"];
      this.medians = d["开发组中位数"].slice();
      this.mean = d["标准化均值"].slice();
      this.scale = d["标准化除数"].slice();
      this.coef = d["回归系数"].slice();
      this.intercept = Number(d["截距"][0]);
      this.nParams = this.coef.length + 1;
    }
    predictProba(xRow) {
      let logit = this.intercept;
      for (let i = 0; i < this.coef.length; i++) {
        let v = xRow[i];
        if (Number.isNaN(v)) v = this.medians[i];
        logit += ((v - this.mean[i]) / this.scale[i]) * this.coef[i];
      }
      return 1.0 / (1.0 + Math.exp(-clamp(logit, -35.0, 35.0)));
    }
  }

  function b64ToFloat32(b64) {
    const bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Float32Array(bytes.buffer, 0, bytes.length / 4);
  }

  function linear(x, w, b) {
    const outN = b.length;
    const inN = x.length;
    const y = new Float64Array(outN);
    for (let o = 0; o < outN; o++) {
      let s = 0.0;
      const off = o * inN;
      for (let i = 0; i < inN; i++) s += x[i] * w[off + i];
      y[o] = s + b[o];
    }
    return y;
  }

  function layerNorm(x, w, b, eps) {
    const n = x.length;
    let mean = 0.0;
    for (let i = 0; i < n; i++) mean += x[i];
    mean /= n;
    let vsum = 0.0;
    for (let i = 0; i < n; i++) { const d = x[i] - mean; vsum += d * d; }
    const inv = 1.0 / Math.sqrt(vsum / n + eps);
    const y = new Float64Array(n);
    for (let i = 0; i < n; i++) y[i] = (x[i] - mean) * inv * w[i] + b[i];
    return y;
  }

  /* ---------- 序列模型（CfC / LSTM / GRU-D） ---------- */
  class DeepModel {
    constructor(spec) {
      this.spec = spec;
      this.family = spec.family;
      this.config = spec.config;
      this.constantDt = spec.constant_dt;
      this.maskOnly = spec.mask_only;
      this.pre = spec.preproc;
      this.w = {};
      for (const k of Object.keys(spec.weights)) this.w[k] = b64ToFloat32(spec.weights[k].b64);
      this.nParams = spec.n_params;
      this.hidden = spec.config.hidden_size;
    }
    get(name) { return this.w[name]; }

    transform(staticRow, seq) {
      const L = seq.times.length;
      const staticZ = new Float64Array(8);
      for (let i = 0; i < 4; i++) {
        let v = staticRow[i];
        if (Number.isNaN(v)) v = this.pre.static_medians[i];
        v = f32(v);
        staticZ[i] = this.maskOnly
          ? 0.0
          : f32(f32(v - f32(this.pre.static_mean[i])) / f32(this.pre.static_scale[i]));
        staticZ[4 + i] = staticRow[4 + i];
      }
      const zObs = new Float64Array(L * N_FEAT);
      const zFfill = new Float64Array(L * N_FEAT);
      const zLastPrev = new Float64Array(L * N_FEAT);
      if (!this.maskOnly) {
        const lastV = new Float64Array(N_FEAT);
        for (let k = 0; k < L; k++) {
          for (let j = 0; j < N_FEAT; j++) {
            const idx = k * N_FEAT + j;
            zLastPrev[idx] = lastV[j];
            if (seq.mask[idx] === 1) {
              const z = f32(f32(f32(seq.values[idx]) - f32(this.pre.dyn_mean[j])) / f32(this.pre.dyn_scale[j]));
              zObs[idx] = z;
              lastV[j] = z;
            }
            zFfill[idx] = lastV[j];
          }
        }
      }
      const dt = seq.dt.slice();
      if (this.constantDt) for (let k = 0; k < L; k++) dt[k] = 1.0;
      return { staticZ, zObs, zFfill, zLastPrev, dt, delta: seq.delta, mask: seq.mask, L };
    }

    forward(tr) {
      if (this.family === "CfC") return this.forwardCfc(tr);
      if (this.family === "LSTM") return this.forwardLstm(tr);
      return this.forwardGrud(tr);
    }

    _head(h, staticZ) {
      const H = h.length;
      const headIn = new Float64Array(H + 8);
      headIn.set(h, 0);
      headIn.set(staticZ, H);
      return linear(headIn, this.get("head.weight"), this.get("head.bias"))[0];
    }

    forwardCfc(tr) {
      const H = this.hidden;
      const inDim = N_FEAT * 2 + 8;
      const useGelu = this.config.backbone_act === "gelu";
      let h = new Float64Array(H);
      const x = new Float64Array(inDim + H);
      for (let t = 0; t < tr.L; t++) {
        for (let j = 0; j < N_FEAT; j++) x[j] = tr.zFfill[t * N_FEAT + j];
        for (let j = 0; j < N_FEAT; j++) x[N_FEAT + j] = tr.mask[t * N_FEAT + j];
        for (let j = 0; j < 8; j++) x[N_FEAT * 2 + j] = tr.staticZ[j];
        for (let j = 0; j < H; j++) x[inDim + j] = h[j];

        const g = linear(x, this.get("b0.weight"), this.get("b0.bias"));
        for (let i = 0; i < g.length; i++) g[i] = useGelu ? gelu(g[i]) : silu(g[i]);
        const ff1 = linear(g, this.get("ff1.weight"), this.get("ff1.bias"));
        const ff2 = linear(g, this.get("ff2.weight"), this.get("ff2.bias"));
        const ta = linear(g, this.get("time_a.weight"), this.get("time_a.bias"));
        const tb = linear(g, this.get("time_b.weight"), this.get("time_b.bias"));
        const dtT = tr.dt[t];
        const hNew = new Float64Array(H);
        for (let i = 0; i < H; i++) {
          const ti = sigmoid(ta[i] * dtT + tb[i]);
          hNew[i] = Math.tanh(ff1[i]) * (1.0 - ti) + ti * Math.tanh(ff2[i]);
        }
        h = hNew;
      }
      return this._head(layerNorm(h, this.get("norm.weight"), this.get("norm.bias"), 1e-5), tr.staticZ);
    }

    forwardLstm(tr) {
      const H = this.hidden;
      const inDim = N_FEAT * 2 + 8;
      const wIH = this.get("lstm.weight_ih_l0");
      const wHH = this.get("lstm.weight_hh_l0");
      const bIH = this.get("lstm.bias_ih_l0");
      const bHH = this.get("lstm.bias_hh_l0");
      let h = new Float64Array(H);
      let c = new Float64Array(H);
      const x = new Float64Array(inDim);
      const gates = new Float64Array(4 * H);
      for (let t = 0; t < tr.L; t++) {
        for (let j = 0; j < N_FEAT; j++) x[j] = tr.zFfill[t * N_FEAT + j];
        for (let j = 0; j < N_FEAT; j++) x[N_FEAT + j] = tr.mask[t * N_FEAT + j];
        for (let j = 0; j < 8; j++) x[N_FEAT * 2 + j] = tr.staticZ[j];
        for (let o = 0; o < 4 * H; o++) {
          let s = bIH[o] + bHH[o];
          const offI = o * inDim;
          for (let i = 0; i < inDim; i++) s += x[i] * wIH[offI + i];
          const offH = o * H;
          for (let i = 0; i < H; i++) s += h[i] * wHH[offH + i];
          gates[o] = s;
        }
        for (let i = 0; i < H; i++) {
          const ig = sigmoid(gates[i]);
          const fg = sigmoid(gates[H + i]);
          const gg = Math.tanh(gates[2 * H + i]);
          const og = sigmoid(gates[3 * H + i]);
          c[i] = fg * c[i] + ig * gg;
          h[i] = og * Math.tanh(c[i]);
        }
      }
      return this._head(layerNorm(h, this.get("norm.weight"), this.get("norm.bias"), 1e-5), tr.staticZ);
    }

    forwardGrud(tr) {
      const H = this.hidden;
      const inDim = N_FEAT * 2 + 8;
      const wDx = this.get("w_dx");
      const bDx = this.get("b_dx");
      const wDh = this.get("dh.weight");
      const bDh = this.get("dh.bias");
      let h = new Float64Array(H);
      const inp = new Float64Array(inDim);
      const zrIn = new Float64Array(inDim + H);
      const nIn = new Float64Array(inDim + H);
      const hHat = new Float64Array(H);
      for (let t = 0; t < tr.L; t++) {
        for (let j = 0; j < N_FEAT; j++) {
          const d = tr.delta[t * N_FEAT + j];
          const gammaX = Math.exp(-Math.min(Math.max(0.0, d * wDx[j] + bDx[j]), 50.0));
          const m = tr.mask[t * N_FEAT + j];
          inp[j] = m * tr.zObs[t * N_FEAT + j] + (1.0 - m) * (gammaX * tr.zLastPrev[t * N_FEAT + j]);
        }
        for (let i = 0; i < H; i++) {
          const g = Math.exp(-Math.min(Math.max(0.0, tr.dt[t] * wDh[i] + bDh[i]), 50.0));
          hHat[i] = g * h[i];
        }
        for (let j = 0; j < N_FEAT; j++) inp[N_FEAT + j] = tr.mask[t * N_FEAT + j];
        for (let j = 0; j < 8; j++) inp[N_FEAT * 2 + j] = tr.staticZ[j];

        zrIn.set(inp, 0);
        for (let i = 0; i < H; i++) zrIn[inDim + i] = hHat[i];
        const gates = linear(zrIn, this.get("zr.weight"), this.get("zr.bias"));
        const zGate = new Float64Array(H);
        const rGate = new Float64Array(H);
        for (let i = 0; i < H; i++) {
          zGate[i] = sigmoid(gates[i]);
          rGate[i] = sigmoid(gates[H + i]);
        }
        nIn.set(inp, 0);
        for (let i = 0; i < H; i++) nIn[inDim + i] = rGate[i] * hHat[i];
        const nCand = linear(nIn, this.get("n_proj.weight"), this.get("n_proj.bias"));
        const hNew = new Float64Array(H);
        for (let i = 0; i < H; i++) hNew[i] = (1.0 - zGate[i]) * hHat[i] + zGate[i] * Math.tanh(nCand[i]);
        h = hNew;
      }
      return this._head(layerNorm(h, this.get("norm.weight"), this.get("norm.bias"), 1e-5), tr.staticZ);
    }
  }

  /* ---------- 时间解析 ---------- */
  function parseTimeToSeconds(ev) {
    const hasVal = (v) => v !== null && v !== undefined && String(v).trim() !== "";
    if (hasVal(ev.time_seconds)) {
      const sec = Number(ev.time_seconds);
      if (!Number.isFinite(sec)) throw new Error("time_seconds 非法");
      return [pyRound(sec), `${sec}s`];
    }
    if (hasVal(ev.time_minutes)) {
      const mins = Number(ev.time_minutes);
      if (!Number.isFinite(mins)) throw new Error("time_minutes 非法");
      return [pyRound(mins * 60.0), `${mins}m`];
    }
    if (hasVal(ev.time_hours)) {
      const hrs = Number(ev.time_hours);
      if (!Number.isFinite(hrs)) throw new Error("time_hours 非法");
      return [pyRound(hrs * 3600.0), `${hrs}h`];
    }
    if (hasVal(ev.time_hhmm)) {
      const raw = String(ev.time_hhmm).trim();
      const m = /^(-?\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(raw);
      if (!m) throw new Error(`无法识别的 HH:MM 时间格式: ${raw}`);
      const hh = parseInt(m[1], 10);
      const mm = parseInt(m[2], 10);
      const ss = m[3] ? parseInt(m[3], 10) : 0;
      if (mm >= 60 || ss >= 60) throw new Error(`分钟或秒超出 0-59: ${raw}`);
      const sign = hh < 0 ? -1 : 1;
      return [sign * (Math.abs(hh) * 3600 + mm * 60 + ss), raw];
    }
    throw new Error("缺少时间字段（请提供 time_hours / time_minutes / time_seconds / time_hhmm）");
  }

  /* ---------- 静态特征清洗 ---------- */
  const NUM_RE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

  function pyFloat(value, label) {
    if (typeof value === "number") return value;
    if (typeof value === "string") {
      const s = value.trim();
      if (NUM_RE.test(s)) return Number(s);
      throw new EngineError(400, `could not convert string to float: '${s}' (${label})`);
    }
    throw new EngineError(400, `could not convert to float: ${String(value)} (${label})`);
  }

  function parseGender(val) {
    if (val === null || val === undefined) return [NaN, null];
    if (typeof val === "string" && val.trim() === "") return [NaN, null];
    if (typeof val === "number") {
      if (Number.isNaN(val)) return [NaN, null];
      if (val === 0 || val === 1) return [Math.trunc(val), null];
      return [NaN, `Gender 取值 '${pyFloatStr(val)}' 不在 0(女)/1(男) 编码内，已按缺失处理。`];
    }
    const s = String(val).trim().toLowerCase();
    if (["0", "0.0", "f", "female", "woman", "女"].indexOf(s) >= 0) return [0, null];
    if (["1", "1.0", "m", "male", "man", "男"].indexOf(s) >= 0) return [1, null];
    return [NaN, `Gender 取值 '${String(val)}' 无法识别，已按缺失处理。`];
  }

  function harmonizeStatic(age, gender, height, admissionWeight, rules) {
    const warnings = [];
    const rejected = [];
    const ageCap = rules.age_cap != null ? Number(rules.age_cap) : 90;
    const hLo = rules.ranges.Height[0], hHi = rules.ranges.Height[1];
    const wLo = rules.ranges.AdmissionWeight[0], wHi = rules.ranges.AdmissionWeight[1];

    let ageVal = NaN;
    let ageTopcoded = false;
    if (age !== null && age !== undefined && !(typeof age === "string" && age.trim() === "")) {
      const af = pyFloat(age, "Age");
      if (Number.isFinite(af)) {
        if (af < 18.0) {
          throw new EngineError(422, `Age=${fmtG(af)} < 18: 本模型仅适用于成人 ICU 队列（>= 18 岁） / Model applies only to adult ICU patients (age >= 18).`);
        }
        if (af > ageCap) {
          ageVal = ageCap;
          ageTopcoded = true;
          warnings.push({
            level: "info", code: "age_topcoded",
            en: `Input age ${fmtG(af)} yr was top-coded to ${fmtG(ageCap)} yr per PhysioNet 2012 & MIMIC-IV de-identification rules.`,
            zh: `输入年龄 ${fmtG(af)} 岁已按两库脱敏封顶规则自动编码为 ${fmtG(ageCap)} 岁。`,
          });
        } else {
          ageVal = af;
        }
      } else {
        rejected.push({ time: "baseline", parameter: "Age", raw_value: String(age), reason: "非有限数值" });
      }
    }

    const gRes = parseGender(gender);
    const gVal = gRes[0], gWarn = gRes[1];
    if (gWarn) {
      rejected.push({ time: "baseline", parameter: "Gender", raw_value: String(gender), reason: gWarn });
      warnings.push({ level: "warning", code: "invalid_gender", en: "Unrecognized Gender input treated as missing.", zh: gWarn });
    }

    let hVal = NaN;
    if (height !== null && height !== undefined && !(typeof height === "string" && height.trim() === "")) {
      const hf = pyFloat(height, "Height");
      if (Number.isFinite(hf) && hLo <= hf && hf <= hHi) {
        hVal = hf;
      } else {
        const reason = `身高 ${String(height)} cm 超出有效范围 [${hLo}, ${hHi}]，已按缺失处理。`;
        rejected.push({ time: "baseline", parameter: "Height", raw_value: String(height), reason });
        warnings.push({
          level: "warning", code: "height_out_of_range",
          en: `Height ${String(height)} cm is outside [${hLo}, ${hHi}] cm and was set to missing.`,
          zh: reason,
        });
      }
    }

    let wVal = NaN;
    if (admissionWeight !== null && admissionWeight !== undefined && !(typeof admissionWeight === "string" && admissionWeight.trim() === "")) {
      const wf = pyFloat(admissionWeight, "AdmissionWeight");
      if (Number.isFinite(wf) && wLo <= wf && wf <= wHi) {
        wVal = wf;
      } else {
        const reason = `入科体重 ${String(admissionWeight)} kg 超出有效范围 [${wLo}, ${wHi}]，已按缺失处理。`;
        rejected.push({ time: "baseline", parameter: "AdmissionWeight", raw_value: String(admissionWeight), reason });
        warnings.push({
          level: "warning", code: "weight_out_of_range",
          en: `AdmissionWeight ${String(admissionWeight)} kg is outside [${wLo}, ${wHi}] kg and was set to missing.`,
          zh: reason,
        });
      }
    }

    const row = new Float64Array(8);
    row[0] = ageVal; row[1] = gVal; row[2] = hVal; row[3] = wVal;
    row[4] = Number.isNaN(ageVal) ? 1 : 0;
    row[5] = Number.isNaN(gVal) ? 1 : 0;
    row[6] = Number.isNaN(hVal) ? 1 : 0;
    row[7] = Number.isNaN(wVal) ? 1 : 0;

    const staticClean = {
      Age: Number.isNaN(ageVal) ? null : ageVal,
      Gender: Number.isNaN(gVal) ? null : Math.trunc(gVal),
      Height: Number.isNaN(hVal) ? null : hVal,
      AdmissionWeight: Number.isNaN(wVal) ? null : wVal,
      age_topcoded: ageTopcoded,
    };
    return { row, staticClean, warnings, rejected };
  }

  function checkDomainRule(rule, val) {
    const lo = rule.lower_bound;
    const loInc = rule.lower_inclusive != null ? Number(rule.lower_inclusive) : 0;
    const hi = rule.upper_bound;
    const hiInc = rule.upper_inclusive != null ? Number(rule.upper_inclusive) : 0;
    const intReq = rule.integer_required != null ? Number(rule.integer_required) : 0;
    const unit = rule.target_unit || "";
    if (lo !== null && lo !== undefined) {
      const lof = Number(lo);
      if ((loInc === 1 && val < lof) || (loInc === 0 && val <= lof)) {
        return `数值 ${fmtG(val)} 违反下界约束 (${loInc === 1 ? ">=" : ">"} ${fmtG(lof)} ${unit})`;
      }
    }
    if (hi !== null && hi !== undefined) {
      const hif = Number(hi);
      if ((hiInc === 1 && val > hif) || (hiInc === 0 && val >= hif)) {
        return `数值 ${fmtG(val)} 违反上界约束 (${hiInc === 1 ? "<=" : "<"} ${fmtG(hif)} ${unit})`;
      }
    }
    if (intReq === 1 && val !== Math.round(val)) {
      return `数值 ${fmtG(val)} 必须为整数 (${unit})`;
    }
    return null;
  }

  /* ---------- 动态事件清洗 / 网格 / 扰动 ---------- */
  function harmonizeDynamic(events, rulesMap, opts) {
    const maskResprate = !!opts.maskResprate;
    const blackoutWindow = opts.blackoutWindow || "none";
    const randomDropRate = Number(opts.randomDropRate || 0);
    const dropSeed = Number(opts.dropSeed != null ? opts.dropSeed : 4701);
    if (!VALID_BLACKOUT_WINDOWS.has(blackoutWindow)) {
      throw new EngineError(400, `Unsupported blackout_window: ${blackoutWindow}`);
    }
    const rejected = [];
    const accepted = [];

    for (const ev of events) {
      const param = String(ev.parameter != null ? ev.parameter : "").trim();
      const rawVal = ev.value;
      let relSec, timeLabel;
      try {
        const parsed = parseTimeToSeconds(ev);
        relSec = parsed[0]; timeLabel = parsed[1];
      } catch (err) {
        rejected.push({
          time: String(ev.time_hours != null ? ev.time_hours : (ev.time_hhmm != null ? ev.time_hhmm : "?")),
          parameter: param, raw_value: String(rawVal), reason: err.message,
        });
        continue;
      }
      if (!(param in FEATURE_TO_IDX)) {
        rejected.push({ time: timeLabel, parameter: param, raw_value: String(rawVal), reason: "不在统一 32 项动态变量表中" });
        continue;
      }
      let val;
      if (typeof rawVal === "number") {
        val = rawVal;
      } else if (typeof rawVal === "string") {
        const s = rawVal.trim();
        if (NUM_RE.test(s)) val = Number(s);
        else if (/^[+-]?nan$/i.test(s)) val = NaN;
        else if (/^[+-]?inf(inity)?$/i.test(s)) val = s[0] === "-" ? -Infinity : Infinity;
        else {
          rejected.push({ time: timeLabel, parameter: param, raw_value: String(rawVal), reason: "非数值输入" });
          continue;
        }
      } else {
        rejected.push({ time: timeLabel, parameter: param, raw_value: String(rawVal), reason: "非数值输入" });
        continue;
      }
      if (!Number.isFinite(val)) {
        rejected.push({ time: timeLabel, parameter: param, raw_value: String(rawVal), reason: "NaN 或无穷大" });
        continue;
      }
      if (relSec < 0 || relSec >= WINDOW_SECONDS) {
        rejected.push({ time: timeLabel, parameter: param, raw_value: String(val), reason: "时间超出 [0, 48h) 左闭右开窗口" });
        continue;
      }
      if (param === "Weight" && relSec === 0) {
        rejected.push({ time: timeLabel, parameter: param, raw_value: String(val), reason: "第0分钟 Weight 归入静态 AdmissionWeight，不重复入动态通道" });
        continue;
      }
      const domainErr = checkDomainRule(rulesMap[param], val);
      if (domainErr !== null) {
        rejected.push({ time: timeLabel, parameter: param, raw_value: String(val), reason: domainErr });
        continue;
      }
      accepted.push([relSec, FEATURE_TO_IDX[param], val]);
    }

    const tsGroups = new Map();
    const hrGroups = new Map();
    for (const cell of accepted) {
      const relSec = cell[0], fIdx = cell[1], val = cell[2];
      const tk = `${relSec}|${fIdx}`;
      if (!tsGroups.has(tk)) tsGroups.set(tk, []);
      tsGroups.get(tk).push(val);
      const hk = `${Math.floor(relSec / 3600)}|${fIdx}`;
      if (!hrGroups.has(hk)) hrGroups.set(hk, []);
      hrGroups.get(hk).push([relSec, val]);
    }

    const CELLS = N_HOURS * N_FEAT;
    let gridVals = new Float32Array(CELLS).fill(NaN);
    let gridMask = new Uint8Array(CELLS);
    const gridConf = new Uint8Array(CELLS);
    for (const entry of Array.from(hrGroups.entries())) {
      const parts = entry[0].split("|");
      const h = Number(parts[0]), fIdx = Number(parts[1]);
      const items = entry[1];
      let maxSec = -Infinity;
      for (const it of items) if (it[0] > maxSec) maxSec = it[0];
      const valsAtMax = items.filter((it) => it[0] === maxSec).map((it) => it[1]);
      const vmin = Math.min.apply(null, valsAtMax);
      const vmax = Math.max.apply(null, valsAtMax);
      const idx = h * N_FEAT + fIdx;
      if (vmin !== vmax) gridConf[idx] = 1;
      else { gridVals[idx] = f32(vmin); gridMask[idx] = 1; }
    }

    let csrCells = [];
    let conflictCellsCount = 0;
    const tsKeys = Array.from(tsGroups.keys()).sort((a, b) => {
      const pa = a.split("|"), pb = b.split("|");
      return Number(pa[0]) - Number(pb[0]) || Number(pa[1]) - Number(pb[1]);
    });
    for (const key of tsKeys) {
      const parts = key.split("|");
      const relSec = Number(parts[0]), fIdx = Number(parts[1]);
      const valsList = tsGroups.get(key);
      const vmin = Math.min.apply(null, valsList);
      const vmax = Math.max.apply(null, valsList);
      if (vmin !== vmax) {
        conflictCellsCount += 1;
        rejected.push({
          time: `${(pyRound((relSec / 3600.0) * 100) / 100).toFixed(2)}h`,
          parameter: FEATURE_NAMES[fIdx],
          raw_value: `${fmtG(vmin)} vs ${fmtG(vmax)}`,
          reason: "同时间戳同变量存在并列不同数值冲突，已置空丢弃",
        });
      } else {
        csrCells.push([relSec, fIdx, vmin]);
      }
    }

    const prePerturbCsrCount = csrCells.length;
    let blackoutHours = null;
    let blackoutRemovedObs = 0;
    if (maskResprate || blackoutWindow !== "none" || randomDropRate > 0.0) {
      const rrIdx = FEATURE_TO_IDX.RespRate;
      let kept = csrCells.slice();
      if (maskResprate) kept = kept.filter((c) => c[1] !== rrIdx);
      if (blackoutWindow !== "none") {
        let boStartH, boEndH;
        if (blackoutWindow === "early_0_12h") { boStartH = 0; boEndH = 12; }
        else if (blackoutWindow === "mid_18_30h") { boStartH = 18; boEndH = 30; }
        else if (blackoutWindow === "late_36_48h") { boStartH = 36; boEndH = 48; }
        else {
          const h0 = new MT19937(dropSeed).randint(0, 37);
          boStartH = h0; boEndH = h0 + 12;
        }
        blackoutHours = [boStartH, boEndH];
        const bs = boStartH * 3600, be = boEndH * 3600;
        const filtered = kept.filter((c) => !(bs <= c[0] && c[0] < be));
        blackoutRemovedObs = kept.length - filtered.length;
        kept = filtered;
      }
      if (randomDropRate > 0.0 && kept.length > 0) {
        const rng = new MT19937(dropSeed);
        const keepFlags = new Array(kept.length);
        let anyKept = false;
        for (let i = 0; i < kept.length; i++) {
          keepFlags[i] = rng.rand() >= randomDropRate;
          if (keepFlags[i]) anyKept = true;
        }
        if (!anyKept) keepFlags[rng.randint(0, kept.length)] = true;
        kept = kept.filter((c, i) => keepFlags[i]);
      }
      csrCells = kept;

      gridVals = new Float32Array(CELLS).fill(NaN);
      gridMask = new Uint8Array(CELLS);
      for (const cell of csrCells) {
        const relSec = cell[0], fIdx = cell[1], val = cell[2];
        const idx = Math.floor(relSec / 3600) * N_FEAT + fIdx;
        if (gridConf[idx] === 0) {
          gridVals[idx] = f32(val);
          gridMask[idx] = 1;
        }
      }
    }

    const secSet = new Set();
    for (const cell of csrCells) secSet.add(cell[0]);
    const uniqueSecs = Array.from(secSet).sort((a, b) => a - b);
    const allObsDropped = uniqueSecs.length === 0;
    let seqValues, seqMask, seqTimes, lengths;
    if (allObsDropped) {
      seqValues = new Float32Array(N_FEAT).fill(NaN);
      seqMask = new Uint8Array(N_FEAT);
      seqTimes = new Float32Array([0]);
      lengths = 1;
    } else {
      const secToStep = new Map();
      uniqueSecs.forEach((s, i) => secToStep.set(s, i));
      const Tn = uniqueSecs.length;
      seqValues = new Float32Array(Tn * N_FEAT).fill(NaN);
      seqMask = new Uint8Array(Tn * N_FEAT);
      for (const cell of csrCells) {
        const st = secToStep.get(cell[0]);
        seqValues[st * N_FEAT + cell[1]] = f32(cell[2]);
        seqMask[st * N_FEAT + cell[1]] = 1;
      }
      seqTimes = new Float32Array(Tn);
      for (let i = 0; i < Tn; i++) seqTimes[i] = f32(uniqueSecs[i] / 3600.0);
      lengths = Tn;
    }

    const T = seqTimes.length;
    const dtHours = new Float32Array(T);
    const deltaHours = new Float32Array(T * N_FEAT);
    const dt0 = Math.max(0.0, seqTimes[0]);
    dtHours[0] = f32(dt0);
    const curDelta = new Float64Array(N_FEAT).fill(dt0);
    for (let j = 0; j < N_FEAT; j++) deltaHours[j] = f32(dt0);
    for (let k = 1; k < T; k++) {
      const step = seqTimes[k] - seqTimes[k - 1];
      dtHours[k] = f32(step);
      for (let j = 0; j < N_FEAT; j++) {
        curDelta[j] = seqMask[(k - 1) * N_FEAT + j] === 1 ? step : curDelta[j] + step;
        deltaHours[k * N_FEAT + j] = f32(curDelta[j]);
      }
    }

    const trajectories = {};
    for (const cell of csrCells) {
      const fname = FEATURE_NAMES[cell[1]];
      if (!trajectories[fname]) trajectories[fname] = [];
      trajectories[fname].push({ t: pyRound((cell[0] / 3600.0) * 10000) / 10000, v: cell[2] });
    }

    let obsHourCells = 0;
    const seenVar = new Uint8Array(N_FEAT);
    for (let h = 0; h < N_HOURS; h++) {
      for (let j = 0; j < N_FEAT; j++) {
        if (gridMask[h * N_FEAT + j]) { seenVar[j] = 1; obsHourCells += 1; }
      }
    }
    let rrHours = 0;
    const rrIdx = FEATURE_TO_IDX.RespRate;
    for (let h = 0; h < N_HOURS; h++) if (gridMask[h * N_FEAT + rrIdx]) rrHours += 1;
    let obsVars = 0;
    for (let j = 0; j < N_FEAT; j++) obsVars += seenVar[j];

    const audit = {
      received_events: events.length,
      accepted_raw_rows: accepted.length,
      pre_perturbation_csr_observations: prePerturbCsrCount,
      effective_csr_observations: csrCells.length,
      blackout_window: blackoutWindow,
      blackout_hours: blackoutHours,
      blackout_removed_observations: blackoutRemovedObs,
      unique_event_steps: allObsDropped ? 0 : lengths,
      rejected_count: rejected.length,
      conflict_cells_count: conflictCellsCount,
      observed_variables_count: obsVars,
      observed_hour_cells: obsHourCells,
      grid_missing_rate_pct: roundTo((1.0 - obsHourCells / (N_HOURS * N_FEAT)) * 100.0, 2),
      resprate_observed_hours: rrHours,
      all_dynamic_missing: allObsDropped,
      rejected_records: rejected.slice(0, 60),
    };

    return {
      seq: { values: seqValues, mask: seqMask, times: seqTimes, dt: dtHours, delta: deltaHours, lengths },
      gridVals, gridMask, trajectories, audit,
    };
  }

  /* ---------- 104 维汇总表 ---------- */
  function buildTabular104(staticRow, gridVals, gridMask) {
    const tab = {};
    for (let i = 0; i < 4; i++) {
      tab[STATIC_COLS[i]] = staticRow[i];
      tab[STATIC_MISSING_COLS[i]] = staticRow[4 + i];
    }
    for (let j = 0; j < N_FEAT; j++) {
      let count = 0;
      let sum = 0.0;
      let last = NaN;
      for (let h = 0; h < N_HOURS; h++) {
        const idx = h * N_FEAT + j;
        if (gridMask[idx]) {
          const v = gridVals[idx];
          count += 1;
          sum += v;
          last = v;
        }
      }
      const name = FEATURE_NAMES[j];
      tab[name + "_均值"] = count > 0 ? sum / count : NaN;
      tab[name + "_末值"] = last;
      tab[name + "_观测小时数"] = count;
    }
    return tab;
  }

  function riskTier(probCal) {
    if (probCal < 0.08) return { code: "low", en: "Low (Research Stratum < 8%)", zh: "较低风险（科研示意 < 8%）" };
    if (probCal < 0.25) return { code: "moderate", en: "Moderate (Research Stratum 8-25%)", zh: "中等风险（科研示意 8–25%）" };
    return { code: "high", en: "High (Research Stratum >= 25%)", zh: "较高风险（科研示意 >= 25%）" };
  }

  /* ---------- CSV 解析 ---------- */
  function parseCsvText(csvText) {
    const text = String(csvText == null ? "" : csvText).trim();
    if (!text) throw new EngineError(400, "CSV 内容为空");
    const rows = text.split(/\r?\n/).map((line) => line.split(",")).filter((r) => r.some((c) => c.trim() !== ""));
    if (!rows.length) throw new EngineError(400, "CSV 未解析到有效行");

    const header = rows[0].map((c) => c.trim().toLowerCase());
    let startIdx = 0;
    const colMap = { time: 0, param: 1, val: 2 };
    let isHhmm = false;
    const timeKeys = ["time", "time_hours", "time_minutes", "time_seconds", "minute", "time_hhmm"];
    const paramKeys = ["parameter", "param", "feature_name", "variable", "var"];
    const valKeys = ["value", "val"];
    if (header.some((k) => timeKeys.indexOf(k) >= 0 || paramKeys.indexOf(k) >= 0 || valKeys.indexOf(k) >= 0)) {
      startIdx = 1;
      header.forEach((h, i) => {
        if (timeKeys.indexOf(h) >= 0) {
          colMap.time = i;
          if (h === "time") isHhmm = true;
        } else if (paramKeys.indexOf(h) >= 0) {
          colMap.param = i;
        } else if (valKeys.indexOf(h) >= 0) {
          colMap.val = i;
        }
      });
    }

    const staticOut = {};
    const eventsOut = [];
    let skipped = 0;
    for (const r of rows.slice(startIdx)) {
      if (r.length < 3) { skipped += 1; continue; }
      const tRaw = String(r[colMap.time] != null ? r[colMap.time] : "").trim();
      const pRaw = String(r[colMap.param] != null ? r[colMap.param] : "").trim();
      const vRaw = String(r[colMap.val] != null ? r[colMap.val] : "").trim();
      if (!tRaw || !pRaw || ["", "NaN", "nan", "NA", "\\N"].indexOf(vRaw) >= 0) { skipped += 1; continue; }

      if (["Age", "Gender", "Height", "AdmissionWeight"].indexOf(pRaw) >= 0) {
        const vf = Number(vRaw);
        if (vf >= 0) staticOut[pRaw] = (pRaw === "Gender" && (vf === 0 || vf === 1)) ? Math.trunc(vf) : vf;
        continue;
      }
      if (pRaw === "Weight" && ["00:00", "0", "0.0"].indexOf(tRaw) >= 0) {
        const vf = Number(vRaw);
        if (vf >= 0 && !("AdmissionWeight" in staticOut)) staticOut.AdmissionWeight = vf;
        continue;
      }
      const valF = Number(vRaw);
      if (!Number.isFinite(valF)) { skipped += 1; continue; }

      if (tRaw.indexOf(":") >= 0 || isHhmm) {
        if (tRaw.indexOf(":") >= 0) eventsOut.push({ time_hhmm: tRaw, parameter: pRaw, value: valF });
        else eventsOut.push({ time_hours: Number(tRaw), parameter: pRaw, value: valF });
      } else {
        const tF = Number(tRaw);
        if (header.indexOf("minute") >= 0) eventsOut.push({ time_minutes: tF, parameter: pRaw, value: valF });
        else if (header.indexOf("time_seconds") >= 0) eventsOut.push({ time_seconds: tF, parameter: pRaw, value: valF });
        else eventsOut.push({ time_hours: tF, parameter: pRaw, value: valF });
      }
    }
    return { static: staticOut, events: eventsOut, skipped_rows: skipped };
  }

  /* ---------- 引擎 ---------- */
  class LiquidEngine {
    constructor(bundle) {
      this.bundle = bundle;
      this.meta = bundle.meta;
      this.rulesByName = {};
      this.meta.feature_rules.forEach((r) => { this.rulesByName[r.feature_name] = r; });
      this.staticRules = this.meta.static_rules;
      this.lgb = PureLGBM.fromText(bundle.lgb_text);
      this.lr = new PureLR(bundle.lr);
      this.calibrators = bundle.calibrators;
      this.deep = {};
      Object.keys(bundle.deep).forEach((k) => { this.deep[k] = new DeepModel(bundle.deep[k]); });
      this.modelParams = {};
      this.meta.models.forEach((m) => {
        if (m.family === "LightGBM") this.modelParams[m.model] = this.lgb.nParams;
        else if (m.family === "LR") this.modelParams[m.model] = this.lr.nParams;
        else this.modelParams[m.model] = this.deep[m.model].nParams;
      });
    }

    metadata() {
      const m = this.meta;
      return {
        version: m.version,
        prototype_version: m.prototype_version,
        loaded_at: m.loaded_at,
        artifacts_sha256_verified: m.artifacts_sha256_verified,
        integrity: m.integrity || null,
        landmark_hours: m.landmark_hours,
        eligibility: m.eligibility,
        feature_rules: m.feature_rules,
        models: m.models,
        benchmarks: m.benchmarks,
      };
    }

    demoCases() {
      return { is_synthetic_only: true, cases: this.bundle.demos };
    }

    parseCsv(text) {
      return parseCsvText(text);
    }

    predict(payload) {
      const p = payload || {};
      const events = Array.isArray(p.events) ? p.events : [];
      const sim = p.simulation || {};
      const maskResprate = !!sim.mask_resprate;
      const blackoutWindow = sim.blackout_window || "none";
      const randomDropRate = sim.random_drop_rate != null ? Number(sim.random_drop_rate) : 0.0;
      const dropSeed = sim.seed != null ? Math.trunc(Number(sim.seed)) : 4701;
      if (!(randomDropRate >= 0.0 && randomDropRate <= 0.75)) {
        throw new EngineError(422, "random_drop_rate 必须位于 [0, 0.75]");
      }

      const st = harmonizeStatic(
        p.Age != null ? p.Age : null,
        p.Gender != null ? p.Gender : null,
        p.Height != null ? p.Height : null,
        p.AdmissionWeight != null ? p.AdmissionWeight : null,
        this.staticRules
      );
      const dyn = harmonizeDynamic(events, this.rulesByName, {
        maskResprate, blackoutWindow, randomDropRate, dropSeed,
      });
      const audit = dyn.audit;
      audit.rejected_records = st.rejected.concat(audit.rejected_records).slice(0, 60);
      audit.rejected_count += st.rejected.length;

      const warnings = st.warnings.slice();
      this._addWarnings(warnings, audit, { maskResprate, blackoutWindow, randomDropRate, dropSeed });

      const tab = buildTabular104(st.row, dyn.gridVals, dyn.gridMask);

      const modelResults = [];
      const byName = {};
      for (const m of this.meta.models) {
        const t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
        let pRaw;
        if (m.family === "LightGBM") {
          pRaw = this.lgb.predictProba(this.lgb.featureNames.map((n) => tab[n]));
        } else if (m.family === "LR") {
          pRaw = this.lr.predictProba(this.lr.featureOrder.map((n) => tab[n]));
        } else {
          const dm = this.deep[m.model];
          pRaw = sigmoid(dm.forward(dm.transform(st.row, dyn.seq)));
        }
        const t1 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();

        const cal = m.calibrator;
        const pCal = safeExpit(Number(cal.intercept) + Number(cal.slope) * safeLogit(pRaw));
        const res = {
          model: m.model,
          family: m.family,
          raw_prob: pRaw,
          calibrated_prob: pCal,
          calibrated_pct: roundTo(pCal * 100.0, 2),
          raw_pct: roundTo(pRaw * 100.0, 2),
          risk_tier: riskTier(pCal),
          inference_ms: roundTo(t1 - t0, 3),
          n_params: this.modelParams[m.model],
          sha256_short: String(m.sha256).slice(0, 12),
          calibrator_intercept: roundTo(Number(cal.intercept), 4),
          calibrator_slope: roundTo(Number(cal.slope), 4),
        };
        modelResults.push(res);
        byName[m.model] = res;
      }

      return {
        static_clean: st.staticClean,
        primary_cfc: byName["CfC_事件_真实时间"],
        comparator_lgbm: byName["LightGBM"],
        all_models: modelResults,
        data_audit: audit,
        warnings,
        trajectories: dyn.trajectories,
        provenance: {
          prototype: "Offline Locked 48-h ICU Mortality Risk Calculator (Research Verification Prototype)",
          version: "1.2.0",
          seed: 4701,
          development_cohort: "PhysioNet Challenge 2012 Set A (development n=2,594; calibration n=599; internal test n=798)",
          cross_database_cohort: "MIMIC-IV v2.0 (n=24,350, 2,870 deaths; same medical centre, BIDMC)",
          calibration_cohort: "PhysioNet 2012 Calibration Split (n=599, deaths=83)",
          artifacts_manifest_sha256_verified: !!this.meta.artifacts_sha256_verified,
          execution: "browser",
        },
      };
    }

    _addWarnings(warnings, audit, sim) {
      if (audit.all_dynamic_missing) {
        warnings.push({
          level: "danger",
          code: "all_dynamic_missing",
          en: "No valid dynamic physiological observations in [0, 48h). Sequence models evaluate a zero-masked t=0 anchor step and tabular models record zero counts, falling back to static baseline and source-cohort priors.",
          zh: "[0, 48h) 窗口内无有效动态观测：序列模型退化为 t=0 全零掩码锚点步，表格模型计零观测次数，预测仅依赖静态基线与开发集先验均值。",
        });
      } else if (audit.grid_missing_rate_pct >= 85.0) {
        warnings.push({
          level: "warning",
          code: "high_sparsity",
          en: `High observation sparsity (${audit.grid_missing_rate_pct.toFixed(1)}% hourly cells missing; ${audit.observed_variables_count}/32 variables observed). Across 10 random 75%-loss seeds in MIMIC-IV, CfC showed the smallest AUROC decline (−0.0318 mean) and lowest primary-model calibrated Brier (0.0928; 48-h grid LSTM 0.0925), while LightGBM retained the highest absolute AUROC (0.7844).`,
          zh: `观测高度稀疏（小时网格缺失率 ${audit.grid_missing_rate_pct.toFixed(1)}%，仅覆盖 ${audit.observed_variables_count}/32 项指标）。在 MIMIC-IV 10 种子随机 75% 删测下，CfC 的 AUROC 降幅最小（均值 −0.0318）且在 5 个主模型中校准 Brier 最低（0.0928；48h 网格 LSTM 为 0.0925），而 LightGBM 仍保持最高绝对 AUROC（0.7844）。`,
        });
      }

      if (audit.resprate_observed_hours === 0) {
        warnings.push({
          level: "info",
          code: "resprate_absent",
          en: "RespRate is unmeasured or masked (27.56% Set A vs 99.72% MIMIC-IV documentation shift). In locked MIMIC-IV evaluation, masking RespRate preserved CfC (+0.0042 AUROC to 0.8014) and LSTM (+0.0006), whereas LightGBM dipped slightly (−0.0066, retaining 0.8231 absolute AUROC).",
          zh: "RespRate 未观测或被屏蔽（模拟 Set A 27.56% 与 MIMIC-IV 99.72% 的记录偏移）。MIMIC-IV 锁定验证表明，屏蔽 RespRate 后 CfC（+0.0042 AUROC 至 0.8014）与 LSTM（+0.0006）保持稳健，LightGBM 略降（−0.0066，但绝对 AUROC 仍达 0.8231）。",
        });
      }

      if (sim.maskResprate || sim.blackoutWindow !== "none" || sim.randomDropRate > 0.0) {
        const pyBool = (b) => (b ? "True" : "False");
        const partsEn = [`mask_resprate=${pyBool(sim.maskResprate)}`];
        const partsZh = [`屏蔽 RespRate=${pyBool(sim.maskResprate)}`];
        const boH = audit.blackout_hours;
        if (sim.blackoutWindow !== "none" && boH !== null) {
          partsEn.push(`blackout=${sim.blackoutWindow} [${boH[0]}–${boH[1]}h, dropped ${audit.blackout_removed_observations} obs]`);
          partsZh.push(`连续断流=${boH[0]}–${boH[1]}h（移除 ${audit.blackout_removed_observations} 条）`);
        }
        partsEn.push(`random_drop=${pyRound(sim.randomDropRate * 100)}% (seed=${sim.dropSeed})`);
        partsZh.push(`随机丢弃=${pyRound(sim.randomDropRate * 100)}%（种子 ${sim.dropSeed}）`);
        warnings.push({
          level: "info",
          code: "stress_simulation_active",
          en: `Synchronised observation stress test active (${partsEn.join("; ")}).`,
          zh: `已开启同步观测压力测试（${partsZh.join("；")}）。`,
        });
        if (boH !== null && boH[1] === 48) {
          warnings.push({
            level: "warning",
            code: "late_blackout_impact",
            en: "Late-window blackout ends at landmark hour 48. In locked MIMIC-IV tests, silencing hours 36–48 h removed the fewest observations (21.23%) yet degraded every model most (LightGBM AUROC 0.8156 [−0.0141]; event LSTM ΔAUROC −0.0102, Brier 0.0894 vs CfC −0.0125, Brier 0.0907).",
            zh: "末段断流覆盖第 48 小时预测地标前夕。MIMIC-IV 锁定测试表明，36–48h 断流移除观测最少（21.23%），却对所有模型打击最大（LightGBM AUROC 0.8156 [−0.0141]；事件 LSTM ΔAUROC −0.0102、Brier 0.0894，优于 CfC −0.0125、Brier 0.0907）。",
          });
        }
      }

      warnings.push({
        level: "note",
        code: "landmark_and_calibration_scope",
        en: "Landmark = 48 h post-ICU admission (does not support real-time alerts before hour 48). Probabilities use locked PhysioNet 2012 source Platt calibration (n = 599); local updating in new clinical settings should match model logit geometry (LightGBM: intercept-only suffices; CfC: joint intercept-and-slope shrinkage required).",
        zh: "预测时点固定为入 ICU 第 48 小时（不支持 48 小时前逐小时实时预警）；概率经 2012 源域校准组 (n=599) Platt 校准。迁移至新临床环境时应按模型特性本地再校准（LightGBM 仅需更新截距；CfC 需联合更新截距与斜率）。",
      });
    }
  }





  const api = { LiquidEngine };
  root.LiquidEngine = LiquidEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
