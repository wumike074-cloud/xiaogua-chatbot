const { app, autoUpdater, BrowserWindow, Menu, Tray, dialog, protocol, session, shell, ipcMain, clipboard } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { createUpdates } = require('./updates.cjs');
const { QueryDataStore } = require('./query-data.cjs');
const { xiaoguaTrack: track = 'preview', xiaoguaAppId: appId = 'com.xiaogua.tool.preview' } = require('./package.json');
const displayName = track === 'preview' ? '小瓜 Tool · UI 预览' : '小瓜 Tool';

const home = 'xiaogua://app/';
let queryData;
let queryBootstrap;
const icon = app.isPackaged ? path.join(process.resourcesPath, 'xiaogua-taskbar.ico') : path.join(__dirname, 'assets', 'xiaogua.ico');
if (process.platform === 'win32') app.setAppUserModelId(appId);
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/bot-avatar.png', ['bot-avatar.png', 'image/png']],
  ...['sn_db_full.js', 'order_db.js', 'fw_db.js'].map(file => [
    '/' + file, [file, 'text/javascript; charset=utf-8'],
  ]),
]);

protocol.registerSchemesAsPrivileged([{ scheme: 'xiaogua', privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true,
} }]);

async function serveAsset(request) {
  const url = new URL(request.url);
  const asset = url.host === 'app' && request.method === 'GET' && assets.get(url.pathname);
  if (!asset) return new Response(null, { status: 404 });
  const [file, type] = asset;
  const name = file === 'sn_db_full.js' ? 'snDB' : file === 'order_db.js' ? 'orderDB' : null;
  const body = name && queryBootstrap
    ? `var ${name} = ${JSON.stringify(queryBootstrap[name])};`
    : await readFile(path.join(__dirname, 'site', file));
  return new Response(body, {
    headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' },
  });
}

function canOpenExternal(value) {
  try {
    const url = new URL(value);
    return !url.username && !url.password && (url.protocol === 'https:' ||
      (url.origin === 'http://192.168.110.242:3000' &&
        ['/', '/api/preview', '/api/download'].includes(url.pathname)));
  } catch { return false; }
}

function handleNavigation(contents) {
  contents.on('will-navigate', (event, url) => {
    if (url === home || url === 'about:blank') return;
    event.preventDefault();
    if (canOpenExternal(url)) void shell.openExternal(url).catch(() => {});
  });
  contents.setWindowOpenHandler(({ url }) => {
    // The existing chat report writes to a local blank window for printing.
    if (url === 'about:blank') return { action: 'allow' };
    if (canOpenExternal(url)) void shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  contents.on('did-create-window', child => handleNavigation(child.webContents));
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1060, height: 830, minWidth: 480, minHeight: 520,
    title: displayName, icon, show: false,
    webPreferences: { preload:path.join(__dirname,'ftp-preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  if (process.platform === 'win32') {
    window.setAppDetails({
      appId, appIconPath: icon, appIconIndex: 0,
      ...(app.isPackaged ? { relaunchCommand: `"${process.execPath}"`, relaunchDisplayName: '小瓜 Tool' } : {}),
    });
  }
  handleNavigation(window.webContents);
  void window.loadURL(home);
  window.show();
  return window;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let window;
  let tray;
  let quitting = false;

  function showWindow() {
    if (!window || window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    if (!window.isVisible()) window.show();
    window.focus();
  }

  function allowQuit() { quitting = true; }

  app.on('second-instance', showWindow);
  app.on('before-quit', allowQuit);
  autoUpdater.on('before-quit-for-update', allowQuit);
  app.on('will-quit', () => tray?.destroy());
  app.whenReady().then(async () => {
    queryData = new QueryDataStore({
      bundledDir: path.join(__dirname, 'query-data'),
      cacheDir: path.join(app.getPath('userData'), 'query-data'),
      publicKey: await readFile(path.join(__dirname, 'update-public-key.pem')),
      onUpdated(snapshot) {
        if (window && !window.isDestroyed() && window.webContents.getURL() === home) {
          window.webContents.send('xiaogua:query-data-updated', snapshot);
        }
      },
    });
    await queryData.init();
    // Both bootstrap script requests use the same snapshot, even if sync completes between them.
    // The renderer then applies the latest pair together through the restricted IPC bridge.
    queryBootstrap = queryData.getSnapshot();
    ipcMain.handle('xiaogua:query-data-get', event => {
      if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== home) throw Error('Forbidden');
      return queryData.getSnapshot();
    });
    const trustedMain = event => event.senderFrame === event.sender.mainFrame && event.senderFrame.url === home;
    ipcMain.handle('xiaogua:clipboard-write', (event, text) => {
      if (!trustedMain(event)) throw Error('Forbidden');
      if (typeof text !== 'string' || !text || text.length > 4096 || text.includes('\0')) throw Error('Invalid clipboard text');
      clipboard.writeText(text); return true;
    });
    async function syncData(manual = false) {
      try {
        const result = await queryData.refresh();
        if (manual) await dialog.showMessageBox(window, {
          type: 'info', message: result.updated ? '查询数据已更新' : '查询数据已是最新',
          detail: `当前可查询 ${Object.keys(queryData.getSnapshot().snDB).length} 个 SN。`,
        });
      } catch (error) {
        console.warn('Query data sync failed:', error.message);
        if (manual) await dialog.showMessageBox(window, {
          type: 'warning', message: '暂时无法同步查询数据，继续使用本地数据。',
        });
      }
    }
    require('./ftp-bridge.cjs').install({ipcMain,BrowserWindow,session,shell,icon});
    protocol.handle('xiaogua', serveAsset);
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, reply) => reply(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    window = createWindow();
    tray = new Tray(icon);
    tray.setToolTip(displayName);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: '打开小瓜 Tool', click: showWindow },
      { type: 'separator' },
      { label: '退出', click: () => app.quit() },
    ]));
    tray.on('click', showWindow);
    window.on('close', event => {
      if (quitting || tray.isDestroyed()) return;
      event.preventDefault();
      window.hide();
    });
    const updates = createUpdates({ app, dialog, track, getWindow: () => window });
    const showAbout = () => dialog.showMessageBox(window, {
      message: '小瓜 Tool', detail: `版本 ${app.getVersion()}${track === 'preview' ? '（预览版）' : ''}`,
    });
    ipcMain.handle('xiaogua:desktop-action', async (event, action) => {
      if (!trustedMain(event)) throw Error('Forbidden');
      if (action === 'sync-data') await syncData(true);
      else if (action === 'check-update') await updates.check(true);
      else if (action === 'about') await showAbout();
      else throw Error('Unknown desktop action');
      return true;
    });
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: '编辑', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
      { label: '帮助', submenu: [
        { label: '同步查询数据', click: () => void syncData(true) },
        { label: '检查更新', click: () => void updates.check(true) },
        { label: '关于小瓜 Tool', click: () => void showAbout() },
      ] },
    ]));
    setTimeout(() => void syncData(), 2000).unref();
    setInterval(() => void syncData(), 10 * 60 * 1000).unref();
    if (app.isPackaged && track !== 'preview') setTimeout(() => void updates.check(false), 3000).unref();
  }).catch(error => {
    console.error('Xiaogua startup failed:', error.stack || error.message);
    dialog.showErrorBox('小瓜 Tool 启动失败', error.message);
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
}
