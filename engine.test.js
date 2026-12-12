const test = require("node:test");
const assert = require("node:assert/strict");
const { simulate, csv } = require("./engine");

test("steady state through transport delay", () => {
  const { rows } = simulate();
  assert.equal(rows.length, 1801);
  assert.equal(rows[99].sp, 25);
  assert.equal(rows[100].sp, 70);
  assert.equal(rows[130].y, 25);
  assert.ok(
    Math.abs(rows[131].y - (25 + 75 * (1 - Math.exp(-0.1 / 12)))) < 1e-10,
  );
});
test("integrator rejects a sustained disturbance", () => {
  assert.ok(Math.abs(simulate().rows.at(-1).y - 70) < 0.01);
  assert.ok(simulate({ ti: 0 }).rows.at(-1).y < 65);
});
test("conditional integration reduces windup in the aggressive case", () => {
  const on = simulate({ ti: 3 }),
    off = simulate({ ti: 3, guard: false });
  assert.ok(on.overshoot < off.overshoot && on.clipped < off.clipped);
});
test("limits hold at extreme settings", () => {
  const rows = simulate({
    kp: 8,
    ti: 0.5,
    td: 6,
    delay: 12,
    tau: 2,
    load: 40,
  }).rows;
  assert.ok(rows.every((r) => r.u >= 0 && r.u <= 100 && Number.isFinite(r.y)));
});
test("zero gain follows the exact first-order solution", () => {
  const run = simulate({ kp: 0, delay: 0, load: 20, tau: 10 });
  assert.ok(Math.abs(run.rows[1000].y - (5 + 20 / Math.E)) < 1e-10);
});
test("reject invalid parameters", () => {
  for (const tau of [-1, 0, NaN, Infinity])
    assert.throws(() => simulate({ tau }), RangeError);
});
test("CSV includes one header and every sample", () => {
  assert.equal(csv(simulate().rows).split("\n").length, 1802);
});

test("the shared experiment reproduces the two documented curves", () => {
  const { experiment } = require("./engine");
  const { state, baseline } = experiment("#windup");
  assert.equal(simulate(state).overshoot.toFixed(1), "51.8");
  assert.equal(simulate({ ...state, ...baseline }).overshoot.toFixed(1), "15.1");
});

test("loading a preset leaves default and unknown links alone", () => {
  const { experiment, defaults } = require("./engine");
  experiment("#windup").state.ti = 20;
  assert.equal(experiment("#windup").state.ti, 3);
  for (const hash of ["", "#other"]) {
    const { state, baseline } = experiment(hash);
    assert.deepEqual(state, defaults);
    assert.equal(state.ti, 8);
    assert.equal(baseline, null);
  }
});
