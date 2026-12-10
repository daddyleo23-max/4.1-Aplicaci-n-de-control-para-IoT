import test from "node:test";
import assert from "node:assert/strict";
import { ControlArbiter } from "../js/inputs/control-arbiter.js";
import { StableInput } from "../js/inputs/stable-input.js";
const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
function setup(extra = {}) {
  const log = [];
  const router = new ControlArbiter({
    sendRemote: async (n) => {
      log.push("remote " + n);
      return true;
    },
    stopRemote: async () => {
      log.push("remote STOP");
      return true;
    },
    sendLocal: (n) => log.push("local " + n),
    stopLocal: () => log.push("local STOP"),
    ready: () => true,
    commands: () =>
      ["ADELANTE", "ATRAS", "GIRAR_IZQUIERDA", "SONIDO", "DETENER"].map(
        (nombre) => ({ nombre, activo: true }),
      ),
    ...extra,
  });
  return { router, log };
}
test("DEMO inicia sin escrituras remotas y rechaza fuentes inactivas", async () => {
  const { router: r, log } = setup();
  assert.equal(await r.send("camera", "ADELANTE"), false);
  assert.ok(await r.send("joystick", "ADELANTE"));
  assert.deepEqual(log, ["local ADELANTE"]);
  assert.equal(r.remote, false);
});
test("cambiar de modalidad espera el envío y STOP antes de habilitar la nueva", async () => {
  let finish;
  const { router: r, log } = setup({
    sendRemote: () => new Promise((resolve) => (finish = resolve)),
  });
  await r.change({ remote: true });
  log.length = 0;
  const sending = r.send("joystick", "ADELANTE");
  await flush();
  const switching = r.change({ source: "camera", remote: false });
  assert.equal(r.switching, true);
  assert.equal(await r.send("camera", "ADELANTE"), false);
  finish(true);
  await sending;
  await switching;
  assert.equal(r.source, "camera");
  assert.equal(r.remote, false);
  assert.ok(log.includes("remote STOP"));
  assert.ok(await r.send("camera", "ADELANTE"));
});
test("orden posterior a STOP espera su confirmación y no se pierde en la cola", async () => {
  let releaseStop;
  const { router: r, log } = setup({
    stopRemote: () => new Promise((resolve) => (releaseStop = resolve)),
  });
  await r.change({ remote: true });
  const stopping = r.stop();
  await flush();
  const moving = r.send("joystick", "ADELANTE");
  await flush();
  assert.equal(log.includes("remote ADELANTE"), false);
  releaseStop(true);
  await stopping;
  assert.ok(await moving);
  assert.ok(log.includes("remote ADELANTE"));
});
test("fallo de STOP no activa otra modalidad remota", async () => {
  const { router: r } = setup({ stopRemote: async () => false });
  await r.change({ remote: true });
  assert.equal(await r.change({ source: "voice", remote: true }), false);
  assert.equal(r.remote, false);
  assert.equal(r.source, "joystick");
});
test("una respuesta tardía no reactiva un modo invalidado", async () => {
  let resolve;
  const { router: r } = setup({
    sendRemote: () => new Promise((v) => (resolve = v)),
  });
  await r.change({ remote: true });
  const send = r.send("joystick", "ADELANTE");
  await flush();
  const change = r.change({ source: "voice", remote: false, skipStop: true });
  resolve(true);
  await send;
  await change;
  assert.equal(r.source, "voice");
  assert.equal(r.remote, false);
  assert.equal(await r.send("joystick", "ATRAS"), false);
});
test("no envía comando fuera del catálogo, sin reserva o combinación inválida", async () => {
  const { router: r, log } = setup();
  await r.change({ remote: true });
  assert.equal(await r.send("joystick", "ADELANTE", { turn: "ATRAS" }), false);
  assert.equal(await r.send("joystick", "SUBIR_HORQUILLA"), false);
  assert.equal(r.remote, false);
  assert.equal(log.includes("remote SUBIR_HORQUILLA"), false);
  const { router: blocked } = setup({ ready: () => false });
  assert.equal(await blocked.change({ remote: true }), false);
});
test("gesto requiere neutral y estabilidad; claxon sólo una vez por transición", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { router: r, log } = setup();
  await r.change({ source: "camera" });
  const gate = new StableInput({ source: "camera", router: r, now: () => 0 });
  gate.requestArm();
  gate.update({ kind: "command", command: "ADELANTE" }, 500);
  assert.equal(gate.armed, false);
  gate.update({ kind: "neutral" }, 600);
  gate.update({ kind: "neutral" }, 1300);
  assert.equal(gate.armed, true);
  gate.update({ kind: "command", command: "SONIDO" }, 1400);
  gate.update({ kind: "command", command: "SONIDO" }, 1700);
  gate.update({ kind: "command", command: "SONIDO" }, 2200);
  await flush();
  assert.equal(log.filter((x) => x === "local SONIDO").length, 1);
  gate.cancel();
});
test("pérdida persistente cancela la renovación y no rearma al regresar la mano", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { router: r } = setup();
  await r.change({ source: "camera" });
  const gate = new StableInput({ source: "camera", router: r });
  gate.armNeutral({ kind: "neutral" });
  gate.update({ kind: "command", command: "ADELANTE" }, 0);
  gate.update({ kind: "command", command: "ADELANTE" }, 300);
  await flush();
  gate.update({ kind: "lost" }, 400);
  gate.update({ kind: "lost" }, 650);
  assert.equal(gate.armed, false);
  gate.update({ kind: "command", command: "ADELANTE" }, 1000);
  assert.equal(gate.armed, false);
  gate.cancel();
  await flush();
});
test("pulso de voz cancelado por cambio de modo no ejecuta acciones posteriores", async () => {
  let finish;
  const { router: r, log } = setup({
    delay: () => new Promise((resolve) => (finish = resolve)),
  });
  await r.change({ source: "voice" });
  const pulse = r.pulse("voice", "ADELANTE", 500);
  await flush();
  await r.change({ source: "joystick" });
  const count = log.length;
  finish();
  assert.equal(await pulse, false);
  assert.equal(log.length, count);
});

test("cancelar durante STOP de transición no envía el gesto nuevo tardío", async () => {
  let release;
  const { router: r, log } = setup();
  await r.change({ source: "camera" });
  const gate = new StableInput({ source: "camera", router: r });
  gate.armNeutral({ kind: "neutral" });
  gate.update({ kind: "command", command: "ADELANTE" }, 0);
  gate.update({ kind: "command", command: "ADELANTE" }, 300);
  await flush();
  const original = r.stop.bind(r);
  r.stop = () =>
    new Promise(
      (resolve) => (release = async () => resolve(await original("camera"))),
    );
  gate.update({ kind: "command", command: "SONIDO" }, 400);
  gate.update({ kind: "command", command: "SONIDO" }, 700);
  gate.cancel();
  await release();
  await flush();
  assert.equal(log.includes("local SONIDO"), false);
});
test("cambiar sólo DEMO/AWS cancela entrada sin exigir cerrar capturas", async () => {
  const invalidations = [];
  const { router: r } = setup({
    onInvalidate: (info) => invalidations.push(info),
  });
  await r.change({ source: "camera" });
  await r.change({ remote: true });
  assert.equal(invalidations[0].sourceChange, true);
  assert.equal(invalidations[1].sourceChange, false);
});

test("sensores pausan una diagonal sin perder habilitación y retoman sólo tras estabilidad", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { router: r, log } = setup();
  await r.change({ source: "sensors" });
  const gate = new StableInput({
    source: "sensors",
    router: r,
    lossMs: 450,
    recoverableKinds: ["conflict"],
  });
  gate.armNeutral({ kind: "neutral" });
  gate.update({ kind: "command", command: "ADELANTE" }, 0);
  gate.update({ kind: "command", command: "ADELANTE" }, 300);
  await flush();
  assert.equal(log.filter((x) => x === "local ADELANTE").length, 1);
  gate.update({ kind: "conflict" }, 350);
  gate.update({ kind: "conflict" }, 1500);
  await flush();
  assert.equal(gate.armed, true);
  assert.equal(gate.active, null);
  gate.update({ kind: "command", command: "ADELANTE" }, 1600);
  await flush();
  assert.equal(log.filter((x) => x === "local ADELANTE").length, 1);
  gate.update({ kind: "command", command: "ADELANTE" }, 1900);
  await flush();
  assert.equal(log.filter((x) => x === "local ADELANTE").length, 2);
  gate.cancel();
});
test("lectura inválida pausa de inmediato, tolera un hueco corto y desarma si persiste", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { router: r } = setup();
  await r.change({ source: "sensors" });
  const gate = new StableInput({
    source: "sensors",
    router: r,
    lossMs: 450,
    recoverableKinds: ["conflict"],
  });
  gate.armNeutral({ kind: "neutral" });
  gate.update({ kind: "command", command: "ADELANTE" }, 0);
  gate.update({ kind: "command", command: "ADELANTE" }, 300);
  await flush();
  gate.update({ kind: "invalid" }, 400);
  assert.equal(gate.active, null);
  assert.equal(gate.armed, true);
  gate.update({ kind: "neutral" }, 550);
  assert.equal(gate.armed, true);
  gate.update({ kind: "invalid" }, 600);
  gate.update({ kind: "invalid" }, 1100);
  assert.equal(gate.armed, false);
  gate.update({ kind: "neutral" }, 1200);
  assert.equal(gate.armed, false);
});
