import { config } from "./config.js";
export class AIClient {
  constructor() {
    this.controller = null;
  }
  cancel() {
    this.controller?.abort();
    this.controller = null;
  }
  async health() {
    const c = new AbortController(),
      timer = setTimeout(() => c.abort(), 8000);
    try {
      const r = await fetch(config.voiceBase + "/health", {
        signal: c.signal,
        cache: "no-store",
        credentials: "omit",
      });
      if (!r.ok) throw new Error("Servicio IA no disponible.");
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }
  async interpret({ blob, text, provider, unit, token, consent }) {
    if (!token || !unit)
      throw new Error("Conecta tu cuenta y selecciona la unidad de prueba.");
    if (!consent)
      throw new Error("Autoriza el envío al proveedor externo seleccionado.");
    if (Boolean(blob) === Boolean(text?.trim()))
      throw new Error("Elige una grabación o texto de prueba.");
    if (blob && blob.size > config.maxBytes)
      throw new Error("Audio mayor de 2 MB.");
    this.cancel();
    const c = new AbortController();
    this.controller = c;
    const timer = setTimeout(() => c.abort(), config.aiTimeoutMs);
    const form = new FormData();
    form.append("proveedor", provider);
    form.append("id_vehiculo", String(unit));
    if (blob) {
      const ext = blob.type.includes("mp4")
        ? "mp4"
        : blob.type.includes("ogg")
          ? "ogg"
          : "webm";
      form.append("audio", blob, "instruccion." + ext);
    } else form.append("texto", text.trim());
    try {
      const r = await fetch(config.voiceBase + "/interpret", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body: form,
        signal: c.signal,
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      let data;
      try {
        data = await r.json();
      } catch {
        throw new Error("El servicio IA devolvió JSON inválido.");
      }
      if (!r.ok)
        throw new Error(
          r.status === 429
            ? "Cuota/límite alcanzado. Espera; no se activan pagos."
            : `IA HTTP ${r.status}: ${typeof data.detail === "string" ? data.detail : "solicitud rechazada"}`,
        );
      return data;
    } catch (e) {
      if (e.name === "AbortError")
        throw new Error(
          "Interpretación cancelada o sin respuesta a tiempo. No se ejecutó una propuesta.",
        );
      if (e instanceof TypeError)
        throw new Error(
          "No se pudo conectar con el servicio IA. Revisa servidor, HTTPS y CORS.",
        );
      throw e;
    } finally {
      clearTimeout(timer);
      if (this.controller === c) this.controller = null;
    }
  }
}
