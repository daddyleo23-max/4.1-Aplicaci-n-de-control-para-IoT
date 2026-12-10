import test from "node:test";
import assert from "node:assert/strict";
import { HeldCommand } from "../js/held-command.js";
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
test("renueva mientras se mantiene y no vuelve a emitir tras soltar", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let sent = [];
  const h = new HeldCommand((v) => {
    sent.push(v);
    return true;
  });
  h.start("SUBIR");
  await flush();
  t.mock.timers.tick(300);
  await flush();
  t.mock.timers.tick(300);
  await flush();
  assert.deepEqual(sent, ["SUBIR", "SUBIR", "SUBIR"]);
  h.cancel();
  t.mock.timers.tick(3000);
  await flush();
  assert.equal(sent.length, 3);
});
test("una respuesta pendiente no revive una orden cancelada o sustituida", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let resolve;
  const sent = [];
  const h = new HeldCommand((v) => {
    sent.push(v);
    return v === "IZQ" ? new Promise((r) => (resolve = r)) : true;
  });
  h.start("IZQ");
  h.start("DER");
  resolve(true);
  await flush();
  t.mock.timers.tick(300);
  await flush();
  assert.deepEqual(sent, ["IZQ", "DER", "DER"]);
  h.cancel();
});
test("error de red cancela la renovación y notifica una sola vez", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let faults = 0,
    calls = 0;
  const h = new HeldCommand(
    () => {
      calls++;
      return false;
    },
    { onFault: () => faults++ },
  );
  h.start("AVANCE");
  await flush();
  t.mock.timers.tick(3000);
  await flush();
  assert.equal(calls, 1);
  assert.equal(faults, 1);
});
test("no acumula peticiones concurrentes si la red tarda", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0,
    resolve;
  const h = new HeldCommand(() => {
    calls++;
    return new Promise((r) => (resolve = r));
  });
  h.start("AVANCE");
  t.mock.timers.tick(3000);
  assert.equal(calls, 1);
  h.cancel();
  resolve(true);
  await flush();
  t.mock.timers.tick(3000);
  assert.equal(calls, 1);
});
