import { COMMANDS } from "../twin/twin-config.js";
export const SOURCES = Object.freeze([
  "joystick",
  "camera",
  "sensors",
  "voice",
]);
/** Single command gate shared by every source. Adapters never own a session/transport. */
export class ControlArbiter {
  constructor({
    sendRemote,
    stopRemote,
    sendLocal,
    stopLocal,
    ready = () => false,
    commands = () => [],
    onInvalidate = () => {},
    onState = () => {},
    onFault = () => {},
    delay = (ms) => new Promise((r) => setTimeout(r, ms)),
  }) {
    Object.assign(this, {
      sendRemote,
      stopRemote,
      sendLocal,
      stopLocal,
      ready,
      commands,
      onInvalidate,
      onState,
      onFault,
      delay,
    });
    this.source = "joystick";
    this.remote = false;
    this.switching = false;
    this.generation = 0;
    this.pending = Promise.resolve();
  }
  state() {
    return {
      source: this.source,
      remote: this.remote,
      switching: this.switching,
    };
  }
  notify() {
    this.onState(this.state());
  }
  async change({
    source = this.source,
    remote = this.remote,
    skipStop = false,
    closeInputs = false,
  } = {}) {
    if (!SOURCES.includes(source)) throw new Error("Modalidad desconocida.");
    const generation = ++this.generation,
      wasRemote = this.remote;
    this.switching = true;
    this.onInvalidate({ sourceChange: source !== this.source, closeInputs });
    this.stopLocal();
    this.notify();
    try {
      await this.pending.catch(() => {});
      if (generation !== this.generation) return false;
      if (wasRemote && !skipStop && (await this.stopRemote()) !== true)
        throw new Error("STOP remoto sin confirmar. Envío desactivado.");
      if (generation !== this.generation) return false;
      if (remote && !this.ready(source))
        throw new Error(
          "Para AWS necesitas cuenta, unidad, WSS y reserva autorizados.",
        );
      this.source = source;
      this.remote = remote;
      return true;
    } catch (error) {
      if (generation === this.generation) {
        this.remote = false;
        this.onFault(error);
      }
      return false;
    } finally {
      if (generation === this.generation) {
        this.switching = false;
        this.notify();
      }
    }
  }
  async send(source, name, { turn = null, durationMs = 900 } = {}) {
    if (
      this.switching ||
      source !== this.source ||
      !COMMANDS.includes(name) ||
      !Number.isFinite(durationMs) ||
      durationMs <= 0 ||
      durationMs > 1000
    )
      return false;
    if (
      turn !== null &&
      (!["ADELANTE", "ATRAS"].includes(name) ||
        !["GIRAR_IZQUIERDA", "GIRAR_DERECHA"].includes(turn))
    )
      return false;
    if (name === "DETENER") return this.stop(source);
    const generation = this.generation,
      remote = this.remote;
    const work = async () => {
      if (
        generation !== this.generation ||
        this.switching ||
        source !== this.source
      )
        return false;
      if (remote) {
        const catalog = this.commands();
        if (
          !this.ready(source) ||
          ![name, ...(turn ? [turn] : [])].every((n) =>
            catalog.some(
              (c) => c.nombre === n && c.activo !== false && c.activo !== 0,
            ),
          )
        )
          return false;
        return (await this.sendRemote(name, { turn })) === true;
      }
      this.sendLocal(name, { turn, durationMs, source });
      return true;
    };
    const result = this.pending.then(work, work);
    this.pending = result.catch(() => false);
    let ok = false;
    try {
      ok = await result;
    } catch (error) {
      this.onFault(error);
    }
    if (!ok && generation === this.generation && remote) {
      this.generation++;
      this.onInvalidate();
      this.stopLocal();
      try {
        await this.stopRemote();
      } catch {}
      this.remote = false;
      this.notify();
      this.onFault(
        new Error(
          "No se confirmó el envío. AWS desactivado; rearma manualmente.",
        ),
      );
    }
    return ok;
  }
  async stop(source = this.source) {
    if (source !== this.source) return false;
    const generation = ++this.generation,
      remote = this.remote,
      previous = this.pending;
    this.stopLocal();
    const work = async () => {
      await previous.catch(() => {});
      if (generation !== this.generation) return false;
      if (!remote) return true;
      try {
        if ((await this.stopRemote()) !== true)
          throw new Error("STOP remoto sin confirmar.");
        return true;
      } catch (error) {
        if (generation === this.generation) {
          this.remote = false;
          this.onInvalidate();
          this.notify();
          this.onFault(error);
        }
        return false;
      }
    };
    const result = work();
    this.pending = result.catch(() => false);
    return result;
  }
  async emergency(reason = "DETENER prioritario") {
    const ok = await this.change({ remote: false });
    this.onState({ ...this.state(), reason });
    return ok;
  }
  async pulse(source, name, durationMs) {
    if (!Number.isInteger(durationMs) || durationMs < 100 || durationMs > 1000)
      return false;
    const generation = this.generation;
    if (!(await this.send(source, name, { durationMs }))) return false;
    await this.delay(durationMs);
    if (generation !== this.generation) return false;
    return this.stop(source);
  }
}
