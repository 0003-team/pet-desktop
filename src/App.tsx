import { useEffect, useRef } from "react";
import {
  createInitialCatState,
  hitTestCat,
  petCat,
  spawnFishTreat,
  spawnYarnBall,
  stepCat,
  triggerJumpToWindow,
  wakeCat,
  type CatState,
} from "./cat-engine";
import { renderCat } from "./cat-renderer";
import { playAlarmMeows, playMeow, playPurr } from "./cat-sound";
import type { CursorState, PetSettings, PomodoroState, WindowRect } from "./types";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const catRef = useRef<CatState | null>(null);
  const settingsRef = useRef<PetSettings>({
    skin: "davood3d",
    scale: 1,
    perchOnWindows: true,
    laserMode: false,
    soundEnabled: true,
    autoHideFullscreen: true,
    startWithWindows: false,
    lang: "en",
  });
  const pomodoroRef = useRef<PomodoroState>({ active: false, phase: "focus", remainingSec: 0 });
  const cursorRef = useRef<CursorState>({ x: 0, y: 0, idleMs: 0 });
  const windowsRef = useRef<WindowRect[]>([]);
  const ignoringMouseRef = useRef<boolean>(true);
  const pointerDownRef = useRef<boolean>(false);
  const draggingRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; prevWinId: number | null }>({
    x: 0,
    y: 0,
    prevWinId: null,
  });

  useEffect(() => {
    const bridge = window.davood;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!catRef.current) {
        catRef.current = createInitialCatState(window.innerWidth, window.innerHeight);
      } else if (catRef.current.perchedWindowId === null && catRef.current.mood !== "jump" && catRef.current.mood !== "fall") {
        catRef.current.y = window.innerHeight;
      }
    };

    resize();
    window.addEventListener("resize", resize);

    const setIgnore = (ignore: boolean) => {
      if (ignoringMouseRef.current !== ignore) {
        ignoringMouseRef.current = ignore;
        bridge?.setIgnoreMouseEvents(ignore);
      }
    };

    const offCursor = bridge?.onCursorUpdate((pos) => {
      cursorRef.current = pos;
      const cat = catRef.current;
      if (!cat) return;

      if (pointerDownRef.current) {
        const dist = Math.hypot(pos.x - dragStartRef.current.x, pos.y - dragStartRef.current.y);
        if (!draggingRef.current && dist > 12) {
          draggingRef.current = true;
          cat.mood = "drag";
          cat.vx = 0;
          cat.vy = 0;
          cat.perchedWindowId = null;
        }
        if (draggingRef.current) {
          cat.x = Math.max(40, Math.min(window.innerWidth - 40, pos.x));
          cat.y = Math.max(60, Math.min(window.innerHeight, pos.y + 42));
        }
        setIgnore(false);
        return;
      }

      const overCat = hitTestCat(cat, pos.x, pos.y, settingsRef.current.scale);
      setIgnore(!overCat);
    });

    const offWindows = bridge?.onWindowsUpdate((rects) => {
      windowsRef.current = rects;
    });

    const offSettings = bridge?.onSettingsUpdate((next) => {
      settingsRef.current = next;
    });

    const offPomodoro = bridge?.onPomodoroUpdate((next) => {
      pomodoroRef.current = next;
    });

    const offCmd = bridge?.onCommand((cmd) => {
      const cat = catRef.current;
      if (!cat) return;
      if (cmd === "wake") {
        wakeCat(cat);
        cat.perchedWindowId = null;
        cat.x = Math.round(window.innerWidth * 0.5);
        cat.y = Math.max(80, window.innerHeight - 160);
        cat.mood = "fall";
        cat.vx = 0;
        cat.vy = 0;
        petCat(cat);
        if (settingsRef.current.soundEnabled) playMeow();
      } else if (cmd === "nap") {
        cat.mood = "sleep";
        cat.vx = 0;
        cat.walkTargetX = null;
      } else if (cmd === "jump") {
        wakeCat(cat);
        triggerJumpToWindow(cat, windowsRef.current, window.innerWidth);
      } else if (cmd === "throw-yarn") {
        spawnYarnBall(cat, window.innerWidth, window.innerHeight, cursorRef.current.x || undefined);
      } else if (cmd === "feed-fish") {
        spawnFishTreat(cat, window.innerWidth, window.innerHeight, cursorRef.current.x || undefined);
        if (settingsRef.current.soundEnabled) playMeow();
      } else if (cmd === "clear-toys") {
        cat.yarnBall = null;
        cat.fishTreat = null;
      } else if (cmd === "break-ready") {
        wakeCat(cat);
        cat.perchedWindowId = null;
        cat.mood = "jump";
        cat.vy = -310;
        cat.vx = 0;
        petCat(cat);
        if (settingsRef.current.soundEnabled) playAlarmMeows();
      }
    });

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const cat = catRef.current;
      if (cat) {
        stepCat(
          cat,
          dt,
          window.innerWidth,
          window.innerHeight,
          cursorRef.current,
          windowsRef.current,
          settingsRef.current.perchOnWindows,
          settingsRef.current.laserMode
        );
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        renderCat(
          ctx,
          cat,
          settingsRef.current.skin,
          settingsRef.current.scale,
          cursorRef.current,
          settingsRef.current.laserMode,
          pomodoroRef.current,
          settingsRef.current.lang
        );
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    const onMouseDown = (e: MouseEvent) => {
      const cat = catRef.current;
      if (!cat) return;
      if (e.button === 2) {
        bridge?.openContextMenu();
        return;
      }
      if (e.button === 0 && hitTestCat(cat, e.clientX, e.clientY, settingsRef.current.scale)) {
        pointerDownRef.current = true;
        draggingRef.current = false;
        dragStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          prevWinId: cat.perchedWindowId,
        };
        setIgnore(false);
      }
    };

    const onMouseUp = () => {
      const cat = catRef.current;
      if (!cat || !pointerDownRef.current) return;
      const wasDragging = draggingRef.current;
      pointerDownRef.current = false;
      draggingRef.current = false;
      if (!wasDragging) {
        // Clean click/tap = pet the cat! Never flashes into drag pose
        cat.perchedWindowId = dragStartRef.current.prevWinId;
        petCat(cat);
        if (settingsRef.current.soundEnabled) playPurr();
      } else {
        // Released after dragging = fall onto whichever window or taskbar is below
        cat.mood = "fall";
        cat.vx = 0;
        cat.vy = 0;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      bridge?.openContextMenu();
    };

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("contextmenu", onContextMenu);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("contextmenu", onContextMenu);
      offCursor?.();
      offWindows?.();
      offSettings?.();
      offPomodoro?.();
      offCmd?.();
    };
  }, []);

  return <canvas ref={canvasRef} className="block w-screen h-screen select-none" />;
}
