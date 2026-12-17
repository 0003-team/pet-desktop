import fs from "node:fs";
import path from "node:path";
import { app, BrowserWindow, globalShortcut, ipcMain, Menu, nativeImage, Notification, screen, shell, Tray } from "electron";
import { startWindowTracker } from "./lib/window-tracker";

type CatSkin = "davood3d" | "orange" | "tuxedo" | "white" | "mint0003";
type MenuLang = "en" | "fa";

interface PetSettings {
  skin: CatSkin;
  scale: number;
  perchOnWindows: boolean;
  laserMode: boolean;
  soundEnabled: boolean;
  autoHideFullscreen: boolean;
  startWithWindows: boolean;
  lang: MenuLang;
}

interface PomodoroState {
  active: boolean;
  phase: "focus" | "break";
  remainingSec: number;
}

let overlayWin: BrowserWindow | null = null;
let hubWin: BrowserWindow | null = null;
let isQuitting = false;
let tray: Tray | null = null;
let stopTracker: (() => void) | null = null;
let cursorTimer: NodeJS.Timeout | null = null;
let pomoTimer: NodeJS.Timeout | null = null;
let hiddenByFullscreen = false;

const settings: PetSettings = {
  skin: "davood3d",
  scale: 1,
  perchOnWindows: true,
  laserMode: false,
  soundEnabled: true,
  autoHideFullscreen: true,
  startWithWindows: false,
  lang: "en",
};

const pomodoro: PomodoroState = {
  active: false,
  phase: "focus",
  remainingSec: 0,
};

const MENU_TEXT = {
  en: {
    title: "Davood Desktop Cat",
    openHub: "Open Control Hub...",
    wake: "Wake Up / Call Here",
    jump: "Jump to a Window",
    nap: "Take a Nap",
    playHeader: "Play & Treats",
    laser: "Laser Pointer Mode",
    yarn: "Throw Yarn Ball",
    fish: "Feed Davood (Fish)",
    clearToys: "Clear Toys",
    pomoHeader: "Focus Timer (Pomodoro)",
    pomo25: "Start 25m Focus",
    pomo15: "Start 15m Quick Focus",
    pomo5: "Start 5m Break",
    pomoStop: "Stop Timer",
    perch: "Perch on App Windows",
    sound: "Meow & Purr Sounds",
    autoHide: "Auto-Hide in Fullscreen",
    startup: "Start with Windows",
    style: "Cat Style",
    size: "Size",
    lang: "Language / زبان",
    quit: "Quit Davood",
    breakNotifyTitle: "Davood — Break Time!",
    breakNotifyBody: "Great focus session! Take a 5-minute break.",
    focusDoneTitle: "Davood — Break Finished!",
    focusDoneBody: "Ready for the next round?",
  },
  fa: {
    title: "گربه دسکتاپ داوود",
    openHub: "باز کردن پنل تنظیمات...",
    wake: "بیدار کردن / صدا زدن",
    jump: "پرش روی پنجره باز",
    nap: "خوابیدن (چرت زدن)",
    playHeader: "بازی و خوراکی",
    laser: "حالت لیزر قرمز",
    yarn: "پرتاب توپ کاموا",
    fish: "غذا دادن (ماهی)",
    clearToys: "جمع کردن اسباب‌بازی‌ها",
    pomoHeader: "تایمر تمرکز (پومودورو)",
    pomo25: "شروع ۲۵ دقیقه تمرکز",
    pomo15: "شروع ۱۵ دقیقه تمرکز",
    pomo5: "شروع ۵ دقیقه استراحت",
    pomoStop: "توقف تایمر",
    perch: "پریدن روی پنجره‌های باز",
    sound: "صدای ملایم میو و خُرخُر",
    autoHide: "مخفی شدن در فیلم/بازی تمام‌صفحه",
    startup: "اجرای خودکار با ویندوز",
    style: "ظاهر گربه",
    size: "اندازه",
    lang: "زبان / Language",
    quit: "خروج از داوود",
    breakNotifyTitle: "داوود — وقت استراحته!",
    breakNotifyBody: "تمرکز عالی بود! ۵ دقیقه استراحت کن.",
    focusDoneTitle: "داوود — استراحت تموم شد!",
    focusDoneBody: "آماده دور بعدی تمرکز هستی؟",
  },
} as const;

function settingsFilePath(): string {
  return path.join(app.getPath("userData"), "davood-settings.json");
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(settingsFilePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<PetSettings>;
    if (parsed.skin) settings.skin = parsed.skin;
    if (typeof parsed.scale === "number") settings.scale = parsed.scale;
    if (typeof parsed.perchOnWindows === "boolean") settings.perchOnWindows = parsed.perchOnWindows;
    if (typeof parsed.soundEnabled === "boolean") settings.soundEnabled = parsed.soundEnabled;
    if (typeof parsed.autoHideFullscreen === "boolean") settings.autoHideFullscreen = parsed.autoHideFullscreen;
    if (typeof parsed.startWithWindows === "boolean") settings.startWithWindows = parsed.startWithWindows;
    if (parsed.lang === "en" || parsed.lang === "fa") settings.lang = parsed.lang;
  } catch {
    // First launch — use defaults
  }
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFilePath()), { recursive: true });
    const toSave = { ...settings, laserMode: false };
    fs.writeFileSync(settingsFilePath(), JSON.stringify(toSave, null, 2), "utf8");
  } catch {
    // Non-fatal
  }
}

function applyStartupSetting() {
  try {
    if (process.platform === "win32" || process.platform === "darwin") {
      app.setLoginItemSettings({ openAtLogin: settings.startWithWindows });
    }
  } catch {
    // Ignore in unpackaged dev mode if OS denies
  }
}

function createTrayIcon() {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = b;
    buf[i + 1] = g;
    buf[i + 2] = r;
    buf[i + 3] = a;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - 16;
      const dy = y - 18;
      const inHead = (dx * dx) / 110 + (dy * dy) / 85 <= 1;
      const inLeftEar = y >= 5 && y <= 14 && x >= 6 && x <= 13 && (x - 6) * 1.1 + (y - 5) >= 4 && (13 - x) * 1.1 + (y - 5) >= 4;
      const inRightEar = y >= 5 && y <= 14 && x >= 19 && x <= 26 && (x - 19) * 1.1 + (y - 5) >= 4 && (26 - x) * 1.1 + (y - 5) >= 4;
      if (inHead || inLeftEar || inRightEar) setPx(x, y, 245, 158, 11, 255);
      if ((x - 12) ** 2 + (y - 17) ** 2 <= 4 || (x - 20) ** 2 + (y - 17) ** 2 <= 4) setPx(x, y, 24, 24, 27, 255);
      if (Math.abs(x - 16) <= 1 && y >= 20 && y <= 21) setPx(x, y, 251, 113, 133, 255);
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function syncLaserEscapeShortcut() {
  try {
    if (settings.laserMode) {
      if (!globalShortcut.isRegistered("Escape")) {
        globalShortcut.register("Escape", () => {
          if (settings.laserMode) {
            settings.laserMode = false;
            pushSettings();
          }
        });
      }
    } else if (globalShortcut.isRegistered("Escape")) {
      globalShortcut.unregister("Escape");
    }
  } catch {
    // Ignore shortcut registration failures
  }
}

function pushSettings() {
  saveSettings();
  syncLaserEscapeShortcut();
  overlayWin?.webContents.send("settings-update", settings);
  if (hubWin && !hubWin.isDestroyed()) {
    hubWin.webContents.send("settings-update", settings);
  }
  rebuildTrayMenu();
}

function pushPomodoro() {
  overlayWin?.webContents.send("pomodoro-update", pomodoro);
  if (hubWin && !hubWin.isDestroyed()) {
    hubWin.webContents.send("pomodoro-update", pomodoro);
  }
}

function openControlHub() {
  if (hubWin && !hubWin.isDestroyed()) {
    hubWin.show();
    hubWin.focus();
    return;
  }

  hubWin = new BrowserWindow({
    width: 860,
    height: 560,
    minWidth: 740,
    minHeight: 480,
    backgroundColor: "#09090B",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "../dist/icon.png"),
    title: "PetDesktop — Control Hub",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_URL) {
    hubWin.loadURL(`${process.env.VITE_DEV_URL}#hub`);
  } else {
    hubWin.loadFile(path.join(__dirname, "../dist/index.html"), { hash: "hub" });
  }

  // Closing the hub hides it to Tray while Davood stays alive on the desktop
  hubWin.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      hubWin?.hide();
    }
  });
}

function startPomodoro(minutes: number, phase: "focus" | "break") {
  if (pomoTimer) clearInterval(pomoTimer);
  pomodoro.active = true;
  pomodoro.phase = phase;
  pomodoro.remainingSec = minutes * 60;
  pushPomodoro();
  rebuildTrayMenu();

  if (phase === "focus") {
    overlayWin?.webContents.send("pet-command", "nap");
  }

  pomoTimer = setInterval(() => {
    if (!pomodoro.active) return;
    pomodoro.remainingSec -= 1;
    if (pomodoro.remainingSec <= 0) {
      const m = MENU_TEXT[settings.lang];
      if (pomodoro.phase === "focus") {
        pomodoro.phase = "break";
        pomodoro.remainingSec = 5 * 60;
        overlayWin?.webContents.send("pet-command", "break-ready");
        if (Notification.isSupported()) {
          new Notification({ title: m.breakNotifyTitle, body: m.breakNotifyBody }).show();
        }
      } else {
        stopPomodoro();
        overlayWin?.webContents.send("pet-command", "break-ready");
        if (Notification.isSupported()) {
          new Notification({ title: m.focusDoneTitle, body: m.focusDoneBody }).show();
        }
        return;
      }
    }
    pushPomodoro();
  }, 1000);
}

function stopPomodoro() {
  if (pomoTimer) {
    clearInterval(pomoTimer);
    pomoTimer = null;
  }
  pomodoro.active = false;
  pomodoro.remainingSec = 0;
  pushPomodoro();
  rebuildTrayMenu();
}

function buildContextMenu(): Menu {
  const m = MENU_TEXT[settings.lang];
  return Menu.buildFromTemplate([
    { label: m.title, enabled: false },
    { label: m.openHub, click: () => openControlHub() },
    { type: "separator" },
    { label: m.wake, click: () => overlayWin?.webContents.send("pet-command", "wake") },
    { label: m.jump, click: () => overlayWin?.webContents.send("pet-command", "jump") },
    { label: m.nap, click: () => overlayWin?.webContents.send("pet-command", "nap") },
    { type: "separator" },
    {
      label: m.playHeader,
      submenu: [
        {
          label: m.laser,
          accelerator: "CommandOrControl+Shift+L",
          type: "checkbox",
          checked: settings.laserMode,
          click: (item) => {
            settings.laserMode = item.checked;
            pushSettings();
          },
        },
        { label: m.yarn, click: () => overlayWin?.webContents.send("pet-command", "throw-yarn") },
        { label: m.fish, click: () => overlayWin?.webContents.send("pet-command", "feed-fish") },
        { type: "separator" },
        {
          label: m.clearToys,
          click: () => {
            settings.laserMode = false;
            pushSettings();
            overlayWin?.webContents.send("pet-command", "clear-toys");
          },
        },
      ],
    },
    {
      label: m.pomoHeader,
      submenu: [
        { label: m.pomo25, click: () => startPomodoro(25, "focus") },
        { label: m.pomo15, click: () => startPomodoro(15, "focus") },
        { label: m.pomo5, click: () => startPomodoro(5, "break") },
        { type: "separator" },
        { label: m.pomoStop, enabled: pomodoro.active, click: () => stopPomodoro() },
      ],
    },
    { type: "separator" },
    {
      label: m.perch,
      type: "checkbox",
      checked: settings.perchOnWindows,
      click: (item) => {
        settings.perchOnWindows = item.checked;
        pushSettings();
      },
    },
    {
      label: m.sound,
      type: "checkbox",
      checked: settings.soundEnabled,
      click: (item) => {
        settings.soundEnabled = item.checked;
        pushSettings();
      },
    },
    {
      label: m.autoHide,
      type: "checkbox",
      checked: settings.autoHideFullscreen,
      click: (item) => {
        settings.autoHideFullscreen = item.checked;
        if (!item.checked && hiddenByFullscreen) {
          hiddenByFullscreen = false;
          overlayWin?.showInactive();
        }
        pushSettings();
      },
    },
    {
      label: m.startup,
      type: "checkbox",
      checked: settings.startWithWindows,
      click: (item) => {
        settings.startWithWindows = item.checked;
        applyStartupSetting();
        pushSettings();
      },
    },
    { type: "separator" },
    {
      label: m.style,
      submenu: [
        {
          label: "Davood 3D (Pixar)",
          type: "radio",
          checked: settings.skin === "davood3d",
          click: () => {
            settings.skin = "davood3d";
            pushSettings();
          },
        },
        { type: "separator" },
        {
          label: "Orange Tabby (2D)",
          type: "radio",
          checked: settings.skin === "orange",
          click: () => {
            settings.skin = "orange";
            pushSettings();
          },
        },
        {
          label: "Tuxedo Black (2D)",
          type: "radio",
          checked: settings.skin === "tuxedo",
          click: () => {
            settings.skin = "tuxedo";
            pushSettings();
          },
        },
        {
          label: "Snow White (2D)",
          type: "radio",
          checked: settings.skin === "white",
          click: () => {
            settings.skin = "white";
            pushSettings();
          },
        },
        {
          label: "0003 Cyber Mint (2D)",
          type: "radio",
          checked: settings.skin === "mint0003",
          click: () => {
            settings.skin = "mint0003";
            pushSettings();
          },
        },
      ],
    },
    {
      label: m.size,
      submenu: [
        {
          label: "Small (80%)",
          type: "radio",
          checked: settings.scale === 0.8,
          click: () => {
            settings.scale = 0.8;
            pushSettings();
          },
        },
        {
          label: "Normal (100%)",
          type: "radio",
          checked: settings.scale === 1,
          click: () => {
            settings.scale = 1;
            pushSettings();
          },
        },
        {
          label: "Large (125%)",
          type: "radio",
          checked: settings.scale === 1.25,
          click: () => {
            settings.scale = 1.25;
            pushSettings();
          },
        },
      ],
    },
    {
      label: m.lang,
      submenu: [
        {
          label: "English",
          type: "radio",
          checked: settings.lang === "en",
          click: () => {
            settings.lang = "en";
            pushSettings();
          },
        },
        {
          label: "فارسی",
          type: "radio",
          checked: settings.lang === "fa",
          click: () => {
            settings.lang = "fa";
            pushSettings();
          },
        },
      ],
    },
    { type: "separator" },
    { label: m.quit, click: () => app.quit() },
  ]);
}

function rebuildTrayMenu() {
  if (tray) {
    tray.setContextMenu(buildContextMenu());
  }
}

function syncOverlayBounds() {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  const { workArea } = screen.getPrimaryDisplay();
  overlayWin.setBounds({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
  });
}

function createOverlayWindow() {
  const { workArea } = screen.getPrimaryDisplay();

  overlayWin = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    transparent: true,
    frame: false,
    thickFrame: false,
    autoHideMenuBar: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    focusable: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  overlayWin.setAlwaysOnTop(true, "screen-saver");
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  overlayWin.setIgnoreMouseEvents(true, { forward: true });

  if (process.env.VITE_DEV_URL) {
    overlayWin.loadURL(process.env.VITE_DEV_URL);
  } else {
    overlayWin.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  overlayWin.webContents.once("did-finish-load", () => {
    pushSettings();
    pushPomodoro();
  });

  let lastCursorX = -1;
  let lastCursorY = -1;
  let lastMoveTime = Date.now();

  cursorTimer = setInterval(() => {
    if (!overlayWin || overlayWin.isDestroyed() || hiddenByFullscreen) return;
    const pt = screen.getCursorScreenPoint();
    const { workArea: wa } = screen.getPrimaryDisplay();
    const x = pt.x - wa.x;
    const y = pt.y - wa.y;
    if (Math.hypot(x - lastCursorX, y - lastCursorY) > 3) {
      lastCursorX = x;
      lastCursorY = y;
      lastMoveTime = Date.now();
    }
    overlayWin.webContents.send("cursor-update", {
      x,
      y,
      idleMs: Date.now() - lastMoveTime,
    });
  }, 60);

  stopTracker = startWindowTracker(
    process.pid,
    () => {
      const d = screen.getPrimaryDisplay();
      return {
        scaleFactor: d.scaleFactor || 1,
        workAreaX: d.workArea.x,
        workAreaY: d.workArea.y,
        workAreaW: d.workArea.width,
        workAreaH: d.workArea.height,
      };
    },
    ({ fullscreen, windows }) => {
      if (!overlayWin || overlayWin.isDestroyed()) return;
      if (settings.autoHideFullscreen) {
        if (fullscreen && !hiddenByFullscreen) {
          hiddenByFullscreen = true;
          overlayWin.hide();
          return;
        } else if (!fullscreen && hiddenByFullscreen) {
          hiddenByFullscreen = false;
          overlayWin.showInactive();
        }
      }
      overlayWin.webContents.send("windows-update", windows);
    }
  );

  screen.on("display-metrics-changed", syncOverlayBounds);
}

app.whenReady().then(() => {
  if (process.platform === "win32") {
    app.setAppUserModelId("ir.ali0003.davood");
  }

  loadSettings();
  const trayPngPath = path.join(__dirname, "../dist/sprites/tray.png");
  const loadedTray = nativeImage.createFromPath(trayPngPath);
  const icon = loadedTray.isEmpty() ? createTrayIcon() : loadedTray;
  tray = new Tray(icon);
  tray.setToolTip("PetDesktop — Davood");
  tray.on("click", () => openControlHub());
  rebuildTrayMenu();

  createOverlayWindow();
  openControlHub();

  try {
    globalShortcut.register("CommandOrControl+Shift+L", () => {
      settings.laserMode = !settings.laserMode;
      pushSettings();
    });
  } catch {
    // Ignore if shortcut is already taken by another app
  }
});

ipcMain.on("set-ignore-mouse", (_evt, ignore: boolean) => {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  if (ignore) {
    overlayWin.setIgnoreMouseEvents(true, { forward: true });
  } else {
    overlayWin.setIgnoreMouseEvents(false);
  }
});

ipcMain.on("open-cat-menu", () => {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  buildContextMenu().popup({ window: overlayWin });
});

ipcMain.handle("get-initial-state", () => ({ settings, pomodoro }));

ipcMain.on("update-settings", (_evt, patch: Partial<PetSettings>) => {
  const prevStartup = settings.startWithWindows;
  Object.assign(settings, patch);
  if (typeof patch.startWithWindows === "boolean" && patch.startWithWindows !== prevStartup) {
    applyStartupSetting();
  }
  if (patch.autoHideFullscreen === false && hiddenByFullscreen) {
    hiddenByFullscreen = false;
    overlayWin?.showInactive();
  }
  pushSettings();
});

ipcMain.on("send-pet-command", (_evt, cmd: string) => {
  if (cmd === "clear-toys" && settings.laserMode) {
    settings.laserMode = false;
    pushSettings();
  }
  overlayWin?.webContents.send("pet-command", cmd);
});

ipcMain.on("start-pomodoro", (_evt, payload: { minutes: number; phase: "focus" | "break" }) => {
  startPomodoro(payload.minutes, payload.phase);
});

ipcMain.on("stop-pomodoro", () => {
  stopPomodoro();
});

ipcMain.on("open-external", (_evt, url: string) => {
  if (url.startsWith("https://") || url.startsWith("http://")) {
    shell.openExternal(url);
  }
});

ipcMain.on("quit-app", () => {
  isQuitting = true;
  app.quit();
});

app.on("before-quit", () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  if (cursorTimer) clearInterval(cursorTimer);
  if (pomoTimer) clearInterval(pomoTimer);
  if (stopTracker) stopTracker();
});
