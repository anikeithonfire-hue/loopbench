"use strict";

const Loop = (() => {
  const dt = 0.1;
  const horizon = 180;
  const defaults = {
    kp: 2.4,
    ti: 8,
    td: 0.6,
    tau: 12,
    delay: 3,
    load: 18,
    guard: true,
  };
  const clamp = (u) => Math.max(0, Math.min(100, u));

  function simulate(config = {}) {
    const p = { ...defaults, ...config };
    for (const key of ["kp", "ti", "td", "tau", "delay", "load"]) {
      if (!Number.isFinite(p[key]) || p[key] < 0 || p[key] > 100)
        throw RangeError(key);
    }
    if (p.tau < dt || (p.ti > 0 && p.ti < dt))
      throw RangeError("time constant");
    const lag = Math.round(p.delay / dt);
    const alpha = 1 - Math.exp(-dt / p.tau);
    const filter = dt / (dt + p.td / 8);
    const rows = [];
    let y = 25,
      last = y,
      iTerm = 0,
      rate = 0;
    let iae = 0,
      travel = 0,
      peak = 70,
      clipped = 0;
    for (let k = 0; k <= horizon / dt; k++) {
      const t = k / 10;
      const sp = t < 10 ? 25 : 70;
      const load = t < 90 ? 0 : -p.load;
      const e = sp - y;
      rate += filter * ((y - last) / dt - rate);
      const base = 25 + p.kp * (e - p.td * rate);
      const delta = p.ti ? (p.kp * e * dt) / p.ti : 0;
      const trial = base + iTerm + delta;
      const blocked = (trial > 100 && delta > 0) || (trial < 0 && delta < 0);
      if (!p.guard || !blocked) iTerm += delta;
      const u = clamp(base + iTerm);
      if (k < horizon / dt) {
        iae += Math.abs(e) * dt;
        if (u === 0 || u === 100) clipped += dt;
      }
      if (k) travel += Math.abs(u - rows[k - 1].u);
      if (t < 90) peak = Math.max(peak, y);
      rows.push({ t, sp, y, u, load, iTerm });
      const delayed = k < lag ? 25 : rows[k - lag].u;
      last = y;
      y += alpha * (delayed + load - y);
    }
    return { rows, iae, travel, clipped, overshoot: ((peak - 70) / 45) * 100 };
  }

  function csv(rows) {
    return [
      "seconds,setpoint,process,output,load,integral",
      ...rows.map((r) =>
        [r.t, r.sp, r.y, r.u, r.load, r.iTerm]
          .map((x) => x.toFixed(5))
          .join(","),
      ),
    ].join("\n");
  }
  // Keep shared presets independent of the mutable controls and of each other.
  function experiment(hash) {
    if (hash !== "#windup") return { state: { ...defaults }, baseline: null };
    const { kp, td } = defaults;
    return {
      state: { ...defaults, ti: 3, guard: false },
      baseline: { kp, ti: 3, td, guard: true },
    };
  }
  return { simulate, csv, defaults, experiment };
})();
if (typeof module !== "undefined") module.exports = Loop;
