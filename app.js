"use strict";
const byId = (id) => document.getElementById(id);
const fields = [
  ["kp", "Gain · Kp", 0, 8, 0.1, ""],
  ["ti", "Integral time · Ti", 0, 40, 0.5, " s"],
  ["td", "Derivative time · Td", 0, 6, 0.1, " s"],
  ["tau", "Time constant", 2, 35, 1, " s"],
  ["delay", "Dead time", 0, 12, 0.5, " s"],
  ["load", "Load magnitude", 0, 40, 1, " units"],
];
let { state, baseline } = Loop.experiment(location.hash);
let current;
window.addEventListener("hashchange", () => {
  ({ state, baseline } = Loop.experiment(location.hash));
  render();
});

for (const [index, [id, name, min, max, step]] of fields.entries()) {
  const label = document.createElement("label");
  label.innerHTML = `<span class="row">${name}<output id="${id}Out"></output></span>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" aria-label="${name}">`;
  byId(index < 3 ? "controls" : "plant").append(label);
  byId(id).oninput = (event) => {
    state[id] = +event.target.value;
    render();
  };
}
byId("guard").onchange = (event) => {
  state.guard = event.target.checked;
  render();
};
byId("save").onclick = () => {
  const { kp, ti, td, guard } = state;
  baseline = { kp, ti, td, guard };
  render();
};
byId("reset").onclick = () => {
  if (location.hash) {
    location.hash = "";
    return;
  }
  ({ state, baseline } = Loop.experiment(""));
  render();
};
byId("export").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([Loop.csv(current.rows)], { type: "text/csv" }),
  );
  link.download = "loopbench.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

function plot(reference) {
  const mount = byId("graph");
  const width = Math.max(290, mount.clientWidth);
  const h = width < 500 ? 320 : 390;
  const left = 36,
    right = width - 16;
  const x = (t) => left + ((right - left) * t) / 180;
  const y = (v) => 34 + ((100 - v) * (h - 70)) / 140;
  const path = (rows, prop, color, dash = "") => {
    const d = rows
      .map((r) => x(r.t).toFixed(2) + "," + y(r[prop]).toFixed(2))
      .join(" ");
    return `<polyline points="${d}" fill="none" stroke="${color}" stroke-width="2.2"
      stroke-dasharray="${dash}" stroke-linejoin="round"/>`;
  };
  let svg = `<svg viewBox="0 0 ${width} ${h}" role="img" aria-label="Process value and control output over 180 seconds"
    font-family="monospace" font-size="11" fill="#a6bbbd">`;
  for (let v = -40; v <= 100; v += 20) {
    svg += `<path d="M${left} ${y(v)} H${right}" stroke="#2c3b40"/>
    <text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  for (let t = 0; t <= 180; t += width < 400 ? 60 : 30) {
    svg += `<text x="${x(t)}" y="${h - 10}" text-anchor="middle">${t}s</text>`;
  }
  for (const [t, label] of [
    [10, "STEP"],
    [90, "LOAD"],
  ]) {
    svg += `<path d="M${x(t)} 24 V${h - 36}" stroke="#5c737a" stroke-dasharray="3 4"/>
      <text x="${x(t) + 4}" y="16">${label} · ${t}s</text>`;
  }
  svg += path(current.rows, "u", "#ffb774");
  if (reference) svg += path(reference.rows, "y", "#c7adff", "4 4");
  svg += path(current.rows, "y", "#abf4c8");
  svg += path(current.rows, "sp", "#e9ecf0", "6 5");
  mount.innerHTML =
    svg +
    `<line id="cursor" y1="24" y2="${h - 36}" stroke="#ffffff88" opacity="0"/></svg>`;
  mount.onpointermove = (e) => {
    const px = e.clientX - mount.getBoundingClientRect().left;
    const row =
      current.rows[
        Math.round(
          1800 * Math.max(0, Math.min(1, (px - left) / (right - left))),
        )
      ];
    byId("readout").textContent =
      `${row.t.toFixed(1)}s · PV ${row.y.toFixed(1)} · OUT ${row.u.toFixed(1)}`;
    for (const key of ["x1", "x2"]) byId("cursor").setAttribute(key, x(row.t));
    byId("cursor").setAttribute("opacity", 1);
  };
  mount.onpointerleave = () => {
    byId("cursor").setAttribute("opacity", 0);
    byId("readout").textContent = "180 s run";
  };
}

function render() {
  for (const [id, , , , , unit] of fields) {
    byId(id).value = state[id];
    byId(id + "Out").value = state[id] + unit;
  }
  byId("guard").checked = state.guard;
  byId("mode").textContent =
    "P" + (state.ti ? "I" : "") + (state.td ? "D" : "");
  current = Loop.simulate(state);
  const reference = baseline && Loop.simulate({ ...state, ...baseline });
  const metrics = [
    ["IAE", current.iae, "unit·s"],
    ["Overshoot", current.overshoot, "%"],
    ["Travel", current.travel, "units"],
    ["At limit", current.clipped, "s"],
  ];
  byId("stats").innerHTML = metrics
    .map(
      ([name, value, unit]) =>
        `<div class="metric">${name}<strong>${value.toFixed(1)} <small>${unit}</small></strong></div>`,
    )
    .join("");
  byId("basekey").hidden = !baseline;
  byId("comparison").textContent = reference
    ? `Baseline IAE ${reference.iae.toFixed(1)} · Change ${(100 * (current.iae / reference.iae - 1)).toFixed(1)}% · Baseline overshoot ${reference.overshoot.toFixed(1)}%`
    : "Save a baseline to compare tunings on the same process.";
  plot(reference);
}
window.addEventListener("resize", render);
render();
