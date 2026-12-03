import { useEffect, useRef, useState } from "react";
import { Tracker } from "./tracking/tracker";
import shipSprite from "./assets/Boost.png";
import fireBallSprite from "./assets/Fireball.gif";
import spaceBg from "./assets/space.jpg";
import enemySprite from "./assets/bad_boost.png";
import heartSprite from "./assets/heart.svg";

const FRAME_SIZE = 192;
const FRAME_COUNT = 5;
const ANIM_FPS = 10;

const SCALE = 0.5;
const REF_HEIGHT = 900;

const INPUT_MIN = 0.35;
const INPUT_MAX = 0.85;

const SMOOTHING = 20;

const FIST_CLOSE = 0.75;
const FIST_OPEN = 0.92;

const FIRE_COOLDOWN = 0.15;
const PROJECTILE_SPEED = 1100;
const PROJECTILE_SIZE = 56;
const PROJECT_SPIN = 5;

const ENEMY_FRAME_SIZE = 192;
const ENEMY_FRAME_COUNT = 5;
const ENEMY_ANIM_FPS = 10;
const ENEMY_SCALE = 0.5;
const ENEMY_ROTATION = Math.PI / 2;
const ENEMY_SPEED = 120;
const ENEMY_SPAWN_INTERVAL = 2;

const PROJECTILE_HIT = 0.33;
const ENEMY_HIT = 0.4;
const SHIP_HIT = 0.3;
const DEBUG_HITBOXES = false;

const MAX_LIVES = 5;

const DEBUG_HAND = true;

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

    const fireballImg = new Image();
    fireballImg.src = fireBallSprite;

    const bgImg = new Image();
    bgImg.src = spaceBg;

    const enemyImg = new Image();
    enemyImg.src = enemySprite;

    const heartImg = new Image();
    heartImg.src = heartSprite;

    let W = 0;
    let H = 0;
    let uiScale = 1;
    let drawSize = 0;
    let enemyDrawSize = 0;
    let shipW = 0;
    let shipY = 0;

    const ship = { x: 0, targetX: 0, animTime: 0 };
    let projectiles = [];
    let enemies = [];
    let enemyTime = 0;
    let spawnTimer = 0.5;
    let leftFist = false;
    let leftOpenness = null;
    let fireTimer = 0;
    let handVisible = false;
    let last = performance.now();

    let rightX = null;

    let score = 0;
    let lives = MAX_LIVES;
    let gameOver = false;

    const resize = () => {
      const oldW = W;
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W;
      canvas.height = H;

      uiScale = H / REF_HEIGHT;
      const scale = SCALE * uiScale;
      drawSize = FRAME_SIZE * scale;
      enemyDrawSize = ENEMY_FRAME_SIZE * ENEMY_SCALE * uiScale;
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

    const shoot = () => {
        projectiles.push({ x: ship.x, y: shipY - drawSize * 0.45, angle: 0 });
    };

    const spawnEnemy = () => {
        const margin = enemyDrawSize / 2;
        enemies.push({
            x: margin + Math.random() * (W - 2 * margin),
            y: -enemyDrawSize / 2,
            animOffset: Math.floor(Math.random() * ENEMY_FRAME_COUNT),
        });
    };

    const update = (dt, rightHand, leftHand) => {
        rightX = rightHand ? 1 - rightHand.x : null;
      if (rightHand) {
        const mirrored = 1 - rightHand.x;
        const t = (mirrored - INPUT_MIN) / (INPUT_MAX - INPUT_MIN);
        const clamped = Math.min(1, Math.max(0, t));
        ship.targetX = shipW / 2 + clamped * (W - shipW);
      }

      ship.x += (ship.targetX - ship.x) * (1 - Math.exp(-SMOOTHING * dt));
      ship.animTime += dt;

      fireTimer -= dt;
      if (leftHand) {
        leftOpenness = leftHand.openness;
        if (!leftFist && leftHand.openness < FIST_CLOSE) {
            leftFist = true;
        } else if (leftFist && leftHand.openness > FIST_OPEN) {
            leftFist = false;
            if (fireTimer <= 0) {
                shoot();
                fireTimer = FIRE_COOLDOWN;
            }
        }
      } else {
        leftFist = false;
        leftOpenness = null;
      }

      if (lives <= 0) {
        gameOver = true;
      }

      const step = PROJECTILE_SPEED * uiScale * dt;
      for (const p of projectiles) {
        p.prevY = p.y;
        p.y -= step;
        p.angle += PROJECT_SPIN * dt;
      }
    //   projectiles = projectiles.filter((p) => p.y > -PROJECTILE_SIZE * uiScale);

      enemyTime += dt;

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        spawnTimer += ENEMY_SPAWN_INTERVAL;
      }

      const enemyStep = ENEMY_SPEED * uiScale * dt;
      for (const e of enemies) e.y += enemyStep;

      const hitDist = PROJECTILE_SIZE * uiScale * PROJECTILE_HIT + enemyDrawSize * ENEMY_HIT;

      for (const e of enemies) {
        for (const p of projectiles) {
            if (p.hit) continue;

            const closestY = Math.min(p.prevY, Math.max(p.y, e.y));
            const dx = e.x -p.x;
            const dy = e.y - closestY;

            if (dx * dx + dy * dy < hitDist * hitDist) {
                e.dead = true;
                p.hit = true;
                score += 1
                break;
            }
        }
      }

      const shipHitDist = drawSize * SHIP_HIT + enemyDrawSize * ENEMY_HIT;
      for (const e of enemies) {
        if (e.dead) continue;
        const dx = e.x - ship.x;
        const dy = e.y - shipY;
        
        if (dx * dx + dy * dy < shipHitDist * shipHitDist) {
            e.dead = true;
            lives -= 1
        }
      }

      for (const e of enemies) {
        if (!e.dead && e.y >= H + enemyDrawSize) {
            e.dead = true;
            lives -= 1;
        }
      }

      projectiles = projectiles.filter((p) => !p.hit && p.y > -PROJECTILE_SIZE * uiScale);

      enemies = enemies.filter((e) => !e.dead && e.y < H + enemyDrawSize);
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

    const drawProjectiles = () => {
        if (!fireballImg.complete || fireballImg.naturalWidth === 0) return;

        const size = PROJECTILE_SIZE * uiScale;

        ctx.save();
        ctx.globalCompositeOperation = "screen";
        for (const p of projectiles) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.drawImage(fireballImg, -size / 2, -size / 2, size, size);
            ctx.restore();
        }
        ctx.restore();
    };

    const drawEnemies = () => {
      if (!enemyImg.complete || enemyImg.naturalWidth === 0) return;

      for (const e of enemies) {
        const frame =
          (Math.floor(enemyTime * ENEMY_ANIM_FPS) + e.animOffset) % ENEMY_FRAME_COUNT;

        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(ENEMY_ROTATION);
        ctx.drawImage(
          enemyImg,
          frame * ENEMY_FRAME_SIZE, 0, ENEMY_FRAME_SIZE, ENEMY_FRAME_SIZE,
          -enemyDrawSize / 2, -enemyDrawSize / 2, enemyDrawSize, enemyDrawSize
        );
        ctx.restore();
      }
    };
    
    const drawHearts = () => {
        if (!heartImg.complete || heartImg.naturalWidth === 0) return;

        const h = 30 * uiScale;
        const w = h * 1.1;
        const gap = 8 * uiScale;
        const top = 20 + 28 * uiScale + 12 * uiScale;

        for (let i = 0; i < MAX_LIVES; i++) {
            ctx.globalAlpha = i < lives ? 1 : 0.25;
            ctx.drawImage(heartImg, 20 + i * (w + gap), top + 10, w, h);
        }
        ctx.globalAlpha = 1;
    };

    const drawBackground = () => {
        if (!bgImg.complete || bgImg.naturalWidth === 0) {
            ctx.fillStyle = "#0b0d1a";
            ctx.fillRect(0, 0, W, H);
            return;
        }

        const s = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
        const w = bgImg.naturalWidth * s;
        const h = bgImg.naturalHeight * s;
        ctx.drawImage(bgImg, (W - w) / 2, (H - h) / 2, w, h);
    };

    const render = () => {
      ctx.fillStyle = "#0b0d1a";
      ctx.fillRect(0, 0, W, H);
      drawBackground()
      drawEnemies()
      drawProjectiles()
      drawShip();
      drawHearts();

      if (DEBUG_HITBOXES) {
        ctx.strokeStyle = "lime"
        ctx.lineWidth = 1;
        for (const e of enemies) {
            ctx.beginPath();
            ctx.arc(e.x, e.y + 2.5, (enemyDrawSize * ENEMY_HIT) - 2.5, 0, Math.PI * 2);
            ctx.stroke();
        }

        for (const p of projectiles) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, PROJECTILE_SIZE * uiScale * PROJECTILE_HIT, 0, Math.PI * 2);
            ctx.stroke()
        }

        ctx.beginPath();
        ctx.arc(ship.x, shipY, drawSize * SHIP_HIT, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (!handVisible) {
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.font = "20px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Show your right hand to the camera", W / 2, 40);
      }

      ctx.fillStyle = "white";
      ctx.font = `bold ${Math.round(28 * uiScale)}px sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(`Score: ${score}`, 20, 20 + 28 * uiScale);

      if (DEBUG_HAND) {
        const state = leftOpenness === null ? "NO HAND" : leftFist ? "FIST" : "OPEN";
        const value = leftOpenness === null ? "" : ` (${leftOpenness.toFixed(2)})`;
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.font = "16px monospace";
        ctx.textAlign = "left";
        ctx.fillText(`left hand: ${state}${value}`, 16, H - 16);
        ctx.fillText(`right hand x: ${rightX === null ? "NO HAND" : rightX.toFixed(2)}`, 16, H - 56);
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

          const { right, left } = tracker.detect();
          handVisible = !!right;

          update(dt, right, left);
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
          opacity: 1,
          pointerEvents: "none",
        }}
      />
    </div>
  );
}