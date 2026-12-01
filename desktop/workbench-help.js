(() => {
  const trigger=document.getElementById('xg-help-trigger'),menu=document.getElementById('xg-help-menu');
  const items=[...menu.querySelectorAll('[role=menuitem]')],dialog=document.getElementById('xg-help-dialog');
  function close(restore=false){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(restore)trigger.focus({preventScroll:true});}
  function open(index=0){menu.hidden=false;trigger.setAttribute('aria-expanded','true');items[index].focus({preventScroll:true});}
  trigger.addEventListener('click',()=>menu.hidden?open():close());
  trigger.addEventListener('keydown',event=>{if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();open(event.key==='ArrowUp'?items.length-1:0);}});
  menu.addEventListener('keydown',event=>{
    const index=items.indexOf(document.activeElement);
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
    else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();items[(index+(event.key==='ArrowDown'?1:items.length-1))%items.length].focus();}
    else if(event.key==='Home'||event.key==='End'){event.preventDefault();items[event.key==='Home'?0:items.length-1].focus();}
    else if(event.key==='Tab')close(true);
  });
  document.addEventListener('pointerdown',event=>{if(!event.target.closest('.xg-sidebar-footer'))close();});
  menu.addEventListener('focusout',event=>{
    if(event.relatedTarget){if(!menu.contains(event.relatedTarget)&&event.relatedTarget!==trigger)close();}
    else requestAnimationFrame(()=>{if(!menu.contains(document.activeElement)&&document.activeElement!==trigger)close();});
  });
  const title=document.getElementById('xg-help-dialog-title'),detail=document.getElementById('xg-help-dialog-detail');
  function show(message,text){title.textContent=message;detail.textContent=text;dialog.showModal();}
  for(const item of items)item.addEventListener('click',async()=>{
    close(true);const action=item.dataset.desktopAction;
    try {
      if(window.xiaoguaDesktop){await window.xiaoguaDesktop.action(action);return;}
      if(action==='about')show('小瓜 Tool',`版本 ${window.XG_PREVIEW_VERSION}${window.XG_BUILD_TRACK==='preview'?' · UI 预览版':''}`);
      else show(action==='sync-data'?'同步查询数据':'检查更新',action==='sync-data'?'请在客户端中同步查询数据。':'请在客户端中检查软件更新。');
    }catch{show('暂时无法完成操作','请稍后重试。');}
  });
  document.getElementById('xg-help-dialog-close').onclick=()=>dialog.close();
})();
