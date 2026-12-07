const { app, BrowserWindow, ipcMain, globalShortcut, clipboard, Tray, Menu, nativeImage, nativeTheme, Notification, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { keyboard, mouse, Key } = require('@nut-tree-fork/nut-js');

// Enforce Dark Mode on Chromium Native Controls and native dropdown menus
try {
  app.commandLine.appendSwitch('force-dark-mode');
  nativeTheme.themeSource = 'dark';
} catch {}

// Enforce Single Instance Lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

keyboard.config.autoDelayMs = 0;
mouse.config.autoDelayMs = 0;

const DEFAULT_OPTS = {
  personality: 'normal', // 'beginner' | 'normal' | 'intermediate' | 'pro' | 'custom'
  minDelay: 75,
  maxDelay: 160,
  countdown: 3,
  newlines: 'enter', // enter | space | skip
  clickFirst: true,
  lockTarget: true, // Keep target field focused & prevent accidental focus loss
  humanRhythm: true, // Natural pauses on spaces, punctuation, and coding symbols
  thinkingBreaks: true, // Random 1.8s - 4.0s breaks every 3-7 lines
  source: 'box', // box | clipboard
  typoMode: true, // Human mistakes & corrections
  typoRate: 3.5, // 1 - 15%
  ideMode: true, // Smart IDE compatibility: auto-indent & bracket compensation
  ideIndentSize: 'auto', // auto | 4 | 2 | tab
  fontLigatures: true, // Visually combine coding operators like <=, >=, !=, => in editor
  wordBursts: true, // Speed acceleration on familiar words & keywords
  casingSlips: true, // Realistic Shift-hold slips (e.g. "THe" -> backspace -> "The")
  soundFx: false, // Mechanical keyboard audio feedback
  soundProfile: 'brown', // blue | brown | red | laptop
  soundVolume: 40, // 0 - 100%
  stealthCapture: false, // Invisible to screen recording / screen shares
  targetHwndOption: '0' // '0' for auto-detect, or specific HWND
};

// Personality (Persona) Archetypes
const PERSONALITIES = {
  beginner: {
    id: 'beginner',
    name: 'Beginner',
    label: '🐣 Beginner',
    speedDesc: '25-40 WPM',
    tagline: 'Hesitant keystrokes, frequent typos & thoughtful pauses',
    minDelay: 140,
    maxDelay: 280,
    typoRate: 6.5,
    thinkingBreaks: true,
    wordBursts: false,
    soundProfile: 'laptop',
    casingSlips: true
  },
  normal: {
    id: 'normal',
    name: 'Normal',
    label: '👤 Normal',
    speedDesc: '45-65 WPM',
    tagline: 'Natural conversational pace with authentic human variance',
    minDelay: 75,
    maxDelay: 160,
    typoRate: 3.5,
    thinkingBreaks: true,
    wordBursts: true,
    soundProfile: 'brown',
    casingSlips: true
  },
  intermediate: {
    id: 'intermediate',
    name: 'Intermediate',
    label: '⚡ Intermediate',
    speedDesc: '75-95 WPM',
    tagline: 'Brisk, fluid touch-typing with quick corrections',
    minDelay: 45,
    maxDelay: 100,
    typoRate: 2.0,
    thinkingBreaks: true,
    wordBursts: true,
    soundProfile: 'red',
    casingSlips: false
  },
  pro: {
    id: 'pro',
    name: 'Pro Developer',
    label: '🚀 Pro Developer',
    speedDesc: '110-140+ WPM',
    tagline: 'Blazing speed, rapid flow-state bursts & precision cadence',
    minDelay: 20,
    maxDelay: 55,
    typoRate: 0.8,
    thinkingBreaks: false,
    wordBursts: true,
    soundProfile: 'blue',
    casingSlips: false
  },
  custom: {
    id: 'custom',
    name: 'Custom',
    label: '⚙️ Custom',
    speedDesc: 'User Configured',
    tagline: 'Fine-tuned timing and parameters customized to your needs'
  }
};

// Physical QWERTY keyboard key adjacency map
const KEY_ADJACENCY = {
  q: 'wa', w: 'qesad', e: 'wsdr', r: 'edft', t: 'rfgy', y: 'tghu', u: 'yhji', i: 'ujko', o: 'iklp', p: 'ol',
  a: 'qwsz', s: 'awedxz', d: 'serfcx', f: 'drtgvc', g: 'ftyhbv', h: 'gyujnb', j: 'huikmn', k: 'jiolm', l: 'kop',
  z: 'asx', x: 'zsdc', c: 'xdfv', v: 'cfgb', b: 'vghn', n: 'bhjm', m: 'njk',
  1: '2q', 2: '13qw', 3: '24we', 4: '35er', 5: '46rt', 6: '57ty', 7: '68yu', 8: '79ui', 9: '80io', 0: '9op'
};

// Common keywords and frequent words for realistic typing bursts (flow states)
const BURST_WORDS = new Set([
  'function', 'return', 'const', 'let', 'var', 'import', 'export', 'default',
  'class', 'extends', 'async', 'await', 'switch', 'case', 'break', 'continue',
  'while', 'for', 'if', 'else', 'try', 'catch', 'finally', 'throw', 'new',
  'this', 'super', 'typeof', 'instanceof', 'void', 'null', 'undefined', 'true',
  'false', 'def', 'elif', 'pass', 'lambda', 'with', 'yield', 'global',
  'public', 'private', 'protected', 'static', 'interface', 'implements',
  'string', 'number', 'boolean', 'console', 'document', 'window',
  'the', 'and', 'that', 'have', 'for', 'not', 'with', 'you', 'this', 'but',
  'from', 'they', 'will', 'would', 'there', 'their', 'what', 'about', 'which'
]);

function getAdjacentTypo(ch) {
  const lower = ch.toLowerCase();
  const neighbors = KEY_ADJACENCY[lower];
  if (!neighbors) return null;
  const picked = neighbors[Math.floor(Math.random() * neighbors.length)];
  return ch === ch.toUpperCase() && ch !== lower ? picked.toUpperCase() : picked;
}

// WinGuard: Active foreground window tracking to prevent typing into other apps
let winguardProc = null;
let winguardQueue = [];

function initWinGuard() {
  const exePath = path.join(__dirname, 'winguard.exe');
  if (!fs.existsSync(exePath)) return;
  try {
    winguardProc = spawn(exePath, ['--stream'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    let buffer = '';
    winguardProc.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && winguardQueue.length > 0) {
          const cb = winguardQueue[0];
          const done = cb(trimmed);
          if (done !== false) {
            winguardQueue.shift();
          }
        }
      }
    });
    winguardProc.on('error', () => { winguardProc = null; });
    winguardProc.on('exit', () => { winguardProc = null; });
  } catch {
    winguardProc = null;
  }
}

function getActiveWindowInfo() {
  return new Promise((resolve) => {
    if (!winguardProc) {
      return resolve({ hwnd: 0, pid: 0, title: '' });
    }
    let cb = null;
    const timer = setTimeout(() => {
      if (cb) {
        const idx = winguardQueue.indexOf(cb);
        if (idx !== -1) winguardQueue.splice(idx, 1);
      }
      resolve({ hwnd: 0, pid: 0, title: '' });
    }, 150);

    cb = (line) => {
      clearTimeout(timer);
      const [hwndStr, pidStr, title] = line.split('|');
      resolve({
        hwnd: Number(hwndStr) || 0,
        pid: Number(pidStr) || 0,
        title: title || ''
      });
      return true;
    };
    winguardQueue.push(cb);

    try {
      winguardProc.stdin.write('get\n');
    } catch {
      clearTimeout(timer);
      const idx = winguardQueue.indexOf(cb);
      if (idx !== -1) winguardQueue.splice(idx, 1);
      resolve({ hwnd: 0, pid: 0, title: '' });
    }
  });
}

function listDesktopWindows() {
  return new Promise((resolve) => {
    if (!winguardProc) return resolve([]);
    const items = [];
    let cb = null;
    const timer = setTimeout(() => {
      if (cb) {
        const idx = winguardQueue.indexOf(cb);
        if (idx !== -1) winguardQueue.splice(idx, 1);
      }
      resolve(items);
    }, 600);

    cb = (line) => {
      if (line === 'END') {
        clearTimeout(timer);
        resolve(items);
        return true;
      }
      if (line.startsWith('ITEM|')) {
        const parts = line.slice(5).split('|');
        if (parts.length >= 4) {
          items.push({
            hwnd: parts[0],
            pid: Number(parts[1]) || 0,
            procName: parts[2],
            title: parts[3]
          });
        }
      }
      return false; // wait for END
    };
    winguardQueue.push(cb);

    try {
      winguardProc.stdin.write('list\n');
    } catch {
      clearTimeout(timer);
      const idx = winguardQueue.indexOf(cb);
      if (idx !== -1) winguardQueue.splice(idx, 1);
      resolve([]);
    }
  });
}

function focusWindow(hwnd) {
  return new Promise((resolve) => {
    if (!winguardProc || !hwnd) return resolve(false);
    let cb = null;
    const timer = setTimeout(() => {
      if (cb) {
        const idx = winguardQueue.indexOf(cb);
        if (idx !== -1) winguardQueue.splice(idx, 1);
      }
      resolve(false);
    }, 400);

    cb = (line) => {
      clearTimeout(timer);
      resolve(line === 'OK');
      return true;
    };
    winguardQueue.push(cb);

    try {
      winguardProc.stdin.write(`focus ${hwnd}\n`);
    } catch {
      clearTimeout(timer);
      const idx = winguardQueue.indexOf(cb);
      if (idx !== -1) winguardQueue.splice(idx, 1);
      resolve(false);
    }
  });
}

let win;
let miniWin = null;
let tray = null;
let isQuitting = false;
let typing = false;
let paused = false;
let abort = false;
let targetPoint = null;
let targetHwnd = 0;
let targetPid = 0;
let targetTitle = '';
let currentTyped = 0;
let currentTotal = 0;
let current = { text: '', opts: { ...DEFAULT_OPTS } };

function isTypeflowWindow(winInfo) {
  if (!winInfo || !winInfo.hwnd) return false;
  if (winInfo.pid === process.pid) return true;
  if (win && !win.isDestroyed()) {
    try {
      const handle = win.getNativeWindowHandle();
      const hwnd = process.arch === 'x64' ? Number(handle.readBigInt64LE(0)) : handle.readInt32LE(0);
      if (winInfo.hwnd === hwnd) return true;
    } catch {}
  }
  if (miniWin && !miniWin.isDestroyed()) {
    try {
      const handle = miniWin.getNativeWindowHandle();
      const hwnd = process.arch === 'x64' ? Number(handle.readBigInt64LE(0)) : handle.readInt32LE(0);
      if (winInfo.hwnd === hwnd) return true;
    } catch {}
  }
  return false;
}

const dataFile = () => path.join(app.getPath('userData'), 'typeflow.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const send = (s) => {
  if (win && !win.isDestroyed()) win.webContents.send('status', s);
  if (miniWin && !miniWin.isDestroyed()) miniWin.webContents.send('status', s);
};

function loadData() {
  try {
    const d = JSON.parse(fs.readFileSync(dataFile(), 'utf8'));
    return {
      text: d.text || '',
      snippets: Array.isArray(d.snippets) ? d.snippets : [],
      opts: { ...DEFAULT_OPTS, ...(d.opts || {}) }
    };
  } catch {
    return { text: '', snippets: [], opts: { ...DEFAULT_OPTS } };
  }
}

function stop() {
  abort = true;
  paused = false;
}

async function togglePause() {
  if (!typing) return;
  paused = !paused;
  if (!paused) {
    if (targetHwnd > 0) {
      await focusWindow(targetHwnd);
      await sleep(200);
    }
  }
  send({ state: paused ? 'paused' : 'resumed', typed: currentTyped, total: currentTotal });
}

async function typeChar(ch) {
  send({ state: 'keystroke', keyType: ch === ' ' ? 'space' : 'char', char: ch });
  if (ch === '\t') return keyboard.type(Key.Tab);
  return keyboard.type(ch);
}

async function typeBackspace() {
  send({ state: 'keystroke', keyType: 'backspace' });
  return keyboard.type(Key.Backspace);
}

async function typeEnter() {
  send({ state: 'keystroke', keyType: 'enter' });
  return keyboard.type(Key.Enter);
}

// Realistic human typing mistake simulation with multi-character slips and backspaces
async function simulateHumanMistake(chars, i, typeCharFn, typeBackspaceFn) {
  const ch = chars[i];
  const nextCh = chars[i + 1];
  const randType = Math.random();

  // Mode 1: Transposition typo (swap current and next letter, e.g. "th" -> "ht")
  if (randType < 0.45 && nextCh && nextCh !== '\n' && nextCh !== ' ' && nextCh !== ch && /[a-zA-Z0-9]/.test(ch) && /[a-zA-Z0-9]/.test(nextCh)) {
    await typeCharFn(nextCh);
    await sleep(rand(70, 130));
    await typeCharFn(ch);

    // 50% chance the fingers type 1 extra letter before the brain notices!
    const thirdCh = chars[i + 2];
    const typedExtra = (Math.random() < 0.5 && thirdCh && thirdCh !== '\n' && thirdCh !== ' ');
    if (typedExtra) {
      await sleep(rand(80, 140));
      await typeCharFn(thirdCh);
    }

    // Hesitation delay ("Oops, made a typo")
    await sleep(rand(260, 480));

    // Rapid backspaces to erase the mistake
    const backspaces = typedExtra ? 3 : 2;
    for (let b = 0; b < backspaces; b++) {
      await typeBackspaceFn();
      await sleep(rand(90, 150));
    }

    // Brief pause before typing correctly
    await sleep(rand(140, 260));
    return;
  }

  // Mode 2: Key slip with optional over-type
  const typo = getAdjacentTypo(ch);
  if (typo) {
    await typeCharFn(typo);

    // 40% chance of momentum typing the next character after the typo
    const overtyped = (Math.random() < 0.4 && nextCh && nextCh !== '\n' && nextCh !== ' ');
    if (overtyped) {
      await sleep(rand(70, 130));
      await typeCharFn(nextCh);
    }

    // Realization pause
    await sleep(rand(240, 460));

    // Backspacing
    const count = overtyped ? 2 : 1;
    for (let b = 0; b < count; b++) {
      await typeBackspaceFn();
      await sleep(rand(90, 140));
    }

    // Brief pause before retyping correct key
    await sleep(rand(120, 240));
  }
}

// Realistic Shift-key lingering mistake simulation (e.g. "THe" -> backspace -> "The")
async function simulateCasingSlip(chars, i, typeCharFn, typeBackspaceFn) {
  const ch = chars[i];
  const nextCh = chars[i + 1];
  if (!nextCh || !/[a-z]/.test(nextCh)) return false;

  await typeCharFn(ch);
  await sleep(rand(60, 110));
  await typeCharFn(nextCh.toUpperCase());

  // Realization pause: brain notices double-cap
  await sleep(rand(220, 380));

  // Backspace to erase wrong capital letter
  await typeBackspaceFn();

  // Recovery pause before typing lowercase correctly
  await sleep(rand(110, 220));
  await typeCharFn(nextCh);

  return true;
}

// Dynamic Template Parser & Tokenizer
function parseTemplate(str) {
  let out = str;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const dateTimeStr = `${dateStr} ${timeStr}`;

  out = out.replace(/\{\{date\}\}/gi, dateStr);
  out = out.replace(/\{\{time\}\}/gi, timeStr);
  out = out.replace(/\{\{datetime\}\}/gi, dateTimeStr);

  if (/\{\{clipboard\}\}/i.test(out)) {
    let clip = '';
    try { clip = clipboard.readText(); } catch {}
    out = out.replace(/\{\{clipboard\}\}/gi, clip);
  }

  out = out.replace(/\{\{uuid\}\}/gi, () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  });

  out = out.replace(/\{\{random_int:(\d+):(\d+)\}\}/gi, (_, min, max) => {
    const lo = parseInt(min, 10);
    const hi = parseInt(max, 10);
    return Math.floor(lo + Math.random() * (hi - lo + 1));
  });

  return out;
}

function tokenizeTemplate(rawText) {
  const expanded = parseTemplate(rawText);
  const tokens = [];
  const parts = expanded.split(/(\{\{pause:\d+\}\})/i);
  for (const part of parts) {
    const match = part.match(/\{\{pause:(\d+)\}\}/i);
    if (match) {
      tokens.push({ type: 'pause', ms: parseInt(match[1], 10) });
    } else if (part.length > 0) {
      for (const ch of part) {
        tokens.push({ type: 'char', char: ch });
      }
    }
  }
  return tokens;
}

async function run(fromUi) {
  if (typing) return;
  const o = current.opts;
  const rawText = (o.source === 'clipboard' ? clipboard.readText() : current.text).replace(/\r\n/g, '\n');
  if (!rawText) {
    return send({ state: 'error', message: 'Nothing to type. Add text or copy something first.' });
  }

  const MAX_TEXT_LENGTH = 1000000;
  if (rawText.length > MAX_TEXT_LENGTH) {
    return send({ state: 'error', message: 'Text exceeds maximum safety limit (1,000,000 characters).' });
  }

  const tokens = tokenizeTemplate(rawText);
  if (tokens.length === 0) {
    return send({ state: 'error', message: 'Nothing to type after template expansion.' });
  }

  const lo = Math.min(o.minDelay, o.maxDelay);
  const hi = Math.max(o.minDelay, o.maxDelay);
  const totalChars = tokens.filter((t) => t.type === 'char').length;
  let typed = 0;
  let skipped = 0;
  let typosCount = 0;
  let startTime = Date.now();

  typing = true;
  paused = false;
  abort = false;
  globalShortcut.register('Escape', stop);

  try {
    if (fromUi) {
      for (let i = o.countdown; i > 0 && !abort; i--) {
        send({ state: 'countdown', value: i });
        await sleep(1000);
      }
      if (abort) return;
      if (win && !win.isDestroyed()) win.minimize();
      await sleep(350);

      // Focus explicit target window if selected in options
      if (o.targetHwndOption && o.targetHwndOption !== '0') {
        const selectedHwnd = Number(o.targetHwndOption);
        if (selectedHwnd > 0) {
          await focusWindow(selectedHwnd);
          await sleep(250);
        }
      }

      const targetWin = await getActiveWindowInfo();
      if (!isTypeflowWindow(targetWin)) {
        targetHwnd = targetWin.hwnd;
        targetPid = targetWin.pid;
        targetTitle = targetWin.title;
      }
    } else {
      // Triggered via F8: capture current target window
      const targetWin = await getActiveWindowInfo();
      if (!isTypeflowWindow(targetWin)) {
        targetHwnd = targetWin.hwnd;
        targetPid = targetWin.pid;
        targetTitle = targetWin.title;
      }
    }

    // Capture target mouse coordinates
    try {
      targetPoint = await mouse.getPosition();
    } catch {
      targetPoint = null;
    }

    if (o.clickFirst && targetPoint) {
      await mouse.setPosition(targetPoint);
      await mouse.leftClick();
      await sleep(250);
      const postClickWin = await getActiveWindowInfo();
      if (postClickWin.hwnd > 0 && !isTypeflowWindow(postClickWin)) {
        targetHwnd = postClickWin.hwnd;
        targetPid = postClickWin.pid;
        targetTitle = postClickWin.title;
      }
    }

    // Tracking for multi-second human thinking breaks
    let linesSinceBreak = 0;
    let nextBreakThreshold = Math.floor(rand(3, 7)); // break every 3 to 6 lines
    startTime = Date.now();
    typosCount = 0;

    // Smart IDE indentation & bracket compensation
    let indentStep = 4;
    if (o.ideIndentSize === 2 || o.ideIndentSize === '2') {
      indentStep = 2;
    } else if (o.ideIndentSize === 'auto') {
      const indents = rawText.split('\n')
        .map(l => l.match(/^( +)[^ ]/))
        .filter(Boolean)
        .map(m => m[1].length);
      if (indents.some(len => len % 4 !== 0 && len % 2 === 0)) {
        indentStep = 2;
      }
    }
    let currentLine = '';
    let prevLineTrimmed = '';
    let prevLineIndent = 0;
    let burstActiveUntilIndex = -1;
    currentTyped = 0;
    currentTotal = totalChars;

    for (let i = 0; i < tokens.length && !abort; i++) {
      // Handle template pause token
      if (tokens[i].type === 'pause') {
        const pauseMs = tokens[i].ms;
        send({
          state: 'typing',
          message: `Template pause (${(pauseMs / 1000).toFixed(1)}s)...`,
          typed,
          total: totalChars,
          typos: typosCount,
          startTime
        });
        await sleep(pauseMs);
        continue;
      }

      // 1. SAFETY SHIELD: Active Foreground Window Guard
      // Check if target window lost focus (rate-limited check: every 10 chars or on newline/pause)
      const shouldCheckSafety = targetHwnd > 0 && (i === 0 || i % 10 === 0 || tokens[i].char === '\n');
      if (shouldCheckSafety) {
        const activeWin = await getActiveWindowInfo();
        if (activeWin.hwnd > 0 && activeWin.hwnd !== targetHwnd) {
          const isSameProcess = targetPid > 0 && activeWin.pid === targetPid;
          const isTypeflow = isTypeflowWindow(activeWin);
          if (!isSameProcess && !isTypeflow) {
            paused = true;
            const otherApp = activeWin.title ? `"${activeWin.title.slice(0, 28)}"` : 'another window';
            const targetName = targetTitle ? `"${targetTitle.slice(0, 28)}"` : 'target window';
            send({
              state: 'paused',
              message: `Safety Pause: Switched to ${otherApp}. Return to ${targetName} to continue.`,
              typed,
              total: totalChars,
              typos: typosCount,
              startTime
            });

            // Wait until user returns to target window or aborts
            while (paused && !abort) {
              await sleep(250);
              const checkWin = await getActiveWindowInfo();
              if (checkWin.hwnd === targetHwnd || (targetPid > 0 && checkWin.pid === targetPid)) {
                paused = false;
                send({ state: 'resumed', typed, total: totalChars });
                await sleep(150);
                break;
              }
            }
            if (abort) break;
          }
        }
      }

      // 2. Pause loop (user clicked Pause or pressed F8)
      while (paused && !abort) {
        send({ state: 'paused', typed, total: totalChars });
        await sleep(200);
      }
      if (abort) break;

      // 3. Split-screen protection: prevent typing into Typeflow itself
      if (win && !win.isDestroyed() && win.isFocused()) {
        paused = true;
        send({
          state: 'paused',
          message: 'Typeflow window focused. Click target field or press F8 to resume.',
          typed,
          total: totalChars
        });
        while (paused && !abort) {
          await sleep(200);
          if (!win || win.isDestroyed() || !win.isFocused()) {
            paused = false;
            await sleep(200);
            const refocused = await getActiveWindowInfo();
            if (refocused.hwnd > 0 && !isTypeflowWindow(refocused)) {
              targetHwnd = refocused.hwnd;
              targetPid = refocused.pid;
              targetTitle = refocused.title;
            }
            send({ state: 'resumed', typed, total: totalChars });
            break;
          }
        }
        if (abort) break;
      }

      const ch = tokens[i].char;
      try {
        // Detect Word Burst Start on word boundaries
        if (o.wordBursts && (i === 0 || tokens[i - 1]?.type === 'pause' || /\s/.test(tokens[i - 1]?.char || ' '))) {
          let wEnd = i;
          while (wEnd < tokens.length && tokens[wEnd].type === 'char' && /[a-zA-Z0-9_]/.test(tokens[wEnd].char)) {
            wEnd++;
          }
          if (wEnd > i) {
            const word = tokens.slice(i, wEnd).map((t) => t.char).join('').toLowerCase();
            if (BURST_WORDS.has(word)) {
              burstActiveUntilIndex = wEnd;
            }
          }
        }

        // Shift key & casing slip simulation (e.g. "THe" -> backspace -> "The")
        if (o.casingSlips && /[A-Z]/.test(ch) && (i === 0 || tokens[i - 1]?.type === 'pause' || /\s/.test(tokens[i - 1]?.char || ' ')) && Math.random() < 0.08) {
          const upcomingChars = [ch, tokens[i + 1]?.char];
          const handled = await simulateCasingSlip(upcomingChars, 0, typeChar, typeBackspace);
          if (handled) {
            typosCount++;
            currentLine += ch + (tokens[i + 1]?.char || '');
            i++;
            typed += 2;
            continue;
          }
        }

        if (ch === '\n') {
          prevLineTrimmed = currentLine.trim();
          const matchIndent = currentLine.match(/^([ \t]*)/);
          prevLineIndent = matchIndent ? matchIndent[1].length : 0;
          currentLine = '';

          if (o.newlines === 'enter') await typeEnter();
          else if (o.newlines === 'space') await keyboard.type(' ');

          // Smart IDE Auto-Indent Compensation
          if (o.ideMode && o.newlines === 'enter' && i < tokens.length - 1) {
            const openedBlock = /[{[(:]$/.test(prevLineTrimmed);
            if (prevLineIndent > 0 || openedBlock) {
              // Safely clear any auto-indentation inserted by the target editor without
              // ever crossing the line boundary or deleting previous-line characters:
              // 1. Insert a space so the line is guaranteed non-empty (prevents Backspace from eating \n).
              // 2. Shift+Home selects all whitespace from the cursor to column 0.
              // 3. Backspace deletes only the selected whitespace on the current line.
              await sleep(35);
              await keyboard.type(' ');
              await sleep(15);
              await keyboard.pressKey(Key.LeftShift);
              await keyboard.pressKey(Key.Home);
              await keyboard.releaseKey(Key.Home);
              await keyboard.releaseKey(Key.LeftShift);
              await sleep(15);
              await keyboard.type(Key.Backspace);
              await sleep(15);
            }
          }

          // Human Thinking Break: every 3-7 lines, take a realistic 1.8s - 3.8s break
          if (o.thinkingBreaks) {
            linesSinceBreak++;
            if (linesSinceBreak >= nextBreakThreshold) {
              const breakSec = rand(1.8, 3.8).toFixed(1);
              send({
                state: 'typing',
                message: `Thinking break (${breakSec}s)...`,
                typed,
                total: totalChars,
                typos: typosCount,
                startTime
              });
              await sleep(Number(breakSec) * 1000);
              linesSinceBreak = 0;
              nextBreakThreshold = Math.floor(rand(3, 7));
            }
          }
        } else {
          // Human Mistake Simulation (Transpositions, slips, and multi-backspaces)
          if (o.typoMode && Math.random() * 100 < (o.typoRate || 3.5)) {
            const upcomingChars = [ch, tokens[i + 1]?.char, tokens[i + 2]?.char];
            await simulateHumanMistake(upcomingChars, 0, typeChar, typeBackspace);
            typosCount++;
          }
          await typeChar(ch);
          currentLine += ch;

          // Smart IDE Bracket Compensation
          if (o.ideMode && ch === '{' && tokens[i + 1]?.char === '\n') {
            await sleep(rand(30, 50));
            await keyboard.type(Key.Delete);
          }
        }
        typed++;
      } catch {
        skipped++;
      }

      currentTyped = typed;
      if (i % 3 === 0 || i === tokens.length - 1) {
        send({
          state: 'typing',
          typed,
          total: totalChars,
          typos: typosCount,
          startTime
        });
      }

      // Natural Human Rhythm Pacing
      let charDelay = rand(lo, hi);
      if (o.wordBursts && i < burstActiveUntilIndex) {
        // Flow burst: 35% faster typing on familiar keywords
        charDelay = Math.max(16, Math.floor(charDelay * 0.65));
      } else if (o.wordBursts && i === burstActiveUntilIndex) {
        // Natural cognitive recovery breath after finishing a burst word
        charDelay += rand(60, 130);
      }
      if (o.humanRhythm) {
        if (ch === ' ') {
          charDelay += rand(70, 150); // Natural word boundary pause
        } else if ('.!?,;:'.includes(ch)) {
          charDelay += rand(190, 360); // Thought pause at punctuation
        } else if ('{}()[]<>=+-*/&|'.includes(ch)) {
          charDelay += rand(110, 240); // Symbol / finger stretch pause
        } else if (ch === '\n') {
          charDelay += rand(240, 420); // Line break pause
        }
      }
      await sleep(charDelay);
    }
  } catch (e) {
    send({ state: 'error', message: 'Typing failed: ' + e.message });
  } finally {
    typing = false;
    paused = false;
    const finalAbort = abort;
    abort = false;
    try { globalShortcut.unregister('Escape'); } catch {}
    currentTyped = typed;

    // Restore window first so renderer is visible and awake
    try {
      if (fromUi && win && !win.isDestroyed()) {
        if (win.isMinimized()) win.restore();
        win.show();
      }
    } catch {}

    const completionMsg = {
      state: finalAbort ? 'stopped' : 'done',
      typed,
      total: totalChars,
      skipped,
      typos: typosCount,
      elapsedMs: Math.max(0, Date.now() - startTime)
    };
    send(completionMsg);

    // Show native Windows notification if window is hidden, minimized, or in background
    try {
      const isBackgrounded = !win || win.isDestroyed() || !win.isVisible() || win.isMinimized();
      if (isBackgrounded && Notification.isSupported()) {
        new Notification({
          title: finalAbort ? 'Typeflow — Stopped' : 'Typeflow — Finished',
          body: `${typed} of ${totalChars} characters typed.${skipped ? ` (${skipped} skipped)` : ''}`,
          icon: path.join(__dirname, 'assets', 'icon.png')
        }).show();
      }
    } catch {}
  }
}

function createMiniWindow() {
  if (miniWin && !miniWin.isDestroyed()) {
    miniWin.show();
    miniWin.focus();
    return;
  }
  const { screen } = require('electron');
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  miniWin = new BrowserWindow({
    width: 410,
    height: 50,
    x: width - 430,
    y: height - 85,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  miniWin.setMenuBarVisibility(false);
  miniWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  miniWin.webContents.on('will-navigate', (e) => e.preventDefault());

  if (current.opts && current.opts.stealthCapture) {
    try { miniWin.setContentProtection(true); } catch {}
  }

  miniWin.loadFile(path.join(__dirname, 'renderer', 'mini.html'));

  miniWin.on('closed', () => {
    miniWin = null;
  });
}

function updateTrayMenu() {
  if (!tray || tray.isDestroyed()) return;

  const data = loadData();
  const snippets = data.snippets || [];
  const isWinVisible = win && !win.isDestroyed() && win.isVisible();

  const snippetMenuItems = snippets.length > 0
    ? snippets.map((s) => ({
        label: s.name.length > 30 ? s.name.slice(0, 27) + '…' : s.name,
        click: () => {
          current.text = s.text;
          current.opts.source = 'box';
          if (win && !win.isDestroyed()) {
            win.webContents.send('load-snippet', s);
          }
          run(false);
        }
      }))
    : [{ label: 'No snippets saved', enabled: false }];

  const contextMenu = Menu.buildFromTemplate([
    {
      label: isWinVisible ? 'Hide Typeflow' : 'Open Typeflow',
      click: () => toggleWindow()
    },
    { type: 'separator' },
    {
      label: 'Type Clipboard (F8)',
      click: () => {
        current.opts.source = 'clipboard';
        run(false);
      }
    },
    {
      label: 'Snippets',
      submenu: snippetMenuItems
    },
    { type: 'separator' },
    {
      label: 'Quit Typeflow',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
}

function createTray() {
  const trayIconPath = path.join(__dirname, 'assets', 'tray.png');
  const trayIcon = nativeImage.createFromPath(trayIconPath);
  tray = new Tray(trayIcon);
  tray.setToolTip('Typeflow — Auto-typer (F8 to Start/Pause)');

  tray.on('click', () => {
    toggleWindow();
  });

  tray.on('double-click', () => {
    if (win && !win.isDestroyed()) {
      win.show();
      win.focus();
    }
  });

  updateTrayMenu();
}

function toggleWindow() {
  if (!win || win.isDestroyed()) {
    createWindow();
    return;
  }
  if (win.isVisible() && !win.isMinimized()) {
    win.hide();
  } else {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    if (miniWin && !miniWin.isDestroyed()) {
      miniWin.close();
      miniWin = null;
    }
  }
  updateTrayMenu();
}

function createWindow() {
  nativeTheme.themeSource = 'dark';
  const iconPath = path.join(__dirname, 'assets', 'icon.png');

  win = new BrowserWindow({
    width: 980,
    height: 660,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#1b2230',
    title: 'Typeflow',
    icon: nativeImage.createFromPath(iconPath),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  win.setMenuBarVisibility(false);

  // Stealth: hide from screen recording if enabled
  if (current.opts && current.opts.stealthCapture) {
    try { win.setContentProtection(true); } catch {}
  }

  // Security: deny new window creation and restrict navigation
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  // Close-to-tray lifecycle
  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
      updateTrayMenu();
    }
  });

  win.on('restore', () => {
    if (miniWin && !miniWin.isDestroyed()) {
      miniWin.close();
      miniWin = null;
    }
    updateTrayMenu();
  });

  win.on('show', () => updateTrayMenu());
  win.on('hide', () => updateTrayMenu());

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

// Focus existing instance if a second instance attempts to launch
app.on('second-instance', () => {
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    if (!win.isVisible()) win.show();
    win.focus();
  }
});

app.whenReady().then(() => {
  initWinGuard();
  createWindow();
  createTray();
  current = { text: loadData().text, opts: loadData().opts };

  // F8 starts or pauses/resumes typing
  globalShortcut.register('F8', () => {
    if (!typing) {
      run(false);
    } else {
      togglePause();
    }
  });

  ipcMain.handle('load', () => loadData());
  ipcMain.handle('save', (e, d) => {
    fs.mkdirSync(path.dirname(dataFile()), { recursive: true });
    fs.writeFileSync(dataFile(), JSON.stringify(d, null, 2));
    updateTrayMenu();
    if (win && !win.isDestroyed() && e && e.sender !== win.webContents) {
      win.webContents.send('prefs-updated', d);
    }
    if (miniWin && !miniWin.isDestroyed() && e && e.sender !== miniWin.webContents) {
      miniWin.webContents.send('prefs-updated', d);
    }
  });
  ipcMain.on('sync', (_, s) => {
    current = { text: String(s.text || ''), opts: { ...DEFAULT_OPTS, ...s.opts } };
  });
  ipcMain.on('start', () => run(true));
  ipcMain.on('pause', () => {
    if (typing && !paused) {
      paused = true;
      send({ state: 'paused', typed: currentTyped, total: currentTotal });
    }
  });
  ipcMain.on('resume', async () => {
    if (typing && paused) {
      paused = false;
      if (targetHwnd > 0) {
        await focusWindow(targetHwnd);
        await sleep(200);
      }
      send({ state: 'resumed', typed: currentTyped, total: currentTotal });
    }
  });
  ipcMain.on('stop', stop);
  ipcMain.on('minimize-to-tray', () => {
    if (win && !win.isDestroyed()) win.hide();
  });
  ipcMain.on('quit-app', () => {
    isQuitting = true;
    app.quit();
  });

  // Stealth & Mini-Bar IPC handlers
  ipcMain.on('set-stealth', (_, enabled) => {
    if (win && !win.isDestroyed()) {
      try { win.setContentProtection(!!enabled); } catch {}
    }
    if (miniWin && !miniWin.isDestroyed()) {
      try { miniWin.setContentProtection(!!enabled); } catch {}
    }
  });

  ipcMain.on('open-mini-bar', () => {
    createMiniWindow();
    if (win && !win.isDestroyed() && win.isVisible()) {
      win.minimize();
    }
  });

  ipcMain.on('close-mini-bar', () => {
    if (miniWin && !miniWin.isDestroyed()) {
      miniWin.close();
      miniWin = null;
    }
  });

  ipcMain.on('restore-main', () => {
    if (miniWin && !miniWin.isDestroyed()) {
      miniWin.close();
      miniWin = null;
    }
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });

  // Target window management IPC handlers
  ipcMain.handle('list-windows', () => listDesktopWindows());
  ipcMain.handle('focus-window', (_, hwnd) => focusWindow(hwnd));
  ipcMain.handle('open-data-folder', () => {
    const p = dataFile();
    if (fs.existsSync(p)) {
      shell.showItemInFolder(p);
    } else {
      shell.openPath(path.dirname(p));
    }
  });

  // Snippets Export
  ipcMain.handle('export-snippets', async () => {
    const data = loadData();
    const snippets = data.snippets || [];
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Export Snippets',
      defaultPath: 'typeflow-snippets.json',
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, JSON.stringify(snippets, null, 2), 'utf8');
    return { success: true, count: snippets.length, filePath };
  });

  // Snippets Import
  ipcMain.handle('import-snippets', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: 'Import Snippets',
      properties: ['openFile'],
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    });
    if (canceled || !filePaths || filePaths.length === 0) return { canceled: true };

    try {
      const content = fs.readFileSync(filePaths[0], 'utf8');
      const parsed = JSON.parse(content);
      if (!Array.isArray(parsed)) {
        return { error: 'Invalid format: JSON file must contain an array of snippets.' };
      }

      const validSnippets = parsed.filter(s => s && typeof s.name === 'string' && typeof s.text === 'string');
      if (validSnippets.length === 0) {
        return { error: 'No valid snippets found in file. Each snippet needs a "name" and "text".' };
      }

      const data = loadData();
      const existing = data.snippets || [];
      let importedCount = 0;

      for (const item of validSnippets) {
        const isDuplicate = existing.some(e => e.name === item.name && e.text === item.text);
        if (!isDuplicate) {
          existing.push({ name: item.name.slice(0, 40), text: item.text });
          importedCount++;
        }
      }

      data.snippets = existing;
      fs.mkdirSync(path.dirname(dataFile()), { recursive: true });
      fs.writeFileSync(dataFile(), JSON.stringify(data, null, 2));
      updateTrayMenu();

      return { success: true, imported: importedCount, total: existing.length, snippets: existing };
    } catch (err) {
      return { error: 'Failed to read snippet file: ' + err.message };
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (winguardProc) {
    try {
      winguardProc.stdin.write('exit\n');
      winguardProc.kill();
    } catch {}
  }
});

app.on('window-all-closed', () => {
  if (isQuitting) {
    app.quit();
  }
});
