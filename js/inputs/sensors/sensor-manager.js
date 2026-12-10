import { validOrientation } from "./orientation-engine.js?v=calibration-r21";
export class SensorManager {
  constructor({
    onOrientation = () => {},
    onMotion = () => {},
    onFault = () => {},
  } = {}) {
    Object.assign(this, { onOrientation, onMotion, onFault });
    this.active = false;
    this.epoch = 0;
    this.orientation = null;
    this.motion = null;
    this.onO = (e) => {
      const s = {
        alpha: e.alpha,
        beta: e.beta,
        gamma: e.gamma,
        time: performance.now(),
      };
      this.orientation = validOrientation(s) ? s : null;
      this.onOrientation(this.orientation);
    };
    this.onM = (e) => {
      const vector = (v) =>
        v &&
        ["x", "y", "z"].every(
          (k) => typeof v[k] === "number" && Number.isFinite(v[k]),
        )
          ? { x: v.x, y: v.y, z: v.z }
          : null;
      this.motion = {
        acceleration: vector(e.acceleration),
        gravity: vector(e.accelerationIncludingGravity),
        rotation: e.rotationRate,
        time: performance.now(),
      };
      this.onMotion(this.motion);
    };
  }
  async start() {
    this.stop();
    const epoch = this.epoch;
    if (!globalThis.isSecureContext)
      throw new Error("Los sensores requieren HTTPS.");
    if (!globalThis.DeviceOrientationEvent || !globalThis.DeviceMotionEvent)
      throw new Error(
        "Este navegador no ofrece orientación y movimiento. Usa el simulador local.",
      );
    // Ambas solicitudes se inician dentro del mismo gesto del usuario, antes del primer await.
    const results = await Promise.all(
      [DeviceOrientationEvent, DeviceMotionEvent].map((api) =>
        typeof api.requestPermission === "function"
          ? api.requestPermission()
          : Promise.resolve("granted"),
      ),
    );
    if (epoch !== this.epoch) return false;
    if (results.some((r) => r !== "granted"))
      throw new Error(
        "Permiso de sensores denegado. Revísalo en el navegador.",
      );
    window.addEventListener("deviceorientation", this.onO);
    window.addEventListener("devicemotion", this.onM);
    this.active = true;
    return true;
  }
  stop() {
    this.epoch++;
    window.removeEventListener("deviceorientation", this.onO);
    window.removeEventListener("devicemotion", this.onM);
    this.active = false;
    this.orientation = null;
    this.motion = null;
  }
}
