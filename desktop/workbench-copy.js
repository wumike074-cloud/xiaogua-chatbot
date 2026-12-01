(() => {
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const timers = new WeakMap();
  let activeFeedback;
  function reset(target){
    clearTimeout(timers.get(target));target.querySelector('.xg-copy-icon').innerHTML=window.XGIcons.markup('copy');target.querySelector('.xg-copy-note').textContent='';delete target.dataset.copied;target.setAttribute('aria-label',`复制 ${target.dataset.copyKind} ${decodeURIComponent(target.dataset.copy)}`);
  }
  function button(value, kind, chip) {
    const label = `复制 ${kind} ${value}`;
    return `<button type="button" class="${chip ? 'xg-copy-chip' : 'xg-copy-button'}" data-copy="${encodeURIComponent(value)}" data-copy-kind="${escape(kind)}" aria-label="${escape(label)}" title="复制${escape(kind)}">${chip ? `<span class="xg-copy-value">${escape(value)}</span>` : ''}<span class="xg-copy-icon" aria-hidden="true">${window.XGIcons.markup('copy')}</span><span class="xg-copy-note" role="status" aria-live="polite"></span></button>`;
  }
  function markup(value, kind, chip = false) {
    return chip ? button(value,kind,true) : `<span class="xg-copy-field" data-kind="${escape(kind)}"><span class="xg-copy-value">${escape(value)}</span>${button(value,kind,false)}</span>`;
  }
  function create(value, kind) { const element=document.createElement('span');element.innerHTML=button(String(value),kind,false);return element.firstElementChild; }
  function fallback(value) {
    const previous=document.activeElement,input=document.createElement('textarea');input.value=value;input.readOnly=true;
    Object.assign(input.style,{position:'fixed',left:'-9999px',top:'0',opacity:'0'});document.body.append(input);
    try { input.focus({preventScroll:true});input.select();if(!document.execCommand('copy'))throw Error('Clipboard unavailable'); }
    finally { input.remove();previous?.focus({preventScroll:true}); }
  }
  async function write(value) {
    if(window.xiaoguaDesktop){if(await window.xiaoguaDesktop.copy(value)!==true)throw Error('Clipboard unavailable');return;}
    try { if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(value); }
    catch { fallback(value); }
  }
  document.addEventListener('click',async event=>{
    const target=event.target.closest('[data-copy]');if(!target||target.disabled)return;event.preventDefault();
    if(activeFeedback&&activeFeedback!==target)reset(activeFeedback);activeFeedback=target;
    clearTimeout(timers.get(target));const value=decodeURIComponent(target.dataset.copy),kind=target.dataset.copyKind;
    const note=target.querySelector('.xg-copy-note'),icon=target.querySelector('.xg-copy-icon');target.disabled=true;target.setAttribute('aria-busy','true');
    icon.innerHTML=window.XGIcons.markup('copy');note.textContent='';delete target.dataset.copied;target.setAttribute('aria-label',`复制 ${kind} ${value}`);
    try { await write(value);if(activeFeedback===target){icon.innerHTML=window.XGIcons.markup('check');note.textContent='已复制';target.dataset.copied='true';target.setAttribute('aria-label',`${kind} ${value} 已复制`);} }
    catch { if(activeFeedback===target){note.textContent='复制失败';delete target.dataset.copied;target.setAttribute('aria-label',`${kind} ${value} 复制失败`);} }
    finally { target.disabled=false;target.removeAttribute('aria-busy'); }
    timers.set(target,setTimeout(()=>{reset(target);if(activeFeedback===target)activeFeedback=null;},1400));
  });
  window.XGCopy={markup,create};
})();
