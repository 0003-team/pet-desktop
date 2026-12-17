import { contextBridge, ipcRenderer } from "electron";

export type CatSkin = "davood3d" | "orange" | "tuxedo" | "white" | "mint0003";
export type MenuLang = "en" | "fa";
export type PetCommand = "wake" | "nap" | "jump" | "throw-yarn" | "feed-fish" | "clear-toys" | "break-ready";

export interface WindowRect {
  id: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface PomodoroState {
  active: boolean;
  phase: "focus" | "break";
  remainingSec: number;
}

export interface PetSettings {
  skin: CatSkin;
  scale: number;
  perchOnWindows: boolean;
  laserMode: boolean;
  soundEnabled: boolean;
  autoHideFullscreen: boolean;
  startWithWindows: boolean;
  lang: MenuLang;
}

contextBridge.exposeInMainWorld("davood", {
  setIgnoreMouseEvents: (ignore: boolean) => ipcRenderer.send("set-ignore-mouse", ignore),
  openContextMenu: () => ipcRenderer.send("open-cat-menu"),
  getInitialState: () => ipcRenderer.invoke("get-initial-state"),
  updateSettings: (patch: Partial<PetSettings>) => ipcRenderer.send("update-settings", patch),
  sendCommand: (cmd: PetCommand) => ipcRenderer.send("send-pet-command", cmd),
  startPomodoro: (minutes: number, phase: "focus" | "break") => ipcRenderer.send("start-pomodoro", { minutes, phase }),
  stopPomodoro: () => ipcRenderer.send("stop-pomodoro"),
  openExternal: (url: string) => ipcRenderer.send("open-external", url),
  quitApp: () => ipcRenderer.send("quit-app"),
  onCursorUpdate: (cb: (pos: { x: number; y: number; idleMs: number }) => void) => {
    const listener = (_: unknown, pos: { x: number; y: number; idleMs: number }) => cb(pos);
    ipcRenderer.on("cursor-update", listener);
    return () => ipcRenderer.removeListener("cursor-update", listener);
  },
  onWindowsUpdate: (cb: (rects: WindowRect[]) => void) => {
    const listener = (_: unknown, rects: WindowRect[]) => cb(rects);
    ipcRenderer.on("windows-update", listener);
    return () => ipcRenderer.removeListener("windows-update", listener);
  },
  onSettingsUpdate: (cb: (settings: PetSettings) => void) => {
    const listener = (_: unknown, settings: PetSettings) => cb(settings);
    ipcRenderer.on("settings-update", listener);
    return () => ipcRenderer.removeListener("settings-update", listener);
  },
  onPomodoroUpdate: (cb: (pomo: PomodoroState) => void) => {
    const listener = (_: unknown, pomo: PomodoroState) => cb(pomo);
    ipcRenderer.on("pomodoro-update", listener);
    return () => ipcRenderer.removeListener("pomodoro-update", listener);
  },
  onCommand: (cb: (cmd: PetCommand) => void) => {
    const listener = (_: unknown, cmd: PetCommand) => cb(cmd);
    ipcRenderer.on("pet-command", listener);
    return () => ipcRenderer.removeListener("pet-command", listener);
  },
});
