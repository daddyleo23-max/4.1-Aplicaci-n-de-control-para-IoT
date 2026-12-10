import test from "node:test";
import assert from "node:assert/strict";
import { Camera } from "../js/inputs/vision/camera.js";
test("cambiar de modo antes de conceder cámara cierra el stream tardío", async () => {
  let resolve,
    stopped = 0;
  Object.defineProperty(globalThis, "navigator", {
    value: {
      mediaDevices: { getUserMedia: () => new Promise((r) => (resolve = r)) },
    },
    configurable: true,
  });
  const video = { pause() {}, async play() {}, srcObject: null },
    camera = new Camera(video);
  const pending = camera.start();
  camera.close();
  resolve({ getTracks: () => [{ stop: () => stopped++ }] });
  assert.equal(await pending, false);
  assert.equal(stopped, 1);
  assert.equal(video.srcObject, null);
});
test("cerrar cámara libera pistas y limpia el vídeo", async () => {
  let stopped = 0;
  const stream = { getTracks: () => [{ stop: () => stopped++ }] };
  Object.defineProperty(globalThis, "navigator", {
    value: { mediaDevices: { getUserMedia: async () => stream } },
    configurable: true,
  });
  const video = { pause() {}, async play() {}, srcObject: null },
    camera = new Camera(video);
  assert.equal(await camera.start(), true);
  camera.close();
  assert.equal(stopped, 1);
  assert.equal(video.srcObject, null);
});
