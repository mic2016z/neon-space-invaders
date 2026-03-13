"use client";

import { useEffect, useRef, useCallback, useState } from "react";

// ── Constants ──────────────────────────────────────────────────────────────
const CANVAS_W = 800;
const CANVAS_H = 600;

const PLAYER_W = 48;
const PLAYER_H = 24;
const PLAYER_SPEED = 5;
const PLAYER_Y = CANVAS_H - 60;

const BULLET_W = 3;
const BULLET_H = 14;
const BULLET_SPEED = 10;

const ENEMY_BULLET_W = 3;
const ENEMY_BULLET_H = 12;
const ENEMY_BULLET_SPEED = 4;
const ENEMY_SHOOT_INTERVAL_BASE = 80; // frames between enemy shots (decreases per level)

const INV_COLS = 11;
const INV_ROWS = 5;
const INV_W = 36;
const INV_H = 24;
const INV_PAD_X = 16;
const INV_PAD_Y = 14;
const INV_START_X = 60;
const INV_START_Y = 70;
const INV_DROP = 20;

const SHIELD_COUNT = 4;
const SHIELD_W = 56;
const SHIELD_H = 36;
const SHIELD_COLS = 7;
const SHIELD_ROWS = 4;
const PIXEL = 8;

const UFO_W = 52;
const UFO_H = 20;
const UFO_SPEED = 2;
const UFO_INTERVAL = 900; // frames between UFO appearances

const LIVES = 3;

// ── Types ──────────────────────────────────────────────────────────────────
interface Rect { x: number; y: number; w: number; h: number; }

interface Invader extends Rect {
  row: number;
  col: number;
  alive: boolean;
  frame: number; // 0 or 1 for animation
}

interface Bullet extends Rect { active: boolean; }
interface EnemyBullet extends Rect { active: boolean; }

interface ShieldPixel { x: number; y: number; alive: boolean; }

interface UFO { x: number; y: number; active: boolean; dir: 1 | -1; }

interface GameState {
  phase: "start" | "playing" | "gameover";
  score: number;
  lives: number;
  level: number;
  player: Rect;
  invaders: Invader[];
  bullet: Bullet;
  enemyBullets: EnemyBullet[];
  shields: ShieldPixel[][];
  ufo: UFO;
  invaderDir: 1 | -1;
  invaderSpeed: number; // frames per move
  invaderMoveTimer: number;
  invaderFrame: number; // global animation frame toggle
  ufoTimer: number;
  enemyShootTimer: number;
  enemyShootInterval: number;
  flash: number; // frames to flash player on hit
  ufoFlash: number;
  scorePopups: { x: number; y: number; text: string; ttl: number }[];
}

// ── Helpers ────────────────────────────────────────────────────────────────
function makeInvaders(): Invader[] {
  const list: Invader[] = [];
  for (let r = 0; r < INV_ROWS; r++) {
    for (let c = 0; c < INV_COLS; c++) {
      list.push({
        x: INV_START_X + c * (INV_W + INV_PAD_X),
        y: INV_START_Y + r * (INV_H + INV_PAD_Y),
        w: INV_W,
        h: INV_H,
        row: r,
        col: c,
        alive: true,
        frame: 0,
      });
    }
  }
  return list;
}

function makeShields(): ShieldPixel[][] {
  const shields: ShieldPixel[][] = [];
  const gap = (CANVAS_W - SHIELD_COUNT * SHIELD_W) / (SHIELD_COUNT + 1);
  for (let s = 0; s < SHIELD_COUNT; s++) {
    const ox = gap + s * (SHIELD_W + gap);
    const oy = PLAYER_Y - 70;
    const pixels: ShieldPixel[] = [];
    // Classic arch shape
    const mask = [
      [0,1,1,1,1,1,1,0],
      [1,1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1,1],
      [1,1,1,1,1,1,1,1],
      [1,1,0,0,0,0,1,1],
    ];
    for (let row = 0; row < mask.length; row++) {
      for (let col = 0; col < mask[row].length; col++) {
        if (mask[row][col]) {
          pixels.push({
            x: ox + col * PIXEL,
            y: oy + row * PIXEL,
            alive: true,
          });
        }
      }
    }
    shields.push(pixels);
  }
  return shields;
}

function initState(level: number, score: number, lives: number): GameState {
  const speed = Math.max(4, 20 - (level - 1) * 2);
  return {
    phase: "playing",
    score,
    lives,
    level,
    player: { x: CANVAS_W / 2 - PLAYER_W / 2, y: PLAYER_Y, w: PLAYER_W, h: PLAYER_H },
    invaders: makeInvaders(),
    bullet: { x: 0, y: 0, w: BULLET_W, h: BULLET_H, active: false },
    enemyBullets: [],
    shields: makeShields(),
    ufo: { x: -UFO_W, y: 28, active: false, dir: 1 },
    invaderDir: 1,
    invaderSpeed: speed,
    invaderMoveTimer: 0,
    invaderFrame: 0,
    ufoTimer: Math.floor(UFO_INTERVAL / 2),
    enemyShootTimer: 0,
    enemyShootInterval: Math.max(20, ENEMY_SHOOT_INTERVAL_BASE - (level - 1) * 8),
    flash: 0,
    ufoFlash: 0,
    scorePopups: [],
  };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function invaderScore(row: number): number {
  if (row === 0) return 40;
  if (row <= 2) return 20;
  return 10;
}

// ── Drawing ────────────────────────────────────────────────────────────────
function drawNeonRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, glow = 8) {
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.shadowBlur = 0;
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: Rect, flash: number) {
  const color = flash > 0 && Math.floor(flash / 4) % 2 === 0 ? "#ff0000" : "#00fff5";
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  // Body
  ctx.fillRect(p.x + 14, p.y + 8, 20, 16);
  // Cannon
  ctx.fillRect(p.x + 21, p.y, 6, 10);
  // Wings
  ctx.fillRect(p.x, p.y + 14, 14, 10);
  ctx.fillRect(p.x + 34, p.y + 14, 14, 10);
  ctx.shadowBlur = 0;
}

function drawInvader(ctx: CanvasRenderingContext2D, inv: Invader, frame: number) {
  let color: string;
  if (inv.row === 0) color = "#ff00ff";       // top row: magenta
  else if (inv.row <= 2) color = "#00fff5";   // middle: cyan
  else color = "#39ff14";                      // bottom: green

  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.fillStyle = color;

  const { x, y, w, h } = inv;
  const f = frame % 2;

  if (inv.row === 0) {
    // UFO-like top invader
    ctx.fillRect(x + 10, y + 2, 16, 4);
    ctx.fillRect(x + 4, y + 6, 28, 8);
    ctx.fillRect(x + 0, y + 14, 36, 8);
    if (f === 0) {
      ctx.fillRect(x + 4, y + 4, 4, 4);
      ctx.fillRect(x + 28, y + 4, 4, 4);
      ctx.fillRect(x + 0, y + 14, 8, 8);
      ctx.fillRect(x + 28, y + 14, 8, 8);
    } else {
      ctx.fillRect(x + 8, y + 4, 4, 4);
      ctx.fillRect(x + 24, y + 4, 4, 4);
      ctx.fillRect(x + 4, y + 18, 8, 4);
      ctx.fillRect(x + 24, y + 18, 8, 4);
    }
  } else if (inv.row <= 2) {
    // Crab invader
    ctx.fillRect(x + 8, y + 0, 20, 4);
    ctx.fillRect(x + 4, y + 4, 28, 8);
    ctx.fillRect(x + 0, y + 12, 36, 8);
    ctx.fillRect(x + 4, y + 20, 8, 4);
    ctx.fillRect(x + 24, y + 20, 8, 4);
    if (f === 0) {
      ctx.fillRect(x + 0, y + 8, 4, 8);
      ctx.fillRect(x + 32, y + 8, 4, 8);
    } else {
      ctx.fillRect(x + 0, y + 12, 8, 4);
      ctx.fillRect(x + 28, y + 12, 8, 4);
    }
  } else {
    // Squid invader
    ctx.fillRect(x + 12, y + 0, 12, 4);
    ctx.fillRect(x + 8, y + 4, 20, 4);
    ctx.fillRect(x + 4, y + 8, 28, 8);
    ctx.fillRect(x + 0, y + 16, 8, 4);
    ctx.fillRect(x + 12, y + 16, 12, 4);
    ctx.fillRect(x + 28, y + 16, 8, 4);
    if (f === 0) {
      ctx.fillRect(x + 0, y + 12, 4, 8);
      ctx.fillRect(x + 32, y + 12, 4, 8);
    } else {
      ctx.fillRect(x + 4, y + 16, 4, 8);
      ctx.fillRect(x + 28, y + 16, 4, 8);
    }
  }

  // Eyes
  ctx.fillStyle = "#0a0a0f";
  ctx.fillRect(x + 10, y + 8, 4, 4);
  ctx.fillRect(x + 22, y + 8, 4, 4);

  ctx.shadowBlur = 0;
}

function drawExplosion(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string) {
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  const cx = x + w / 2, cy = y + 12;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const len = 12 + Math.random() * 8;
    ctx.fillRect(cx + Math.cos(angle) * len - 2, cy + Math.sin(angle) * len - 2, 4, 4);
  }
  ctx.shadowBlur = 0;
}

function drawUFO(ctx: CanvasRenderingContext2D, ufo: UFO, flash: number) {
  if (!ufo.active) return;
  const color = flash > 0 ? "#ffffff" : "#ff006e";
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  const { x, y } = ufo;
  ctx.beginPath();
  ctx.ellipse(x + UFO_W / 2, y + UFO_H / 2 + 4, UFO_W / 2, UFO_H / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x + UFO_W / 2, y + 8, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawShields(ctx: CanvasRenderingContext2D, shields: ShieldPixel[][]) {
  ctx.shadowColor = "#39ff14";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#39ff14";
  for (const shield of shields) {
    for (const px of shield) {
      if (px.alive) ctx.fillRect(px.x, px.y, PIXEL - 1, PIXEL - 1);
    }
  }
  ctx.shadowBlur = 0;
}

function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  if (!b.active) return;
  ctx.shadowColor = "#ffe600";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#ffe600";
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.shadowBlur = 0;
}

function drawEnemyBullets(ctx: CanvasRenderingContext2D, bullets: EnemyBullet[]) {
  ctx.shadowColor = "#ff4444";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#ff4444";
  for (const b of bullets) {
    if (!b.active) continue;
    // Zigzag bolt
    ctx.fillRect(b.x, b.y, b.w, b.h / 2);
    ctx.fillRect(b.x + 2, b.y + b.h / 2, b.w, b.h / 2);
  }
  ctx.shadowBlur = 0;
}

function drawHUD(ctx: CanvasRenderingContext2D, score: number, lives: number, level: number) {
  ctx.font = "bold 16px 'Share Tech Mono', monospace";
  ctx.textBaseline = "top";

  ctx.shadowColor = "#00fff5";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#00fff5";
  ctx.fillText(`SCORE: ${String(score).padStart(6, "0")}`, 12, 8);

  ctx.shadowColor = "#ff00ff";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#ff00ff";
  ctx.fillText(`LEVEL: ${level}`, CANVAS_W / 2 - 36, 8);

  ctx.shadowColor = "#39ff14";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#39ff14";
  ctx.fillText(`LIVES: ${"♥ ".repeat(lives).trim()}`, CANVAS_W - 120, 8);

  ctx.shadowBlur = 0;
}

function drawScanlines(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  for (let y = 0; y < CANVAS_H; y += 4) {
    ctx.fillRect(0, y, CANVAS_W, 2);
  }
}

function drawScorePopups(ctx: CanvasRenderingContext2D, popups: GameState["scorePopups"]) {
  ctx.textBaseline = "middle";
  for (const p of popups) {
    const alpha = Math.min(1, p.ttl / 30);
    ctx.globalAlpha = alpha;
    ctx.shadowColor = "#ffe600";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ffe600";
    ctx.font = "bold 14px 'Share Tech Mono', monospace";
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

// ── Main Component ─────────────────────────────────────────────────────────
interface GameProps {
  onGameOver: (score: number, level: number) => void;
}

export default function Game({ onGameOver }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number>(0);
  const [phase, setPhase] = useState<"start" | "playing" | "gameover">("start");
  const scoreRef = useRef(0);
  const levelRef = useRef(1);

  // ── Update (one frame) ──────────────────────────────────────────────────
  const update = useCallback(() => {
    const s = stateRef.current;
    if (!s || s.phase !== "playing") return;

    // Player movement
    if (keysRef.current.has("ArrowLeft") || keysRef.current.has("a") || keysRef.current.has("A")) {
      s.player.x = Math.max(0, s.player.x - PLAYER_SPEED);
    }
    if (keysRef.current.has("ArrowRight") || keysRef.current.has("d") || keysRef.current.has("D")) {
      s.player.x = Math.min(CANVAS_W - PLAYER_W, s.player.x + PLAYER_SPEED);
    }

    // Player bullet
    if (!s.bullet.active) {
      if (keysRef.current.has(" ") || keysRef.current.has("ArrowUp") || keysRef.current.has("w") || keysRef.current.has("W")) {
        s.bullet = {
          x: s.player.x + PLAYER_W / 2 - BULLET_W / 2,
          y: s.player.y,
          w: BULLET_W,
          h: BULLET_H,
          active: true,
        };
      }
    } else {
      s.bullet.y -= BULLET_SPEED;
      if (s.bullet.y + BULLET_H < 0) s.bullet.active = false;
    }

    // Invader movement
    s.invaderMoveTimer++;
    const alive = s.invaders.filter(i => i.alive);
    const speedMulti = Math.max(0.3, 1 - (INV_COLS * INV_ROWS - alive.length) / (INV_COLS * INV_ROWS) * 0.75);
    const effectiveSpeed = Math.max(1, Math.round(s.invaderSpeed * speedMulti));

    if (s.invaderMoveTimer >= effectiveSpeed) {
      s.invaderMoveTimer = 0;
      s.invaderFrame = 1 - s.invaderFrame;

      let drop = false;
      // Check wall collision
      const minX = Math.min(...alive.map(i => i.x));
      const maxX = Math.max(...alive.map(i => i.x + i.w));
      if (s.invaderDir === 1 && maxX >= CANVAS_W - 8) drop = true;
      if (s.invaderDir === -1 && minX <= 8) drop = true;

      if (drop) {
        s.invaderDir = (s.invaderDir === 1 ? -1 : 1) as 1 | -1;
        for (const inv of s.invaders) {
          if (inv.alive) inv.y += INV_DROP;
        }
      } else {
        const dx = s.invaderDir * (INV_W * 0.35);
        for (const inv of s.invaders) {
          if (inv.alive) inv.x += dx;
        }
      }
    }

    // Enemy shooting
    s.enemyShootTimer++;
    if (s.enemyShootTimer >= s.enemyShootInterval && alive.length > 0) {
      s.enemyShootTimer = 0;
      // Pick a random bottom-row invader (lowest alive in each column)
      const cols = new Map<number, Invader>();
      for (const inv of alive) {
        const existing = cols.get(inv.col);
        if (!existing || inv.row > existing.row) cols.set(inv.col, inv);
      }
      const shooters = Array.from(cols.values());
      const shooter = shooters[Math.floor(Math.random() * shooters.length)];
      s.enemyBullets.push({
        x: shooter.x + shooter.w / 2 - ENEMY_BULLET_W / 2,
        y: shooter.y + shooter.h,
        w: ENEMY_BULLET_W,
        h: ENEMY_BULLET_H,
        active: true,
      });
    }

    // Update enemy bullets
    for (const eb of s.enemyBullets) {
      if (!eb.active) continue;
      eb.y += ENEMY_BULLET_SPEED;
      if (eb.y > CANVAS_H) { eb.active = false; continue; }

      // Hit player
      if (overlaps(eb, s.player) && s.flash === 0) {
        eb.active = false;
        s.lives--;
        s.flash = 60;
        if (s.lives <= 0) {
          s.phase = "gameover";
          setPhase("gameover");
          scoreRef.current = s.score;
          levelRef.current = s.level;
        }
      }

      // Hit shield
      for (const shield of s.shields) {
        for (const px of shield) {
          if (!px.alive) continue;
          const pxRect = { x: px.x, y: px.y, w: PIXEL, h: PIXEL };
          if (overlaps(eb, pxRect)) {
            px.alive = false;
            eb.active = false;
            break;
          }
        }
        if (!eb.active) break;
      }
    }
    s.enemyBullets = s.enemyBullets.filter(eb => eb.active);

    // UFO
    s.ufoTimer++;
    if (!s.ufo.active && s.ufoTimer >= UFO_INTERVAL) {
      s.ufoTimer = 0;
      s.ufo = { x: -UFO_W, y: 28, active: true, dir: 1 };
    }
    if (s.ufo.active) {
      s.ufo.x += UFO_SPEED * s.ufo.dir;
      if (s.ufo.x > CANVAS_W + UFO_W) s.ufo.active = false;
    }
    if (s.ufoFlash > 0) s.ufoFlash--;

    // Player flash
    if (s.flash > 0) s.flash--;

    // Bullet vs invaders
    if (s.bullet.active) {
      for (const inv of s.invaders) {
        if (!inv.alive) continue;
        if (overlaps(s.bullet, inv)) {
          inv.alive = false;
          s.bullet.active = false;
          const pts = invaderScore(inv.row);
          s.score += pts;
          s.scorePopups.push({ x: inv.x + inv.w / 2, y: inv.y, text: `+${pts}`, ttl: 45 });
          break;
        }
      }
    }

    // Bullet vs UFO
    if (s.bullet.active && s.ufo.active) {
      const ufoRect = { x: s.ufo.x, y: s.ufo.y, w: UFO_W, h: UFO_H };
      if (overlaps(s.bullet, ufoRect)) {
        s.bullet.active = false;
        s.ufo.active = false;
        const pts = [50, 100, 150, 300][Math.floor(Math.random() * 4)];
        s.score += pts;
        s.ufoFlash = 30;
        s.scorePopups.push({ x: s.ufo.x + UFO_W / 2, y: s.ufo.y, text: `+${pts}`, ttl: 60 });
      }
    }

    // Bullet vs shield
    if (s.bullet.active) {
      outer: for (const shield of s.shields) {
        for (const px of shield) {
          if (!px.alive) continue;
          const pxRect = { x: px.x, y: px.y, w: PIXEL, h: PIXEL };
          if (overlaps(s.bullet, pxRect)) {
            px.alive = false;
            s.bullet.active = false;
            break outer;
          }
        }
      }
    }

    // Invader reaches bottom or player
    for (const inv of s.invaders) {
      if (!inv.alive) continue;
      if (inv.y + inv.h >= PLAYER_Y || overlaps(inv, s.player)) {
        s.phase = "gameover";
        setPhase("gameover");
        scoreRef.current = s.score;
        levelRef.current = s.level;
        return;
      }
    }

    // Invaders destroy shields
    for (const inv of s.invaders) {
      if (!inv.alive) continue;
      for (const shield of s.shields) {
        for (const px of shield) {
          if (!px.alive) continue;
          const pxRect = { x: px.x, y: px.y, w: PIXEL, h: PIXEL };
          if (overlaps(inv, pxRect)) px.alive = false;
        }
      }
    }

    // Score popups
    for (const p of s.scorePopups) {
      p.y -= 0.5;
      p.ttl--;
    }
    s.scorePopups = s.scorePopups.filter(p => p.ttl > 0);

    // All invaders dead → next level
    if (s.invaders.every(i => !i.alive)) {
      const nextState = initState(s.level + 1, s.score, s.lives);
      stateRef.current = nextState;
    }
  }, []);

  // ── Draw ───────────────────────────────────────────────────────────────
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const s = stateRef.current;

    // Background
    ctx.fillStyle = "#0a0a0f";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (!s || s.phase === "start") {
      // Start screen
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.shadowColor = "#00fff5";
      ctx.shadowBlur = 30;
      ctx.fillStyle = "#00fff5";
      ctx.font = "bold 52px 'Share Tech Mono', monospace";
      ctx.fillText("SPACE INVADERS", CANVAS_W / 2, CANVAS_H / 2 - 100);

      ctx.shadowColor = "#ff00ff";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "#ff00ff";
      ctx.font = "18px 'Share Tech Mono', monospace";
      ctx.fillText("NEON CYBERPUNK EDITION", CANVAS_W / 2, CANVAS_H / 2 - 50);

      ctx.shadowColor = "#39ff14";
      ctx.shadowBlur = 15;
      ctx.fillStyle = "#39ff14";
      ctx.font = "16px 'Share Tech Mono', monospace";
      ctx.fillText("← → or A/D  to move", CANVAS_W / 2, CANVAS_H / 2 + 20);
      ctx.fillText("SPACE or ↑ to shoot", CANVAS_W / 2, CANVAS_H / 2 + 50);

      ctx.shadowColor = "#ffe600";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "#ffe600";
      ctx.font = "bold 20px 'Share Tech Mono', monospace";
      const blink = Math.floor(Date.now() / 600) % 2 === 0;
      if (blink) ctx.fillText("PRESS ENTER OR CLICK TO START", CANVAS_W / 2, CANVAS_H / 2 + 110);

      // Score table
      ctx.shadowColor = "#ff00ff";
      ctx.shadowBlur = 8;
      ctx.fillStyle = "#ff00ff";
      ctx.font = "13px 'Share Tech Mono', monospace";
      ctx.fillText("= 40 pts   TOP ROW", CANVAS_W / 2, CANVAS_H / 2 + 180);
      ctx.fillStyle = "#00fff5";
      ctx.fillText("= 20 pts   MIDDLE ROWS", CANVAS_W / 2, CANVAS_H / 2 + 205);
      ctx.fillStyle = "#39ff14";
      ctx.fillText("= 10 pts   BOTTOM ROWS", CANVAS_W / 2, CANVAS_H / 2 + 230);
      ctx.fillStyle = "#ff006e";
      ctx.fillText("= ??? pts  MYSTERY UFO", CANVAS_W / 2, CANVAS_H / 2 + 255);

      drawScanlines(ctx);
      ctx.shadowBlur = 0;
      ctx.textAlign = "left";
      return;
    }

    if (s.phase === "gameover") {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.shadowColor = "#ff006e";
      ctx.shadowBlur = 40;
      ctx.fillStyle = "#ff006e";
      ctx.font = "bold 60px 'Share Tech Mono', monospace";
      ctx.fillText("GAME OVER", CANVAS_W / 2, CANVAS_H / 2 - 80);

      ctx.shadowColor = "#00fff5";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#00fff5";
      ctx.font = "24px 'Share Tech Mono', monospace";
      ctx.fillText(`FINAL SCORE: ${String(s.score).padStart(6, "0")}`, CANVAS_W / 2, CANVAS_H / 2 + 10);

      ctx.shadowColor = "#39ff14";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#39ff14";
      ctx.font = "16px 'Share Tech Mono', monospace";
      ctx.fillText(`LEVEL REACHED: ${s.level}`, CANVAS_W / 2, CANVAS_H / 2 + 50);

      drawScanlines(ctx);
      ctx.shadowBlur = 0;
      ctx.textAlign = "left";
      return;
    }

    // Playing
    drawHUD(ctx, s.score, s.lives, s.level);

    // Ground line
    ctx.shadowColor = "#00fff5";
    ctx.shadowBlur = 6;
    ctx.strokeStyle = "#00fff5";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H - 28);
    ctx.lineTo(CANVAS_W, CANVAS_H - 28);
    ctx.stroke();
    ctx.shadowBlur = 0;

    drawShields(ctx, s.shields);
    drawPlayer(ctx, s.player, s.flash);
    drawBullet(ctx, s.bullet);
    drawEnemyBullets(ctx, s.enemyBullets);
    drawUFO(ctx, s.ufo, s.ufoFlash);

    for (const inv of s.invaders) {
      if (inv.alive) drawInvader(ctx, inv, s.invaderFrame);
    }

    drawScorePopups(ctx, s.scorePopups);
    drawScanlines(ctx);
  }, []);

  // ── Game loop ──────────────────────────────────────────────────────────
  const loop = useCallback(() => {
    update();
    draw();
    rafRef.current = requestAnimationFrame(loop);
  }, [update, draw]);

  useEffect(() => {
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [loop]);

  // ── Input ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (e.key === "Enter" || e.key === " ") {
        const s = stateRef.current;
        if (!s || s.phase === "start") {
          stateRef.current = initState(1, 0, LIVES);
          setPhase("playing");
          e.preventDefault();
        }
      }
      if (e.key === " " || e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Canvas click to start
  const handleCanvasClick = useCallback(() => {
    const s = stateRef.current;
    if (!s || s.phase === "start") {
      stateRef.current = initState(1, 0, LIVES);
      setPhase("playing");
    }
  }, []);

  // When gameover triggers, notify parent
  useEffect(() => {
    if (phase === "gameover") {
      onGameOver(scoreRef.current, levelRef.current);
    }
  }, [phase, onGameOver]);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_W}
      height={CANVAS_H}
      onClick={handleCanvasClick}
      className="cursor-crosshair"
      style={{
        display: "block",
        border: "2px solid #00fff5",
        boxShadow: "0 0 30px #00fff5, 0 0 60px rgba(0,255,245,0.2)",
        maxWidth: "100%",
        maxHeight: "100%",
        aspectRatio: `${CANVAS_W}/${CANVAS_H}`,
      }}
    />
  );
}
