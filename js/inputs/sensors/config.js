export const config = Object.freeze({
  apiBase: "https://34.194.45.28",
  timeoutMs: 10000,
  stableMs: 250,
  staleMs: 600,
  tiltEnter: 10,
  tiltExit: 7,
  yawEnter: 15,
  shakeThreshold: 5,
  shakeMinMs: 100,
  shakeMaxMs: 300,
  shakeCooldownMs: 800,
  pulseMs: 500,
});
export const allowedUnits = [25];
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
