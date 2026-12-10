import { config } from "./config.js?v=calibration-r21";
export const initialShake = () => ({
  phase: null,
  blockedUntil: 0,
  lastTime: null,
});
export function detectShake(state, { vertical, time }, settings = {}) {
  const c = { ...config, ...settings },
    next = { ...state };
  if (
    !Number.isFinite(vertical) ||
    !Number.isFinite(time) ||
    (state.lastTime !== null &&
      (time <= state.lastTime || time - state.lastTime > c.staleMs))
  )
    return {
      state: {
        ...initialShake(),
        lastTime: Number.isFinite(time) ? time : null,
      },
      kind: "invalid",
    };
  next.lastTime = time;
  if (time < next.blockedUntil) return { state: next, kind: "cooldown" };
  if (next.phase) {
    const elapsed = time - next.phase.time;
    if (elapsed > c.shakeMaxMs) {
      next.phase = null;
      next.blockedUntil = time + c.shakeCooldownMs;
      return { state: next, kind: "rejected" };
    }
    if (
      Math.sign(vertical) !== next.phase.sign &&
      Math.abs(vertical) >= c.shakeThreshold
    ) {
      const sign = next.phase.sign;
      next.phase = null;
      next.blockedUntil = time + c.shakeCooldownMs;
      if (elapsed < c.shakeMinMs) return { state: next, kind: "rejected" };
      return {
        state: next,
        kind: "command",
        command: sign > 0 ? "SUBIR_HORQUILLA" : "BAJAR_HORQUILLA",
        pulseMs: c.pulseMs,
      };
    }
    return { state: next, kind: "pending" };
  }
  if (Math.abs(vertical) >= c.shakeThreshold) {
    next.phase = { sign: Math.sign(vertical), time };
    return { state: next, kind: "pending" };
  }
  return { state: next, kind: "none" };
}
