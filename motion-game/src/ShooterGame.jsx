import { useEffect, useRef, useState } from "react";
import { Tracker } from "./tracking/tracker";
import shipSprite from "./assets/Boost.png";

const FRAME_SIZE = 192;
const FRAME_COUNT = 5;
const ANIM_FPS = 10;

const SCALE = 0.5;
const REF_HEIGHT = 900;

const INPUT_MIN = 0.15;
const INPUT_MAX = 0.85;

const SMOOTHING = 20;

export default function ShooterGame() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState("Loading model...");

  useEffect(() => {
    let cancelled = false;
    let rafId;
    const tracker = new Tracker();
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const shipImg = new Image();
    shipImg.src = shipSprite;

    let W = 0;
    let H = 0;
    let drawSize = 0;
    let shipW = 0;
    let shipY = 0;

    const ship = { x: 0, targetX: 0, animTime: 0 };
    let handVisible = false;
    let last = performance.now();

    const resize = () => {
      const oldW = W;
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W;
      canvas.height = H;

      const scale = SCALE * (H / REF_HEIGHT);
      drawSize = FRAME_SIZE * scale;
      shipW = 94 * scale;
      shipY = H - drawSize * 0.7;

      if (oldW === 0) {
        ship.x = W / 2;
        ship.targetX = W / 2;
      } else {
        ship.x *= W / oldW;
        ship.targetX *= W / oldW;
      }
    };
    resize();
    window.addEventListener("resize", resize);

    const update = (dt, rightHand) => {
      if (rightHand) {
        const mirrored = 1 - rightHand.x;
        const t = (mirrored - INPUT_MIN) / (INPUT_MAX - INPUT_MIN);
        const clamped = Math.min(1, Math.max(0, t));
        ship.targetX = shipW / 2 + clamped * (W - shipW);
      }

      ship.x += (ship.targetX - ship.x) * (1 - Math.exp(-SMOOTHING * dt));
      ship.animTime += dt;
    };

    const drawShip = () => {
      if (!shipImg.complete || shipImg.naturalWidth === 0) return;

      const frame = Math.floor(ship.animTime * ANIM_FPS) % FRAME_COUNT;

      ctx.save();
      ctx.translate(ship.x, shipY);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(
        shipImg,
        frame * FRAME_SIZE, 0, FRAME_SIZE, FRAME_SIZE,
        -drawSize / 2, -drawSize / 2, drawSize, drawSize
      );
      ctx.restore();
    };

    const render = () => {
      ctx.fillStyle = "#0b0d1a";
      ctx.fillRect(0, 0, W, H);
      drawShip();

      if (!handVisible) {
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.font = "20px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Show your right hand to the camera", W / 2, 40);
      }
    };

    const run = async () => {
      try {
        await tracker.init();
        if (cancelled) return;
        setStatus("Starting camera...");

        await tracker.startCamera(video);
        if (cancelled) return;
        setStatus("");

        last = performance.now();

        const loop = (now) => {
          if (cancelled) return;
          const dt = Math.min((now - last) / 1000, 0.05);
          last = now;

          const { right } = tracker.detect();
          handVisible = !!right;

          update(dt, right);
          render();
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
      } catch (err) {
        if (!cancelled) setStatus(`Error: ${err.message}`);
      }
    };

    run();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      tracker.stop();
      video.srcObject = null;
    };
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#0b0d1a" }}>
      <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />

      {status && (
        <p
          style={{
            position: "absolute",
            top: 12,
            left: 16,
            margin: 0,
            color: "white",
            fontFamily: "sans-serif",
          }}
        >
          {status}
        </p>
      )}

      <video
        ref={videoRef}
        width={640}
        height={480}
        autoPlay
        playsInline
        muted
        style={{
          position: "absolute",
          top: -140,
          right: 12,
          width: 220,
          borderRadius: 15,
          transform: "scaleX(-1)",
          opacity: 0.85,
          pointerEvents: "none",
        }}
      />
    </div>
  );
}