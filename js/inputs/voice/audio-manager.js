import { config } from "./config.js";
export class AudioManager {
  constructor({
    onWave = () => {},
    onLimit = () => {},
    onError = () => {},
  } = {}) {
    Object.assign(this, { onWave, onLimit, onError });
    this.epoch = 0;
    this.recording = false;
    this.stream = null;
    this.recorder = null;
    this.timer = null;
    this.raf = null;
    this.context = null;
    this.finish = null;
  }
  async start() {
    this.cancel();
    const epoch = this.epoch;
    if (
      !globalThis.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia ||
      !globalThis.MediaRecorder
    )
      throw new Error(
        "Micrófono no disponible. Usa HTTPS o la entrada de texto de prueba.",
      );
    const mime = [
      "audio/webm;codecs=opus",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ].find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime)
      throw new Error(
        "No hay formato de grabación compatible. Usa texto de prueba.",
      );
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: false,
    });
    if (epoch !== this.epoch) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    this.stream = stream;
    try {
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        audioBitsPerSecond: 64000,
      });
      this.recorder = recorder;
      this.recording = true;
      const chunks = [];
      let size = 0,
        failed = false;
      const started = performance.now();
      this.result = new Promise((resolve, reject) => {
        this.finish = { resolve, reject };
        recorder.ondataavailable = (e) => {
          if (epoch !== this.epoch || !e.data.size) return;
          size += e.data.size;
          if (size > config.maxBytes) {
            failed = true;
            this.onError(new Error("La grabación superó 2 MB."));
            this.cancel();
            return;
          }
          chunks.push(e.data);
        };
        recorder.onerror = () => {
          failed = true;
          this.cancel();
          this.onError(new Error("Falló la grabación del micrófono."));
        };
        recorder.onstop = () => {
          if (epoch !== this.epoch) return;
          this.recording = false;
          this.cleanup();
          this.finish = null;
          if (failed) return resolve(null);
          const blob = new Blob(chunks, { type: recorder.mimeType || mime });
          if (!blob.size) return reject(new Error("Grabación vacía."));
          resolve({ blob, durationMs: performance.now() - started });
        };
      });
      // Evita rechazo sin manejar si el navegador falla antes de pulsar Finalizar.
      this.result.catch(() => {});
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (Context) {
        this.context = new Context();
        const input = this.context.createMediaStreamSource(stream),
          analyser = this.context.createAnalyser();
        analyser.fftSize = 256;
        input.connect(analyser);
        const values = new Uint8Array(analyser.frequencyBinCount);
        const frame = () => {
          if (epoch !== this.epoch || !this.recording) return;
          analyser.getByteTimeDomainData(values);
          this.onWave(values, performance.now() - started);
          this.raf = requestAnimationFrame(frame);
        };
        frame();
      }
      recorder.start(200);
      this.timer = setTimeout(() => {
        if (epoch === this.epoch && this.recording) {
          this.onLimit();
        }
      }, config.maxRecordingMs);
      return true;
    } catch (e) {
      this.cancel();
      throw e;
    }
  }
  async stop() {
    if (!this.recorder || !this.recording) return null;
    if (this.recorder.state === "recording") this.recorder.stop();
    return this.result;
  }
  cleanup() {
    clearTimeout(this.timer);
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.context?.close().catch(() => {});
    this.context = null;
  }
  cancel() {
    this.epoch++;
    this.recording = false;
    if (this.recorder) {
      this.recorder.onstop = null;
      this.recorder.ondataavailable = null;
      this.recorder.onerror = null;
      if (this.recorder.state !== "inactive") this.recorder.stop();
    }
    this.recorder = null;
    this.finish?.resolve(null);
    this.finish = null;
    this.cleanup();
  }
}
