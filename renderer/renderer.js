const $ = (id) => document.getElementById(id);
let snippets = [];
let isPaused = false;
const wpmHistory = [];

function calculateWpm(typed, timestamp) {
  wpmHistory.push({ time: timestamp, typed });
  while (wpmHistory.length > 1 && timestamp - wpmHistory[0].time > 3500) {
    wpmHistory.shift();
  }
  if (wpmHistory.length < 2) return 0;
  const dt = (timestamp - wpmHistory[0].time) / 1000 / 60;
  const dChars = typed - wpmHistory[0].typed;
  if (dt <= 0 || dChars <= 0) return 0;
  return Math.round((dChars / 5) / dt);
}

function formatEta(typed, total, startTime) {
  if (!typed || !total || typed >= total) return '0s';
  const elapsedMs = Date.now() - (startTime || Date.now());
  if (elapsedMs < 800 || typed < 4) return 'Calculating...';
  const msPerChar = elapsedMs / typed;
  const remainingChars = total - typed;
  const remainingSec = Math.round((remainingChars * msPerChar) / 1000);
  if (remainingSec < 60) return `${remainingSec}s`;
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${mins}m ${secs}s`;
}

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
    tagline: 'Brisk, fluid touch-typing with quick typo corrections',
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

const readOpts = () => ({
  personality: $('personalitySelect') ? $('personalitySelect').value : 'normal',
  minDelay: Number($('min').value) || 0,
  maxDelay: Number($('max').value) || 0,
  countdown: Number($('cd').value) || 0,
  newlines: $('nl').value,
  clickFirst: $('click').checked,
  lockTarget: $('lockTarget').checked,
  humanRhythm: $('rhythm').checked,
  thinkingBreaks: $('breaks').checked,
  source: (document.querySelector('input[name=src]:checked') || {}).value || 'box',
  typoMode: $('typo').checked,
  typoRate: Number($('typoRate').value) || 3.5,
  ideMode: $('ideMode').checked,
  ideIndentSize: $('ideIndentSize').value || 'auto',
  fontLigatures: $('fontLigatures') ? $('fontLigatures').checked : true,
  wordBursts: $('wordBursts').checked,
  casingSlips: $('casingSlips').checked,
  soundFx: $('soundFx').checked,
  soundProfile: $('soundProfile').value,
  soundVolume: Number($('soundVolume').value) || 40,
  stealthCapture: $('stealthCapture').checked,
  targetHwndOption: $('targetWindow') ? $('targetWindow').value : '0'
});

function updateCounts(text) {
  const chars = text.length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  $('count').textContent = `${chars} chars • ${words} words`;
}

function persist() {
  const state = { text: $('text').value, opts: readOpts() };
  updateCounts(state.text);
  window.api.sync(state);
  window.api.save({ ...state, snippets });
}

function updatePersonalityUI(personaId) {
  const p = PERSONALITIES[personaId] || PERSONALITIES.custom;

  // 1. Dropdown
  if ($('personalitySelect')) {
    $('personalitySelect').value = personaId in PERSONALITIES ? personaId : 'custom';
  }

  // 2. Header Badge
  if ($('personaBadge')) {
    $('personaBadge').textContent = p.label;
    $('personaBadge').title = `Active Personality: ${p.name} (${p.speedDesc}) - Click to change`;
  }

  // 3. Modal Persona Cards
  document.querySelectorAll('.persona-card').forEach((card) => {
    const cardId = card.getAttribute('data-personality');
    card.classList.toggle('active', cardId === personaId);
  });
}

function applyPersonality(key, { persist: shouldPersist = true } = {}) {
  const p = PERSONALITIES[key];
  if (!p) return;

  if (key !== 'custom') {
    $('min').value = p.minDelay;
    $('max').value = p.maxDelay;
    $('typo').checked = p.typoRate > 0;
    $('typoRate').value = p.typoRate;
    $('typoRateRow').classList.toggle('disabled', !$('typo').checked);
    $('breaks').checked = p.thinkingBreaks;
    $('wordBursts').checked = p.wordBursts;
    $('casingSlips').checked = p.casingSlips;
    $('soundProfile').value = p.soundProfile;
    if (window.keyboardSound) {
      window.keyboardSound.setProfile(p.soundProfile);
    }
  }

  updatePersonalityUI(key);

  if (shouldPersist) {
    persist();
  }
}

function checkPersonalityMatch() {
  const min = Number($('min').value);
  const max = Number($('max').value);
  const typoRate = Number($('typoRate').value);
  const typoMode = $('typo').checked;
  const breaks = $('breaks').checked;
  const bursts = $('wordBursts').checked;
  const casing = $('casingSlips').checked;

  for (const [key, p] of Object.entries(PERSONALITIES)) {
    if (key === 'custom') continue;
    if (
      p.minDelay === min &&
      p.maxDelay === max &&
      Math.abs(p.typoRate - typoRate) < 0.01 &&
      (p.typoRate > 0 === typoMode) &&
      p.thinkingBreaks === breaks &&
      p.wordBursts === bursts &&
      p.casingSlips === casing
    ) {
      updatePersonalityUI(key);
      return;
    }
  }

  // Doesn't match an archetype exactly -> Custom
  updatePersonalityUI('custom');
}

function renderSnippets() {
  const list = $('snippets');
  list.replaceChildren();
  $('snipEmpty').hidden = snippets.length > 0;
  snippets.forEach((s, i) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = s.name;
    name.title = s.text.slice(0, 120);

    const use = document.createElement('button');
    use.type = 'button';
    use.textContent = 'Use';
    use.onclick = () => {
      $('text').value = s.text;
      const boxRadio = document.querySelector('input[name=src][value=box]');
      if (boxRadio) boxRadio.checked = true;
      persist();
    };

    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = 'Delete';
    del.onclick = () => {
      snippets.splice(i, 1);
      renderSnippets();
      persist();
    };

    li.append(name, use, del);
    list.append(li);
  });
}

async function refreshWindowList(selectedHwnd = '0') {
  const select = $('targetWindow');
  if (!select) return;
  const currentVal = selectedHwnd !== undefined ? String(selectedHwnd) : (select.value || '0');
  try {
    const windows = await window.api.listWindows();
    select.replaceChildren();

    const autoOpt = document.createElement('option');
    autoOpt.value = '0';
    autoOpt.textContent = 'Auto-detect active window';
    select.appendChild(autoOpt);

    if (Array.isArray(windows)) {
      windows.forEach((w) => {
        const opt = document.createElement('option');
        opt.value = String(w.hwnd);
        const title = w.title && w.title.length > 28 ? w.title.slice(0, 26) + '…' : (w.title || 'Window');
        opt.textContent = `${w.procName} — ${title}`;
        select.appendChild(opt);
      });
    }
    select.value = currentVal;
    if (select.value !== currentVal) {
      select.value = '0';
    }
  } catch {}
}

function setStatus(s) {
  if (s.state === 'keystroke') {
    if (window.keyboardSound) {
      window.keyboardSound.playKeystroke(s.keyType);
    }
    return;
  }

  const bar = $('status');
  const fill = $('fill');
  const text = $('statusText');
  const pauseBtn = $('pause');
  
  bar.className = 'infobar';
  const running = s.state === 'countdown' || s.state === 'typing' || s.state === 'paused' || s.state === 'resumed';
  
  $('start').disabled = running;
  $('stop').disabled = !running;
  pauseBtn.disabled = !running;

  if (s.state === 'countdown') {
    bar.classList.add('typing');
    isPaused = false;
    pauseBtn.textContent = 'Pause';
    text.textContent = 'Target countdown: starting in ' + s.value + 's. Move mouse over field.';
    $('liveWpm').textContent = '0 WPM';
    $('liveEta').textContent = `${s.value}s`;
    $('liveTypos').textContent = '0';
    $('livePct').textContent = '0%';
  } else if (s.state === 'typing' || s.state === 'resumed') {
    bar.classList.add('typing');
    isPaused = false;
    pauseBtn.textContent = 'Pause';
    const pct = s.total ? Math.round((s.typed / s.total) * 100) : 0;
    fill.style.width = pct + '%';
    text.textContent = s.message || ('Typing ' + s.typed + ' of ' + s.total + ' characters...');

    const wpm = calculateWpm(s.typed, Date.now());
    $('liveWpm').textContent = `${wpm} WPM`;
    $('liveEta').textContent = formatEta(s.typed, s.total, s.startTime);
    $('liveTypos').textContent = s.typos !== undefined ? s.typos : '0';
    $('livePct').textContent = `${pct}%`;
  } else if (s.state === 'paused') {
    bar.classList.add('paused');
    isPaused = true;
    pauseBtn.textContent = 'Resume';
    if (s.total) {
      fill.style.width = (s.typed / s.total) * 100 + '%';
      text.textContent = s.message || ('Paused at ' + s.typed + ' of ' + s.total + ' characters. Press F8 to resume.');
    } else {
      text.textContent = s.message || 'Paused. Press F8 or click Resume to continue.';
    }
    $('liveEta').textContent = 'Paused';
  } else if (s.state === 'done') {
    bar.classList.add('done');
    isPaused = false;
    $('start').disabled = false;
    $('stop').disabled = true;
    pauseBtn.disabled = true;
    pauseBtn.textContent = 'Pause';
    fill.style.width = '100%';
    const skip = s.skipped ? ' (' + s.skipped + ' skipped)' : '';
    text.textContent = 'Finished: ' + s.typed + ' characters typed.' + skip;
    
    const overallWpm = s.elapsedMs && s.elapsedMs > 0
      ? Math.round((s.typed / 5) / (s.elapsedMs / 1000 / 60))
      : 0;
    $('liveWpm').textContent = overallWpm > 0 ? `${overallWpm} WPM (avg)` : 'Done';
    $('liveEta').textContent = '0s';
    $('liveTypos').textContent = s.typos !== undefined ? s.typos : '0';
    $('livePct').textContent = '100%';
  } else if (s.state === 'stopped') {
    bar.classList.add('stopped');
    isPaused = false;
    $('start').disabled = false;
    $('stop').disabled = true;
    pauseBtn.disabled = true;
    pauseBtn.textContent = 'Pause';
    if (s.total && s.total > 0) {
      fill.style.width = Math.round((s.typed / s.total) * 100) + '%';
      $('livePct').textContent = Math.round((s.typed / s.total) * 100) + '%';
    }
    text.textContent = 'Stopped: ' + s.typed + ' of ' + s.total + ' characters typed.';
    $('liveEta').textContent = 'Stopped';
  } else if (s.state === 'error') {
    bar.classList.add('error');
    isPaused = false;
    $('start').disabled = false;
    $('stop').disabled = true;
    pauseBtn.disabled = true;
    pauseBtn.textContent = 'Pause';
    text.textContent = s.message;
  }
}

async function init() {
  const d = await window.api.load();
  snippets = d.snippets || [];
  $('text').value = d.text || '';
  $('min').value = d.opts.minDelay !== undefined ? d.opts.minDelay : 75;
  $('max').value = d.opts.maxDelay !== undefined ? d.opts.maxDelay : 160;
  $('cd').value = d.opts.countdown !== undefined ? d.opts.countdown : 3;
  $('nl').value = d.opts.newlines || 'enter';
  $('click').checked = d.opts.clickFirst !== false;
  $('lockTarget').checked = d.opts.lockTarget !== false;
  $('rhythm').checked = d.opts.humanRhythm !== false;
  $('breaks').checked = d.opts.thinkingBreaks !== false;
  $('typo').checked = d.opts.typoMode !== false;
  $('typoRate').value = d.opts.typoRate || 3.5;
  $('typoRateRow').classList.toggle('disabled', !$('typo').checked);
  $('ideMode').checked = d.opts.ideMode !== false;
  $('ideIndentSize').value = d.opts.ideIndentSize || 'auto';
  $('ideSizeRow').classList.toggle('disabled', !$('ideMode').checked);
  if ($('fontLigatures')) {
    $('fontLigatures').checked = d.opts.fontLigatures !== false;
    $('text').classList.toggle('no-ligatures', !$('fontLigatures').checked);
  }
  $('wordBursts').checked = d.opts.wordBursts !== false;
  $('casingSlips').checked = d.opts.casingSlips !== false;
  $('soundFx').checked = !!d.opts.soundFx;
  $('soundProfile').value = d.opts.soundProfile || 'blue';
  $('soundVolume').value = d.opts.soundVolume !== undefined ? d.opts.soundVolume : 40;
  $('soundVolumeVal').textContent = `${$('soundVolume').value}%`;
  $('soundGroup').classList.toggle('disabled', !$('soundFx').checked);
  $('stealthCapture').checked = !!d.opts.stealthCapture;

  await refreshWindowList(d.opts.targetHwndOption);

  if (window.keyboardSound) {
    window.keyboardSound.enabled = $('soundFx').checked;
    window.keyboardSound.setProfile($('soundProfile').value);
    window.keyboardSound.setVolume($('soundVolume').value);
  }

  const savedPersonality = d.opts.personality || 'normal';
  updatePersonalityUI(savedPersonality);
  checkPersonalityMatch();

  const targetRadio = document.querySelector('input[name=src][value=' + (d.opts.source || 'box') + ']');
  if (targetRadio) targetRadio.checked = true;

  renderSnippets();
  persist();
}

if ($('personalitySelect')) {
  $('personalitySelect').addEventListener('change', () => {
    const val = $('personalitySelect').value;
    applyPersonality(val);
  });
}

['text', 'min', 'max', 'cd', 'nl', 'click', 'lockTarget', 'rhythm', 'breaks', 'typo', 'typoRate', 'ideMode', 'ideIndentSize', 'fontLigatures', 'wordBursts', 'casingSlips', 'soundFx', 'soundProfile', 'soundVolume', 'stealthCapture', 'targetWindow'].forEach((id) => {
  $(id).addEventListener('input', () => {
    if (['min', 'max', 'typo', 'typoRate', 'breaks', 'wordBursts', 'casingSlips', 'soundProfile'].includes(id)) {
      checkPersonalityMatch();
    }
    if (id === 'fontLigatures') {
      $('text').classList.toggle('no-ligatures', !$('fontLigatures').checked);
    }
    if (id === 'typo') {
      $('typoRateRow').classList.toggle('disabled', !$('typo').checked);
    }
    if (id === 'ideMode') {
      $('ideSizeRow').classList.toggle('disabled', !$('ideMode').checked);
    }
    if (id === 'soundFx') {
      $('soundGroup').classList.toggle('disabled', !$('soundFx').checked);
      if (window.keyboardSound) window.keyboardSound.enabled = $('soundFx').checked;
    }
    if (id === 'soundProfile') {
      if (window.keyboardSound) window.keyboardSound.setProfile($('soundProfile').value);
    }
    if (id === 'soundVolume') {
      $('soundVolumeVal').textContent = `${$('soundVolume').value}%`;
      if (window.keyboardSound) window.keyboardSound.setVolume($('soundVolume').value);
    }
    if (id === 'stealthCapture') {
      window.api.setStealth($('stealthCapture').checked);
    }
    persist();
  });
});

// Template Token Pills Insertion
document.querySelectorAll('.tag-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tag = btn.getAttribute('data-tag');
    if (!tag) return;
    const textarea = $('text');
    if (!textarea) return;

    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const before = textarea.value.substring(0, start);
    const after = textarea.value.substring(end);

    textarea.value = before + tag + after;
    textarea.selectionStart = textarea.selectionEnd = start + tag.length;
    textarea.focus();

    const boxRadio = document.querySelector('input[name=src][value=box]');
    if (boxRadio && !boxRadio.checked) {
      boxRadio.checked = true;
    }

    persist();
  });
});

$('refreshWindows').onclick = () => refreshWindowList();
$('toMini').onclick = () => window.api.openMiniBar();
document.querySelectorAll('input[name=src]').forEach((r) => r.addEventListener('change', persist));

$('start').onclick = () => { $('fill').style.width = '0'; window.api.start(); };
$('pause').onclick = () => {
  if (isPaused) {
    window.api.resume();
  } else {
    window.api.pause();
  }
};
$('stop').onclick = () => window.api.stop();
$('toTray').onclick = () => window.api.minimizeToTray();
$('snipSave').onclick = () => {
  const name = $('snipName').value.trim();
  const text = $('text').value;
  if (!name || !text) return;
  snippets.push({ name, text });
  $('snipName').value = '';
  renderSnippets();
  persist();
};

$('snipExport').onclick = async () => {
  const res = await window.api.exportSnippets();
  if (res && res.success) {
    const text = $('statusText');
    text.textContent = `Exported ${res.count} snippets to ${res.filePath}`;
  }
};

$('snipImport').onclick = async () => {
  const res = await window.api.importSnippets();
  if (res && res.success) {
    snippets = res.snippets;
    renderSnippets();
    persist();
    const text = $('statusText');
    text.textContent = `Imported ${res.imported} new snippets (${res.total} total).`;
  } else if (res && res.error) {
    const text = $('statusText');
    text.className = 'error';
    text.textContent = res.error;
  }
};

window.api.onStatus(setStatus);
if (window.api.onLoadSnippet) {
  window.api.onLoadSnippet((s) => {
    $('text').value = s.text;
    const boxRadio = document.querySelector('input[name=src][value=box]');
    if (boxRadio) boxRadio.checked = true;
    persist();
  });
}

if (window.api.onPrefsUpdated) {
  window.api.onPrefsUpdated((d) => {
    if (d && d.opts) {
      if (d.opts.personality) {
        applyPersonality(d.opts.personality, { persist: false });
      }
      if (d.opts.source) {
        const targetRadio = document.querySelector('input[name=src][value=' + d.opts.source + ']');
        if (targetRadio) targetRadio.checked = true;
      }
      if (d.opts.soundFx !== undefined) {
        $('soundFx').checked = !!d.opts.soundFx;
        $('soundGroup').classList.toggle('disabled', !$('soundFx').checked);
        if (window.keyboardSound) window.keyboardSound.enabled = $('soundFx').checked;
      }
    }
  });
}
// Settings & About Modal Logic
const modal = $('settingsModal');
function openSettingsModal() {
  if (modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  }
}

function closeSettingsModal() {
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }
}

function openModalWithTab(tabId) {
  openSettingsModal();
  if (tabId) {
    document.querySelectorAll('.modal-tab').forEach((t) => {
      const match = t.getAttribute('data-tab') === tabId;
      t.classList.toggle('active', match);
    });
    document.querySelectorAll('.modal-tab-pane').forEach((p) => {
      p.classList.toggle('active', p.id === tabId);
    });
  }
}

const openSettingsBtn = $('openSettings');
if (openSettingsBtn) openSettingsBtn.onclick = () => openModalWithTab('tab-personalities');

const openGuideBtn = $('openGuide');
if (openGuideBtn) openGuideBtn.onclick = () => openModalWithTab('tab-guide');

const openAboutBtn = $('openAbout');
if (openAboutBtn) openAboutBtn.onclick = () => openModalWithTab('tab-about');

const personaBadge = $('personaBadge');
if (personaBadge) personaBadge.onclick = () => openModalWithTab('tab-personalities');

const quickSettingsLink = $('quickSettingsLink');
if (quickSettingsLink) quickSettingsLink.onclick = () => openModalWithTab('tab-personalities');

// Persona Cards in Preferences Modal
document.querySelectorAll('.persona-card').forEach((card) => {
  const selectPersona = () => {
    const key = card.getAttribute('data-personality');
    if (key) {
      applyPersonality(key);
    }
  };
  card.addEventListener('click', selectPersona);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectPersona();
    }
  });
});

const closeSettingsBtn = $('closeSettings');
if (closeSettingsBtn) closeSettingsBtn.onclick = closeSettingsModal;

const closeSettingsBtnBottom = $('closeSettingsBtn');
if (closeSettingsBtnBottom) closeSettingsBtnBottom.onclick = closeSettingsModal;

if (modal) {
  modal.onclick = (e) => {
    if (e.target === modal) {
      closeSettingsModal();
    }
  };
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal && modal.classList.contains('open')) {
    e.stopPropagation();
    closeSettingsModal();
  }
});

// Modal Tab Switching
document.querySelectorAll('.modal-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.modal-tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.modal-tab-pane').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    const targetPaneId = tab.getAttribute('data-tab');
    const targetPane = $(targetPaneId);
    if (targetPane) targetPane.classList.add('active');
  });
});

// Test sound preview inside settings
const testSoundBtn = $('testSoundBtn');
if (testSoundBtn) {
  testSoundBtn.onclick = () => {
    if (window.keyboardSound) {
      window.keyboardSound.playKeystroke('char');
    }
  };
}

// About tab actions
const openDataFolderBtn = $('openDataFolderBtn');
if (openDataFolderBtn) {
  openDataFolderBtn.onclick = () => {
    if (window.api.openDataFolder) {
      window.api.openDataFolder();
    }
  };
}

const copyAboutInfoBtn = $('copyAboutInfoBtn');
if (copyAboutInfoBtn) {
  copyAboutInfoBtn.onclick = () => {
    const text = `Typeflow Desktop v0.1.0\nPlatform: Windows x64\nEngine: Electron 33 • Node 20 • Chrome 130\nInput Driver: Nut.js 4.2\nSafety Guard: WinGuard 1.0 (Native C# P/Invoke)\nPrivacy: 100% Offline & Local\nStorage: %APPDATA%\\typeflow\\typeflow.json`;
    navigator.clipboard.writeText(text);
    const orig = copyAboutInfoBtn.innerHTML;
    copyAboutInfoBtn.textContent = 'Copied! ✓';
    setTimeout(() => { copyAboutInfoBtn.innerHTML = orig; }, 2000);
  };
}

init();
