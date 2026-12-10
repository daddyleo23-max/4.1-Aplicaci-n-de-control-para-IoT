/** Authenticated read-only channel, independent of CONTROL's DOM indicators. */
export class VehicleEventChannel {
  constructor({
    onEvent = () => {},
    onState = () => {},
    Socket = globalThis.WebSocket,
    timeoutMs = 10000,
  } = {}) {
    Object.assign(this, { onEvent, onState, Socket, timeoutMs });
    this.generation = 0;
    this.ready = false;
  }
  open({ unit, token, url }) {
    this.close();
    if (
      !Number.isInteger(unit) ||
      unit <= 0 ||
      !token ||
      !url.startsWith("wss://")
    )
      throw new Error("Unidad, sesión o URL WSS inválida.");
    const generation = this.generation;
    this.unit = unit;
    this.onState("connecting");
    const fail = (message) => {
      if (generation !== this.generation) return;
      this.close();
      this.onState("offline", message);
    };
    try {
      const socket = new this.Socket(url);
      this.socket = socket;
      this.authorizationTimer = setTimeout(
        () => fail("Tiempo de autorización WSS agotado."),
        this.timeoutMs,
      );
      socket.onopen = () => {
        if (generation === this.generation)
          socket.send(JSON.stringify({ tipo: "autenticar", token }));
      };
      socket.onmessage = (event) => {
        if (generation !== this.generation) return;
        let data;
        try {
          data = JSON.parse(event.data);
        } catch {
          return fail("Mensaje WSS inválido.");
        }
        if (!data || typeof data !== "object" || Array.isArray(data))
          return fail("Evento WSS inválido.");
        if (data.tipo === "error")
          return fail("El servidor rechazó el acceso WSS.");
        if (data.tipo === "pong") return;
        if (Number(data.id_vehiculo ?? data.estado?.id_vehiculo) !== unit)
          return;
        if (data.tipo === "estado_inicial") {
          if (!this.ready) {
            this.ready = true;
            clearTimeout(this.authorizationTimer);
            this.onState("online");
          }
          this.onEvent(data);
          return;
        }
        if (this.ready) this.onEvent(data);
      };
      socket.onerror = () =>
        fail("Error de conexión WSS. Revisa red y certificado.");
      socket.onclose = () =>
        fail("Canal WSS cerrado. Reconecta y activa de nuevo el seguimiento.");
      this.pingTimer = setInterval(() => {
        if (
          generation === this.generation &&
          this.ready &&
          socket.readyState === 1
        )
          socket.send(JSON.stringify({ tipo: "ping" }));
      }, 15000);
    } catch {
      fail("No se pudo abrir WSS.");
    }
  }
  close() {
    this.generation++;
    this.ready = false;
    clearTimeout(this.authorizationTimer);
    clearInterval(this.pingTimer);
    if (this.socket) {
      this.socket.onopen = null;
      this.socket.onmessage = null;
      this.socket.onerror = null;
      this.socket.onclose = null;
      try {
        this.socket.close();
      } catch {}
    }
    this.socket = null;
  }
}
