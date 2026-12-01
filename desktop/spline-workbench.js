(()=>{
  const $=id=>document.getElementById(id),form=$('xg-spline-form'),data=window.XG_SPLINE;
  const dim=$('xg-dimensions'),vehicle=$('xg-vehicle'),status=$('xg-spline-status'),list=$('xg-spline-list'),more=$('xg-spline-more');
  const element=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el;};
  let records=[],shown=0;
  let models=[];
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  if(data)for(const type of [...new Set(data.vehicles.map(row=>row.type).filter(Boolean))].sort())form.elements.type.add(new Option(type,type));
  function reset(){for(const entry of models)entry.animation?.cancel();records=[];shown=0;models=[];list.replaceChildren();more.hidden=true;}
  function checkModels(){
    for(const entry of models)if(!entry.animation&&entry.button.getAttribute('aria-expanded')!=='true'){
      const clippedHeight=entry.text.clientHeight;
      entry.text.classList.remove('xg-model-clamped');
      const fullHeight=entry.text.scrollHeight;
      entry.text.classList.add('xg-model-clamped');
      entry.button.hidden=fullHeight<=clippedHeight+1;
    }
  }
  function settleModels(){for(const entry of models){entry.animation?.cancel();entry.animation=null;entry.text.classList.toggle('xg-model-clamped',!entry.expanded);}requestAnimationFrame(checkModels);}
  window.addEventListener('resize',settleModels);
  reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches)settleModels();});
  function toggleModel(entry){
    const from=entry.text.getBoundingClientRect().height;entry.animation?.cancel();entry.animation=null;
    entry.expanded=!entry.expanded;entry.button.setAttribute('aria-expanded',String(entry.expanded));entry.button.textContent=entry.expanded?'收起车型':'展开车型';
    entry.text.classList.remove('xg-model-clamped');const full=entry.text.getBoundingClientRect().height;
    entry.text.classList.add('xg-model-clamped');const collapsed=entry.text.getBoundingClientRect().height;entry.text.classList.remove('xg-model-clamped');
    const target=entry.expanded?full:collapsed;entry.text.style.overflow='hidden';
    if(reducedMotion.matches||Math.abs(from-target)<1){entry.text.classList.toggle('xg-model-clamped',!entry.expanded);return;}
    const animation=entry.text.animate([{height:from+'px'},{height:target+'px'}],{duration:150,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});entry.animation=animation;
    animation.finished.then(()=>{if(entry.animation!==animation)return;entry.text.classList.toggle('xg-model-clamped',!entry.expanded);entry.animation=null;animation.cancel();requestAnimationFrame(checkModels);}).catch(()=>{});
  }
  function update(){
    reset();$('xg-spline-results').hidden=true;
    const byVehicle=form.elements.mode.value==='vehicle',is180=form.elements.product.value==='SAgro180';
    dim.hidden=dim.disabled=byVehicle;vehicle.hidden=vehicle.disabled=!byVehicle;
    $('xg-keyway-field').hidden=is180;form.elements.keyway.disabled=is180||byVehicle;
    form.elements.type.closest('label').hidden=is180;
    form.elements.type.disabled=is180||!byVehicle;
    status.textContent='';
  }
  function showMore(){
    const is180=form.elements.product.value==='SAgro180';
    for(const [index,row]of records.slice(shown,shown+30).entries()){
      const item=element('li'),heading=element('div');heading.className='xg-spline-heading';
      const title=element('h2',row.dimensionRecord?row.spline:(row.spline?`花键 ${row.spline}`:'—'));heading.append(title);
      if(!row.dimensionRecord&&row.brand){const brand=element('span',row.brand);brand.className='xg-spline-brand';heading.append(brand);}
      item.append(heading);
      const params=element('dl');params.className='xg-spline-params';
      function field(label,value,code=false){
        if(value==null||value==='')return;
        const pair=element('div'),name=element('dt',label),content=element('dd');
        if(code){content.className='xg-spline-code xg-code-row';content.append(element('span',String(value)),window.XGCopy.create(String(value),'料号'));}
        else content.textContent=String(value);
        pair.append(name,content);params.append(pair);
      }
      const fields=row.dimensionRecord?[['齿数 / 齿形',row.teethRaw],['内径',row.innerRaw]]:is180?[['料号',row.part,true],['尺寸',row.dimension]]:[['农机类型',row.type],['支架',row.bracket]];
      for(const [label,value,code]of fields)field(label,value,code);
      if(row.dimensionRecord&&is180&&row.part)field('料号',row.part,true);
      if(row.recommended)field('内径差',row.distance);
      if(!is180&&!row.dimensionRecord){
        const options=row.dimensionOptions||[];
        for(const d of options){field('齿数 / 齿形',d.teethRaw);field('内径',d.innerRaw);}
      }
      if(params.children.length)item.append(params);
      if(!row.dimensionRecord&&row.model){
        const wrapper=element('div'),text=element('p',row.model),toggle=element('button','展开车型');
        wrapper.className='xg-vehicle-model';text.className='xg-model-clamped';text.id=`xg-model-${shown+index}`;
        toggle.type='button';toggle.className='xg-text-button';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',text.id);
        const entry={text,button:toggle,expanded:false,animation:null};toggle.hidden=true;toggle.onclick=()=>toggleModel(entry);
        const modelHeader=element('div');modelHeader.className='xg-vehicle-header';modelHeader.append(element('span','适用车型'),toggle);
        wrapper.append(modelHeader,text);item.append(wrapper);models.push(entry);
      }
      list.append(item);
    }
    shown=Math.min(shown+30,records.length);more.hidden=shown>=records.length;more.textContent='显示更多';
    requestAnimationFrame(checkModels);
  }
  form.addEventListener('change',event=>{if(event.target.matches('input[type=radio]'))update();});
  form.addEventListener('submit',event=>{
    event.preventDefault();reset();$('xg-spline-results').hidden=false;
    if(!data){status.textContent='花键数据未加载，请重新打开页面。';return;}
    const result=window.XGSplineSearch.search(data,Object.fromEntries(new FormData(form)));
    status.textContent=result.status==='success'?'':result.message;status.hidden=result.status==='success';records=result.records;showMore();
    window.XGMotion?.reveal($('xg-spline-results'),4,120);
  });
  more.onclick=showMore;update();
})();
