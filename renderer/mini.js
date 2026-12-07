const $ = (id) => document.getElementById(id);
let isRunning = false;
let isPaused = false;
let currentData = { text: '', opts: {} };

function calculateWpm(typed, now) {
  if (!window.typingStartTime) window.typingStartTime = now;
  const elapsedMinutes = (now - window.typingStartTime) / 1000 / 60;
  if (elapsedMinutes <= 0.01) return 0;
  const words = typed / 5;
  return Math.round(words / elapsedMinutes);
}

function updateSourceUI(source) {
  const isClip = source === 'clipboard';
  $('sourceLabel').textContent = isClip ? 'Clip' : 'Box';
  $('srcClipIcon').style.display = isClip ? 'block' : 'none';
  $('srcBoxIcon').style.display = isClip ? 'none' : 'block';
  $('miniSource').title = isClip ? 'Source: Clipboard (click to switch to Text Box)' : 'Source: Text Box (click to switch to Clipboard)';
  $('miniSource').classList.toggle('active-clip', isClip);
}

function updateSoundUI(soundOn) {
  $('soundOnIcon').style.display = soundOn ? 'block' : 'none';
  $('soundOffIcon').style.display = soundOn ? 'none' : 'block';
  $('miniSound').title = soundOn ? 'Keyboard Sound FX: ON (click to mute)' : 'Keyboard Sound FX: Muted (click to enable)';
  $('miniSound').classList.toggle('active-sound', !!soundOn);
  if (window.keyboardSound) {
    window.keyboardSound.enabled = !!soundOn;
  }
}

const PERSONA_LABELS = {
  beginner: '🐣 Beginner',
  normal: '👤 Normal',
  intermediate: '⚡ Intermed',
  pro: '🚀 Pro Dev',
  custom: '⚙️ Custom'
};

const PERSONA_ARCHETYPES = {
  beginner: { minDelay: 140, maxDelay: 280, typoRate: 6.5, thinkingBreaks: true, wordBursts: false, soundProfile: 'laptop', casingSlips: true },
  normal: { minDelay: 75, maxDelay: 160, typoRate: 3.5, thinkingBreaks: true, wordBursts: true, soundProfile: 'brown', casingSlips: true },
  intermediate: { minDelay: 45, maxDelay: 100, typoRate: 2.0, thinkingBreaks: true, wordBursts: true, soundProfile: 'red', casingSlips: false },
  pro: { minDelay: 20, maxDelay: 55, typoRate: 0.8, thinkingBreaks: false, wordBursts: true, soundProfile: 'blue', casingSlips: false }
};

const PERSONA_CYCLE = ['beginner', 'normal', 'intermediate', 'pro'];

function updatePersonaUI(personaId) {
  const label = PERSONA_LABELS[personaId] || '⚙️ Custom';
  if ($('personaLabel')) $('personaLabel').textContent = label;
  if ($('miniPersonaChip')) $('miniPersonaChip').title = `Personality: ${label} (Click to cycle)`;
}

// 1. Play / Pause Control
$('miniPlay').onclick = () => {
  if (!isRunning) {
    window.typingStartTime = Date.now();
    window.api.start();
  } else if (isPaused) {
    window.api.resume();
  } else {
    window.api.pause();
  }
};

// 2. Stop Control
$('miniStop').onclick = () => {
  window.api.stop();
};

// 3. Quick Source Toggle (Box vs Clipboard)
$('miniSource').onclick = () => {
  const currentSrc = currentData.opts.source || 'box';
  const newSrc = currentSrc === 'clipboard' ? 'box' : 'clipboard';
  currentData.opts.source = newSrc;
  updateSourceUI(newSrc);
  window.api.sync(currentData);
  window.api.save(currentData);
};

// 4. Quick Sound FX Toggle
$('miniSound').onclick = () => {
  const newSound = !currentData.opts.soundFx;
  currentData.opts.soundFx = newSound;
  updateSoundUI(newSound);
  window.api.sync(currentData);
  window.api.save(currentData);
};

// 5. Quick Personality Cycle Toggle
if ($('miniPersonaChip')) {
  $('miniPersonaChip').onclick = () => {
    const currentP = currentData.opts.personality || 'normal';
    const idx = PERSONA_CYCLE.indexOf(currentP);
    const nextP = PERSONA_CYCLE[(idx + 1) % PERSONA_CYCLE.length];
    currentData.opts.personality = nextP;
    Object.assign(currentData.opts, PERSONA_ARCHETYPES[nextP]);
    updatePersonaUI(nextP);
    if (window.keyboardSound && currentData.opts.soundProfile) {
      window.keyboardSound.setProfile(currentData.opts.soundProfile);
    }
    window.api.sync(currentData);
    window.api.save(currentData);
  };
}

// 6. Expand & Close
$('miniExpand').onclick = () => {
  window.api.restoreMain();
  window.api.closeMiniBar();
};

$('miniClose').onclick = () => {
  window.api.closeMiniBar();
};

// 7. Real-time Status IPC Listener
window.api.onStatus((s) => {
  if (s.state === 'keystroke') {
    if (window.keyboardSound) {
      window.keyboardSound.playKeystroke(s.keyType);
    }
    return;
  }

  const pill = $('miniPill');
  const fill = $('miniFill');
  const text = $('miniText');
  const playIcon = $('playIcon');
  const pauseIcon = $('pauseIcon');
  const metrics = $('miniMetrics');

  pill.classList.remove('done', 'paused', 'stopped');

  if (s.state === 'countdown') {
    isRunning = true;
    isPaused = false;
    window.typingStartTime = Date.now();
    playIcon.style.display = 'none';
    pauseIcon.style.display = 'block';
    fill.style.width = '0%';
    text.textContent = `Starting in ${s.value}s...`;
    metrics.textContent = `${s.value}s`;
  } else if (s.state === 'typing' || s.state === 'resumed') {
    isRunning = true;
    isPaused = false;
    playIcon.style.display = 'none';
    pauseIcon.style.display = 'block';
    const pct = s.total ? Math.round((s.typed / s.total) * 100) : 0;
    fill.style.width = `${pct}%`;
    text.textContent = s.message || `Typing ${s.typed}/${s.total}`;
    const wpm = calculateWpm(s.typed, Date.now());
    metrics.textContent = `${pct}%${wpm > 0 ? ` • ${wpm} WPM` : ''}`;
  } else if (s.state === 'paused') {
    isRunning = true;
    isPaused = true;
    pill.classList.add('paused');
    playIcon.style.display = 'block';
    pauseIcon.style.display = 'none';
    text.textContent = s.message || 'Paused';
    metrics.textContent = 'Paused';
  } else if (s.state === 'done') {
    isRunning = false;
    isPaused = false;
    pill.classList.add('done');
    playIcon.style.display = 'block';
    pauseIcon.style.display = 'none';
    fill.style.width = '100%';
    text.textContent = `Finished (${s.typed} chars)`;
    const overallWpm = s.elapsedMs && s.elapsedMs > 0
      ? Math.round((s.typed / 5) / (s.elapsedMs / 1000 / 60))
      : 0;
    metrics.textContent = overallWpm > 0 ? `${overallWpm} WPM` : '100%';
  } else if (s.state === 'stopped') {
    isRunning = false;
    isPaused = false;
    pill.classList.add('stopped');
    playIcon.style.display = 'block';
    pauseIcon.style.display = 'none';
    text.textContent = `Stopped (${s.typed || 0})`;
    metrics.textContent = 'Stopped';
  } else if (s.state === 'error') {
    isRunning = false;
    isPaused = false;
    playIcon.style.display = 'block';
    pauseIcon.style.display = 'none';
    text.textContent = s.message || 'Error';
    metrics.textContent = 'Err';
  }
});

// Load preferences from main on start
window.api.load().then((d) => {
  if (d) {
    currentData = d;
    if (d.opts) {
      updateSourceUI(d.opts.source || 'box');
      updateSoundUI(!!d.opts.soundFx);
      updatePersonaUI(d.opts.personality || 'normal');
      if (window.keyboardSound) {
        window.keyboardSound.setProfile(d.opts.soundProfile || 'blue');
        window.keyboardSound.setVolume(d.opts.soundVolume || 40);
      }
    }
  }
});

if (window.api.onPrefsUpdated) {
  window.api.onPrefsUpdated((d) => {
    if (d && d.opts) {
      currentData = d;
      updateSourceUI(d.opts.source || 'box');
      updateSoundUI(!!d.opts.soundFx);
      updatePersonaUI(d.opts.personality || 'normal');
      if (window.keyboardSound && d.opts.soundProfile) {
        window.keyboardSound.setProfile(d.opts.soundProfile);
      }
    }
  });
}
