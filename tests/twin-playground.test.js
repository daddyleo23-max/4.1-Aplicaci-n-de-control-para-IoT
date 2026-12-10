import test from "node:test";
import assert from "node:assert/strict";
import { TwinPlayground } from "../js/twin/twin-playground.js";
import { buildForklift } from "../js/twin/twin-model.js";
import { TwinMotion } from "../js/twin/twin-motion.js";
function advance(p, pose, seconds, speed = 0, reverse = false) {
  for (let n = 0; n < Math.round(seconds * 120); n++)
    pose = p.step(
      1 / 120,
      pose,
      { ...pose, x: pose.x + speed / 120 },
      { reverse },
    );
  return pose;
}
test("remolque permanece aparcado sin órdenes y no se engancha de frente", () => {
  const p = new TwinPlayground();
  advance(p, { x: 0, z: 0, yaw: 0 }, 3);
  assert.ok(Math.abs(p.trailer.position.x + 0.59) < 1e-6);
  p.setVehiclePose({ x: -0.2, z: 0, yaw: 0 });
  assert.equal(p.tryAttach(false), false);
  assert.equal(p.attached, false);
});
test("reversa alineada engancha y remolque conserva unión al arrastrarlo", () => {
  const p = new TwinPlayground();
  let pose = { x: 0, z: 0, yaw: 0 };
  pose = advance(p, pose, 3.5, -0.06, true);
  assert.equal(p.attached, true);
  const tx = p.trailer.position.x;
  pose = advance(p, pose, 3, 0.06);
  assert.ok(p.trailer.position.x > tx + 0.14);
  assert.ok(
    p.hitchPoints().vehicle.distanceTo(p.hitchPoints().trailer) < 0.006,
  );
  p.detach();
  assert.equal(p.attached, false);
  assert.equal(p.tryAttach(true), false);
});
test("enganche exige proximidad y alineación; reset retira restricciones", () => {
  const p = new TwinPlayground();
  assert.equal(p.tryAttach(true), false);
  p.setVehiclePose({ x: -0.2, z: 0, yaw: Math.PI });
  assert.equal(p.tryAttach(true), false);
  p.setVehiclePose({ x: -0.2, z: 0, yaw: 0 });
  assert.equal(p.tryAttach(true), true);
  p.reset();
  assert.equal(p.world.constraints.length, 0);
  assert.equal(p.attached, false);
  assert.equal(p.vehicle.position.x, 0);
  assert.equal(p.trailer.position.x, -0.59);
});
test("barrera bloquea el chasis sin atravesarla en conducción sostenida", () => {
  const p = new TwinPlayground();
  p.setVehiclePose({ x: 0.65, z: 0, yaw: 0 });
  const pose = advance(p, { x: 0.65, z: 0, yaw: 0 }, 8, 0.09);
  assert.ok(pose.x < 0.93, `x=${pose.x}`);
  assert.ok(pose.x > 0.8);
});
test("cono dinámico responde al impacto y vuelve al reiniciar la pista", () => {
  const p = new TwinPlayground();
  const cone = p.cones[0];
  const spawn = cone.position.clone();
  p.setVehiclePose({ x: 0.15, z: 0.18, yaw: 0 });
  advance(p, { x: 0.15, z: 0.18, yaw: 0 }, 4, 0.09);
  assert.ok(
    cone.position.distanceTo(spawn) > 0.025 ||
      Math.abs(cone.quaternion.w) < 0.98,
  );
  p.reset();
  assert.equal(cone.position.distanceTo(spawn), 0);
});
test("integrador con física frena al cancelar y limita el tiempo perdido", () => {
  const p = new TwinPlayground(),
    m = buildForklift(),
    motion = new TwinMotion(m, { environment: p });
  motion.command("ADELANTE");
  motion.update(5);
  assert.equal(motion.active, null);
  assert.ok(motion.pose.x < 0.004);
  motion.stop();
  const x = motion.pose.x;
  for (let i = 0; i < 50; i++) motion.update(0.01);
  assert.ok(Math.abs(motion.pose.x - x) < 1e-6);
  m.dispose();
});

test("remolque articula en curvas conservando el punto de enganche", () => {
  const p = new TwinPlayground(),
    model = buildForklift(),
    m = new TwinMotion(model, { environment: p });
  for (let i = 0; i < 400; i++) {
    m.command("ATRAS", { durationMs: 100 });
    m.update(0.01);
    if (p.attached) break;
  }
  assert.equal(p.attached, true);
  m.setSteer(0.24);
  for (let i = 0; i < 300; i++) {
    m.command("ADELANTE", { durationMs: 100 });
    m.update(0.01);
  }
  assert.ok(Math.abs(p.trailer.quaternion.y) > 0.001);
  assert.ok(
    p.hitchPoints().vehicle.distanceTo(p.hitchPoints().trailer) < 0.008,
  );
  assert.ok(Number.isFinite(m.pose.yaw));
  model.dispose();
});

test("conos dormidos se despiertan y desplazan con impacto lento tras esperar", () => {
  for (const speed of [0.06, 0.12]) {
    const p = new TwinPlayground();
    let pose = { x: 0.15, z: 0.18, yaw: 0 };
    p.setVehiclePose(pose);
    advance(p, pose, 6);
    const cone = p.cones[0],
      before = cone.position.clone();
    assert.equal(
      cone.sleepState,
      2,
      "la prueba debe comenzar con el cono dormido",
    );
    pose = advance(p, pose, 5, speed);
    assert.ok(
      cone.position.distanceTo(before) > 0.035,
      `cono inmóvil a ${speed} m/s`,
    );
    assert.ok(pose.x > 0.25, "el cono no se convierte en una pared estática");
  }
});
