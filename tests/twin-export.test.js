import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("GLB exportado válido, menor de 10 MB, con articulaciones y sin imágenes privadas", () => {
  const bytes = readFileSync(
    new URL("../assets/models/montacargas-gancho.glb", import.meta.url),
  );
  assert.equal(bytes.readUInt32LE(0), 0x46546c67);
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  assert.ok(bytes.length < 10 * 1024 * 1024);
  const length = bytes.readUInt32LE(12),
    json = JSON.parse(bytes.subarray(20, 20 + length).toString());
  const names = new Set(json.nodes.map((n) => n.name));
  for (const name of [
    "forklift_root",
    "chassis",
    "lift_carriage",
    "hook_jib",
    "hook_swivel",
    "demo_load",
    "wheel_rear_left",
    "wheel_rear_right",
  ])
    assert.ok(names.has(name), name);
  assert.equal(
    json.nodes.find((n) => n.name === "forklift_root").extras.measured,
    false,
  );
  assert.equal(json.images, undefined);
});
