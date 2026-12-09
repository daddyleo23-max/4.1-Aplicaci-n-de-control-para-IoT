import { MODEL_SPEC, COMMANDS } from "./twin-config.js";
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
/** Integrador local. No abre red, no conoce usuarios y no envía movimientos. */
export class TwinMotion {
  constructor(model, { onStop = () => {}, environment = null } = {}) {
    this.model = model;
    this.spec = model.spec || MODEL_SPEC;
    this.onStop = onStop;
    this.environment = environment;
    this.reset();
  }
  reset() {
    this.stop("reset_visual");
    this.pose = { x: 0, z: 0, yaw: 0, lift: 0, steer: 0, distance: 0 };
    this.speedFactor = 1;
    this.environment?.reset();
    this.model.root.position.set(0, 0, 0);
    this.model.root.rotation.y = 0;
    this.model.setLift(0);
    this.model.setSteer(0);
    for (const w of this.model.wheels) w.spin.rotation.z = 0;
  }
  command(code, { durationMs = 700 } = {}) {
    if (!COMMANDS.includes(code)) return false;
    if (code === "DETENER") {
      this.stop("stop_local");
      return true;
    }
    if (
      !Number.isFinite(durationMs) ||
      durationMs <= 0 ||
      durationMs > this.spec.maxCommandMs
    )
      return false;
    if (code === "VELOCIDAD") {
      this.speedFactor = this.speedFactor === 1 ? 1.5 : 1;
      return true;
    }
    if (code === "SONIDO") return true; // Representación de estado; no simula sonido físico.
    this.active = { code, remaining: durationMs / 1000 };
    return true;
  }
  stop(reason = "stop_local") {
    const had = this.active;
    this.active = null;
    this.environment?.brake();
    if (had) this.onStop(reason);
  }
  setLift(value) {
    if (!Number.isFinite(value)) return;
    this.stop("ajuste_visual");
    this.pose.lift = this.model.setLift(value);
  }
  setSteer(value) {
    if (!Number.isFinite(value)) return;
    this.stop("ajuste_visual");
    this.pose.steer = this.model.setSteer(value);
  }
  update(delta) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    if (!this.active && !this.environment) return;
    // No recuperar tiempo perdido por una pestaña suspendida.
    const dt = Math.min(
        delta,
        this.spec.maxDelta,
        this.active?.remaining ?? this.spec.maxDelta,
      ),
      code = this.active?.code;
    const p = this.pose,
      previous = { ...this.pose };
    const bounds = this.environment?.bounds ?? 0.4;
    let distance = 0;
    if (code === "ADELANTE" || code === "ATRAS") {
      distance =
        this.spec.driveSpeed *
        this.speedFactor *
        dt *
        (code === "ATRAS" ? -1 : 1);
      // Modelo de bicicleta con dirección trasera, confirmado por el usuario.
      // El eje delantero avanza según su orientación; el trasero determina la curva.
      const wheelbase = this.spec.frontAxleX - this.spec.rearAxleX,
        dyaw = (-distance * Math.tan(p.steer)) / wheelbase;
      const fx = p.x + Math.cos(p.yaw) * this.spec.frontAxleX,
        fz = p.z - Math.sin(p.yaw) * this.spec.frontAxleX,
        mid = p.yaw + dyaw / 2;
      p.yaw += dyaw;
      p.x = clamp(
        fx + Math.cos(mid) * distance - Math.cos(p.yaw) * this.spec.frontAxleX,
        -bounds,
        bounds,
      );
      p.z = clamp(
        fz - Math.sin(mid) * distance + Math.sin(p.yaw) * this.spec.frontAxleX,
        -bounds,
        bounds,
      );
      p.distance += distance;
    } else if (code === "GIRAR_IZQUIERDA" || code === "GIRAR_DERECHA") {
      const sign = code === "GIRAR_IZQUIERDA" ? 1 : -1;
      p.steer = this.model.setSteer(p.steer + sign * this.spec.turnRate * dt);
    } else if (code === "SUBIR_HORQUILLA" || code === "BAJAR_HORQUILLA") {
      p.lift = this.model.setLift(
        p.lift +
          this.spec.liftSpeed * dt * (code === "SUBIR_HORQUILLA" ? 1 : -1),
      );
      if (p.lift === 0 || p.lift === this.spec.liftMax) {
        this.stop("limite_visual");
      }
    }
    if (this.environment) {
      const resolved = this.environment.step(dt, previous, p, {
        reverse: code === "ATRAS",
      });
      const actualDistance = Math.hypot(
        resolved.x - previous.x,
        resolved.z - previous.z,
      );
      distance = Math.sign(distance) * actualDistance;
      Object.assign(p, resolved);
    }
    this.model.root.position.set(p.x, 0, p.z);
    this.model.root.rotation.y = p.yaw;
    for (const wheel of this.model.wheels)
      wheel.spin.rotation.z -= distance / wheel.radius;
    if (this.active) {
      this.active.remaining -= delta;
      if (this.active.remaining <= 1e-8) this.stop("plazo_local");
    }
  }
}
