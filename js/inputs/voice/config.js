export const config = Object.freeze({
  apiBase: "https://34.194.45.28",
  voiceBase: "https://34.194.45.28/voice",
  timeoutMs: 10000,
  aiTimeoutMs: 45000,
  maxBytes: 2 * 1024 * 1024,
  maxRecordingMs: 7800,
  proposalMs: 30000,
});
export const supported = [
  "ADELANTE",
  "ATRAS",
  "GIRAR_IZQUIERDA",
  "GIRAR_DERECHA",
  "SUBIR_HORQUILLA",
  "BAJAR_HORQUILLA",
  "SONIDO",
  "VELOCIDAD",
  "DETENER",
];
export const examples = [
  ["Avanza un poco", "ADELANTE"],
  ["Retrocede", "ATRAS"],
  ["Gira a la izquierda", "GIRAR_IZQUIERDA"],
  ["Gira a la derecha", "GIRAR_DERECHA"],
  ["Levanta la horquilla", "SUBIR_HORQUILLA"],
  ["Baja la horquilla", "BAJAR_HORQUILLA"],
  ["Toca la bocina", "SONIDO"],
  ["Cambia la velocidad", "VELOCIDAD"],
  ["Detente", "DETENER"],
];
