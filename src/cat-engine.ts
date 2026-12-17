import type { CursorState, WindowRect } from "./types";

export type CatMood = "idle" | "walk" | "jump" | "fall" | "sleepy" | "sleep" | "happy" | "drag";

export interface Particle {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: "heart" | "zzz";
  text: string;
}

export interface YarnBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  swatCooldown: number;
  ttl: number; // seconds remaining before fading out if left alone
}

export interface FishTreat {
  x: number;
  y: number;
  vy: number;
  eatingProgress: number; // 0 -> 1 while Davood eats it
  isBeingEaten: boolean;
  facing: 1 | -1;
}

export interface CatState {
  x: number; // Bottom-center X (CSS px)
  y: number; // Bottom-center Y (paws resting line)
  vx: number;
  vy: number;
  facing: 1 | -1;
  mood: CatMood;
  moodTimer: number;
  walkTargetX: number | null;
  perchedWindowId: number | null;
  perchOffsetX: number; // Offset from perched window's left edge
  jumpTargetWinId: number | null;
  jumpTargetX: number | null;
  jumpTargetY: number | null;
  blinkTimer: number;
  isBlinking: boolean;
  animTime: number;
  nextDecisionIn: number;
  zzzCooldown: number;
  laserJumpCooldown: number;
  laserStillTime: number;
  lastLaserX: number;
  lastLaserY: number;
  pounceCharge: number; // 0 = not crouching, 0..1 = crouching & wiggling before pounce
  isChasing: boolean;
  isSprinting: boolean;
  yarnBall: YarnBall | null;
  fishTreat: FishTreat | null;
  particles: Particle[];
}

export const CAT_BASE_WIDTH = 88;
export const CAT_BASE_HEIGHT = 98;
const GRAVITY = 1280; // px/s^2
const WALK_SPEED = 78; // px/s
const CHASE_SPEED = 185; // px/s (trot when medium-close)
const SPRINT_SPEED = 295; // px/s (fast sprint when far from laser)
const SLEEPY_IDLE_MS = 12_000;
const SLEEP_IDLE_MS = 20_000;

export function createInitialCatState(screenW: number, screenH: number): CatState {
  return {
    x: Math.max(90, screenW - 110),
    y: screenH,
    vx: 0,
    vy: 0,
    facing: -1,
    mood: "idle",
    moodTimer: 0,
    walkTargetX: null,
    perchedWindowId: null,
    perchOffsetX: 0,
    jumpTargetWinId: null,
    jumpTargetX: null,
    jumpTargetY: null,
    blinkTimer: 2.5,
    isBlinking: false,
    animTime: 0,
    nextDecisionIn: 3.5,
    zzzCooldown: 0,
    laserJumpCooldown: 0,
    laserStillTime: 0,
    lastLaserX: 0,
    lastLaserY: 0,
    pounceCharge: 0,
    isChasing: false,
    isSprinting: false,
    yarnBall: null,
    fishTreat: null,
    particles: [],
  };
}

export function spawnFishTreat(cat: CatState, screenW: number, screenH: number, startX?: number): void {
  const x = startX !== undefined
    ? Math.max(50, Math.min(screenW - 50, startX))
    : Math.max(70, Math.min(screenW - 70, cat.x + (cat.x > screenW * 0.5 ? -180 : 180)));
  cat.fishTreat = {
    x,
    y: Math.max(60, Math.min(screenH - 180, 140)),
    vy: 0,
    eatingProgress: 0,
    isBeingEaten: false,
    facing: Math.random() > 0.5 ? 1 : -1,
  };
  wakeCat(cat);
}

function stepFishTreat(
  fish: FishTreat,
  dt: number,
  screenH: number,
  windows: WindowRect[],
  perchOnWindows: boolean
): void {
  const prevY = fish.y;
  fish.vy += 900 * dt;
  fish.y += fish.vy * dt;

  if (perchOnWindows && fish.vy >= 0) {
    const hitWin = windows.find(
      (w) => fish.x >= w.left + 24 && fish.x <= w.right - 24 && prevY <= w.top + 10 && fish.y >= w.top
    );
    if (hitWin) {
      fish.y = hitWin.top;
      fish.vy = 0;
      return;
    }
  }

  if (fish.y >= screenH) {
    fish.y = screenH;
    fish.vy = 0;
  }
}

export function spawnYarnBall(cat: CatState, screenW: number, screenH: number, startX?: number): void {
  const x = startX !== undefined
    ? Math.max(40, Math.min(screenW - 40, startX))
    : Math.max(80, Math.min(screenW - 80, cat.x + (cat.x > screenW * 0.5 ? -220 : 220)));
  const dir = x < cat.x ? -1 : 1;
  cat.yarnBall = {
    x,
    y: Math.max(60, Math.min(screenH - 220, 120)),
    vx: dir * (110 + Math.random() * 90),
    vy: -60,
    radius: 17,
    angle: 0,
    swatCooldown: 0,
    ttl: 45,
  };
  wakeCat(cat);
}

function stepYarnBall(
  ball: YarnBall,
  dt: number,
  screenW: number,
  screenH: number,
  windows: WindowRect[],
  perchOnWindows: boolean
): boolean {
  ball.ttl -= dt;
  if (ball.ttl <= 0) return false;
  if (ball.swatCooldown > 0) ball.swatCooldown = Math.max(0, ball.swatCooldown - dt);

  const prevY = ball.y;
  ball.vy += 980 * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Wall bounces
  if (ball.x - ball.radius < 12) {
    ball.x = 12 + ball.radius;
    ball.vx = Math.abs(ball.vx) * 0.72;
  } else if (ball.x + ball.radius > screenW - 12) {
    ball.x = screenW - 12 - ball.radius;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }

  let grounded = false;

  // Bounce off floating window top edges
  if (perchOnWindows && ball.vy >= 0) {
    const hitWin = windows.find(
      (w) =>
        ball.x >= w.left + 8 &&
        ball.x <= w.right - 8 &&
        prevY + ball.radius <= w.top + 12 &&
        ball.y + ball.radius >= w.top
    );
    if (hitWin) {
      ball.y = hitWin.top - ball.radius;
      if (Math.abs(ball.vy) > 110) {
        ball.vy = -ball.vy * 0.58;
      } else {
        ball.vy = 0;
        grounded = true;
      }
    }
  }

  // Floor bounce (top of taskbar)
  if (ball.y + ball.radius >= screenH) {
    ball.y = screenH - ball.radius;
    if (Math.abs(ball.vy) > 110) {
      ball.vy = -ball.vy * 0.62;
    } else {
      ball.vy = 0;
      grounded = true;
    }
  }

  // Rolling friction & angular spin
  const friction = grounded ? Math.pow(0.28, dt) : Math.pow(0.88, dt);
  ball.vx *= friction;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  ball.angle += (ball.vx * dt) / ball.radius;
  return true;
}

export function hitTestCat(cat: CatState, px: number, py: number, scale: number): boolean {
  const halfW = (CAT_BASE_WIDTH * scale) * 0.58;
  const h = CAT_BASE_HEIGHT * scale * 1.05;
  return px >= cat.x - halfW && px <= cat.x + halfW && py >= cat.y - h && py <= cat.y + 8;
}

export function spawnParticles(cat: CatState, kind: "heart" | "zzz", count = 1) {
  for (let i = 0; i < count; i++) {
    cat.particles.push({
      x: cat.x + (Math.random() - 0.5) * 26,
      y: cat.y - 52 - Math.random() * 10,
      vy: kind === "heart" ? -42 - Math.random() * 18 : -22,
      life: 0,
      maxLife: kind === "heart" ? 1.2 : 2.0,
      kind,
      text: kind === "heart" ? "♥" : i % 2 === 0 ? "Z" : "z",
    });
  }
}

export function petCat(cat: CatState) {
  if (cat.mood === "drag") return;
  cat.mood = "happy";
  cat.moodTimer = 2.2;
  cat.vx = 0;
  cat.walkTargetX = null;
  spawnParticles(cat, "heart", 3);
}

export function wakeCat(cat: CatState) {
  if (cat.mood === "sleep" || cat.mood === "sleepy") {
    cat.mood = "idle";
    cat.moodTimer = 0;
    cat.nextDecisionIn = 2.0;
  }
}

export function triggerJumpToWindow(
  cat: CatState,
  windows: WindowRect[],
  screenW: number
): boolean {
  const candidates = windows.filter(
    (w) => w.id !== cat.perchedWindowId && w.width >= 180 && w.top >= 72
  );
  if (candidates.length === 0) return false;

  // Prefer nearest window horizontally
  candidates.sort((a, b) => {
    const da = Math.abs((a.left + a.right) / 2 - cat.x);
    const db = Math.abs((b.left + b.right) / 2 - cat.x);
    return da - db;
  });

  const target = candidates[0];
  const margin = 48;
  const minX = Math.max(40, target.left + margin);
  const maxX = Math.min(screenW - 40, target.right - margin);
  if (maxX <= minX) return false;

  const landX = minX + Math.random() * (maxX - minX);
  const landY = target.top;

  // Compute parabolic launch velocity to reach (landX, landY) gracefully
  const dx = landX - cat.x;
  const dy = landY - cat.y;
  const apexY = Math.min(cat.y, landY) - Math.min(160, Math.max(75, Math.abs(dy) * 0.35 + 65));
  const rise = Math.max(25, cat.y - apexY);
  const fall = Math.max(10, landY - apexY);

  const vy = -Math.sqrt(2 * GRAVITY * rise);
  const tUp = Math.abs(vy) / GRAVITY;
  const tDown = Math.sqrt((2 * fall) / GRAVITY);
  const totalT = Math.max(0.35, tUp + tDown);
  const vx = Math.max(-520, Math.min(520, dx / totalT));

  cat.mood = "jump";
  cat.vx = vx;
  cat.vy = vy;
  cat.facing = dx >= 0 ? 1 : -1;
  cat.perchedWindowId = null;
  cat.walkTargetX = null;
  cat.jumpTargetWinId = target.id;
  cat.jumpTargetX = landX;
  cat.jumpTargetY = landY;
  return true;
}

export function stepCat(
  cat: CatState,
  dt: number,
  screenW: number,
  screenH: number,
  cursor: CursorState,
  windows: WindowRect[],
  perchOnWindows: boolean,
  laserMode = false
): void {
  const clampedDt = Math.min(dt, 0.05);
  cat.animTime += clampedDt;
  if (cat.laserJumpCooldown > 0) cat.laserJumpCooldown = Math.max(0, cat.laserJumpCooldown - clampedDt);
  cat.isChasing = false;
  cat.isSprinting = false;
  if (!laserMode) {
    cat.pounceCharge = 0;
    cat.laserStillTime = 0;
  }

  // Update yarn ball physics if active
  if (cat.yarnBall) {
    const alive = stepYarnBall(cat.yarnBall, clampedDt, screenW, screenH, windows, perchOnWindows);
    if (!alive) cat.yarnBall = null;
  }

  // Update fish treat gravity if active
  if (cat.fishTreat) {
    stepFishTreat(cat.fishTreat, clampedDt, screenH, windows, perchOnWindows);
  }

  // Update floating particles
  for (let i = cat.particles.length - 1; i >= 0; i--) {
    const p = cat.particles[i];
    p.life += clampedDt;
    p.y += p.vy * clampedDt;
    if (p.kind === "zzz") p.x += Math.sin(p.life * 3) * 8 * clampedDt;
    if (p.life >= p.maxLife) cat.particles.splice(i, 1);
  }

  // Natural blinking
  cat.blinkTimer -= clampedDt;
  if (cat.blinkTimer <= 0) {
    cat.isBlinking = !cat.isBlinking;
    cat.blinkTimer = cat.isBlinking ? 0.14 : 2.2 + Math.random() * 3.5;
  }

  // If user is currently dragging Davood, skip AI/physics
  if (cat.mood === "drag") {
    cat.perchedWindowId = null;
    return;
  }

  // Validate currently perched window (follow it if moved, fall if closed/disabled)
  let currentSurfaceLeft = 42;
  let currentSurfaceRight = Math.max(84, screenW - 42);

  if (cat.perchedWindowId !== null) {
    const perched = perchOnWindows ? windows.find((w) => w.id === cat.perchedWindowId) : undefined;
    if (!perched) {
      cat.perchedWindowId = null;
      cat.mood = "fall";
      cat.vy = 0;
      cat.vx = 0;
    } else {
      cat.y = perched.top;
      currentSurfaceLeft = Math.max(40, perched.left + 38);
      currentSurfaceRight = Math.min(screenW - 40, perched.right - 38);
      if (cat.mood !== "walk") {
        cat.x = Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, perched.left + cat.perchOffsetX));
      } else {
        cat.perchOffsetX = cat.x - perched.left;
      }
    }
  } else if (cat.mood !== "jump" && cat.mood !== "fall" && cat.y < screenH - 1) {
    // Gravity invariant: if not perched on any window and above the floor, always fall!
    cat.mood = "fall";
    cat.vy = 0;
    cat.vx = 0;
  }

  // Wake up if mouse moves while sleeping/sleepy
  if ((cat.mood === "sleep" || cat.mood === "sleepy") && cursor.idleMs < 600) {
    wakeCat(cat);
  }

  // Handle airborne states (jump / fall)
  if (cat.mood === "jump" || cat.mood === "fall") {
    const prevY = cat.y;
    cat.vy += GRAVITY * clampedDt;
    cat.x += cat.vx * clampedDt;
    cat.y += cat.vy * clampedDt;

    if (cat.x < 40) {
      cat.x = 40;
      cat.vx = Math.abs(cat.vx) * 0.4;
    } else if (cat.x > screenW - 40) {
      cat.x = screenW - 40;
      cat.vx = -Math.abs(cat.vx) * 0.4;
    }

    // Only land when descending (vy >= 0)
    if (cat.vy >= 0) {
      // Check landing on a floating window top edge
      if (perchOnWindows) {
        const landedWin = windows.find(
          (w) =>
            cat.x >= w.left + 28 &&
            cat.x <= w.right - 28 &&
            prevY <= w.top + 10 &&
            cat.y >= w.top
        );
        if (landedWin) {
          cat.y = landedWin.top;
          cat.vx = 0;
          cat.vy = 0;
          cat.perchedWindowId = landedWin.id;
          cat.perchOffsetX = cat.x - landedWin.left;
          cat.jumpTargetWinId = null;
          cat.mood = "idle";
          cat.nextDecisionIn = 4 + Math.random() * 5;
          return;
        }
      }

      // Land on desktop floor (top of taskbar)
      if (cat.y >= screenH) {
        cat.y = screenH;
        cat.vx = 0;
        cat.vy = 0;
        cat.perchedWindowId = null;
        cat.jumpTargetWinId = null;
        cat.mood = "idle";
        cat.nextDecisionIn = 3 + Math.random() * 4;
      }
    }
    return;
  }

  // Happy (petting) state countdown
  if (cat.mood === "happy") {
    cat.moodTimer -= clampedDt;
    if (cat.moodTimer <= 0) {
      cat.mood = "idle";
      cat.nextDecisionIn = 3;
    }
    return;
  }

  // Priority 1: Laser Pointer Chase, Stalk/Crouch & Pounce Mode!
  if (laserMode) {
    wakeCat(cat);
    const targetX = Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, cursor.x));
    const dx = targetX - cat.x;
    const absDx = Math.abs(dx);
    const dy = cursor.y - (cat.y - 36);
    cat.facing = cursor.x >= cat.x ? 1 : -1;

    // Track whether the laser dot is holding still
    const laserMoved = Math.hypot(cursor.x - cat.lastLaserX, cursor.y - cat.lastLaserY);
    if (laserMoved > 14) {
      cat.laserStillTime = 0;
      cat.pounceCharge = 0;
      cat.lastLaserX = cursor.x;
      cat.lastLaserY = cursor.y;
    } else {
      cat.laserStillTime += clampedDt;
    }

    // If perched on a window and laser is way below, hop down to chase!
    if (cat.perchedWindowId !== null && cursor.y > cat.y + 80) {
      cat.perchedWindowId = null;
      cat.pounceCharge = 0;
      cat.mood = "jump";
      cat.vy = -180;
      cat.vx = cat.facing * 150;
      cat.isChasing = true;
      return;
    }

    // If laser is held high above the cat and within reach, leap upward at it!
    if (dy < -75 && Math.abs(cursor.x - cat.x) < 190 && cat.laserJumpCooldown <= 0) {
      cat.pounceCharge = 0;
      cat.mood = "jump";
      cat.perchedWindowId = null;
      cat.vy = -Math.min(640, Math.max(380, Math.sqrt(2 * GRAVITY * Math.min(220, Math.abs(dy) + 40))));
      cat.vx = Math.max(-320, Math.min(320, (cursor.x - cat.x) * 1.4));
      cat.laserJumpCooldown = 1.1;
      cat.isChasing = true;
      return;
    }

    // Predator Crouch & Pounce: when laser sits still nearby (40..190px), crouch + wiggle, then POUNCE!
    if (absDx >= 40 && absDx <= 190 && Math.abs(dy) <= 85 && cat.laserStillTime >= 0.35 && cat.laserJumpCooldown <= 0) {
      cat.mood = "idle";
      cat.pounceCharge += clampedDt / 0.52;
      if (cat.pounceCharge >= 1) {
        // Explosive low-arc pounce directly onto the laser dot!
        const pounceVy = -340;
        const flightTime = (2 * Math.abs(pounceVy)) / GRAVITY;
        cat.mood = "jump";
        cat.perchedWindowId = null;
        cat.vy = pounceVy;
        cat.vx = Math.max(-440, Math.min(440, dx / Math.max(0.28, flightTime)));
        cat.pounceCharge = 0;
        cat.laserStillTime = 0;
        cat.laserJumpCooldown = 1.25;
        cat.isChasing = true;
        spawnParticles(cat, "heart", 1);
      }
      return;
    }

    cat.pounceCharge = 0;

    // Far away (> 180px): full-speed playful sprint! Medium distance: lively trot
    if (absDx > 16) {
      cat.mood = "walk";
      cat.isChasing = true;
      const sprinting = absDx > 180;
      cat.isSprinting = sprinting;
      const speed = sprinting ? SPRINT_SPEED : CHASE_SPEED;
      const dir: 1 | -1 = dx > 0 ? 1 : -1;
      cat.facing = dir;
      cat.x += dir * speed * clampedDt;
      cat.x = Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, cat.x));
      if (cat.perchedWindowId !== null) {
        const w = windows.find((win) => win.id === cat.perchedWindowId);
        if (w) cat.perchOffsetX = cat.x - w.left;
      }
    } else {
      cat.mood = "idle";
    }
    return;
  }

  // Priority 1.5: Eat Fish Treat!
  if (cat.fishTreat) {
    wakeCat(cat);
    const fish = cat.fishTreat;
    const dx = fish.x - cat.x;
    const dy = fish.y - cat.y;

    // If cat is perched on a window and fish fell below, hop down to eat it!
    if (cat.perchedWindowId !== null && dy > 35) {
      cat.perchedWindowId = null;
      cat.mood = "jump";
      cat.vy = -150;
      cat.vx = (dx >= 0 ? 1 : -1) * 120;
      return;
    }

    // Reached the fish -> munch happily!
    if (Math.abs(dx) < 38 && Math.abs(dy) < 42) {
      cat.facing = dx >= 0 ? 1 : -1;
      cat.mood = "idle";
      fish.isBeingEaten = true;
      const prevStep = Math.floor(fish.eatingProgress * 4);
      fish.eatingProgress += clampedDt / 1.5;
      const nextStep = Math.floor(fish.eatingProgress * 4);
      if (nextStep > prevStep) {
        spawnParticles(cat, "heart", 1);
      }
      if (fish.eatingProgress >= 1) {
        cat.fishTreat = null;
        petCat(cat);
      }
      return;
    }

    // Run excitedly toward the fish!
    const targetX = Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, fish.x));
    const runDx = targetX - cat.x;
    if (Math.abs(runDx) > 12) {
      cat.mood = "walk";
      cat.isChasing = true;
      const dir: 1 | -1 = runDx > 0 ? 1 : -1;
      cat.facing = dir;
      cat.x += dir * CHASE_SPEED * clampedDt;
      cat.x = Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, cat.x));
      if (cat.perchedWindowId !== null) {
        const w = windows.find((win) => win.id === cat.perchedWindowId);
        if (w) cat.perchOffsetX = cat.x - w.left;
      }
    } else {
      cat.mood = "idle";
    }
    return;
  }

  // Priority 2: Yarn Ball Chase & Swat!
  if (cat.yarnBall) {
    wakeCat(cat);
    const ball = cat.yarnBall;
    const dx = ball.x - cat.x;
    const dy = ball.y - (cat.y - ball.radius);

    // Close enough to swat the yarn ball with paw!
    if (Math.abs(dx) < 42 && Math.abs(dy) < 55 && ball.swatCooldown <= 0) {
      const kickDir: 1 | -1 = dx >= 0 ? 1 : -1;
      cat.facing = kickDir;
      ball.vx = kickDir * (260 + Math.random() * 140);
      ball.vy = -(220 + Math.random() * 140);
      ball.swatCooldown = 0.55;
      ball.ttl = 45;
      spawnParticles(cat, "heart", 1);
      cat.mood = "idle";
      return;
    }

    // If cat is on a window and ball fell below, hop down to chase it
    if (cat.perchedWindowId !== null && ball.y > cat.y + 45) {
      cat.perchedWindowId = null;
      cat.mood = "jump";
      cat.vy = -160;
      cat.vx = (dx >= 0 ? 1 : -1) * 140;
      cat.isChasing = true;
      return;
    }

    // Run toward the ball!
    const targetX = Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, ball.x));
    const runDx = targetX - cat.x;
    if (Math.abs(runDx) > 18) {
      cat.mood = "walk";
      cat.isChasing = true;
      const dir: 1 | -1 = runDx > 0 ? 1 : -1;
      cat.facing = dir;
      cat.x += dir * CHASE_SPEED * clampedDt;
      cat.x = Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, cat.x));
      if (cat.perchedWindowId !== null) {
        const w = windows.find((win) => win.id === cat.perchedWindowId);
        if (w) cat.perchOffsetX = cat.x - w.left;
      }
    } else {
      cat.mood = "idle";
    }
    return;
  }

  // Idle mouse -> sleepy -> sleep transitions
  if (cursor.idleMs >= SLEEP_IDLE_MS && cat.mood !== "sleep") {
    cat.mood = "sleep";
    cat.vx = 0;
    cat.walkTargetX = null;
    cat.zzzCooldown = 0.6;
  } else if (cursor.idleMs >= SLEEPY_IDLE_MS && cat.mood === "idle") {
    cat.mood = "sleepy";
    cat.vx = 0;
  }

  if (cat.mood === "sleep") {
    cat.zzzCooldown -= clampedDt;
    if (cat.zzzCooldown <= 0) {
      spawnParticles(cat, "zzz", 1);
      cat.zzzCooldown = 1.45;
    }
    return;
  }

  if (cat.mood === "sleepy") {
    return;
  }

  // Walking state
  if (cat.mood === "walk" && cat.walkTargetX !== null) {
    const dx = cat.walkTargetX - cat.x;
    if (Math.abs(dx) < 6) {
      cat.x = cat.walkTargetX;
      cat.vx = 0;
      cat.walkTargetX = null;
      cat.mood = "idle";
      cat.nextDecisionIn = 3.5 + Math.random() * 5;
    } else {
      const dir: 1 | -1 = dx > 0 ? 1 : -1;
      cat.facing = dir;
      cat.x += dir * WALK_SPEED * clampedDt;
      if (cat.x < currentSurfaceLeft) {
        cat.x = currentSurfaceLeft;
        cat.walkTargetX = null;
        cat.mood = "idle";
      } else if (cat.x > currentSurfaceRight) {
        cat.x = currentSurfaceRight;
        cat.walkTargetX = null;
        cat.mood = "idle";
      }
      if (cat.perchedWindowId !== null) {
        const w = windows.find((win) => win.id === cat.perchedWindowId);
        if (w) cat.perchOffsetX = cat.x - w.left;
      }
    }
    return;
  }

  // Idle AI decisions
  cat.nextDecisionIn -= clampedDt;
  if (cat.nextDecisionIn <= 0) {
    const roll = Math.random();
    // 35% chance to jump onto a floating window (if available and enabled)
    if (perchOnWindows && windows.length > 0 && roll < 0.35) {
      if (triggerJumpToWindow(cat, windows, screenW)) {
        return;
      }
    }
    // 20% chance to hop down from a window back to the taskbar
    if (cat.perchedWindowId !== null && roll > 0.8) {
      cat.perchedWindowId = null;
      cat.mood = "jump";
      cat.vy = -260;
      cat.vx = cat.facing * 90;
      return;
    }
    // Otherwise stroll along current surface (or toward cursor horizontally if nearby)
    const span = currentSurfaceRight - currentSurfaceLeft;
    if (span > 60) {
      const cursorClose = Math.abs(cursor.y - cat.y) < 180 && cursor.idleMs < 3000;
      const target = cursorClose
        ? Math.max(currentSurfaceLeft, Math.min(currentSurfaceRight, cursor.x - cat.facing * 40))
        : currentSurfaceLeft + Math.random() * span;
      if (Math.abs(target - cat.x) > 30) {
        cat.walkTargetX = target;
        cat.mood = "walk";
        return;
      }
    }
    cat.nextDecisionIn = 3 + Math.random() * 4;
  }
}
