export class Camera {
  constructor(video) {
    this.video = video;
    this.stream = null;
    this.generation = 0;
  }
  async start() {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error(
        "La cámara requiere HTTPS o localhost y un navegador compatible.",
      );
    this.close();
    const generation = this.generation;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 960 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    if (generation !== this.generation) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play();
    if (generation !== this.generation) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    return true;
  }
  close() {
    this.generation++;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.pause();
    this.video.srcObject = null;
  }
}
