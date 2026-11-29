import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

const HAND_MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const PALM_POINTS = [0, 5, 9, 13, 17]
const FINGERS = [[8, 5], [12, 9], [16, 13], [20, 17]];

const RIGHT_HAND_LABEL = "Right"

const ASPECT = 4/3;

function dist(a, b) {
    return Math.hypot((a.x - b.x) * ASPECT, a.y - b.y);
}

function handOpenness(landmarks) {
    const wrist = landmarks[0];
    let sum = 0;
    for (const[tip, knuckle] of FINGERS) {
        sum += dist(landmarks[tip], wrist) / dist(landmarks[knuckle], wrist);
    }
    return sum / FINGERS.length
}

function palmCenter(landmarks) {
    let x = 0;
    let y = 0;
    for (const i of PALM_POINTS) {
        x += landmarks[i].x;
        y += landmarks[i].y;
    }
    return { x: x / PALM_POINTS.length, y: y / PALM_POINTS.length, openness: handOpenness(landmarks) };
}

export class Tracker {
  constructor() {
    this.hands = null;
    this.video = null;
    this.stream = null;
    this.stopped = false;
    this.lastVideoTime = -1;
    this.lastResult = { hands: [], right: null, left: null };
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

    let right = null;
    let left = null;
    result.landmarks.forEach((landmarks, i) => {
        const label = result.handedness[i][0].categoryName;
        if (label === RIGHT_HAND_LABEL) right = palmCenter(landmarks);
        else left = palmCenter(landmarks);
    });

    this.lastResult = { hands: result.landmarks, right, left };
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