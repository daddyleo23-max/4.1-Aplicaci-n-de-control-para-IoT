import { config, selectedSupportScope } from "./config.js";
import { currentUser, currentToken } from "./account-session.js";
let granted = null;
export function hasControlGrant() {
  return Boolean(
    granted &&
    granted.token === currentToken() &&
    granted.unit === config.vehicleId,
  );
}
export function setControlGrant(value) {
  granted = value;
  document.dispatchEvent(
    new CustomEvent("iot:control-grant", {
      detail: { authorized: hasControlGrant() },
    }),
  );
}
export function requireControlGrant() {
  if (
    config.sessionAuth &&
    (currentUser()?.rol === "USUARIO" ||
      (currentUser()?.rol === "ADMINISTRADOR" &&
        selectedSupportScope() !== "MONITOREO")) &&
    (!granted ||
      granted.token !== currentToken() ||
      granted.unit !== config.vehicleId)
  ) {
    throw new Error(
      "Pulsa «Adquirir control» y espera la autorización del canal antes de operar.",
    );
  }
}
