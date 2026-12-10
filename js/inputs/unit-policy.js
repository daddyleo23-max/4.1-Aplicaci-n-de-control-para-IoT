/** Explicitly commissioned physical unit and software-only trial unit. */
export function inputUnitMode(unit) {
  return unit === 1 ? "physical" : unit === 25 ? "trial" : "unsupported";
}
export function remoteInputAllowed(source, unit, confirmed) {
  return (
    source === "joystick" ||
    (["camera", "sensors", "voice"].includes(source) &&
      inputUnitMode(unit) !== "unsupported" &&
      confirmed === true)
  );
}
export function inputUnitConfirmation(unit) {
  if (unit === 1)
    return "Confirmo que MONT-001 físico está listo, el puente USB está activo y la zona de prueba está despejada.";
  if (unit === 25)
    return "Confirmo que la unidad 25 de prueba no tiene hardware conectado.";
  return "Selecciona MONT-001 (unidad 1) o la unidad 25 de prueba para usar esta modalidad con AWS.";
}
