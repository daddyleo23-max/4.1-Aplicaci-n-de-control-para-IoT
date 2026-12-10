import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Vector3 } from "three";
import { buildForklift } from "../js/twin/twin-model.js";
const model = buildForklift();
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
test("jerarquía propia: carro, gancho y carga conservan sus padres", () => {
  const n = model.nodes;
  assert.equal(n.lift_carriage.parent, n.chassis);
  assert.equal(n.hook_jib.parent, n.lift_carriage);
  assert.equal(n.hook_swivel.parent, n.hook_jib);
  assert.equal(n.demo_load.parent, n.hook_swivel);
  assert.equal(model.wheels.length, 4);
  assert.ok(model.wheels[0].radius > model.wheels[1].radius);
  assert.equal(model.root.userData.measured, false);
});
test("elevación traslada carga y gancho exactamente sin variar X/Z", () => {
  model.setLift(0);
  model.root.updateMatrixWorld(true);
  const before = model.nodes.demo_load.getWorldPosition(new Vector3()),
    a = new Box3().setFromObject(model.nodes.demo_load);
  model.setLift(model.spec.liftMax);
  model.root.updateMatrixWorld(true);
  const after = model.nodes.demo_load.getWorldPosition(new Vector3()),
    b = new Box3().setFromObject(model.nodes.demo_load);
  close(after.y - before.y, model.spec.liftMax);
  close(after.x, before.x);
  close(after.z, before.z);
  close(b.min.y - a.min.y, model.spec.liftMax);
  assert.ok(a.min.y > 0);
  model.setLift(0);
});
test("límites de elevación y entradas no finitas no corrompen geometría", () => {
  close(model.setLift(-10), 0);
  close(model.setLift(100), model.spec.liftMax);
  close(model.setLift(NaN), model.spec.liftMax);
  close(model.setLift(Infinity), model.spec.liftMax);
  model.setLift(0);
});
test("dirección gira las ruedas traseras sobre centros fijos; delanteras intactas", () => {
  model.setSteer(0);
  model.root.updateMatrixWorld(true);
  const origins = model.wheels.map((w) =>
    w.pivot.getWorldPosition(new Vector3()),
  );
  const max = model.setSteer(5);
  close(max, model.spec.maxSteer);
  model.root.updateMatrixWorld(true);
  for (let i = 0; i < model.wheels.length; i++) {
    const w = model.wheels[i];
    assert.ok(
      w.pivot.getWorldPosition(new Vector3()).distanceTo(origins[i]) < 1e-8,
    );
    close(w.pivot.rotation.y, i % 2 === 1 ? -max : 0);
  }
  close(model.setSteer(NaN), max);
  model.setSteer(-max);
  for (const w of model.wheels) {
    close(w.pivot.rotation.y, w.pivot.name.startsWith("wheel_rear_") ? max : 0);
  }
  close(model.setSteer(NaN), -max);
  model.setSteer(0);
});
test("geometría completa sin NaN, escala y dimensiones provisionales coherentes", () => {
  model.root.traverse((o) => {
    if (o.geometry) {
      for (const a of Object.values(o.geometry.attributes))
        assert.ok(a.array.every(Number.isFinite));
    }
  });
  model.root.updateMatrixWorld(true);
  const size = new Box3().setFromObject(model.root).getSize(new Vector3());
  assert.ok(size.x > 0.4 && size.x < 0.5);
  assert.ok(size.y > 0.28 && size.y < 0.31);
  assert.ok(size.z > 0.14 && size.z < 0.18);
});
test("carga puede ocultarse sin quitar el gancho ni cambiar jerarquía", () => {
  model.setLoadVisible(false);
  assert.equal(model.nodes.demo_load.visible, false);
  assert.equal(model.nodes.hook_jib.visible, true);
  model.setLoadVisible(true);
});
