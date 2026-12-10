import test from "node:test";
import assert from "node:assert/strict";
import {
  inputUnitMode,
  remoteInputAllowed,
  inputUnitConfirmation,
} from "../js/inputs/unit-policy.js";
test("physical and trial modes require explicit confirmation for all new sources", () => {
  for (const source of ["camera", "sensors", "voice"]) {
    for (const unit of [1, 25]) {
      assert.equal(remoteInputAllowed(source, unit, false), false);
      assert.equal(remoteInputAllowed(source, unit, true), true);
    }
    for (const unit of [null, 0, 2, 26, "1"])
      assert.equal(remoteInputAllowed(source, unit, true), false);
  }
  assert.equal(remoteInputAllowed("joystick", 2, false), true);
  assert.equal(inputUnitMode(1), "physical");
  assert.match(inputUnitConfirmation(1), /Físico|físico/);
  assert.match(inputUnitConfirmation(25), /sin hardware|no tiene hardware/);
});
