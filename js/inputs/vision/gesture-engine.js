import { config } from "./config.js";
export const distance = (a, b) =>
  Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
export function angle(a, b, c) {
  const u = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)],
    v = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const n = Math.hypot(...u) * Math.hypot(...v);
  return n
    ? Math.acos(
        Math.max(-1, Math.min(1, u.reduce((s, x, i) => s + x * v[i], 0) / n)),
      )
    : 0;
}
export function anatomy(p) {
  if (
    !Array.isArray(p) ||
    p.length !== 21 ||
    p.some(
      (v) =>
        !v ||
        !Number.isFinite(v.x) ||
        !Number.isFinite(v.y) ||
        !Number.isFinite(v.z ?? 0),
    )
  )
    return null;
  const palm = distance(p[0], p[9]);
  if (palm < 0.02) return null;
  const fingers = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
  ].map(
    ([a, b, c, d]) =>
      angle(p[a], p[b], p[c]) > 2.5 &&
      angle(p[b], p[c], p[d]) > 2.5 &&
      distance(p[0], p[d]) > distance(p[0], p[b]) * 1.08,
  );
  // Un pulgar apoyado sobre los nudillos puede parecer recto: no define el puño.
  // Los otros cuatro dedos deben estar plegados geométricamente, no sólo "no extendidos".
  const curled = [5, 9, 13, 17].map((a) => {
    const tip = p[a + 3],
      pip = p[a + 1];
    return (
      distance(p[0], tip) < distance(p[0], pip) * 1.05 &&
      distance(tip, p[a]) / palm < 0.9
    );
  });
  const fist = curled.every(Boolean);
  const v = {
    x: p[9].x - p[0].x,
    y: p[9].y - p[0].y,
    z: (p[9].z || 0) - (p[0].z || 0),
  };
  return {
    fingers,
    curled,
    fist,
    palm,
    pinch: distance(p[4], p[8]) / palm,
    roll: Math.atan2(v.x, -v.y),
    pitch: Math.atan2(v.z, Math.hypot(v.x, v.y)),
  };
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function interpret(hands, calibration, settings = {}) {
  const cfg = { ...config, ...settings };
  const neutral = {
    kind: "neutral",
    command: "DETENER",
    label: "Palmas neutrales",
  };
  const lefts = hands.filter((h) => h.side === "Left"),
    rights = hands.filter((h) => h.side === "Right");
  if (lefts.length !== 1 || rights.length !== 1)
    return {
      kind: "lost",
      label: "Se requieren ambas manos, con lateralidad inequívoca",
    };
  const l = anatomy(lefts[0].points),
    r = anatomy(rights[0].points);
  if (!l || !r)
    return { kind: "lost", label: "Puntos incompletos o inválidos" };
  if (l.fist && r.fist)
    return { kind: "stop", command: "DETENER", label: "Ambos puños: DETENER" };
  if (!calibration)
    return { kind: "uncalibrated", label: "Calibra ambas palmas abiertas" };
  if (!l.fingers.slice(1).every(Boolean))
    return { kind: "ambiguous", label: "Abre la palma izquierda" };
  const roll =
      wrap(l.roll - calibration.roll) *
      (cfg.mirrorView ? -1 : 1) *
      (cfg.invertSteering ? -1 : 1),
    pitch = wrap(l.pitch - calibration.pitch) * (cfg.invertDrive ? -1 : 1);
  const rollLimit = ["GIRAR_IZQUIERDA", "GIRAR_DERECHA"].includes(
    cfg.previousDrive,
  )
    ? cfg.tiltExit
    : cfg.tiltEnter;
  const pitchLimit = ["ADELANTE", "ATRAS"].includes(cfg.previousDrive)
    ? cfg.pitchExit
    : cfg.pitchEnter;
  let drive = null;
  if (Math.abs(roll) > rollLimit && Math.abs(pitch) > pitchLimit)
    return { kind: "ambiguous", label: "Inclinación diagonal: conflicto" };
  if (Math.abs(roll) > rollLimit)
    drive = roll > 0 ? "GIRAR_DERECHA" : "GIRAR_IZQUIERDA";
  if (Math.abs(pitch) > pitchLimit) drive = pitch > 0 ? "ATRAS" : "ADELANTE";
  const [thumb, index, middle, ring, pinky] = r.fingers;
  let mechanism = null;
  if (
    r.pinch <
      (cfg.previousMechanism === "SONIDO" ? cfg.pinchExit : cfg.pinchEnter) &&
    middle &&
    ring &&
    pinky
  )
    mechanism = "SONIDO";
  else if (index && !middle && !ring && !pinky) mechanism = "SUBIR_HORQUILLA";
  else if (index && middle && !ring && !pinky) mechanism = "BAJAR_HORQUILLA";
  else if (thumb && !index && !middle && !ring && !pinky)
    mechanism = "VELOCIDAD";
  else if (!r.fingers.slice(1).every(Boolean))
    return { kind: "ambiguous", label: "Postura derecha sin asignación" };
  if (drive && mechanism)
    return {
      kind: "ambiguous",
      label: "Desplazamiento y mecanismo simultáneos: conflicto",
    };
  return drive || mechanism
    ? {
        kind: "command",
        command: drive || mechanism,
        label: (drive || mechanism).replaceAll("_", " "),
      }
    : neutral;
}
export function calibrate(samples) {
  if (samples.length < 15)
    throw new Error(
      "Mantén ambas palmas abiertas y neutrales durante al menos 15 fotogramas.",
    );
  if (
    samples.some(
      (h) =>
        h.filter((v) => v.side === "Left").length !== 1 ||
        h.filter((v) => v.side === "Right").length !== 1 ||
        h.some((v) => !anatomy(v.points)?.fingers.slice(1).every(Boolean)),
    )
  )
    throw new Error("Se requieren ambas palmas abiertas.");
  const angles = samples.map((h) =>
    anatomy(h.find((v) => v.side === "Left")?.points),
  );
  if (angles.some((v) => !v || !v.fingers.slice(1).every(Boolean)))
    throw new Error("Calibración inválida.");
  const mean = (k) =>
    Math.atan2(
      angles.reduce((s, a) => s + Math.sin(a[k]), 0),
      angles.reduce((s, a) => s + Math.cos(a[k]), 0),
    );
  const roll = mean("roll"),
    pitch = mean("pitch");
  if (
    angles.some(
      (a) =>
        Math.abs(wrap(a.roll - roll)) > 0.15 ||
        Math.abs(wrap(a.pitch - pitch)) > 0.15,
    )
  )
    throw new Error("La mano se movió demasiado; repite la calibración.");
  return { roll, pitch };
}
