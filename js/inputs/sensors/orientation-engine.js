import { config } from "./config.js?v=workspace-20261210-r2";
export const circular = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
export const validOrientation = (s) =>
  Boolean(
    s &&
    ["alpha", "beta", "gamma", "time"].every(
      (k) => typeof s[k] === "number" && Number.isFinite(s[k]),
    ) &&
    Math.abs(s.beta) <= 180 &&
    Math.abs(s.gamma) <= 90 &&
    s.alpha >= 0 &&
    s.alpha <= 360,
  );
export function relative(sample, neutral) {
  return {
    alpha: circular(sample.alpha - neutral.alpha),
    beta: circular(sample.beta - neutral.beta),
    gamma: circular(sample.gamma - neutral.gamma),
  };
}
export function smooth(sample, previous, weight = 0.3) {
  if (!previous) return { ...sample };
  return {
    ...sample,
    ...Object.fromEntries(
      ["alpha", "beta", "gamma"].map((k) => [
        k,
        previous[k] + weight * circular(sample[k] - previous[k]),
      ]),
    ),
    alpha:
      (((previous.alpha + weight * circular(sample.alpha - previous.alpha)) %
        360) +
        360) %
      360,
  };
}
export function calibrate(samples) {
  if (samples.length < 15 || samples.some((s) => !validOrientation(s)))
    throw new Error("Mantén el teléfono estable para calibrar.");
  const ref = samples[0],
    mean = { time: samples.at(-1).time };
  for (const k of ["alpha", "beta", "gamma"]) {
    const differences = samples.map((s) => circular(s[k] - ref[k]));
    if (
      Math.max(...differences) - Math.min(...differences) >
      (k === "alpha" ? 15 : 5)
    )
      throw new Error(
        "El teléfono se movió durante la calibración; inténtalo de nuevo.",
      );
    mean[k] = ref[k] + differences.reduce((a, b) => a + b, 0) / samples.length;
  }
  mean.alpha = (mean.alpha + 360) % 360;
  return mean;
}
export function interpret(
  sample,
  neutral,
  {
    now = sample?.time,
    screenAngle = 0,
    previous = null,
    invertForward = false,
    invertTurn = false,
    ...settings
  } = {},
) {
  const c = { ...config, ...settings };
  if (
    !validOrientation(sample) ||
    !Number.isFinite(now) ||
    now - sample.time > c.staleMs ||
    now < sample.time
  )
    return {
      kind: "invalid",
      command: "DETENER",
      label: "Sin orientación reciente",
    };
  if (screenAngle !== 0)
    return {
      kind: "invalid",
      command: "DETENER",
      label: "Usa el teléfono en vertical, parte superior hacia arriba",
    };
  if (!neutral)
    return { kind: "invalid", command: "DETENER", label: "Falta calibrar" };
  const d = relative(sample, neutral),
    b = d.beta * (invertForward ? -1 : 1),
    g = d.gamma * (invertTurn ? -1 : 1);
  const betaLimit = ["ADELANTE", "ATRAS"].includes(previous)
      ? c.tiltExit
      : c.tiltEnter,
    gammaLimit = ["GIRAR_IZQUIERDA", "GIRAR_DERECHA"].includes(previous)
      ? c.tiltExit
      : c.tiltEnter;
  // Alpha es informativo: el montacargas no tiene un comando de cabina giratoria.
  if (
    Math.abs(b) > betaLimit &&
    Math.abs(g) > gammaLimit &&
    Math.max(Math.abs(b), Math.abs(g)) <
      Math.min(Math.abs(b), Math.abs(g)) * 1.35
  )
    return {
      kind: "conflict",
      command: "DETENER",
      label: "Inclina en un solo eje",
      delta: d,
    };
  const command =
    Math.abs(b) > betaLimit && Math.abs(b) >= Math.abs(g)
      ? b < 0
        ? "ADELANTE"
        : "ATRAS"
      : Math.abs(g) > gammaLimit
        ? g < 0
          ? "GIRAR_IZQUIERDA"
          : "GIRAR_DERECHA"
        : "DETENER";
  return {
    kind: command === "DETENER" ? "neutral" : "command",
    command,
    label:
      command === "DETENER" ? "Posición neutral" : command.replaceAll("_", " "),
    delta: d,
  };
}
// Tercera fila de Rz(alpha) Rx(beta) Ry(gamma): proyección al eje vertical del mundo.
export function verticalAcceleration(acceleration, orientation) {
  if (
    !validOrientation(orientation) ||
    !acceleration ||
    !["x", "y", "z"].every(
      (k) =>
        typeof acceleration[k] === "number" && Number.isFinite(acceleration[k]),
    )
  )
    return null;
  const b = (orientation.beta * Math.PI) / 180,
    g = (orientation.gamma * Math.PI) / 180;
  return (
    -Math.cos(b) * Math.sin(g) * acceleration.x +
    Math.sin(b) * acceleration.y +
    Math.cos(b) * Math.cos(g) * acceleration.z
  );
}
