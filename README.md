# Typeflow

[![Latest Release](https://img.shields.io/github/v/release/sailesh-01/TypeFlow?color=f0b84a&label=Download&style=for-the-badge)](https://github.com/sailesh-01/TypeFlow/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-2b2b2b?style=for-the-badge)](#download--installation)
[![License](https://img.shields.io/github/license/sailesh-01/TypeFlow?style=for-the-badge)](LICENSE)

A hardware-level keystroke emulation desktop app for Windows. Typeflow sends real low-level keyboard scan-codes instead of clipboard paste events, so remote desktops, virtual machines, coding portals, and paste-restricted fields accept text naturally.

---

## Download & Installation

Grab the latest standalone Windows build from the [**Releases Page**](https://github.com/sailesh-01/TypeFlow/releases/latest):

- **`Typeflow Setup 0.1.0.exe`** — Standard Windows NSIS installer (creates Start Menu & Desktop shortcuts)
- **`Typeflow 0.1.0.exe`** — Portable single-file executable (runs immediately with no installation)

> **Note:** If your target application runs as Administrator, run Typeflow as Administrator as well so Windows UIPI permits simulated keystrokes into it.

---

## Key Features

### Typing Personalities (Personas)
Switch between built-in typing profiles or fine-tune your own:
- **Beginner** (`25–40 WPM`) — Hesitant keystrokes, frequent typos (`6.5%`), thinking breaks, quiet laptop audio
- **Normal** (`45–65 WPM`, *Default*) — Natural human cadence, `3.5%` typo rate, keyword bursts, brown switch audio
- **Intermediate** (`75–95 WPM`) — Brisk touch-typing, `2.0%` typo rate, red linear switch audio
- **Pro Developer** (`110–140+ WPM`) — Rapid flow-state bursts, `0.8%` rare typos, clicky blue switch audio
- **Custom** — Automatically activates whenever you manually adjust individual timing or typo sliders

### WinGuard Active Window Safety Shield
- Automatically locks onto your selected target window (or auto-detects the active window) before typing begins.
- Pauses immediately if focus switches to another application, preventing accidental keystrokes in the wrong window.

### Smart IDE Mode & Font Ligatures
- **Auto-Indent Compensation**: Safely clears editor-inserted auto-indentation on new lines without deleting previous characters, keeping indentation accurate in VS Code and web code editors.
- **Bracket Compensation**: Cleans up phantom closing braces (`}`) inserted by IDEs.
- **Code Font Ligatures Toggle**: Visually renders operator pairs (`<=` → `≤`, `==` → `≡`) in the Typeflow text box without altering the actual characters typed (can be toggled in **Preferences → Smart IDE**).

### Human Authenticity Engine
- Variable keystroke delays, natural micro-pauses on punctuation, and periodic multi-second thinking breaks.
- Realistic adjacent-key and transposition typos with backspace corrections, plus Shift-hold casing slips.
- Word-burst acceleration on common keywords and frequent words.

### Floating Mini-Bar & System Tray
- Always-on-top compact **Mini-Bar** with Play/Pause, Stop, `Box` / `Clipboard` source toggle, quick Persona cycler, Sound FX mute toggle, and live WPM/progress metrics.
- System tray integration with quick snippet loading.

### Snippets Library & Template Tokens
Save reusable templates, import/export snippets as JSON, and insert dynamic tokens:
- `{{date}}`, `{{time}}`, `{{datetime}}`
- `{{clipboard}}`, `{{uuid}}`, `{{random_int:1000:9999}}`
- `{{pause:2000}}` (custom mid-typing delay in milliseconds)

### Mechanical Audio & Stealth Mode
- **Procedural Mechanical Audio**: Synthesized Blue, Brown, Red, and Laptop keystroke sound profiles via Web Audio.
- **Stealth Capture Invisibility**: Option to hide the Typeflow window from screen recordings and screen shares.

---

## Global Hotkeys

| Shortcut | Action |
| :--- | :--- |
| `F8` | Start typing / Pause / Resume |
| `Esc` | Stop typing immediately |
| `X` | Hide Typeflow to System Tray |

---

## Run & Build from Source

```bash
git clone https://github.com/sailesh-01/TypeFlow.git
cd TypeFlow
npm install
npm start
```

To package the standalone Windows installer and portable executable into `dist/`:

```bash
npm run dist
```

---

## License

MIT License — see [LICENSE](LICENSE) for details.
