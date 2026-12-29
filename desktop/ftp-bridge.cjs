const http = require('node:http');
const HOME = 'xiaogua://app/';
const INTERNAL = 'http://192.168.110.242:3000';
const OFFLINE = 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FTP 文件库</title><style>body{margin:0;background:#eef0f2;color:#17191c;font:16px "Microsoft YaHei",sans-serif;display:grid;place-items:center;min-height:100vh}main{box-sizing:border-box;background:white;border:1px solid #d4d7db;border-radius:20px;padding:32px;width:min(560px,92vw)}p{line-height:1.8;color:#555d68}.actions{display:flex;gap:12px;flex-wrap:wrap}a{display:inline-flex;min-height:44px;align-items:center;padding:0 16px;border:1px solid #d4d7db;border-radius:9px;color:#17191c;text-decoration:none}a:first-child{background:#17191c;color:white}a:focus-visible{outline:2px solid black;outline-offset:3px}</style><main><h1>FTP 文件库</h1><p role="status">暂时无法连接 FTP，请连接公司 WiFi 后重试。如已连接，请确认内网资料站正在运行。</p><div class="actions"><a id="retry" href="${INTERNAL}/">重试连接</a><a href="${INTERNAL}/" target="_blank" rel="noopener noreferrer">在浏览器中打开</a></div></main></html>`);
function isInternal(value) {
  try { const url=new URL(value); return url.origin===INTERNAL && !url.username && !url.password; }
  catch { return false; }
}
function check() {
  return new Promise(resolve => {
    let done = false;
    const finish = reachable => { if (!done) { done=true; clearTimeout(timer); resolve({reachable}); } };
    const request = http.get(INTERNAL + '/api/list', response => {
      let body='';
      response.on('data',chunk=>{body+=chunk;if(body.length>1024*1024){request.destroy();finish(false);}});
      response.on('end',()=>{try{const value=JSON.parse(body);finish(response.statusCode===200 && Array.isArray(value.items));}catch{finish(false);}});
      response.on('error',()=>finish(false));
    });
    const timer=setTimeout(()=>{request.destroy();finish(false);},4500);
    request.on('error',()=>finish(false));
  });
}
function install({ipcMain,BrowserWindow,session,shell,icon}) {
  let popup;
  function valid(event) {
    const url=event.senderFrame?.url;
    return event.senderFrame===event.sender.mainFrame && url===HOME;
  }
  ipcMain.handle('xiaogua:ftp-check',event=>{if(!valid(event))throw Error('Forbidden');return check();});
  ipcMain.handle('xiaogua:ftp-open',async event=>{
    if(!valid(event) || event.senderFrame.url!==HOME)throw Error('Forbidden');
    if(popup && !popup.isDestroyed()){popup.show();popup.focus();return;}
    // Only this intranet window bypasses the system proxy. No main-app or browser proxy settings change.
    const ftpSession=session.fromPartition('xiaogua-ftp-direct');
    await ftpSession.setProxy({mode:'direct'});
    ftpSession.setPermissionRequestHandler((_contents,_permission,reply)=>reply(false));
    ftpSession.setPermissionCheckHandler(()=>false);
    popup=new BrowserWindow({width:1180,height:800,minWidth:480,minHeight:500,title:'FTP 文件库',icon,
      webPreferences:{session:ftpSession,sandbox:true,contextIsolation:true,nodeIntegration:false}});
    const current=popup;
    popup.removeMenu();
    popup.webContents.on('will-navigate',(event,url)=>{
      if(isInternal(url))return;
      event.preventDefault();if(url.startsWith('https://'))void shell.openExternal(url);
    });
    popup.webContents.setWindowOpenHandler(({url})=>{
      if(url.startsWith('https://') || isInternal(url))void shell.openExternal(url);
      return {action:'deny'};
    });
    popup.webContents.on('did-fail-load',(_event,code,_description,url,isMainFrame)=>{
      if(isMainFrame && code!==-3 && isInternal(url) && !current.isDestroyed())void current.loadURL(OFFLINE).catch(()=>{});
    });
    await popup.loadURL(INTERNAL+'/').catch(()=>{});
  });
}
module.exports={check,install};
