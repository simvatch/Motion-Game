import { useEffect, useRef, useState } from "react";
import { Tracker } from "./tracking/tracker";

export default function HandTest() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState("Loading model...");

  useEffect(() => {
    let cancelled = false;
    let rafId;
    const tracker = new Tracker();
    const video = videoRef.current;

    const run = async () => {
      try {
        await tracker.init();
        if (cancelled) return;
        setStatus("Starting camera...");

        await tracker.startCamera(video);
        if (cancelled) return;
        setStatus("Tracking. Show your hand!");

        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        const loop = () => {
          if (cancelled) return;
          const { hands } = tracker.detect();
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          for (const hand of hands) {
            for (const p of hand) {
              ctx.fillStyle = "rgba(0, 200, 255, 0.8)";
              ctx.beginPath();
              ctx.arc(p.x * canvas.width, p.y * canvas.height, 4, 0, Math.PI * 2);
              ctx.fill();
            }
            const tip = hand[8];
            ctx.fillStyle = "rgba(236, 98, 6, 0.94)";
            ctx.beginPath();
            ctx.arc(tip.x * canvas.width, tip.y * canvas.height, 10, 0, Math.PI * 2);
            ctx.fill();
          }
          rafId = requestAnimationFrame(loop);
        };
        loop();
      } catch (err) {
        if (!cancelled) setStatus(`Error: ${err.message}`);
      }
    };

    run();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      tracker.stop();
      video.srcObject = null;
    };
  }, []);

  const mirror = { transform: "scaleX(-1)", position: "absolute", top: 0, left: 0 };

  return (
    <div>
      <p>{status}</p>
      <div style={{ position: "relative", width: 640, height: 480, background: "#222" }}>
        <video ref={videoRef} width={640} height={480} autoPlay playsInline muted style={mirror} />
        <canvas ref={canvasRef} width={640} height={480} style={mirror} />
      </div>
    </div>
  );
}