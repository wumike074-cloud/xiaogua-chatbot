(function(root){
  const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/[\s_\-–—]+/g,'');
  const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  function modelMatches(value,query){
    const q=normalize(query); if(!q)return true;
    return new RegExp('(?:^|[^a-z0-9])'+escape(q)+'(?![a-z0-9])','i').test(normalize(value));
  }
  function dimensionMatches(value,query){
    const numbers=s=>(String(s??'').normalize('NFKC').match(/\d+(?:\.\d+)?/g)||[]).map(Number);
    const wanted=numbers(query), available=numbers(value);
    return wanted.length>0 && wanted.every(n=>available.includes(n));
  }
  function uniqueDimensions(rows){
    const seen=new Set();
    return rows.filter(row=>{const key=[normalize(row.spline),normalize(row.part),row.teethRaw,row.innerRaw].join('|');if(seen.has(key))return false;seen.add(key);return true;});
  }
  function recommend(candidates,inner){
    if(!candidates.length)return {status:'empty',records:[],message:'没有相同齿数的花键'};
    const ranked=candidates.map(row=>({...row,distance:Math.max(row.innerMin-inner,0,inner-row.innerMax)}));
    const closest=Math.min(...ranked.map(row=>row.distance));
    const records=uniqueDimensions(ranked.filter(row=>Math.abs(row.distance-closest)<=1e-9)).map(row=>({...row,recommended:true,dimensionRecord:true,distance:Number(row.distance.toFixed(9))}));
    return {status:'recommended',records,message:'相近推荐'};
  }
  function parse180(row){
    // Only unambiguous tooth-count & bore forms participate in recommendations.
    const match=String(row.dimension||'').normalize('NFKC').trim().match(/^(\d{1,3})\s*&\s*(\d+(?:\.\d+)?)(?:\s*[~～–—-]\s*(\d+(?:\.\d+)?))?$/);
    if(!match)return null;
    const teeth=Number(match[1]),min=Number(match[2]),max=match[3]?Number(match[3]):min;
    if(teeth<=0||min<=0||max<min)return null;
    return {...row,teeth:[teeth],teethRaw:String(teeth),innerMin:min,innerMax:max,innerRaw:match[3]?`${match[2]}-${match[3]}`:match[2],dimensionRecord:true};
  }
  function search(data,criteria){
    const product=criteria.product==='SAgro180'?'SAgro180':'SAgro200';
    if(product==='SAgro180'&&criteria.mode==='dimensions'&&(String(criteria.teeth||'').trim()!==''||String(criteria.innerDiameter||'').trim()!=='')){
      const hasTeeth=String(criteria.teeth||'').trim()!=='',hasInner=String(criteria.innerDiameter||'').trim()!=='';
      const teeth=Number(criteria.teeth),inner=Number(criteria.innerDiameter);
      if(hasTeeth&&(!Number.isInteger(teeth)||teeth<=0)||hasInner&&(!Number.isFinite(inner)||inner<=0))return {status:'invalid',records:[],message:'齿数需为正整数，内径需为正数'};
      const candidates=data.sagro180.map(parse180).filter(row=>row&&(!hasTeeth||row.teeth.includes(teeth)));
      const exact=candidates.filter(row=>!hasInner||inner>=row.innerMin-1e-9&&inner<=row.innerMax+1e-9);
      if(exact.length)return {status:'success',records:uniqueDimensions(exact),message:''};
      if(!hasTeeth)return {status:'invalid',records:[],message:'请填写齿数以查询相近型号'};
      return hasInner?recommend(candidates,inner):{status:'empty',records:[],message:'没有相同齿数的花键'};
    }
    if(product==='SAgro200' && criteria.mode==='dimensions'){
      const part=normalize(criteria.part),hasTeeth=String(criteria.teeth||'').trim()!=='',hasInner=String(criteria.innerDiameter||'').trim()!=='';
      const teeth=Number(criteria.teeth),inner=Number(criteria.innerDiameter),keyway=criteria.keyway||'';
      if(!part&&!hasTeeth&&!hasInner&&!keyway)return {status:'invalid',records:[],message:'请至少填写齿数、内径、花键型号或选择齿形。'};
      if(hasTeeth&&(!Number.isInteger(teeth)||teeth<=0)||hasInner&&(!Number.isFinite(inner)||inner<=0))return {status:'invalid',records:[],message:'齿数需为正整数，内径需为正数。'};
      const records=(data.dimensions200||[]).filter(row=>(!part||normalize(row.spline)===part)&&(!hasTeeth||row.teeth.includes(teeth))&&(!hasInner||inner>=row.innerMin-1e-9&&inner<=row.innerMax+1e-9)&&(!keyway||row.keyway===keyway));
      if(!records.length&&hasInner){
        if(!hasTeeth&&keyway!=='straight')return {status:'invalid',records:[],message:'请填写齿数以查询相近型号'};
        const candidates=(data.dimensions200||[]).filter(row=>(!part||normalize(row.spline)===part)&&(!hasTeeth?row.keyway==='straight':row.teeth.includes(teeth))&&(!keyway||row.keyway===keyway));
        return recommend(candidates,inner);
      }
      return {status:records.length?'success':'empty',records:records.map(row=>({...row,dimensionRecord:true})),message:records.length?`SAgro200 找到 ${records.length} 个尺寸对应型号。`:'未找到对应尺寸，请核对齿数、内径及齿形。'};
    }
    const rows=product==='SAgro180'?data.sagro180:data.vehicles;
    const brand=normalize(criteria.brand), model=String(criteria.vehicleModel||'').trim(), part=normalize(criteria.part), dimensions=String(criteria.dimensions||'').trim();
    if(criteria.mode==='dimensions' && !part && !/\d/.test(dimensions))return {status:'invalid',records:[],message:'请填写齿数或内径'};
    if(criteria.mode==='vehicle' && !brand && !model && !criteria.type)return {status:'invalid',records:[],message:'请至少填写车辆品牌、型号或选择农机类型。'};
    if(product==='SAgro180'&&criteria.mode==='dimensions'){
      const request=dimensions.normalize('NFKC').trim().match(/^(\d{1,3})\s*(?:[&＆,，]|\s)\s*(\d+(?:\.\d+)?)$/);
      if(request){
        const teeth=Number(request[1]),inner=Number(request[2]);
        if(teeth<=0||inner<=0)return {status:'invalid',records:[],message:'齿数和内径需为正数'};
        const candidates=data.sagro180.map(parse180).filter(row=>row&&row.teeth.includes(teeth)&&(!part||normalize(row.spline)===part||normalize(row.part).includes(part)));
        const inside=candidates.filter(row=>inner>=row.innerMin-1e-9&&inner<=row.innerMax+1e-9);
        if(inside.length)return {status:'success',records:uniqueDimensions(inside),message:''};
        return recommend(candidates,inner);
      }
    }
    const records=rows.filter(row=>{
      if(criteria.mode==='vehicle'){
        if(brand && ![row.brand,row.english,row.pinyin].some(s=>normalize(s).includes(brand)))return false;
        if(model && !modelMatches(row.model,model))return false;
        if(criteria.type && row.type!==criteria.type)return false;
      }else{
        if(dimensions && !dimensionMatches(row.dimension,dimensions))return false;
        if(part && normalize(row.spline)!==part && !normalize(row.part).includes(part))return false;
      }
      return true;
    });
    const enriched=product==='SAgro200'?records.map(row=>({...row,dimensionOptions:(data.dimensions200||[]).filter(d=>normalize(d.spline)===normalize(row.spline))})):records;
    return {status:records.length?'success':'empty',records:enriched,message:records.length?`${product} 找到 ${records.length} 条对应关系。`:'未找到匹配记录，请检查条件或减少查询条件。'};
  }
  const api={search,normalize,modelMatches,dimensionMatches};
  if(typeof module==='object' && module.exports)module.exports=api;else root.XGSplineSearch=api;
})(globalThis);
