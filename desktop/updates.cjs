function createUpdates({ app, dialog, track, getWindow }) {
  let busy = false;
  let readyVersion;
  let updater;

  function message(options) {
    const window = getWindow();
    return window && !window.isDestroyed()
      ? dialog.showMessageBox(window, options)
      : dialog.showMessageBox(options);
  }

  async function promptRestart() {
    const result = await message({
      type: 'info', message: `版本 ${readyVersion} 已下载`,
      detail: '重启小瓜 Tool 后应用新版本。',
      buttons: ['稍后', '重启升级'], defaultId: 0, cancelId: 0,
    });
    if (result.response === 1) updater.quitAndInstall(false, true);
  }

  async function check(manual) {
    if (!app.isPackaged || track === 'preview') {
      if (manual) await message({ type: 'info', message: '此预览版用于验证查询功能，自动升级由正式发行版提供。' });
      return;
    }
    if (busy) {
      if (manual) await message({ type: 'info', message: '正在检查或下载更新。' });
      return;
    }

    busy = true;
    try {
      if (readyVersion) return await promptRestart();
      if (!updater) {
        ({ autoUpdater: updater } = await import('electron-updater'));
        if(track==='release'){
          const key=require('node:fs').readFileSync(require('node:path').join(app.getAppPath(),'update-public-key.pem'),'utf8');
          if(require('node:crypto').createPublicKey(key).asymmetricKeyType!=='ed25519')throw Error('Invalid OTA trust key');
          updater.updateManifestPublicKey=key;
        }
        updater.autoDownload = true;
        updater.autoInstallOnAppQuit = false;
        updater.allowPrerelease = false;
        updater.allowDowngrade = false;
        updater.disableWebInstaller = true;
        updater.crossOriginHeaders = () => [];
      }
      const update = await updater.checkForUpdates();
      if (update?.downloadPromise) {
        await update.downloadPromise;
        readyVersion = update.updateInfo.version;
        await promptRestart();
      } else if (manual) {
        await message({ type: 'info', message: `当前已是最新版本（${app.getVersion()}）。` });
      }
    } catch (error) {
      console.warn('Windows update failed:', error.message);
      if (manual) await message({ type: 'warning', message: '暂时无法完成升级，请稍后重试。' });
    } finally {
      busy = false;
    }
  }

  return { check };
}

module.exports = { createUpdates };
