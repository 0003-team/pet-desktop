export type CatSkin = "davood3d" | "orange" | "tuxedo" | "white" | "mint0003";
export type MenuLang = "en" | "fa";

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

export interface CursorState {
  x: number;
  y: number;
  idleMs: number;
}

export type PetCommand = "wake" | "nap" | "jump" | "throw-yarn" | "feed-fish" | "clear-toys" | "break-ready";

declare global {
  interface Window {
    davood?: {
      setIgnoreMouseEvents: (ignore: boolean) => void;
      openContextMenu: () => void;
      getInitialState: () => Promise<{ settings: PetSettings; pomodoro: PomodoroState }>;
      updateSettings: (patch: Partial<PetSettings>) => void;
      sendCommand: (cmd: PetCommand) => void;
      startPomodoro: (minutes: number, phase: "focus" | "break") => void;
      stopPomodoro: () => void;
      openExternal: (url: string) => void;
      quitApp: () => void;
      onCursorUpdate: (cb: (pos: CursorState) => void) => () => void;
      onWindowsUpdate: (cb: (rects: WindowRect[]) => void) => () => void;
      onSettingsUpdate: (cb: (settings: PetSettings) => void) => () => void;
      onPomodoroUpdate: (cb: (pomo: PomodoroState) => void) => () => void;
      onCommand: (cb: (cmd: PetCommand) => void) => () => void;
    };
  }
}
