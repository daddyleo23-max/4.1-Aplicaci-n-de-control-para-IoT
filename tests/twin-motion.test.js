import test from "node:test";
import assert from "node:assert/strict";
import { buildForklift } from "../js/twin/twin-model.js";
import { TwinMotion } from "../js/twin/twin-motion.js";
const model = buildForklift(),
  motion = new TwinMotion(model);
function tick(seconds) {
  for (let t = 0; t < seconds; t += 0.01) motion.update(0.01);
}
test("pulso termina sin STOP externo y no se prolonga en un fotograma tardío", () => {
  motion.reset();
  assert.ok(motion.command("ADELANTE", { durationMs: 500 }));
  motion.update(5);
  assert.equal(motion.active, null);
  assert.ok(
    motion.pose.x <= model.spec.driveSpeed * model.spec.maxDelta + 1e-8,
  );
});
test("STOP cancela movimiento y nunca reanuda con nuevos fotogramas", () => {
  motion.reset();
  motion.command("ADELANTE");
  tick(0.1);
  motion.stop();
  const x = motion.pose.x;
  tick(2);
  assert.equal(motion.pose.x, x);
});
test("avance y retroceso conservan sentido y ruedan las ruedas", () => {
  motion.reset();
  motion.command("ADELANTE");
  tick(0.1);
  assert.ok(motion.pose.x > 0);
  assert.ok(model.wheels[0].spin.rotation.z < 0);
  motion.reset();
  motion.command("ATRAS");
  tick(0.1);
  assert.ok(motion.pose.x < 0);
});
test("girar orienta eje trasero sin hacer rotar el chasis detenido", () => {
  motion.reset();
  motion.command("GIRAR_IZQUIERDA");
  tick(0.5);
  assert.ok(motion.pose.steer > 0);
  assert.equal(motion.pose.yaw, 0);
  assert.equal(motion.pose.x, 0);
  motion.command("ADELANTE");
  tick(0.2);
  assert.ok(motion.pose.yaw > 0);
  // Con dirección trasera, la cola barre al exterior de la curva.
  // Verificar el eje delantero, no el origen del chasis situado detrás de él.
  const frontAxleZ =
    motion.pose.z - Math.sin(motion.pose.yaw) * model.spec.frontAxleX;
  assert.ok(frontAxleZ < 0);
});
test("elevación continua respeta límite y mantiene unión gancho/carga", () => {
  motion.reset();
  motion.setLift(model.spec.liftMax - 0.001);
  motion.command("SUBIR_HORQUILLA");
  tick(0.2);
  assert.equal(motion.pose.lift, model.spec.liftMax);
  assert.equal(motion.active, null);
  motion.command("BAJAR_HORQUILLA");
  tick(0.2);
  assert.ok(motion.pose.lift < model.spec.liftMax);
});
test("código desconocido, duraciones inválidas y delta no finito no actúan", () => {
  motion.reset();
  assert.equal(motion.command("SUBIR_PALA"), false);
  assert.equal(motion.command("ADELANTE", { durationMs: 5000 }), false);
  assert.equal(motion.command("ADELANTE", { durationMs: -1 }), false);
  motion.command("ADELANTE");
  motion.update(NaN);
  motion.update(Infinity);
  assert.equal(motion.pose.x, 0);
});
test("restablecer pose sólo afecta al modelo y deja movimiento detenido", () => {
  motion.reset();
  motion.command("ADELANTE");
  tick(0.2);
  motion.setLift(0.05);
  motion.setSteer(0.2);
  motion.reset();
  assert.deepEqual(motion.pose, {
    x: 0,
    z: 0,
    yaw: 0,
    lift: 0,
    steer: 0,
    distance: 0,
  });
  assert.equal(motion.active, null);
});

test("trayectoria izquierda/derecha conserva ruedas y cambia de sentido en reversa", () => {
  for (const [command, sign] of [
    ["GIRAR_IZQUIERDA", 1],
    ["GIRAR_DERECHA", -1],
  ]) {
    for (const [drive, direction] of [
      ["ADELANTE", 1],
      ["ATRAS", -1],
    ]) {
      motion.reset();
      motion.command(command);
      tick(0.3);
      const steer = motion.pose.steer;
      assert.ok(steer * sign > 0);
      motion.command(drive);
      tick(0.2);
      assert.ok(
        motion.pose.yaw * sign * direction > 0,
        `${command} / ${drive}`,
      );
      assert.equal(motion.pose.steer, steer);
    }
  }
});

test("velocidad alterna 1× y 2×, duplica avance y reset recupera normal", () => {
  motion.reset();
  motion.command("ADELANTE");
  tick(0.2);
  const normal = motion.pose.x;
  motion.reset();
  motion.command("VELOCIDAD");
  assert.equal(motion.speedFactor, 2);
  motion.command("ADELANTE");
  tick(0.2);
  assert.ok(Math.abs(motion.pose.x - 2 * normal) < 1e-8);
  motion.command("VELOCIDAD");
  assert.equal(motion.speedFactor, 1);
  motion.command("VELOCIDAD");
  motion.reset();
  assert.equal(motion.speedFactor, 1);
});

test("cambia directamente izquierda/derecha y STOP centra sin segundo movimiento", () => {
  motion.reset();
  motion.command("GIRAR_IZQUIERDA");
  tick(0.2);
  assert.equal(motion.pose.steer, model.spec.maxSteer);
  motion.command("GIRAR_DERECHA");
  tick(0.2);
  assert.equal(motion.pose.steer, -model.spec.maxSteer);
  motion.command("DETENER");
  assert.equal(motion.pose.steer, 0);
});
test("avance y reversa combinados giran, y avance sin giro vuelve a recto", () => {
  for (const drive of ["ADELANTE", "ATRAS"]) {
    motion.reset();
    motion.command(drive, { turn: "GIRAR_DERECHA" });
    tick(0.2);
    assert.ok(Math.abs(motion.pose.x) > 0);
    assert.ok(Math.abs(motion.pose.yaw) > 0);
    assert.equal(motion.pose.steer, -model.spec.maxSteer);
    motion.command(drive, { turn: null });
    tick(0.2);
    assert.equal(motion.pose.steer, 0);
  }
});
test("renovaciones sostienen elevación hasta límite y avance más allá del antiguo tope visual", () => {
  motion.reset();
  for (let i = 0; i < 20; i++) {
    motion.command("SUBIR_HORQUILLA", { durationMs: 900 });
    tick(0.3);
  }
  assert.equal(motion.pose.lift, model.spec.liftMax);
  motion.reset();
  for (let i = 0; i < 30; i++) {
    motion.command("ADELANTE", { durationMs: 900, turn: null });
    tick(0.3);
  }
  assert.ok(motion.pose.x > 0.4);
  motion.stop();
});
