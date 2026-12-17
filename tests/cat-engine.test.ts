import { describe, expect, it } from "vitest";
import {
  createInitialCatState,
  hitTestCat,
  petCat,
  spawnFishTreat,
  spawnYarnBall,
  stepCat,
  triggerJumpToWindow,
} from "../src/cat-engine";
import type { WindowRect } from "../src/types";

describe("Davood cat physics & AI state machine", () => {
  it("falls asleep when mouse is idle and wakes up when mouse moves", () => {
    const cat = createInitialCatState(1280, 720);
    stepCat(cat, 0.03, 1280, 720, { x: 200, y: 200, idleMs: 21_000 }, [], true);
    expect(cat.mood).toBe("sleep");

    stepCat(cat, 0.03, 1280, 720, { x: 220, y: 200, idleMs: 100 }, [], true);
    expect(cat.mood).toBe("idle");
  });

  it("jumps onto a floating window top edge and falls cleanly if the window closes", () => {
    const cat = createInitialCatState(1280, 720);
    const win: WindowRect = { id: 42, left: 300, top: 260, right: 900, bottom: 650, width: 600, height: 390 };

    const jumped = triggerJumpToWindow(cat, [win], 1280);
    expect(jumped).toBe(true);
    expect(cat.mood).toBe("jump");

    // Simulate frames until landed on the window top edge
    for (let i = 0; i < 160; i++) {
      stepCat(cat, 0.016, 1280, 720, { x: 100, y: 100, idleMs: 500 }, [win], true);
      if (cat.perchedWindowId === 42) break;
    }
    expect(cat.perchedWindowId).toBe(42);
    expect(cat.y).toBe(260);

    // Close the window -> cat should fall safely down to desktop floor (720)
    stepCat(cat, 0.016, 1280, 720, { x: 100, y: 100, idleMs: 500 }, [], true);
    expect(cat.mood).toBe("fall");

    for (let i = 0; i < 120; i++) {
      stepCat(cat, 0.016, 1280, 720, { x: 100, y: 100, idleMs: 500 }, [], true);
      if (cat.y === 720) break;
    }
    expect(cat.y).toBe(720);
    expect(cat.mood).toBe("idle");
  });

  it("supports hit-testing and petting with heart particles", () => {
    const cat = createInitialCatState(1280, 720);
    expect(hitTestCat(cat, cat.x, cat.y - 25, 1)).toBe(true);
    expect(hitTestCat(cat, 10, 10, 1)).toBe(false);

    petCat(cat);
    expect(cat.mood).toBe("happy");
    expect(cat.particles.length).toBeGreaterThan(0);
  });

  it("never floats in mid-air if perchedWindowId is null above the floor", () => {
    const cat = createInitialCatState(1280, 720);
    cat.y = 180;
    cat.perchedWindowId = null;
    cat.mood = "idle";

    stepCat(cat, 0.016, 1280, 720, { x: 100, y: 100, idleMs: 500 }, [], true);
    expect(cat.mood).toBe("fall");
  });

  it("sprints when laser is far, crouches & pounces when still nearby, and leaps when high", () => {
    const cat = createInitialCatState(1280, 720);
    cat.x = 700;
    cat.y = 720;

    // Laser far to the left (> 180px) -> cat sprints left
    stepCat(cat, 0.03, 1280, 720, { x: 350, y: 710, idleMs: 0 }, [], true, true);
    expect(cat.mood).toBe("walk");
    expect(cat.isSprinting).toBe(true);
    expect(cat.x).toBeLessThan(700);

    // Laser sits still nearby (110px away) -> crouches, charges pounce, then leaps onto it!
    const stillCursor = { x: cat.x + 110, y: 705, idleMs: 0 };
    let sawCrouch = false;
    let pounced = false;
    for (let i = 0; i < 50; i++) {
      stepCat(cat, 0.03, 1280, 720, stillCursor, [], true, true);
      if (cat.pounceCharge > 0) sawCrouch = true;
      if (cat.mood === "jump") {
        pounced = true;
        break;
      }
    }
    expect(sawCrouch).toBe(true);
    expect(pounced).toBe(true);
    expect(cat.vy).toBeLessThan(0);
  });

  it("chases and swats the bouncing yarn ball", () => {
    const cat = createInitialCatState(1280, 720);
    cat.x = 500;
    cat.y = 720;
    spawnYarnBall(cat, 1280, 720, 520);
    expect(cat.yarnBall).not.toBeNull();

    // Place yarn ball right in front of cat on floor -> cat swats it upward
    cat.yarnBall!.x = 520;
    cat.yarnBall!.y = 703;
    cat.yarnBall!.vy = 0;
    stepCat(cat, 0.016, 1280, 720, { x: 100, y: 100, idleMs: 500 }, [], true, false);
    expect(cat.yarnBall!.vy).toBeLessThan(-100);
  });

  it("runs to the fish treat, eats it, and becomes happy", () => {
    const cat = createInitialCatState(1280, 720);
    cat.x = 500;
    cat.y = 720;
    spawnFishTreat(cat, 1280, 720, 560);
    expect(cat.fishTreat).not.toBeNull();
    cat.fishTreat!.y = 720;

    for (let i = 0; i < 160; i++) {
      stepCat(cat, 0.02, 1280, 720, { x: 100, y: 100, idleMs: 500 }, [], true, false);
      if (!cat.fishTreat) break;
    }
    expect(cat.fishTreat).toBeNull();
    expect(cat.mood).toBe("happy");
  });
});
