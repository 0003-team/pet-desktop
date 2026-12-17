<div align="center">

<img src="docs/banner.svg" alt="PetDesktop — Interactive 3D Desktop Cat Companion" width="100%" />

<br />

[![CI](https://github.com/0003-team/pet-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/0003-team/pet-desktop/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/0003-team/pet-desktop?include_prereleases&style=flat-square&color=10B981&label=Download%20Beta)](https://github.com/0003-team/pet-desktop/releases)
[![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D6?style=flat-square)](https://github.com/0003-team/pet-desktop/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981?style=flat-square)](LICENSE)
[![Support](https://img.shields.io/badge/Support-Donate-F43F5E?style=flat-square&logo=heart&logoColor=white)](https://daramet.com/Aliziaee1382)

🇬🇧 English · 🇮🇷 [فارسی](README.fa.md)

</div>

---

## Meet **Davood** — Your 3D Desktop Companion (Public Beta)

**PetDesktop** is an open-source, interactive desktop pet for Windows starring **Davood** — a 3D Pixar-style tabby cat who walks along your taskbar, leaps onto the top edges of your open floating windows, chases a red laser pointer, bats yarn balls, eats fish treats, and helps you stay focused with a built-in Pomodoro timer.

> **Note:** This is the **Public Beta (`v1.0.0-beta.1`)**. Feedback, bug reports, and ideas for new pets & animations are welcome!

---

## Download (Windows — No Coding Required)

Grab the latest pre-built Windows binary from **[GitHub Releases](https://github.com/0003-team/pet-desktop/releases)**:

| Package | File | Notes |
| :--- | :--- | :--- |
| **Windows (Portable)** | `PetDesktop-*-Windows-Portable-x64.exe` | Zero installation — double-click and run |
| **Windows (Installer)** | `PetDesktop-*-Windows-Setup-x64.exe` | Standard installer with Start Menu shortcut & Startup option |

> **👉 [Download Latest Beta Release](https://github.com/0003-team/pet-desktop/releases)**

---

## Features

- **3D Animated Character (Davood):** Multi-frame smooth walking cycle, natural blinking & tail-swishing idle, 4-frame interactive head-petting animation, curling up to nap (`Zzz`) when your mouse is idle, and dragging/dropping onto any window.
- **Real Win32 Window Perching (Z-Order Aware):** Detects your floating Windows 10/11 app borders so Davood jumps cleanly onto top titlebars, rides along when you move windows, and drops safely to the taskbar when you close or maximize an app.
- **Red Laser Pointer Mode (`Ctrl+Shift+L` / `Esc`):** Turn your cursor into a glowing red laser — Davood sprints when far away, **crouches with a pre-pounce butt-wiggle** when the dot holds still nearby, and pounces onto it!
- **Bouncing Yarn Ball & Fish Treats:** Throw a physics-driven yarn ball for Davood to chase and swat across windows, or drop a fish treat and watch him run over and munch it happily.
- **Customizable Focus Timer (Pomodoro):** Pick `25m`, `15m`, `5m Break`, or any custom duration (`1–180m`). Davood naps quietly while you work and wakes up with a celebratory jump, **triple-meow alarm**, and Windows notification when time is up.
- **Modern Control Hub (Bilingual EN / فارسی):** 2-column desktop control center with a live interactive preview stage, size slider (`70%–145%`), optional 2D coats, gentle WebAudio meow/purr sounds, **Fullscreen Video/Game Auto-Hide**, persistent settings, and **Start with Windows**.

---

## Quick Controls & Shortcuts

| Action | How |
| :--- | :--- |
| **Pet Davood** | Left-click on Davood |
| **Pick Up & Drop on a Window** | Left-click & drag Davood above any floating window |
| **Toggle Red Laser Pointer** | `Ctrl + Shift + L` (or from Control Hub / Tray) |
| **Turn Off Laser Instantly** | `Esc` |
| **Open Control Hub** | Click the PetDesktop icon in the System Tray (or Right-click Davood) |

---

## Run Locally or Build `.exe`

```bash
git clone https://github.com/0003-team/pet-desktop.git
cd pet-desktop
npm install

# Run desktop app locally
npm start

# Run tests & typecheck
npm run typecheck
npm test

# Build Windows Portable & Setup .exe (output in release/)
npm run pack:win
```

---

## Support & Donate

<p align="center">
  <a href="https://daramet.com/Aliziaee1382" target="_blank" rel="noopener noreferrer">
    <img src="docs/donate-banner.jpg" alt="Support 0003 Team" width="100%" />
  </a>
</p>

## License

MIT © [0003-team](https://github.com/0003-team)
