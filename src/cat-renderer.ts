import type { CatState } from "./cat-engine";
import type { CatSkin, CursorState, MenuLang, PomodoroState } from "./types";

interface SkinPalette {
  body: string;
  bodyShade: string;
  belly: string;
  stripe: string;
  innerEar: string;
  eye: string;
  outline: string;
  nose: string;
}

type SpriteKey =
  | "idle1"
  | "idle2"
  | "idle3"
  | "idle4"
  | "walk1"
  | "walk2"
  | "walk3"
  | "walk4"
  | "happy1"
  | "happy2"
  | "happy3"
  | "happy4"
  | "jump"
  | "fall"
  | "sleep"
  | "drag";

const SPRITE_KEYS: SpriteKey[] = [
  "idle1",
  "idle2",
  "idle3",
  "idle4",
  "walk1",
  "walk2",
  "walk3",
  "walk4",
  "happy1",
  "happy2",
  "happy3",
  "happy4",
  "jump",
  "fall",
  "sleep",
  "drag",
];
const WALK_CYCLE: SpriteKey[] = ["walk1", "walk2", "walk3", "walk4"];
const HAPPY_CYCLE: SpriteKey[] = ["happy1", "happy2", "happy3", "happy4"];
const spriteCache: Partial<Record<SpriteKey, HTMLImageElement>> = {};
let spritesInitialized = false;

function ensureSpritesLoaded() {
  if (spritesInitialized || typeof Image === "undefined") return;
  spritesInitialized = true;
  for (const key of SPRITE_KEYS) {
    const img = new Image();
    img.src = `./sprites/${key}.png`;
    spriteCache[key] = img;
  }
}

const PALETTES: Record<Exclude<CatSkin, "davood3d">, SkinPalette> = {
  orange: {
    body: "#F59E0B",
    bodyShade: "#D97706",
    belly: "#FEF3C7",
    stripe: "#B45309",
    innerEar: "#FDA4AF",
    eye: "#18181B",
    outline: "#27180B",
    nose: "#FB7185",
  },
  tuxedo: {
    body: "#27272A",
    bodyShade: "#18181B",
    belly: "#FAFAFA",
    stripe: "#3F3F46",
    innerEar: "#F472B6",
    eye: "#34D399",
    outline: "#09090B",
    nose: "#FDA4AF",
  },
  white: {
    body: "#F8FAFC",
    bodyShade: "#E2E8F0",
    belly: "#FFFFFF",
    stripe: "#CBD5E1",
    innerEar: "#FDA4AF",
    eye: "#0EA5E9",
    outline: "#334155",
    nose: "#FB7185",
  },
  mint0003: {
    body: "#18181B",
    bodyShade: "#09090B",
    belly: "#10B981",
    stripe: "#059669",
    innerEar: "#34D399",
    eye: "#34D399",
    outline: "#10B981",
    nose: "#6EE7B7",
  },
};

export function renderCat(
  ctx: CanvasRenderingContext2D,
  cat: CatState,
  skin: CatSkin,
  scale: number,
  cursor: CursorState,
  laserMode = false,
  pomodoro?: PomodoroState,
  lang: MenuLang = "en"
): void {
  const t = cat.animTime;

  // Render yarn ball toy if active
  if (cat.yarnBall) {
    drawYarnBall(ctx, cat.yarnBall, t);
  }

  // Render fish treat if active
  if (cat.fishTreat) {
    drawFishTreat(ctx, cat.fishTreat, t);
  }

  // Render glowing red laser dot at cursor when Laser Mode is active
  if (laserMode) {
    drawLaserDot(ctx, cursor.x, cursor.y, t);
  }

  ctx.save();
  ctx.translate(cat.x, cat.y);
  ctx.scale(scale, scale);

  // Soft contact shadow when grounded
  if (cat.mood !== "jump" && cat.mood !== "fall" && cat.mood !== "drag") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
    ctx.beginPath();
    ctx.ellipse(0, -2, cat.mood === "sleep" ? 36 : 26, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flip horizontally according to facing direction
  ctx.save();
  ctx.scale(cat.facing, 1);

  if (skin === "davood3d") {
    drawDavood3D(ctx, cat, t);
  } else {
    const pal = PALETTES[skin] || PALETTES.orange;
    if (cat.mood === "sleep") {
      drawSleepingCat(ctx, pal, t);
    } else {
      drawAwakeCat(ctx, cat, pal, t, cursor);
    }
  }

  ctx.restore();

  // Draw floating particles (hearts / Zzz) unflipped
  for (const p of cat.particles) {
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = p.kind === "heart" ? "bold 17px sans-serif" : "bold 14px monospace";
    ctx.fillStyle = p.kind === "heart" ? "#FB7185" : "#E2E8F0";
    ctx.fillText(p.text, p.x - cat.x, p.y - cat.y - 26);
    ctx.restore();
  }

  // Draw Pomodoro focus/break badge above Davood when active
  if (pomodoro?.active) {
    drawPomodoroBadge(ctx, pomodoro, lang, cat.mood === "sleep" ? -78 : -114);
  }

  ctx.restore();
}

function drawDavood3D(ctx: CanvasRenderingContext2D, cat: CatState, t: number) {
  ensureSpritesLoaded();

  let key: SpriteKey = "idle1";
  if (cat.mood === "walk") {
    const walkFps = cat.isSprinting ? 16 : cat.isChasing ? 12 : 8.5;
    key = WALK_CYCLE[Math.floor(t * walkFps) % WALK_CYCLE.length];
  } else if (cat.mood === "jump") {
    key = cat.vy > 120 ? "fall" : "jump";
  } else if (cat.mood === "fall") {
    key = "fall";
  } else if (cat.mood === "sleep") {
    key = "sleep";
  } else if (cat.mood === "happy") {
    key = HAPPY_CYCLE[Math.floor(t * 4.0) % HAPPY_CYCLE.length];
  } else if (cat.mood === "drag") {
    key = "drag";
  } else if (cat.mood === "sleepy" || cat.isBlinking) {
    key = "idle2";
  } else {
    // Organic sitting cycle: alert -> periodic tail swish -> cute relaxed smile
    const phase = Math.floor(t * 0.7) % 6;
    if (phase === 2) key = "idle3";
    else if (phase === 4) key = "idle4";
    else key = "idle1";
  }

  const img = spriteCache[key] || spriteCache.idle1;
  if (!img || !img.complete || img.naturalWidth === 0) return;

  // Uniform scale keeps Davood's proportions 100% consistent across all 8 poses
  const SPRITE_SCALE = 0.45;
  const drawW = img.naturalWidth * SPRITE_SCALE;
  const drawH = img.naturalHeight * SPRITE_SCALE;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (cat.mood === "sleep") {
    const breathe = 1 + Math.sin(t * 2.0) * 0.025;
    ctx.scale(1, breathe);
  } else if (cat.mood === "idle" || cat.mood === "sleepy") {
    if (cat.pounceCharge > 0) {
      // Classic pre-pounce crouch + excited butt-wiggle!
      const c = Math.min(1, cat.pounceCharge);
      const wiggleX = Math.sin(t * 32) * (1.5 + c * 2.5);
      ctx.translate(wiggleX, 0);
      ctx.scale(1 + c * 0.11, 1 - c * 0.18);
    } else {
      const munch = cat.fishTreat?.isBeingEaten ? Math.abs(Math.sin(t * 16)) * 3.5 : 0;
      const breathe = 1 + Math.sin(t * 2.4) * 0.015;
      ctx.translate(0, munch);
      ctx.scale(1, breathe);
    }
  } else if (cat.mood === "walk") {
    if (cat.isSprinting) {
      // Energetic sprint lean & bounce
      const bounce = Math.abs(Math.sin(t * 20)) * -4;
      ctx.translate(0, bounce);
      ctx.transform(1, 0, -0.08, 1, 0, 0);
    } else {
      const microBob = Math.sin(t * 17) * -0.8;
      ctx.translate(0, microBob);
    }
  } else if (cat.mood === "happy") {
    // Smooth 4-frame hand-stroke animation — keep body grounded so paws don't float
  } else if (cat.mood === "drag") {
    const sway = Math.sin(t * 7) * 0.09;
    ctx.translate(0, -drawH);
    ctx.rotate(sway);
    ctx.translate(0, drawH);
  } else if (cat.mood === "jump" || cat.mood === "fall") {
    const tilt = Math.max(-0.18, Math.min(0.18, cat.vy / 2600));
    ctx.translate(0, -drawH * 0.5);
    ctx.rotate(tilt);
    ctx.translate(0, drawH * 0.5);
  }

  // Anchor bottom-center of trimmed sprite directly onto (0, 0) so paws sit flush on taskbar/window edges
  ctx.drawImage(img, -drawW / 2, -drawH + 2, drawW, drawH);
  ctx.restore();
}

function drawSleepingCat(ctx: CanvasRenderingContext2D, pal: SkinPalette, t: number) {
  const breathe = 1 + Math.sin(t * 2.1) * 0.035;
  ctx.save();
  ctx.scale(1, breathe);

  // Curled-up body loaf
  ctx.fillStyle = pal.body;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, -16, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Back stripes
  ctx.strokeStyle = pal.stripe;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (const sx of [-10, -2, 6]) {
    ctx.beginPath();
    ctx.moveTo(sx, -29);
    ctx.lineTo(sx - 2, -22);
    ctx.stroke();
  }

  // Tail wrapped neatly in front
  ctx.strokeStyle = pal.bodyShade;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-2, -13, 19, 0.15 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // Tucked head
  ctx.fillStyle = pal.body;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(14, -18, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  drawEar(ctx, 6, -27, 10, -37, 15, -28, pal);
  drawEar(ctx, 16, -28, 22, -37, 25, -26, pal);

  // Closed happy-sleep eyes (curved arcs)
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(11, -18, 3, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(19, -18, 3, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  // Tiny pink nose
  ctx.fillStyle = pal.nose;
  ctx.beginPath();
  ctx.arc(15, -14.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAwakeCat(
  ctx: CanvasRenderingContext2D,
  cat: CatState,
  pal: SkinPalette,
  t: number,
  cursor: CursorState
) {
  const isWalking = cat.mood === "walk";
  const isAirborne = cat.mood === "jump" || cat.mood === "fall";
  const isDragged = cat.mood === "drag";
  const bob = isWalking ? Math.abs(Math.sin(t * 11)) * -3.5 : Math.sin(t * 2.5) * -0.8;

  ctx.save();
  ctx.translate(0, bob);

  // Swishing curved tail
  const tailWag = Math.sin(t * (cat.mood === "happy" ? 9 : 3.2)) * 9;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 8.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-16, -18);
  ctx.quadraticCurveTo(-32, -26 + tailWag * 0.5, -27 + tailWag * 0.4, -42);
  ctx.stroke();
  ctx.strokeStyle = pal.body;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Back legs / paws
  const stride = isWalking ? Math.sin(t * 11) * 7 : isDragged ? Math.sin(t * 14) * 5 : 0;
  drawPaw(ctx, -11 - stride, isAirborne || isDragged ? -4 : -5, pal);
  drawPaw(ctx, 11 + stride, isAirborne || isDragged ? -4 : -5, pal);

  // Body
  ctx.fillStyle = pal.body;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-2, -20, 18, 15, isAirborne ? -0.15 : 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = pal.belly;
  ctx.beginPath();
  ctx.ellipse(3, -17, 10, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front paws
  drawPaw(ctx, -4 + stride, isAirborne ? -7 : -4, pal);
  drawPaw(ctx, 9 - stride, isAirborne ? -7 : -4, pal);

  // Head
  const headX = 7;
  const headY = -39;
  ctx.fillStyle = pal.body;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 16, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  drawEar(ctx, headX - 13, headY - 7, headX - 12, headY - 22, headX - 3, headY - 12, pal);
  drawEar(ctx, headX + 3, headY - 12, headX + 12, headY - 22, headX + 13, headY - 7, pal);

  // Forehead tabby marks
  ctx.strokeStyle = pal.stripe;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(headX - 3, headY - 11);
  ctx.lineTo(headX - 2, headY - 7);
  ctx.moveTo(headX + 1, headY - 12);
  ctx.lineTo(headX + 1, headY - 7);
  ctx.moveTo(headX + 5, headY - 11);
  ctx.lineTo(headX + 4, headY - 7);
  ctx.stroke();

  // Eyes (track cursor when awake!)
  const dx = (cursor.x - cat.x) * cat.facing;
  const dy = cursor.y - (cat.y + headY);
  const angle = Math.atan2(dy, dx);
  const lookX = Math.cos(angle) * 1.6;
  const lookY = Math.sin(angle) * 1.4;

  if (cat.mood === "happy") {
    // Joyful ^ ^ eyes
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = 2;
    for (const ex of [headX - 5, headX + 6]) {
      ctx.beginPath();
      ctx.arc(ex, headY + 1, 3.2, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }
  } else if (cat.isBlinking || cat.mood === "sleepy") {
    // Blinking / droopy sleepy eyes
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = 2;
    for (const ex of [headX - 5, headX + 6]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3.2, headY);
      ctx.lineTo(ex + 3.2, headY);
      ctx.stroke();
    }
  } else {
    for (const ex of [headX - 5, headX + 6]) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(ex, headY, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.eye;
      ctx.beginPath();
      ctx.arc(ex + lookX, headY + lookY, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(ex + lookX - 0.8, headY + lookY - 0.8, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Nose + cute "w" mouth
  ctx.fillStyle = pal.nose;
  ctx.beginPath();
  ctx.moveTo(headX - 1.5, headY + 3.5);
  ctx.lineTo(headX + 2.5, headY + 3.5);
  ctx.lineTo(headX + 0.5, headY + 5.8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(headX - 3, headY + 7);
  ctx.quadraticCurveTo(headX - 1, headY + 9, headX + 0.5, headY + 6.5);
  ctx.quadraticCurveTo(headX + 2, headY + 9, headX + 4, headY + 7);
  ctx.stroke();

  // Whiskers
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(headX - 11, headY + 3);
  ctx.lineTo(headX - 20, headY + 1.5);
  ctx.moveTo(headX - 11, headY + 5.5);
  ctx.lineTo(headX - 19, headY + 6.5);
  ctx.moveTo(headX + 12, headY + 3);
  ctx.lineTo(headX + 21, headY + 1.5);
  ctx.moveTo(headX + 12, headY + 5.5);
  ctx.lineTo(headX + 20, headY + 6.5);
  ctx.stroke();

  ctx.restore();
}

function drawEar(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  tipX: number,
  tipY: number,
  x2: number,
  y2: number,
  pal: SkinPalette
) {
  ctx.fillStyle = pal.body;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.innerEar;
  ctx.beginPath();
  ctx.moveTo((x1 + tipX) * 0.5, (y1 + tipY) * 0.5 + 1.5);
  ctx.lineTo(tipX, tipY + 4);
  ctx.lineTo((x2 + tipX) * 0.5, (y2 + tipY) * 0.5 + 1.5);
  ctx.closePath();
  ctx.fill();
}

function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, pal: SkinPalette) {
  ctx.fillStyle = pal.belly;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(x, y, 4.8, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawLaserDot(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const jx = Math.sin(t * 37) * 0.8;
  const jy = Math.cos(t * 43) * 0.8;
  const cx = x + jx;
  const cy = y + jy;
  const pulse = 1 + Math.sin(t * 18) * 0.12;

  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 18 * pulse);
  glow.addColorStop(0, "rgba(255, 45, 45, 0.95)");
  glow.addColorStop(0.35, "rgba(239, 68, 68, 0.45)");
  glow.addColorStop(1, "rgba(239, 68, 68, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 18 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FF2A2A";
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawYarnBall(ctx: CanvasRenderingContext2D, ball: NonNullable<CatState["yarnBall"]>, t: number) {
  const fade = ball.ttl < 3 ? Math.max(0, ball.ttl / 3) : 1;
  ctx.save();
  ctx.globalAlpha = fade;

  // Soft shadow underneath
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + ball.radius - 1, ball.radius * 0.9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trailing loose yarn tail
  ctx.strokeStyle = "#E11D48";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(ball.x - Math.cos(ball.angle) * ball.radius * 0.7, ball.y + ball.radius * 0.6);
  ctx.quadraticCurveTo(
    ball.x - 18,
    ball.y + ball.radius + Math.sin(t * 6) * 4,
    ball.x - 30,
    ball.y + ball.radius - 2
  );
  ctx.stroke();

  // Main rotating yarn sphere
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.angle);

  const grad = ctx.createRadialGradient(-5, -5, 2, 0, 0, ball.radius);
  grad.addColorStop(0, "#FB7185");
  grad.addColorStop(0.65, "#E11D48");
  grad.addColorStop(1, "#9F1239");

  ctx.fillStyle = grad;
  ctx.strokeStyle = "#881337";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Criss-crossing yarn strands
  ctx.strokeStyle = "rgba(255, 228, 230, 0.55)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.arc(0, 0, ball.radius * 0.78, -0.8, 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, ball.radius * 0.45, 1.2, 2.8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}


function drawFishTreat(ctx: CanvasRenderingContext2D, fish: NonNullable<CatState["fishTreat"]>, t: number) {
  const remain = Math.max(0.15, 1 - fish.eatingProgress);
  const wiggle = fish.isBeingEaten ? Math.sin(t * 24) * 2 : 0;

  ctx.save();
  ctx.translate(fish.x, fish.y - 10 + wiggle);
  ctx.scale(fish.facing * remain, remain);

  // Soft shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 9, 17, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail fin
  ctx.fillStyle = "#38BDF8";
  ctx.strokeStyle = "#0C4A6E";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(-22, -7);
  ctx.lineTo(-20, 0);
  ctx.lineTo(-22, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fish body
  const grad = ctx.createLinearGradient(0, -9, 0, 9);
  grad.addColorStop(0, "#38BDF8");
  grad.addColorStop(0.55, "#7DD3FC");
  grad.addColorStop(1, "#F8FAFC");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dorsal fin
  ctx.fillStyle = "#0284C7";
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.quadraticCurveTo(2, -13, 6, -7.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eye
  ctx.fillStyle = "#0F172A";
  ctx.beginPath();
  ctx.arc(8, -1.5, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(8.6, -2.1, 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}


function drawPomodoroBadge(ctx: CanvasRenderingContext2D, pomo: PomodoroState, lang: MenuLang, yOffset: number) {
  const mins = Math.floor(Math.max(0, pomo.remainingSec) / 60);
  const secs = Math.max(0, pomo.remainingSec) % 60;
  const clock = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const isBreak = pomo.phase === "break";
  const label = isBreak
    ? lang === "fa"
      ? `استراحت ${clock}`
      : `Break ${clock}`
    : `⏱ ${clock}`;

  ctx.save();
  ctx.font = "600 11px system-ui, -apple-system, sans-serif";
  const textW = ctx.measureText(label).width;
  const padX = 10;
  const boxW = textW + padX * 2;
  const boxH = 22;
  const bx = -boxW / 2;
  const by = yOffset - boxH;

  ctx.fillStyle = isBreak ? "rgba(16, 185, 129, 0.92)" : "rgba(24, 24, 27, 0.86)";
  ctx.strokeStyle = isBreak ? "rgba(167, 243, 208, 0.9)" : "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1.2;

  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 11);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, by + boxH / 2 + 0.5);
  ctx.restore();
}
