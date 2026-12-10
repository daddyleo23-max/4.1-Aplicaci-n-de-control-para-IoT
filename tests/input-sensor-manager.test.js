import test from "node:test";
import assert from "node:assert/strict";
import { SensorManager } from "../js/inputs/sensors/sensor-manager.js";
async function scenario(fn) {
  const previous = {
    window: globalThis.window,
    isSecureContext: globalThis.isSecureContext,
    DeviceOrientationEvent: globalThis.DeviceOrientationEvent,
    DeviceMotionEvent: globalThis.DeviceMotionEvent,
  };
  globalThis.window = new EventTarget();
  globalThis.isSecureContext = true;
  globalThis.DeviceOrientationEvent = class {};
  globalThis.DeviceMotionEvent = class {};
  try {
    await fn();
  } finally {
    Object.assign(globalThis, previous);
  }
}
test("permisos se solicitan ambos desde el gesto, listeners se retiran", () =>
  scenario(async () => {
    const calls = [];
    DeviceOrientationEvent.requestPermission = () => {
      calls.push("orientation");
      return Promise.resolve("granted");
    };
    DeviceMotionEvent.requestPermission = () => {
      calls.push("motion");
      return Promise.resolve("granted");
    };
    const readings = [];
    const m = new SensorManager({ onOrientation: (s) => readings.push(s) });
    const p = m.start();
    assert.deepEqual(calls, ["orientation", "motion"]);
    await p;
    const event = new Event("deviceorientation");
    Object.assign(event, { alpha: 0, beta: 20, gamma: 0 });
    window.dispatchEvent(event);
    assert.equal(readings.length, 1);
    m.stop();
    window.dispatchEvent(event);
    assert.equal(readings.length, 1);
    assert.equal(m.active, false);
  }));
test("denegación, falta de API y contexto inseguro bloquean", () =>
  scenario(async () => {
    const m = new SensorManager();
    DeviceMotionEvent.requestPermission = async () => "denied";
    await assert.rejects(m.start(), /denegado/);
    assert.equal(m.active, false);
    globalThis.isSecureContext = false;
    await assert.rejects(m.start(), /HTTPS/);
    globalThis.isSecureContext = true;
    globalThis.DeviceMotionEvent = undefined;
    await assert.rejects(m.start(), /no ofrece/);
  }));
test("cancelar mientras espera permisos no instala listeners", () =>
  scenario(async () => {
    let resolve;
    DeviceOrientationEvent.requestPermission = () =>
      new Promise((r) => (resolve = r));
    const m = new SensorManager();
    const pending = m.start();
    m.stop();
    resolve("granted");
    assert.equal(await pending, false);
    assert.equal(m.active, false);
  }));
test("aceleración null no se convierte en cero", () =>
  scenario(async () => {
    let reading;
    const m = new SensorManager({ onMotion: (s) => (reading = s) });
    await m.start();
    const event = new Event("devicemotion");
    Object.assign(event, {
      acceleration: { x: null, y: 0, z: 0 },
      accelerationIncludingGravity: { x: 0, y: 0, z: 9.81 },
    });
    window.dispatchEvent(event);
    assert.equal(reading.acceleration, null);
    assert.equal(reading.gravity.z, 9.81);
    m.stop();
  }));
