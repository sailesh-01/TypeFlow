const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.invoke('load'),
  save: (data) => ipcRenderer.invoke('save', data),
  sync: (state) => ipcRenderer.send('sync', state),
  start: () => ipcRenderer.send('start'),
  pause: () => ipcRenderer.send('pause'),
  resume: () => ipcRenderer.send('resume'),
  stop: () => ipcRenderer.send('stop'),
  minimizeToTray: () => ipcRenderer.send('minimize-to-tray'),
  quit: () => ipcRenderer.send('quit-app'),
  exportSnippets: () => ipcRenderer.invoke('export-snippets'),
  importSnippets: () => ipcRenderer.invoke('import-snippets'),
  listWindows: () => ipcRenderer.invoke('list-windows'),
  focusWindow: (hwnd) => ipcRenderer.invoke('focus-window', hwnd),
  setStealth: (enabled) => ipcRenderer.send('set-stealth', enabled),
  openDataFolder: () => ipcRenderer.invoke('open-data-folder'),
  openMiniBar: () => ipcRenderer.send('open-mini-bar'),
  closeMiniBar: () => ipcRenderer.send('close-mini-bar'),
  restoreMain: () => ipcRenderer.send('restore-main'),
  onStatus: (cb) => ipcRenderer.on('status', (_, s) => cb(s)),
  onLoadSnippet: (cb) => ipcRenderer.on('load-snippet', (_, s) => cb(s)),
  onPrefsUpdated: (cb) => ipcRenderer.on('prefs-updated', (_, d) => cb(d))
});
