import { spawn, type ChildProcess } from "node:child_process";

export interface WindowRect {
  id: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface WindowTrackerPayload {
  fullscreen: boolean;
  windows: WindowRect[];
}

const PS_WINDOW_SCRIPT = `
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public class DavoodWinTracker {
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int nIndex);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hWnd);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out RECT pvAttribute, int cbAttribute);

    const int GWL_EXSTYLE = -20;
    const int WS_EX_TOOLWINDOW = 0x00000080;
    const int WS_EX_NOACTIVATE = 0x08000000;
    const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
    const int DWMWA_CLOAKED = 14;

    static bool IsForegroundFullscreen(uint ignorePid) {
        IntPtr fg = GetForegroundWindow();
        if (fg == IntPtr.Zero || !IsWindowVisible(fg) || IsIconic(fg)) return false;
        uint pid;
        GetWindowThreadProcessId(fg, out pid);
        if (pid == ignorePid) return false;
        var clsSb = new StringBuilder(64);
        GetClassName(fg, clsSb, 64);
        string cls = clsSb.ToString();
        if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd") return false;
        RECT r;
        if (!GetWindowRect(fg, out r)) return false;
        int sw = GetSystemMetrics(0);
        int sh = GetSystemMetrics(1);
        return (r.Left <= 0 && r.Top <= 0 && r.Right >= sw && r.Bottom >= sh && !IsZoomed(fg));
    }

    public static string GetStateJson(uint ignorePid) {
        bool fs = IsForegroundFullscreen(ignorePid);
        var sb = new StringBuilder();
        sb.Append(fs ? "{\\"fullscreen\\":true,\\"windows\\":[" : "{\\"fullscreen\\":false,\\"windows\":[");
        bool first = true;
        bool stopEnum = fs;
        var occluders = new List<RECT>();
        EnumWindows((hWnd, lParam) => {
            if (stopEnum) return false;
            if (!IsWindowVisible(hWnd) || IsIconic(hWnd)) return true;

            var clsSb = new StringBuilder(64);
            GetClassName(hWnd, clsSb, 64);
            string cls = clsSb.ToString();
            if (cls == "Progman" || cls == "WorkerW") {
                stopEnum = true;
                return false;
            }
            if (cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd" || cls == "Windows.UI.Core.CoreWindow") {
                return true;
            }

            if (GetWindowTextLength(hWnd) == 0) return true;

            int exStyle = GetWindowLong(hWnd, GWL_EXSTYLE);
            if ((exStyle & WS_EX_TOOLWINDOW) != 0 || (exStyle & WS_EX_NOACTIVATE) != 0) return true;

            uint pid;
            GetWindowThreadProcessId(hWnd, out pid);
            if (pid == ignorePid) return true;

            int cloaked = 0;
            if (DwmGetWindowAttribute(hWnd, DWMWA_CLOAKED, out cloaked, Marshal.SizeOf(typeof(int))) == 0 && cloaked != 0) {
                return true;
            }

            RECT r;
            if (DwmGetWindowAttribute(hWnd, DWMWA_EXTENDED_FRAME_BOUNDS, out r, Marshal.SizeOf(typeof(RECT))) != 0) {
                if (!GetWindowRect(hWnd, out r)) return true;
            }

            int w = r.Right - r.Left;
            int h = r.Bottom - r.Top;
            if (w < 220 || h < 120) return true;

            if (IsZoomed(hWnd)) {
                stopEnum = true;
                return false;
            }

            bool topOccluded = false;
            int midX = (r.Left + r.Right) / 2;
            foreach (var occ in occluders) {
                if (midX >= occ.Left && midX <= occ.Right && r.Top >= occ.Top - 8 && r.Top <= occ.Bottom) {
                    topOccluded = true;
                    break;
                }
            }

            occluders.Add(r);
            if (topOccluded) return true;

            if (!first) sb.Append(',');
            first = false;
            sb.AppendFormat("{{\\"id\\":{0},\\"left\\":{1},\\"top\\":{2},\\"right\\":{3},\\"bottom\\":{4},\\"width\\":{5},\\"height\\":{6}}}",
                hWnd.ToInt64(), r.Left, r.Top, r.Right, r.Bottom, w, h);
            return true;
        }, IntPtr.Zero);
        sb.Append("]}");
        return sb.ToString();
    }
}
"@ -Language CSharp

while ($true) {
    try {
        [Console]::Out.WriteLine([DavoodWinTracker]::GetStateJson([uint32]$env:DAVOOD_IGNORE_PID))
        [Console]::Out.Flush()
    } catch {}
    Start-Sleep -Milliseconds 280
}
`;

export function startWindowTracker(
  ignorePid: number,
  getDisplayTransform: () => { scaleFactor: number; workAreaX: number; workAreaY: number; workAreaW: number; workAreaH: number },
  onUpdate: (payload: WindowTrackerPayload) => void
): () => void {
  if (process.platform !== "win32") {
    return () => {};
  }

  let child: ChildProcess | null = null;
  try {
    child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", PS_WINDOW_SCRIPT],
      {
        windowsHide: true,
        env: { ...process.env, DAVOOD_IGNORE_PID: String(ignorePid) },
      }
    );
  } catch {
    return () => {};
  }

  let buffer = "";
  child.stdout?.on("data", (chunk: Buffer) => {
    buffer += chunk.toString("utf8");
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(line) as { fullscreen: boolean; windows: WindowRect[] };
        const { scaleFactor, workAreaX, workAreaY, workAreaW, workAreaH } = getDisplayTransform();
        const sf = scaleFactor || 1;
        const normalized: WindowRect[] = [];
        for (const r of parsed.windows || []) {
          const left = Math.round(r.left / sf) - workAreaX;
          const top = Math.round(r.top / sf) - workAreaY;
          const right = Math.round(r.right / sf) - workAreaX;
          const bottom = Math.round(r.bottom / sf) - workAreaY;
          const width = right - left;
          const height = bottom - top;
          if (top >= 72 && top < workAreaH - 60 && right > 60 && left < workAreaW - 60 && width >= 180) {
            normalized.push({ id: r.id, left, top, right, bottom, width, height });
          }
        }
        onUpdate({ fullscreen: Boolean(parsed.fullscreen), windows: normalized });
      } catch {
        // Ignore partial/malformed JSON lines
      }
    }
  });

  child.on("error", () => {});

  return () => {
    if (child && !child.killed) {
      child.kill();
    }
  };
}
