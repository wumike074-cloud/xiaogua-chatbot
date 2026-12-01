(() => {
  const $=id=>document.getElementById(id);
  const value=window.XG_FTP_SITE_URL || 'http://192.168.110.242:3000/';
  let url;
  try {
    url=new URL(value);
    if(!['http:','https:'].includes(url.protocol) || url.username || url.password) throw Error('Invalid FTP URL');
  } catch {
    $('xg-ftp-connection').textContent='FTP 网站地址无效，请联系管理员。';
    $('xg-ftp-open').disabled=true; return;
  }
  for(const id of ['xg-ftp-external','xg-ftp-fallback']) $(id).href=url.href;
  const dialog=$('xg-ftp-dialog'),frame=$('xg-ftp-frame');
  $('xg-ftp-open').onclick=async()=>{
    if(window.xiaoguaFtp){await window.xiaoguaFtp.open();return;}
    const mixed=url.protocol==='http:' && !['http:','file:'].includes(location.protocol);
    frame.hidden=true;
    $('xg-ftp-status').textContent='正在检查公司内网连接…';dialog.showModal();
    try{
      if(mixed)throw Error('mixed');
      const result=await fetch(url.origin+'/api/list',{mode:'no-cors',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(4500)});
      if(result.type!=='opaque' && !result.ok)throw Error('offline');
    }catch{
      $('xg-ftp-status').textContent=mixed?'当前浏览器无法直接检查内网，请连接公司 WiFi 后点击下方按钮打开原网站。':'请连接公司 WiFi。如果已连接，请确认内网资料站正在运行。';return;
    }
    frame.hidden=false;
    if(!mixed && !frame.src) frame.src=url.href;
    $('xg-ftp-status').textContent=mixed ? '当前环境无法嵌入这个 HTTP 站点，请点击下方按钮打开原网站。' : '原网站在下方显示；如无法显示或下载，请点击“打开原 FTP 网站”。';
  };
  $('xg-ftp-close').onclick=()=>dialog.close();
})();
