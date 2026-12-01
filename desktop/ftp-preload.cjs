const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('xiaoguaDesktop', {
  copy: text => ipcRenderer.invoke('xiaogua:clipboard-write', text),
  action: action => ipcRenderer.invoke('xiaogua:desktop-action', action),
});
contextBridge.exposeInMainWorld('xiaoguaFtp', {
  check: () => ipcRenderer.invoke('xiaogua:ftp-check'),
  open: () => ipcRenderer.invoke('xiaogua:ftp-open'),
});
contextBridge.exposeInMainWorld('xiaoguaData', {
  getSnapshot: () => ipcRenderer.invoke('xiaogua:query-data-get'),
  onUpdated: listener => {
    if (typeof listener !== 'function') throw new TypeError('Expected a callback');
    const handler = (_event, snapshot) => listener(snapshot);
    ipcRenderer.on('xiaogua:query-data-updated', handler);
    return () => ipcRenderer.removeListener('xiaogua:query-data-updated', handler);
  },
});
