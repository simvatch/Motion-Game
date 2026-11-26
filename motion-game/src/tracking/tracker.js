import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

const HAND_MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

export class Tracker {
  constructor() {
    this.hands = null;
    this.video = null;
    this.stream = null;
    this.stopped = false;
    this.lastVideoTime = -1;
    this.lastResult = { hands: [] };
  }

  async init() {
    const vision = await FilesetResolver.forVisionTasks("/wasm");
    const hands = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: HAND_MODEL, delegate: "GPU" },
      runningMode: "VIDEO",
      numHands: 2,
    });

    if (this.stopped) {
      hands.close();
      return;
    }
    this.hands = hands;
  }

  async startCamera(video) {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: "user" },
      audio: false,
    });

    if (this.stopped) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    this.video = video;
    this.stream = stream;
    video.srcObject = stream;

    try {
      await video.play();
    } catch (err) {
      if (err.name !== "AbortError") throw err;
    }
  }

  detect() {
    if (!this.hands || !this.video || this.video.readyState < 2) {
      return this.lastResult;
    }

    if (this.video.currentTime === this.lastVideoTime) return this.lastResult;
    this.lastVideoTime = this.video.currentTime;

    const result = this.hands.detectForVideo(this.video, performance.now());
    this.lastResult = { hands: result.landmarks };
    return this.lastResult;
  }

  stop() {
    this.stopped = true;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.hands?.close();
    this.hands = null;
  }
}