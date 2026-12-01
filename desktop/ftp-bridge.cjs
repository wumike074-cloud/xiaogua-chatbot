const http = require('node:http');
const path = require('node:path');
const HOME = 'xiaogua://app/';
const ENTRY = 'http://59.110.23.5/ftp/';
const INTERNAL = 'http://192.168.110.242:3000';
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
function install({ipcMain,BrowserWindow,shell,icon}) {
  let popup;
  function valid(event) {
    const url=event.senderFrame?.url;
    return event.senderFrame===event.sender.mainFrame && (url===HOME || url===ENTRY);
  }
  ipcMain.handle('xiaogua:ftp-check',event=>{if(!valid(event))throw Error('Forbidden');return check();});
  ipcMain.handle('xiaogua:ftp-open',async event=>{
    if(!valid(event) || event.senderFrame.url!==HOME)throw Error('Forbidden');
    if(popup && !popup.isDestroyed()){popup.show();popup.focus();return;}
    popup=new BrowserWindow({width:1180,height:800,minWidth:480,minHeight:500,title:'FTP 文件库',icon,
      webPreferences:{preload:path.join(__dirname,'ftp-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
    popup.removeMenu();
    popup.webContents.on('will-navigate',(event,url)=>{
      if(url===ENTRY || new URL(url).origin===INTERNAL)return;
      event.preventDefault();if(url.startsWith('https://'))void shell.openExternal(url);
    });
    popup.webContents.setWindowOpenHandler(({url})=>{
      if(url.startsWith('https://') || new URL(url).origin===INTERNAL)void shell.openExternal(url);
      return {action:'deny'};
    });
    await popup.loadURL(ENTRY);
  });
}
module.exports={check,install};
