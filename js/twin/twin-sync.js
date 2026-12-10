import { COMMANDS } from "./twin-config.js";

/** Only fresh, catalog-backed WSS orders may animate the observed twin. Never sends REST. */
export class TwinSync {
  constructor(
    motion,
    {
      now = () => Date.now(),
      clock = () => performance.now(),
      onStatus = () => {},
      onCommand = () => {},
      onLatency = () => {},
    } = {},
  ) {
    Object.assign(this, { motion, now, clock, onStatus, onCommand, onLatency });
    this.unit = null;
    this.catalog = new Map();
    this.online = false;
    this.armed = false;
    this.seen = new Set();
    this.highWater = 0;
    this.sequence = -1;
    this.pending = null;
  }
  configure(unit, commands) {
    this.disarm("Unidad preparada; seguimiento desactivado.");
    this.online = false;
    this.unit = unit;
    this.catalog.clear();
    for (const c of commands) {
      if (
        c.activo === false ||
        c.activo === 0 ||
        !COMMANDS.includes(c.nombre) ||
        !Number.isInteger(c.id_comando) ||
        !Number.isInteger(c.codigo)
      )
        continue;
      this.catalog.set(c.id_comando, { name: c.nombre, code: c.codigo });
    }
    if (![...this.catalog.values()].some((c) => c.name === "DETENER"))
      throw new Error("El catálogo no contiene un DETENER válido.");
    this.seen.clear();
    this.highWater = 0;
    this.sequence = -1;
    this.online = false;
  }
  connection(online) {
    this.online = online;
    this.disarm(
      online
        ? "WSS autorizado; activa el seguimiento."
        : "WSS desconectado; animación detenida.",
    );
  }
  arm() {
    if (!this.online || !this.unit || !this.catalog.size)
      throw new Error(
        "Primero conecta una unidad con catálogo y WSS autorizados.",
      );
    this.motion.stop();
    this.armed = true;
    this.armedAt = this.now();
    this.pending = null;
    this.onStatus(
      "Seguimiento activo · pose estimada, posición física desconocida.",
    );
  }
  disarm(reason = "Seguimiento desactivado.") {
    this.armed = false;
    this.pending = null;
    this.motion.stop();
    this.onStatus(reason);
  }
  receive(event) {
    if (
      !event ||
      typeof event !== "object" ||
      Array.isArray(event) ||
      event.id_vehiculo !== this.unit
    )
      return { accepted: false, reason: "unidad" };
    // Snapshot is authorization / historical context, never a new command or a pose sensor.
    if (event.tipo === "estado_inicial")
      return {
        accepted: false,
        reason: "estado_inicial",
        snapshot: event.estado,
      };
    if (!["movimiento", "demo_movimiento"].includes(event.tipo))
      return { accepted: false, reason: "tipo" };
    if (!this.online || !this.armed)
      return { accepted: false, reason: "desarmado" };
    const catalog = this.catalog.get(event.id_comando);
    if (
      !catalog ||
      catalog.name !== event.comando ||
      catalog.code !== event.codigo
    )
      return { accepted: false, reason: "catalogo" };
    const raw = event.timestamp;
    if (typeof raw !== "string" || !/(Z|[+-]\d{2}:?\d{2})$/i.test(raw))
      return { accepted: false, reason: "fecha" };
    const stamp = Date.parse(raw),
      now = this.now();
    if (
      !Number.isFinite(stamp) ||
      stamp < now - 5000 ||
      stamp > now + 2000 ||
      stamp < this.armedAt - 100 ||
      stamp < this.highWater
    )
      return { accepted: false, reason: "obsoleto" };
    const seq = event.secuencia ?? event.sequence;
    if (
      seq !== undefined &&
      (!Number.isSafeInteger(seq) || seq <= this.sequence)
    )
      return { accepted: false, reason: "secuencia" };
    // Preserve sub-millisecond timestamp text; Date.parse alone would collapse distinct orders.
    const key = JSON.stringify([
      event.tipo,
      event.id_comando,
      raw,
      event.id_evento ?? null,
      seq ?? null,
    ]);
    if (this.seen.has(key)) return { accepted: false, reason: "duplicado" };
    const duration = event.duracion_ms ?? 500;
    if (
      !Number.isFinite(duration) ||
      duration <= 0 ||
      duration > this.motion.spec.maxCommandMs
    )
      return { accepted: false, reason: "duracion" };
    this.seen.add(key);
    if (this.seen.size > 512) this.seen.delete(this.seen.values().next().value);
    this.highWater = Math.max(stamp, this.highWater);
    if (seq !== undefined) this.sequence = seq;
    // No duration is supplied by current movimiento events: use a conservative local lease,
    // never infer continued motion or physical authorization from missing STOP.
    this.motion.command(catalog.name, { durationMs: duration });
    this.pending = { received: this.clock(), event };
    this.onCommand(event, {
      durationMs: duration,
      estimatedDuration: event.duracion_ms === undefined,
    });
    return { accepted: true };
  }
  rendered() {
    if (!this.pending) return;
    const pending = this.pending;
    this.pending = null;
    this.onLatency(Math.max(0, this.clock() - pending.received), pending.event);
  }
}
