import test from "node:test";
import assert from "node:assert/strict";
import { AudioManager } from "../js/inputs/voice/audio-manager.js";
test("permiso tardío después de cancelar libera pistas", async () => {
  let resolve,
    stops = 0;
  Object.defineProperty(globalThis, "isSecureContext", {
    value: true,
    configurable: true,
  });
  Object.defineProperty(globalThis, "navigator", {
    value: {
      mediaDevices: { getUserMedia: () => new Promise((r) => (resolve = r)) },
    },
    configurable: true,
  });
  globalThis.MediaRecorder = class {
    static isTypeSupported() {
      return true;
    }
  };
  const a = new AudioManager(),
    task = a.start();
  a.cancel();
  resolve({ getTracks: () => [{ stop: () => stops++ }] });
  assert.equal(await task, false);
  assert.equal(stops, 1);
  assert.equal(a.recording, false);
});
test("sin micrófono ofrece texto y no inicia captura", async () => {
  Object.defineProperty(globalThis, "navigator", {
    value: {},
    configurable: true,
  });
  await assert.rejects(new AudioManager().start(), /texto/);
});
test("grabación usa MIME compatible y libera micrófono al finalizar", async () => {
  let stops = 0;
  Object.defineProperty(globalThis, "navigator", {
    value: {
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [{ stop: () => stops++ }],
        }),
      },
    },
    configurable: true,
  });
  globalThis.MediaRecorder = class {
    static isTypeSupported(m) {
      return m === "audio/webm;codecs=opus";
    }
    constructor(stream, options) {
      this.mimeType = options.mimeType;
      this.state = "inactive";
    }
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      queueMicrotask(() => {
        this.ondataavailable?.({ data: new Blob(["audio"]) });
        this.onstop?.();
      });
    }
  };
  const a = new AudioManager();
  assert.equal(await a.start(), true);
  const result = await a.stop();
  assert.ok(result.blob.size > 0);
  assert.equal(result.blob.type, "audio/webm;codecs=opus");
  assert.equal(stops, 1);
  assert.equal(a.recording, false);
});
