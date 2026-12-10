import test from "node:test";
import assert from "node:assert/strict";
import { sensorInput } from "../js/inputs/sensor-input.js";

test("sensor adapter preserves held input across diagonal and brief missing readings, but stops when stale", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  let adapter;
  const saved = new Map();
  const install = (key, value) => {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  };
  const nodes = new Map();
  const node = (id) => {
    if (!nodes.has(id))
      nodes.set(id, {
        value: id === "sensor-sensitivity" ? "12" : "",
        checked: false,
        disabled: false,
        textContent: "",
        setPointerCapture() {},
      });
    return nodes.get(id);
  };
  const window = new EventTarget(),
    orientation = new EventTarget();
  orientation.angle = 0;
  install("window", window);
  install("document", { getElementById: node });
  install("screen", { orientation });
  install("isSecureContext", true);
  install("DeviceOrientationEvent", class {});
  install("DeviceMotionEvent", class {});
  t.after(() => {
    adapter?.dispose();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const log = [];
  const router = {
    source: "sensors",
    switching: false,
    send: async (_, n) => {
      log.push(n);
      return true;
    },
    stop: async () => {
      log.push("STOP");
      return true;
    },
    pulse: async (_, name) => {
      log.push(name);
      return true;
    },
  };
  adapter = sensorInput({ router, notice() {} });
  await node("sensor-enable").onclick();
  const flush = async () => {
    for (let i = 0; i < 15; i++) await Promise.resolve();
  };
  async function step(beta = 80, gamma = 0, valid = true) {
    now += 50;
    const o = new Event("deviceorientation");
    Object.assign(o, { alpha: 0, beta: valid ? beta : null, gamma });
    window.dispatchEvent(o);
    const m = new Event("devicemotion");
    Object.assign(m, {
      acceleration: { x: 0, y: 0, z: 0 },
      accelerationIncludingGravity: { x: 0, y: 9.8, z: 0 },
      rotationRate: null,
    });
    window.dispatchEvent(m);
    t.mock.timers.tick(50);
    await flush();
  }
  // No sensors calibration/deadman is required for the independent auxiliary buttons.
  node("sensor-horn").onpointerdown({
    pointerId: 2,
    button: 0,
    isPrimary: false,
    preventDefault() {},
  });
  node("sensor-horn").onclick({ detail: 1 });
  await flush();
  assert.equal(log.filter((n) => n === "SONIDO").length, 1);
  node("sensor-speed").onclick({ detail: 0 });
  await flush();
  assert.equal(log.filter((n) => n === "VELOCIDAD").length, 1);
  await step();
  node("sensor-calibrate").onclick();
  for (let i = 0; i < 22; i++) await step();
  assert.match(node("sensor-status").textContent, /Neutral guardado/);
  node("sensor-hold").onpointerdown({ pointerId: 1, preventDefault() {} });
  for (let i = 0; i < 20; i++) await step(58, 13);
  assert.ok(log.includes("ADELANTE"));
  for (let i = 0; i < 30; i++) await step(60, 20);
  assert.match(node("sensor-arm-state").textContent, /Ejes ambiguos/);
  const before = log.filter((n) => n === "ADELANTE").length;
  for (let i = 0; i < 22; i++) await step(58, 0);
  assert.ok(log.filter((n) => n === "ADELANTE").length > before);
  await step(80, 0, false);
  assert.equal(
    node("sensor-hold").disabled,
    false,
    "one missing reading must not disable the held button",
  );
  for (let i = 0; i < 6; i++) await step(80, 0);
  for (let i = 0; i < 25; i++) await step(80, 0, false);
  assert.match(node("sensor-arm-state").textContent, /Pérdida o conflicto/);
  const stopped = log.filter((n) => n === "ADELANTE").length;
  for (let i = 0; i < 22; i++) await step(58, 0);
  assert.equal(
    log.filter((n) => n === "ADELANTE").length,
    stopped,
    "persistent loss must require manual rearm",
  );
});
