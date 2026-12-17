import { useEffect, useRef, useState } from "react";
import { createInitialCatState, petCat, stepCat, type CatState } from "./cat-engine";
import { renderCat } from "./cat-renderer";
import { playPurr } from "./cat-sound";
import type { CatSkin, MenuLang, PetSettings, PomodoroState } from "./types";
import "./hub.css";

type HubTab = "cat" | "play" | "focus" | "settings";

const COPY = {
  en: {
    subtitle: "Desktop Cat Companion",
    tabCat: "Cat & Style",
    tabPlay: "Play & Treats",
    tabFocus: "Focus Timer",
    tabSettings: "Settings & Lang",
    catTitle: "Cat & Appearance",
    catDesc: "Choose your desktop companion style, adjust size, or call Davood.",
    styleLabel: "Character Style",
    sizeLabel: "Cat Size",
    quickActions: "Quick Actions",
    wake: "Wake / Call",
    jump: "Jump to Window",
    nap: "Take a Nap",
    playTitle: "Play & Treats",
    playDesc: "Interact with Davood directly on your desktop.",
    laserTitle: "Red Laser Pointer",
    laserDesc: "Davood sprints, crouches, and pounces on your cursor (Ctrl+Shift+L / Esc)",
    yarnTitle: "Bouncing Yarn Ball",
    yarnDesc: "Drop a physics yarn ball for Davood to chase and swat around",
    fishTitle: "Feed Davood (Fish)",
    fishDesc: "Drop a tasty fish treat onto your desktop",
    clearToys: "Clear All Toys",
    throwBtn: "Throw",
    feedBtn: "Feed",
    focusTitle: "Focus Timer (Pomodoro)",
    focusDesc: "Davood naps quietly while you focus and wakes up with a chime at break time.",
    focus25: "25m Focus",
    focus15: "15m Quick",
    break5: "5m Break",
    customMinutesLabel: "Custom Duration (minutes)",
    startCustom: "Start Timer",
    stopTimer: "Stop",
    settingsTitle: "Settings & Language",
    settingsDesc: "Preferences are saved automatically.",
    langLabel: "Language / زبان",
    perchLabel: "Perch on Open App Windows",
    soundLabel: "Meow & Purr Sounds",
    autoHideLabel: "Auto-Hide in Fullscreen Video/Games",
    startupLabel: "Start Automatically with Windows",
    previewTitle: "Live Preview",
    previewHint: "Click Davood to pet!",
    quit: "Quit Davood",
    designedBy: "Designed & developed by",
  },
  fa: {
    subtitle: "همراه هوشمند دسکتاپ",
    tabCat: "تنظیمات گربه",
    tabPlay: "بازی با گربه",
    tabFocus: "تایمر تمرکز",
    tabSettings: "زبان و تنظیمات",
    catTitle: "گربه و ظاهر",
    catDesc: "استایل گربه و اندازه‌اش را انتخاب کنید یا داوود را صدا بزنید.",
    styleLabel: "نوع و ظاهر گربه",
    sizeLabel: "اندازه گربه",
    quickActions: "دستورهای سریع",
    wake: "بیدار کردن",
    jump: "پرش روی پنجره",
    nap: "خوابیدن",
    playTitle: "بازی و خوراکی",
    playDesc: "روی دسکتاپ مستقیم با داوود بازی کنید یا به او غذا بدهید.",
    laserTitle: "لیزر قرمز",
    laserDesc: "داوود می‌دود، خیز برمی‌دارد و روی موس می‌پرد (Ctrl+Shift+L یا Esc)",
    yarnTitle: "توپ کاموا",
    yarnDesc: "پرتاب توپ کاموا با فیزیک واقعی تا داوود دنبالش کند و شوتش بزند",
    fishTitle: "غذا دادن (ماهی)",
    fishDesc: "یک ماهی خوشمزه روی دسکتاپ بیندازید تا بدود و بخورد",
    clearToys: "جمع کردن اسباب‌بازی‌ها",
    throwBtn: "پرتاب",
    feedBtn: "غذا بده",
    focusTitle: "تایمر تمرکز (پومودورو)",
    focusDesc: "هنگام تمرکز داوود آرام می‌خوابد و وقت استراحت با زنگ ملایم خبرتان می‌کند.",
    focus25: "۲۵ دقیقه تمرکز",
    focus15: "۱۵ دقیقه سریع",
    break5: "۵ دقیقه استراحت",
    customMinutesLabel: "مدت زمان دلخواه (دقیقه)",
    startCustom: "شروع تایمر",
    stopTimer: "توقف",
    settingsTitle: "تنظیمات و زبان",
    settingsDesc: "همه تنظیمات به‌صورت خودکار ذخیره می‌شوند.",
    langLabel: "زبان برنامه / Language",
    perchLabel: "پریدن روی لبه پنجره‌های باز",
    soundLabel: "صدای ملایم میو و خُرخُر",
    autoHideLabel: "مخفی شدن خودکار در فیلم و بازی تمام‌صفحه",
    startupLabel: "اجرای خودکار همراه با ویندوز",
    previewTitle: "پیش‌نمایش زنده",
    previewHint: "برای ناز کردن روی داوود کلیک کن!",
    quit: "خروج کامل از داوود",
    designedBy: "طراحی و توسعه توسط",
  },
} as const;

const SKINS: Array<{ id: CatSkin; name: string; tag: string; color?: string }> = [
  { id: "davood3d", name: "Davood 3D", tag: "Pixar 3D" },
  { id: "orange", name: "Orange Tabby", tag: "2D Classic", color: "#F59E0B" },
  { id: "tuxedo", name: "Tuxedo Black", tag: "2D Classic", color: "#27272A" },
  { id: "white", name: "Snow White", tag: "2D Classic", color: "#F8FAFC" },
  { id: "mint0003", name: "0003 Mint", tag: "2D Cyber", color: "#10B981" },
];

export function ControlHub() {
  const [tab, setTab] = useState<HubTab>("cat");
  const [settings, setSettings] = useState<PetSettings>({
    skin: "davood3d",
    scale: 1,
    perchOnWindows: true,
    laserMode: false,
    soundEnabled: true,
    autoHideFullscreen: true,
    startWithWindows: false,
    lang: "fa",
  });
  const [pomo, setPomo] = useState<PomodoroState>({ active: false, phase: "focus", remainingSec: 0 });
  const [customMins, setCustomMins] = useState<string>("30");
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCatRef = useRef<CatState | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const bridge = window.davood;
  const lang: MenuLang = settings.lang === "fa" ? "fa" : "en";
  const t = COPY[lang];

  useEffect(() => {
    if (!bridge) return;
    bridge.getInitialState().then((st) => {
      if (st?.settings) setSettings(st.settings);
      if (st?.pomodoro) setPomo(st.pomodoro);
    }).catch(() => {});

    const offSettings = bridge.onSettingsUpdate((next) => setSettings(next));
    const offPomo = bridge.onPomodoroUpdate((next) => setPomo(next));
    return () => {
      offSettings();
      offPomo();
    };
  }, [bridge]);

  // Live animated Davood preview canvas on the right side (ResizeObserver-aware so aspect ratio is never stretched)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = Math.max(180, canvas.clientWidth || 224);
    let H = Math.max(220, canvas.clientHeight || 320);

    const syncSize = () => {
      W = Math.max(180, canvas.clientWidth || 224);
      H = Math.max(220, canvas.clientHeight || 320);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    const cat = createInitialCatState(W, Math.round(H * 0.68));
    cat.x = W / 2;
    cat.y = Math.round(H * 0.68);
    cat.facing = 1;
    previewCatRef.current = cat;

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const cur = settingsRef.current;
      const floorY = Math.round(H * 0.68);
      cat.nextDecisionIn = 999;
      stepCat(cat, dt, W, floorY, { x: W / 2 + 25, y: floorY - 45, idleMs: 0 }, [], false, false);
      cat.x = W / 2;
      cat.y = floorY;
      ctx.clearRect(0, 0, W, H);
      renderCat(ctx, cat, cur.skin, Math.min(1.4, Math.max(0.75, cur.scale)), { x: W / 2 + 25, y: floorY - 45, idleMs: 0 }, false);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const patchSettings = (patch: Partial<PetSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    bridge?.updateSettings(patch);
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="hub-root" dir={lang === "fa" ? "rtl" : "ltr"}>
      {/* Left Navigation Sidebar */}
      <aside className="hub-sidebar">
        <div className="hub-brand">
          <img src="./icon.png" alt="Davood" />
          <div>
            <div className="hub-brand-title">PetDesktop</div>
            <div className="hub-brand-sub">{t.subtitle}</div>
          </div>
        </div>

        <nav className="hub-nav">
          <button className={`hub-nav-btn ${tab === "cat" ? "active" : ""}`} onClick={() => setTab("cat")}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z" />
            </svg>
            <span>{t.tabCat}</span>
          </button>

          <button className={`hub-nav-btn ${tab === "play" ? "active" : ""}`} onClick={() => setTab("play")}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M5.6 5.6 18.4 18.4M18.4 5.6 5.6 18.4" />
            </svg>
            <span>{t.tabPlay}</span>
          </button>

          <button className={`hub-nav-btn ${tab === "focus" ? "active" : ""}`} onClick={() => setTab("focus")}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 1.5M9 2h6" />
            </svg>
            <span>{t.tabFocus}</span>
          </button>

          <button className={`hub-nav-btn ${tab === "settings" ? "active" : ""}`} onClick={() => setTab("settings")}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
            <span>{t.tabSettings}</span>
          </button>
        </nav>

        <div className="hub-sidebar-footer">
          <button className="hub-quit-btn" onClick={() => bridge?.quitApp()}>
            {t.quit}
          </button>
          <div className="hub-credit">
            {t.designedBy}{" "}
            <button onClick={() => bridge?.openExternal("https://ali0003.ir")}>0003</button>
          </div>
        </div>
      </aside>

      {/* Center Content Area */}
      <main className="hub-main">
        {tab === "cat" && (
          <>
            <div>
              <h1 className="hub-section-title">{t.catTitle}</h1>
              <p className="hub-section-desc">{t.catDesc}</p>
            </div>

            <div className="hub-card">
              <div className="hub-label">{t.styleLabel}</div>
              <div className="hub-skin-grid">
                {SKINS.map((s) => (
                  <button
                    key={s.id}
                    className={`hub-skin-card ${settings.skin === s.id ? "active" : ""}`}
                    onClick={() => patchSettings({ skin: s.id })}
                  >
                    <div className="hub-skin-thumb">
                      {s.id === "davood3d" ? (
                        <img src="./icon.png" alt="Davood 3D" />
                      ) : (
                        <span className="hub-skin-dot" style={{ background: s.color }} />
                      )}
                    </div>
                    <div>
                      <div className="hub-skin-name">{s.name}</div>
                      <div className="hub-skin-tag">{s.tag}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="hub-card">
              <div className="hub-label">
                <span>{t.sizeLabel}</span>
                <span style={{ fontFamily: "monospace", color: "#34d399" }}>{Math.round(settings.scale * 100)}%</span>
              </div>
              <input
                type="range"
                className="hub-slider"
                min={0.7}
                max={1.45}
                step={0.05}
                value={settings.scale}
                onChange={(e) => patchSettings({ scale: Number(e.target.value) })}
              />
            </div>

            <div className="hub-card">
              <div className="hub-label">{t.quickActions}</div>
              <div className="hub-btn-row">
                <button className="hub-action-btn" onClick={() => bridge?.sendCommand("wake")}>{t.wake}</button>
                <button className="hub-action-btn" onClick={() => bridge?.sendCommand("jump")}>{t.jump}</button>
                <button className="hub-action-btn" onClick={() => bridge?.sendCommand("nap")}>{t.nap}</button>
              </div>
            </div>
          </>
        )}

        {tab === "play" && (
          <>
            <div>
              <h1 className="hub-section-title">{t.playTitle}</h1>
              <p className="hub-section-desc">{t.playDesc}</p>
            </div>

            <div className="hub-toy-grid">
              {/* Red Laser Pointer */}
              <button
                className={`hub-toy-card ${settings.laserMode ? "active" : ""}`}
                onClick={() => patchSettings({ laserMode: !settings.laserMode })}
              >
                <div className="hub-toy-left">
                  <div className="hub-toy-icon" style={{ background: "rgba(239, 68, 68, 0.14)", color: "#ef4444" }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="12" cy="12" r="4" fill="currentColor" />
                      <circle cx="12" cy="12" r="9" opacity="0.45" />
                    </svg>
                  </div>
                  <div>
                    <div className="hub-toy-title">{t.laserTitle}</div>
                    <div className="hub-toy-sub">{t.laserDesc}</div>
                  </div>
                </div>
                <span className={`hub-pill ${settings.laserMode ? "on" : ""}`}>
                  {settings.laserMode ? "ON" : "OFF"}
                </span>
              </button>

              {/* Bouncing Yarn Ball */}
              <button className="hub-toy-card" onClick={() => bridge?.sendCommand("throw-yarn")}>
                <div className="hub-toy-left">
                  <div className="hub-toy-icon" style={{ background: "rgba(244, 63, 94, 0.14)", color: "#fb7185" }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="8" />
                      <path d="M6.5 8.5c3.5 1 7.5 1 11 0M6.5 15.5c3.5-1 7.5-1 11 0M12 4c-2 4-2 12 0 16" />
                    </svg>
                  </div>
                  <div>
                    <div className="hub-toy-title">{t.yarnTitle}</div>
                    <div className="hub-toy-sub">{t.yarnDesc}</div>
                  </div>
                </div>
                <span className="hub-pill">{t.throwBtn}</span>
              </button>

              {/* Fish Treat */}
              <button className="hub-toy-card" onClick={() => bridge?.sendCommand("feed-fish")}>
                <div className="hub-toy-left">
                  <div className="hub-toy-icon" style={{ background: "rgba(56, 189, 248, 0.14)", color: "#38bdf8" }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6.5 12c2.5-4.5 7.5-5.5 12.5-1.5-5 4-10 3-12.5-1.5Z" />
                      <path d="M6.5 12 2.5 8.5v7L6.5 12Z" />
                      <circle cx="15" cy="11.5" r="1" fill="currentColor" />
                    </svg>
                  </div>
                  <div>
                    <div className="hub-toy-title">{t.fishTitle}</div>
                    <div className="hub-toy-sub">{t.fishDesc}</div>
                  </div>
                </div>
                <span className="hub-pill">{t.feedBtn}</span>
              </button>
            </div>

            <button className="hub-action-btn" onClick={() => bridge?.sendCommand("clear-toys")}>
              {t.clearToys}
            </button>
          </>
        )}

        {tab === "focus" && (
          <>
            <div>
              <h1 className="hub-section-title">{t.focusTitle}</h1>
              <p className="hub-section-desc">{t.focusDesc}</p>
            </div>

            <div className="hub-card">
              <div className="hub-pomo-clock">
                {pomo.active ? formatClock(pomo.remainingSec) : "25:00"}
              </div>
              <div className="hub-btn-row">
                <button className="hub-action-btn primary" onClick={() => bridge?.startPomodoro(25, "focus")}>
                  {t.focus25}
                </button>
                <button className="hub-action-btn" onClick={() => bridge?.startPomodoro(15, "focus")}>
                  {t.focus15}
                </button>
                <button className="hub-action-btn" onClick={() => bridge?.startPomodoro(5, "break")}>
                  {t.break5}
                </button>
              </div>

              <div className="hub-custom-row">
                <label className="hub-label" style={{ marginBottom: 4 }}>{t.customMinutesLabel}</label>
                <div className="hub-btn-row">
                  <input
                    type="number"
                    min={1}
                    max={180}
                    dir="ltr"
                    className="hub-num-input"
                    value={customMins}
                    onChange={(e) => setCustomMins(e.target.value)}
                  />
                  <button
                    className="hub-action-btn primary"
                    onClick={() => {
                      const mins = Math.max(1, Math.min(180, Math.round(Number(customMins) || 1)));
                      setCustomMins(String(mins));
                      bridge?.startPomodoro(mins, "focus");
                    }}
                  >
                    {t.startCustom}
                  </button>
                </div>
              </div>

              {pomo.active && (
                <button className="hub-quit-btn" onClick={() => bridge?.stopPomodoro()}>
                  {t.stopTimer}
                </button>
              )}
            </div>
          </>
        )}

        {tab === "settings" && (
          <>
            <div>
              <h1 className="hub-section-title">{t.settingsTitle}</h1>
              <p className="hub-section-desc">{t.settingsDesc}</p>
            </div>

            <div className="hub-card">
              <div className="hub-label">{t.langLabel}</div>
              <div className="hub-btn-row">
                <button
                  className={`hub-action-btn ${settings.lang === "fa" ? "primary" : ""}`}
                  onClick={() => patchSettings({ lang: "fa" })}
                >
                  فارسی
                </button>
                <button
                  className={`hub-action-btn ${settings.lang === "en" ? "primary" : ""}`}
                  onClick={() => patchSettings({ lang: "en" })}
                >
                  English
                </button>
              </div>
            </div>

            <div className="hub-card">
              <div className="hub-toggle-row">
                <span style={{ fontSize: 12.5 }}>{t.perchLabel}</span>
                <button
                  className={`hub-switch ${settings.perchOnWindows ? "on" : ""}`}
                  onClick={() => patchSettings({ perchOnWindows: !settings.perchOnWindows })}
                />
              </div>
              <div className="hub-toggle-row">
                <span style={{ fontSize: 12.5 }}>{t.soundLabel}</span>
                <button
                  className={`hub-switch ${settings.soundEnabled ? "on" : ""}`}
                  onClick={() => patchSettings({ soundEnabled: !settings.soundEnabled })}
                />
              </div>
              <div className="hub-toggle-row">
                <span style={{ fontSize: 12.5 }}>{t.autoHideLabel}</span>
                <button
                  className={`hub-switch ${settings.autoHideFullscreen ? "on" : ""}`}
                  onClick={() => patchSettings({ autoHideFullscreen: !settings.autoHideFullscreen })}
                />
              </div>
              <div className="hub-toggle-row">
                <span style={{ fontSize: 12.5 }}>{t.startupLabel}</span>
                <button
                  className={`hub-switch ${settings.startWithWindows ? "on" : ""}`}
                  onClick={() => patchSettings({ startWithWindows: !settings.startWithWindows })}
                />
              </div>
            </div>
          </>
        )}
      </main>

      {/* Right Live Preview Panel */}
      <aside className="hub-preview">
        <div className="hub-preview-header">
          <span>{t.previewTitle}</span>
          <span className="hub-live-dot">LIVE</span>
        </div>

        <div
          className="hub-preview-stage"
          onClick={() => {
            if (previewCatRef.current) {
              petCat(previewCatRef.current);
              if (settings.soundEnabled) playPurr();
            }
          }}
        >
          <canvas ref={previewCanvasRef} />
          <div className="hub-preview-hint">{t.previewHint}</div>
        </div>

        <div className="hub-preview-meta" dir="ltr">
          <span className="hub-chip">{settings.skin === "davood3d" ? "Davood 3D" : settings.skin}</span>
          <span className="hub-chip">{Math.round(settings.scale * 100)}%</span>
          {settings.laserMode && <span className="hub-chip" style={{ borderColor: "#ef4444", color: "#fca5a5" }}>LASER</span>}
          {pomo.active && <span className="hub-chip" style={{ borderColor: "#10b981", color: "#6ee7b7" }}>⏱ {formatClock(pomo.remainingSec)}</span>}
        </div>
      </aside>
    </div>
  );
}
