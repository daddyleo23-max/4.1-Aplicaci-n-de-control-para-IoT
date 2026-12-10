import test from "node:test";
import assert from "node:assert/strict";
import {
  interpret,
  circular,
  calibrate,
  verticalAcceleration,
  smooth,
} from "../js/inputs/sensors/orientation-engine.js";
import {
  detectShake,
  initialShake,
} from "../js/inputs/sensors/shake-engine.js";
const sample = (values = {}) => ({
    alpha: 0,
    beta: 0,
    gamma: 0,
    time: 100,
    ...values,
  }),
  neutral = sample();
const tick = () => new Promise((r) => setImmediate(r));
test("alpha circular cruza 359/0 sin giro falso", () => {
  assert.equal(circular(1 - 359), 2);
  assert.equal(circular(359 - 1), -2);
  assert.equal(
    interpret(sample({ alpha: 1 }), sample({ alpha: 359 })).kind,
    "neutral",
  );
});
test("neutral, inclinaciones y signos configurables", () => {
  assert.equal(interpret(sample(), neutral).kind, "neutral");
  for (const [axis, value, command] of [
    ["beta", -15, "ADELANTE"],
    ["beta", 15, "ATRAS"],
    ["gamma", -15, "GIRAR_IZQUIERDA"],
    ["gamma", 15, "GIRAR_DERECHA"],
  ])
    assert.equal(
      interpret(sample({ [axis]: value }), neutral).command,
      command,
    );
  assert.equal(
    interpret(sample({ beta: -15 }), neutral, { invertForward: true }).command,
    "ATRAS",
  );
});
test("conflicto de ejes, rotación de cabina y pantalla girada detienen", () => {
  for (const r of [
    interpret(sample({ beta: 20, gamma: 20 }), neutral),
    interpret(sample({ alpha: 25 }), neutral),
    interpret(sample(), neutral, { screenAngle: 90 }),
  ])
    assert.equal(r.command, "DETENER");
});
test("valores null, muestras atrasadas y futuras no habilitan", () => {
  for (const r of [
    interpret(sample({ beta: null }), neutral),
    interpret(sample(), neutral, { now: 800 }),
    interpret(sample(), neutral, { now: 90 }),
  ])
    assert.equal(r.kind, "invalid");
});
test("histéresis conserva dirección antes de volver a zona neutral", () => {
  assert.equal(interpret(sample({ beta: -9 }), neutral).kind, "neutral");
  assert.equal(
    interpret(sample({ beta: -9 }), neutral, { previous: "ADELANTE" }).command,
    "ADELANTE",
  );
});
test("calibración estable y rechazo de movimiento", () => {
  const samples = Array.from({ length: 20 }, (_, i) =>
    sample({ alpha: i % 2 ? 359 : 1 }),
  );
  assert.ok(Math.abs(circular(calibrate(samples).alpha)) < 0.1);
  assert.throws(() => calibrate(samples.map((s, i) => ({ ...s, beta: i }))));
  assert.throws(() => calibrate([]));
});
test("filtro alpha no promedia 359 y 1 hacia 180", () => {
  const r = smooth(sample({ alpha: 1 }), sample({ alpha: 359 }), 0.5);
  assert.ok(Math.abs(circular(r.alpha)) < 0.001);
});
test("proyección vertical valida postura plana y vertical", () => {
  assert.equal(verticalAcceleration({ x: 0, y: 0, z: 6 }, sample()), 6);
  assert.ok(
    Math.abs(
      verticalAcceleration({ x: 0, y: 6, z: 0 }, sample({ beta: 90 })) - 6,
    ) < 0.001,
  );
  assert.equal(verticalAcceleration({ x: null, y: 0, z: 6 }, sample()), null);
  assert.equal(
    verticalAcceleration({ x: 0, y: 0, z: 6 }, sample({ beta: null })),
    null,
  );
});
test("sacudida requiere primera fase y frenado, arriba/abajo", () => {
  for (const sign of [1, -1]) {
    const first = detectShake(initialShake(), {
      vertical: 6 * sign,
      time: 100,
    });
    assert.equal(first.kind, "pending");
    const end = detectShake(first.state, { vertical: -6 * sign, time: 250 });
    assert.equal(end.command, sign > 0 ? "SUBIR_HORQUILLA" : "BAJAR_HORQUILLA");
    const brake = detectShake(end.state, { vertical: -8 * sign, time: 300 });
    assert.equal(brake.kind, "cooldown");
  }
});
test("rechaza sacudida rápida, tardía, null y datos fuera de orden", () => {
  const first = detectShake(initialShake(), { vertical: 6, time: 100 });
  assert.equal(
    detectShake(first.state, { vertical: -6, time: 150 }).kind,
    "rejected",
  );
  assert.equal(
    detectShake(first.state, { vertical: -6, time: 450 }).kind,
    "rejected",
  );
  assert.equal(
    detectShake(first.state, { vertical: NaN, time: 150 }).kind,
    "invalid",
  );
  assert.equal(
    detectShake(first.state, { vertical: 7, time: 90 }).kind,
    "invalid",
  );
});

test("inclinación con deriva lateral conserva el eje dominante; diagonal equilibrada pausa", () => {
  assert.equal(
    interpret(sample({ beta: -22, gamma: 13 }), neutral).command,
    "ADELANTE",
  );
  assert.equal(
    interpret(sample({ beta: 13, gamma: 22 }), neutral).command,
    "GIRAR_DERECHA",
  );
  assert.equal(
    interpret(sample({ beta: -20, gamma: 19 }), neutral).kind,
    "conflict",
  );
  assert.equal(
    interpret(sample({ beta: -11, gamma: 4 }), neutral).kind,
    "neutral",
  );
});
test("calibrar tolera temblor leve y deriva de brújula sin aceptar inclinación amplia", () => {
  const samples = Array.from({ length: 20 }, (_, i) =>
    sample({
      alpha: i % 2 ? 5 : 0,
      beta: 80 + (i % 2 ? 2 : -2),
      gamma: i % 2 ? 1 : -1,
    }),
  );
  assert.ok(calibrate(samples));
  assert.throws(() =>
    calibrate(samples.map((s, i) => ({ ...s, beta: 80 + i }))),
  );
});
