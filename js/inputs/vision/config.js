export const config = Object.freeze({
  apiBase: "https://34.194.45.28",
  timeoutMs: 8000,
  stableMs: 250,
  lossMs: 200,
  staleFrameMs: 600,
  tiltEnter: 0.3,
  tiltExit: 0.2,
  pitchEnter: 0.24,
  pitchExit: 0.16,
  pinchEnter: 0.24,
  pinchExit: 0.32,
  mediaPipeVersion: "0.10.22-rc.20250304",
  visionModule:
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/vision_bundle.mjs",
  wasmBase:
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm",
  model:
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
});
export const gestureTable = [
  [
    "Ambos puños",
    "DETENER",
    "Cuatro dedos doblados de cada mano; pulgar apoyado o libre. Prioridad inmediata.",
  ],
  [
    "Izquierda abierta: inclinar lateralmente",
    "GIRAR_IZQUIERDA / GIRAR_DERECHA",
    "El giro sigue la inclinación que ves en pantalla; la vista espejo se compensa.",
  ],
  [
    "Izquierda abierta: inclinar hacia cámara / alejar",
    "ADELANTE / ATRAS",
    "Dobla la muñeca hacia delante/atrás; no acerques o alejes toda la mano.",
  ],
  [
    "Derecha: índice extendido (pulgar libre)",
    "SUBIR_HORQUILLA",
    "Izquierda en posición neutral.",
  ],
  [
    "Derecha: índice y medio extendidos (pulgar libre)",
    "BAJAR_HORQUILLA",
    "Izquierda en posición neutral.",
  ],
  [
    "Derecha: pinza pulgar–índice, otros dedos extendidos",
    "SONIDO",
    "Claxon, según el catálogo actual; una orden por transición.",
  ],
  [
    "Derecha: sólo pulgar extendido",
    "VELOCIDAD",
    "Una orden por transición; volver a neutral para repetir.",
  ],
  [
    "Ambas palmas abiertas neutrales",
    "DETENER",
    "Reposo. Luces, sonido largo y demo no se asignan.",
  ],
];
