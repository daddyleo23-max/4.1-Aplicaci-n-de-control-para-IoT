import test from "node:test";
import assert from "node:assert/strict";
import { validateProposal } from "../js/inputs/voice/proposal.js";
const commands = [
  { nombre: "ADELANTE", activo: true },
  { nombre: "DETENER", activo: true },
];
const p = {
  valido: true,
  transcripcion: "Avanza un poco",
  codigo: "ADELANTE",
  duracion_ms: 500,
};
test("JSON estricto rechaza tipos, extras, duraciones, negaciones y catálogo", () => {
  for (const bad of [
    { ...p, valido: 1 },
    { ...p, duracion_ms: "500" },
    { ...p, duracion_ms: -1 },
    { ...p, duracion_ms: 1001 },
    { ...p, codigo: "LUCES" },
    { ...p, extra: 1 },
    { ...p, transcripcion: "No avances" },
    { ...p, transcripcion: "Avanza y gira" },
  ])
    assert.throws(() => validateProposal(bad, commands));
  assert.deepEqual(validateProposal(p, commands), p);
});

test("rechazo coherente de IA no se convierte en una propuesta válida", () => {
  assert.throws(() =>
    validateProposal(
      {
        valido: false,
        transcripcion: "No avances",
        codigo: null,
        duracion_ms: 0,
      },
      commands,
    ),
  );
  assert.throws(() => validateProposal({ ...p, codigo: "ATRAS" }, commands));
  assert.ok(Object.isFrozen(validateProposal(p, commands)));
});
