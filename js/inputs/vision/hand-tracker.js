import { config } from "./config.js";
export class HandTracker {
  constructor() {
    this.detector = null;
    this.frame = 0;
    this.generation = 0;
  }
  async load() {
    if (this.detector) return;
    const { HandLandmarker, FilesetResolver } = await import(
      config.visionModule
    );
    const vision = await FilesetResolver.forVisionTasks(config.wasmBase);
    const options = {
      baseOptions: { modelAssetPath: config.model, delegate: "GPU" },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.6,
    };
    try {
      this.detector = await HandLandmarker.createFromOptions(vision, options);
    } catch {
      options.baseOptions.delegate = "CPU";
      this.detector = await HandLandmarker.createFromOptions(vision, options);
    }
  }
  start(video, onResult, onError) {
    this.stop();
    const generation = this.generation;
    let lastTime = -1,
      lastFrame = -1000;
    const loop = (now) => {
      if (generation !== this.generation) return;
      try {
        if (
          video.readyState >= 2 &&
          video.currentTime !== lastTime &&
          now - lastFrame >= 66
        ) {
          lastTime = video.currentTime;
          lastFrame = now;
          const result = this.detector.detectForVideo(video, now);
          const hands = result.landmarks.map((points, i) => ({
            points,
            side: result.handedness[i]?.[0]?.categoryName,
            handednessScore: result.handedness[i]?.[0]?.score,
          }));
          onResult(hands, now);
        }
      } catch (e) {
        this.stop();
        onError(e);
        return;
      }
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }
  stop() {
    this.generation++;
    cancelAnimationFrame(this.frame);
  }
  close() {
    this.stop();
    this.detector?.close();
    this.detector = null;
  }
}
export const connections = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];
