const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vectraDesktop', {
  isDesktop: true,
  version: '0.2.0',
  platform: process.platform,
  openFile: () => ipcRenderer.invoke('vectra:open-file'),
  saveFile: (payload) => ipcRenderer.invoke('vectra:save-file', payload),
  saveFileAs: (payload) => ipcRenderer.invoke('vectra:save-file-as', payload),
  getStartupFile: () => ipcRenderer.invoke('vectra:get-startup-file'),
  setDirty: (dirty) => ipcRenderer.send('vectra:set-dirty', Boolean(dirty)),
  setWindowTitle: (title) => ipcRenderer.send('vectra:set-title', title),
  onMenu: (action, callback) => {
    const allowed = new Set(['new', 'open', 'save', 'save-as', 'export', 'run', 'stop', 'syntax', 'about']);
    if (!allowed.has(action) || typeof callback !== 'function') return () => {};
    const listener = (_event, value) => callback(value);
    ipcRenderer.on(`vectra:menu:${action}`, listener);
    return () => ipcRenderer.removeListener(`vectra:menu:${action}`, listener);
  },
  onOpenFile: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, file) => callback(file);
    ipcRenderer.on('vectra:open-file-payload', listener);
    return () => ipcRenderer.removeListener('vectra:open-file-payload', listener);
  },
});
