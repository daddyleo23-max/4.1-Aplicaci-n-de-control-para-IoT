import test from "node:test";
import assert from "node:assert/strict";
import { AIClient } from "../js/inputs/voice/ai-client.js";
const input = {
  text: "Avanza",
  provider: "gemini",
  unit: 25,
  token: "test-session",
  consent: true,
};
test("multipart con Bearer y sin Content-Type manual; nunca envía clave IA", async () => {
  let call;
  globalThis.fetch = async (url, options) => {
    call = { url, options };
    return { ok: true, json: async () => ({ propuesta: {} }) };
  };
  await new AIClient().interpret(input);
  assert.equal(call.url, "https://34.194.45.28/voice/interpret");
  assert.equal(call.options.headers.Authorization, "Bearer test-session");
  assert.equal(call.options.headers["Content-Type"], undefined);
  assert.equal(call.options.body.get("texto"), "Avanza");
  assert.deepEqual([...call.options.body.keys()].sort(), [
    "id_vehiculo",
    "proveedor",
    "texto",
  ]);
});
test("sin consentimiento o sesión no llama al proveedor", async () => {
  let calls = 0;
  globalThis.fetch = async () => calls++;
  await assert.rejects(new AIClient().interpret({ ...input, consent: false }));
  await assert.rejects(new AIClient().interpret({ ...input, token: "" }));
  assert.equal(calls, 0);
});
test("429 informa cuota y no reintenta", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return { ok: false, status: 429, json: async () => ({}) };
  };
  await assert.rejects(new AIClient().interpret(input), /Cuota/);
  assert.equal(calls, 1);
});
test("cancelación aborta sólo la interpretación pendiente", async () => {
  globalThis.fetch = async (url, { signal }) =>
    new Promise((resolve, reject) =>
      signal.addEventListener("abort", () =>
        reject(new DOMException("Cancelled", "AbortError")),
      ),
    );
  const ai = new AIClient(),
    task = ai.interpret(input);
  ai.cancel();
  await assert.rejects(task, /cancelada/);
  assert.equal(ai.controller, null);
});
