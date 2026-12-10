import { HeldCommand } from "../held-command.js";
/** Stable recognition, neutral-before-arm and edge-only auxiliary actions. */
export class StableInput {
  constructor({
    source,
    router,
    onState = () => {},
    stableMs = 250,
    lossMs = 200,
    recoverableKinds = [],
    now = () => performance.now(),
  }) {
    Object.assign(this, {
      source,
      router,
      onState,
      stableMs,
      lossMs,
      recoverableKinds,
      now,
    });
    this.armed = false;
    this.pending = false;
    this.active = null;
    this.candidate = null;
    this.lossAt = null;
    this.revision = 0;
    this.held = new HeldCommand((name) => router.send(source, name), {
      onFault: () => this.disarm("Envío bloqueado; vuelve a habilitar."),
    });
  }
  requestArm() {
    this.disarm();
    this.pending = true;
    this.expires = this.now() + 15000;
    this.neutralAt = null;
    this.onState("Vuelve a neutral para habilitar.");
  }
  armNeutral(result) {
    if (result?.kind !== "neutral")
      throw new Error("Vuelve a neutral antes de mantener habilitación.");
    this.armed = true;
    this.pending = false;
    this.onState("Habilitado mientras mantienes.");
  }
  disarm(message = "Desarmado") {
    this.revision++;
    const active = this.armed || this.active;
    this.held.cancel();
    this.armed = false;
    this.pending = false;
    this.active = null;
    this.candidate = null;
    this.lossAt = null;
    this.onState(message);
    if (active) void this.router.stop(this.source);
  }
  cancel() {
    this.revision++;
    this.held.cancel();
    this.armed = false;
    this.pending = false;
    this.active = null;
    this.candidate = null;
    this.lossAt = null;
    this.onState("Desarmado");
  }
  pauseMotion() {
    this.revision++;
    this.held.cancel();
    this.candidate = null;
    if (this.active) {
      this.active = null;
      void this.router.stop(this.source);
    }
  }
  update(result, time = this.now()) {
    if (this.router.source !== this.source || this.router.switching) return;
    if (result.kind === "stop") {
      this.disarm("STOP por gesto. Vuelve a habilitar.");
      return;
    }
    if (this.pending) {
      if (time > this.expires) {
        this.cancel();
        this.onState("Activación vencida; vuelve a habilitar.");
        return;
      }
      if (result.kind === "neutral") {
        this.neutralAt ??= time;
        if (time - this.neutralAt >= 700) {
          this.pending = false;
          this.armed = true;
          this.onState("Gestos habilitados.");
        }
      } else this.neutralAt = null;
    }
    if (!this.armed) return;
    if (
      ["lost", "ambiguous", "invalid", "uncalibrated", "conflict"].includes(
        result.kind,
      )
    ) {
      // Pause immediately; a brief ambiguous sample must not keep renewing motion.
      this.pauseMotion();
      if (this.recoverableKinds.includes(result.kind)) {
        this.lossAt = null;
        this.onState("Ejes ambiguos: movimiento en pausa; inclina en un eje.");
        return;
      }
      this.lossAt ??= time;
      if (time - this.lossAt >= this.lossMs)
        this.disarm("Pérdida o conflicto; envío detenido. Vuelve a habilitar.");
      return;
    }
    this.lossAt = null;
    if (result.kind === "neutral" || result.command === "DETENER") {
      this.pauseMotion();
      this.onState(
        this.source === "sensors"
          ? "Neutral · mantén habilitación."
          : "Neutral · gestos habilitados.",
      );
      return;
    }
    if (result.kind !== "command") return;
    if (this.candidate?.name !== result.command) {
      this.candidate = { name: result.command, since: time };
      return;
    }
    if (
      time - this.candidate.since < this.stableMs ||
      this.active === result.command
    )
      return;
    this.held.cancel();
    const previous = this.active,
      command = result.command,
      generation = ++this.revision;
    this.active = command;
    const execute = () => {
      if (
        generation !== this.revision ||
        !this.armed ||
        this.router.source !== this.source ||
        this.router.switching
      )
        return;
      this.onState("Orden estable · " + command.replaceAll("_", " "));
      if (["SONIDO", "VELOCIDAD"].includes(command))
        void this.router.send(this.source, command);
      else this.held.start(command);
    };
    if (previous && previous !== command)
      void this.router.stop(this.source).then((ok) => {
        if (ok) execute();
        else this.disarm("STOP de transición sin confirmar.");
      });
    else execute();
  }
}
