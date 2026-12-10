import { config, supported } from "./config.js";
const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function validateProposal(data, commands) {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    Object.keys(data).sort().join(",") !==
      "codigo,duracion_ms,transcripcion,valido"
  )
    throw new Error("Contrato JSON de propuesta inválido.");
  if (
    typeof data.valido !== "boolean" ||
    typeof data.transcripcion !== "string" ||
    data.transcripcion.length > 300 ||
    !Number.isInteger(data.duracion_ms)
  )
    throw new Error("Tipos de propuesta inválidos.");
  if (!data.valido) {
    if (data.codigo !== null || data.duracion_ms !== 0)
      throw new Error("Rechazo IA inconsistente.");
    throw new Error(
      "La IA rechazó la instrucción. No se enviará ningún movimiento.",
    );
  }
  if (
    !supported.includes(data.codigo) ||
    !commands.some(
      (c) => c.nombre === data.codigo && c.activo !== false && c.activo !== 0,
    ) ||
    data.duracion_ms < 500 ||
    data.duracion_ms > 1000
  )
    throw new Error("Código no autorizado o duración fuera de rango.");
  if (
    !data.transcripcion.trim() ||
    /\b(no|nunca|jamas|ni|tampoco|luego|despues|primero|y|o|quizas|si)\b/.test(
      normalize(data.transcripcion),
    )
  )
    throw new Error("Instrucción negada, múltiple o ambigua.");
  return Object.freeze({ ...data });
}
