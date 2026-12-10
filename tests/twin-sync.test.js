import test from "node:test";
import assert from "node:assert/strict";
import { TwinSync } from "../js/twin/twin-sync.js";
import { VehicleEventChannel } from "../js/ws-channel.js";
const catalog = [
  { id_comando: 47, nombre: "DETENER", codigo: 13, activo: 1 },
  { id_comando: 48, nombre: "ADELANTE", codigo: 1, activo: 1 },
  { id_comando: 54, nombre: "SONIDO", codigo: 8, activo: 1 },
];
function setup() {
  let now = Date.parse("2026-12-09T22:00:00Z"),
    clock = 100,
    commands = [],
    stops = 0,
    latency = [];
  const motion = {
    spec: { maxCommandMs: 1000 },
    command: (...c) => commands.push(c),
    stop: () => stops++,
  };
  const sync = new TwinSync(motion, {
    now: () => now,
    clock: () => clock,
    onLatency: (v) => latency.push(v),
  });
  sync.configure(25, catalog);
  sync.connection(true);
  sync.arm();
  const event = (extra = {}) => ({
    tipo: "movimiento",
    id_vehiculo: 25,
    id_comando: 48,
    comando: "ADELANTE",
    codigo: 1,
    timestamp: new Date(now).toISOString(),
    ...extra,
  });
  return {
    sync,
    commands,
    latency,
    event,
    setTime: (v) => (now = v),
    setClock: (v) => (clock = v),
    stops: () => stops,
  };
}
test("estado inicial nunca anima, aunque informe movimiento, ni en reconexión", () => {
  const f = setup();
  f.sync.receive(
    f.event({ tipo: "estado_inicial", estado: { comando: "ADELANTE" } }),
  );
  assert.equal(f.commands.length, 0);
  f.sync.connection(false);
  f.sync.connection(true);
  assert.equal(f.sync.armed, false);
  assert.equal(f.sync.receive(f.event()).reason, "desarmado");
  assert.equal(f.commands.length, 0);
});
test("sólo eventos frescos de la unidad y catálogo exactos animan", () => {
  const f = setup();
  for (const extra of [
    { id_vehiculo: 1 },
    { tipo: "aceptado" },
    { codigo: 9 },
    { id_comando: 999 },
    { comando: "ATRAS" },
    { timestamp: "sin fecha" },
    { timestamp: "2026-12-09T22:00:00" },
    { duracion_ms: 9999 },
  ])
    assert.equal(f.sync.receive(f.event(extra)).accepted, false);
  assert.equal(f.commands.length, 0);
  assert.equal(f.sync.receive(f.event()).accepted, true);
  assert.deepEqual(f.commands[0], [
    "ADELANTE",
    { durationMs: 900, turn: null },
  ]);
});
test("duplicados, fechas atrasadas y secuencias viejas se descartan", () => {
  const f = setup();
  const first = f.event({ secuencia: 5 });
  assert.ok(f.sync.receive(first).accepted);
  assert.equal(f.sync.receive(first).accepted, false);
  assert.equal(
    f.sync.receive(
      f.event({ secuencia: 4, id_comando: 47, comando: "DETENER", codigo: 13 }),
    ).reason,
    "secuencia",
  );
  f.setTime(Date.parse("2026-12-09T22:00:01Z"));
  assert.ok(f.sync.receive(f.event({ secuencia: 6 })).accepted);
  assert.equal(f.sync.receive(first).reason, "obsoleto");
  assert.equal(
    f.sync.receive(f.event({ timestamp: "2026-12-09T22:00:10Z" })).reason,
    "obsoleto",
  );
});
test("STOP válido cancela y el tiempo recepción/render se mide sólo una vez", () => {
  const f = setup();
  assert.ok(
    f.sync.receive(f.event({ id_comando: 47, comando: "DETENER", codigo: 13 }))
      .accepted,
  );
  assert.equal(f.commands[0][0], "DETENER");
  f.setClock(116.5);
  f.sync.rendered();
  f.sync.rendered();
  assert.deepEqual(f.latency, [16.5]);
  f.sync.disarm();
  assert.equal(f.sync.pending, null);
  assert.ok(f.stops() > 0);
});
test("catálogo sin STOP bloquea configuración y órdenes previas al rearme se ignoran", () => {
  const f = setup();
  assert.throws(() => f.sync.configure(25, []));
  f.sync.configure(25, catalog);
  f.sync.connection(true);
  f.setTime(Date.parse("2026-12-09T22:00:05Z"));
  f.sync.arm();
  assert.equal(
    f.sync.receive(f.event({ timestamp: "2026-12-09T22:00:04Z" })).reason,
    "obsoleto",
  );
});
class FakeSocket {
  static sockets = [];
  constructor(url) {
    this.url = url;
    this.sent = [];
    this.readyState = 1;
    FakeSocket.sockets.push(this);
  }
  send(v) {
    this.sent.push(JSON.parse(v));
  }
  close() {
    this.closed = true;
  }
  emit(data) {
    this.onmessage?.({
      data: typeof data === "string" ? data : JSON.stringify(data),
    });
  }
}
test("transporte autentica en primer mensaje, exige snapshot de unidad y sólo escucha", () => {
  let events = [],
    states = [];
  const c = new VehicleEventChannel({
    Socket: FakeSocket,
    onEvent: (e) => events.push(e),
    onState: (s) => states.push(s),
  });
  try {
    c.open({
      unit: 25,
      token: "TEST_ONLY",
      url: "wss://example.invalid/ws/vehiculos/25",
    });
    const s = FakeSocket.sockets.at(-1);
    s.onopen();
    assert.deepEqual(s.sent, [{ tipo: "autenticar", token: "TEST_ONLY" }]);
    s.emit({ tipo: "movimiento", id_vehiculo: 25 });
    assert.equal(events.length, 0);
    s.emit({ tipo: "estado_inicial", id_vehiculo: 1 });
    assert.equal(c.ready, false);
    s.emit({
      tipo: "estado_inicial",
      id_vehiculo: 25,
      estado: { comando: "ADELANTE" },
    });
    assert.equal(c.ready, true);
    s.emit({ tipo: "movimiento", id_vehiculo: 25 });
    assert.equal(events.length, 2);
    s.onclose();
    assert.equal(c.ready, false);
    assert.equal(states.at(-1), "offline");
    assert.equal(s.closed, true);
  } finally {
    c.close();
  }
});
test("eventos de conexiones anteriores y JSON inválido no sobreviven al cierre", () => {
  const c = new VehicleEventChannel({ Socket: FakeSocket });
  try {
    c.open({ unit: 25, token: "TEST_ONLY", url: "wss://example.invalid/a" });
    const old = FakeSocket.sockets.at(-1),
      handler = old.onmessage;
    c.close();
    handler({
      data: JSON.stringify({ tipo: "estado_inicial", id_vehiculo: 25 }),
    });
    assert.equal(c.ready, false);
    c.open({ unit: 25, token: "TEST_ONLY", url: "wss://example.invalid/a" });
    FakeSocket.sockets.at(-1).emit("invalid");
    assert.equal(c.socket, null);
  } finally {
    c.close();
  }
});

test("valida los dos componentes de avance y giro de la misma unidad", () => {
  const f = setup();
  f.sync.configure(25, [
    ...catalog,
    { id_comando: 50, nombre: "GIRAR_IZQUIERDA", codigo: 3, activo: 1 },
  ]);
  f.sync.connection(true);
  f.sync.arm();
  const event = f.event({
    comandos: [
      { id_comando: 48, comando: "ADELANTE", codigo: 1 },
      { id_comando: 50, comando: "GIRAR_IZQUIERDA", codigo: 3 },
    ],
  });
  assert.equal(f.sync.receive(event).accepted, true);
  assert.deepEqual(f.commands[0], [
    "ADELANTE",
    { durationMs: 900, turn: "GIRAR_IZQUIERDA" },
  ]);
  const bad = f.event({
    comandos: [event.comandos[0], { ...event.comandos[1], codigo: 9 }],
  });
  assert.equal(f.sync.receive(bad).reason, "combinacion");
});
