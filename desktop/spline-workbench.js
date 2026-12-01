(()=>{
  const $=id=>document.getElementById(id),form=$('xg-spline-form'),data=window.XG_SPLINE;
  const dim=$('xg-dimensions'),vehicle=$('xg-vehicle'),status=$('xg-spline-status'),list=$('xg-spline-list'),more=$('xg-spline-more');
  const element=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el;};
  let records=[],shown=0;
  if(data)for(const type of [...new Set(data.vehicles.map(row=>row.type).filter(Boolean))].sort())form.elements.type.add(new Option(type,type));
  function reset(){records=[];shown=0;list.replaceChildren();more.hidden=true;}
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
    for(const row of records.slice(shown,shown+30)){
      const item=element('li'),title=element('h2',row.dimensionRecord?row.spline:`${row.brand||'—'} · ${row.model||'—'}`);
      item.append(title);
      const fields=row.dimensionRecord?[['齿数 / 齿形',row.teethRaw],['内径',row.innerRaw]]:is180?[['花键型号',row.spline],['料号',row.part],['尺寸',row.dimension]]:[['农机类型',row.type],['花键',row.spline],['支架',row.bracket]];
      for(const [label,value]of fields)item.append(element('p',`${label}：${value||'—'}`));
      if(row.dimensionRecord&&is180&&row.part)item.append(element('p',`料号：${row.part}`));
      if(row.recommended)item.append(element('p',`内径差：${row.distance}`));
      if(!is180&&!row.dimensionRecord){
        const options=row.dimensionOptions||[];
        for(const d of options)item.append(element('p',`齿数 / 齿形：${d.teethRaw}；内径：${d.innerRaw}`));
      }
      list.append(item);
    }
    shown=Math.min(shown+30,records.length);more.hidden=shown>=records.length;more.textContent='显示更多';
  }
  form.addEventListener('change',event=>{if(event.target.matches('input[type=radio]'))update();});
  form.addEventListener('submit',event=>{
    event.preventDefault();reset();$('xg-spline-results').hidden=false;
    if(!data){status.textContent='花键数据未加载，请重新打开页面。';return;}
    const result=window.XGSplineSearch.search(data,Object.fromEntries(new FormData(form)));
    status.textContent=result.status==='success'?'':result.message;status.hidden=result.status==='success';records=result.records;showMore();
  });
  more.onclick=showMore;update();
})();
