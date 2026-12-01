/* Local technical-title translations. Original names and product models are retained. */
(function(root) {
  const groups = [
    ['说明书',['user manual','user guide','operation manual','operating manual','manual','说明书','用户手册','操作手册']],
    ['快速入门',['quick start guide','quick start','getting started','快速入门','入门指南']],
    ['安装',['installation','installing','install','安装']],
    ['教程',['tutorial','training','教程','培训']],
    ['固件',['firmware','固件']],['升级',['upgrade','update','升级','更新']],
    ['彩页',['brochure','datasheet','data sheet','leaflet','彩页','规格书','参数表']],
    ['视频',['video','视频']],['图片',['photographs','photograph','photos','photo','images','image','pictures','picture','图片','照片']],
    ['软件',['software','软件']],['驱动',['driver','驱动']],['配置',['configuration','config','配置']],
    ['接收机',['receivers','receiver','接收机']],['基站',['base station','基站']],
    ['电台',['datalink','radio','电台']],['天线',['antennas','antenna','天线']],
    ['全站仪',['total station','total staion','全站仪']],['平板',['tablet','平板']],
    ['手簿',['data collector','data controller','handheld terminal','手簿']],
    ['激光扫描仪',['laser scanner','激光扫描仪']],['自动驾驶',['auto-steering','autosteering','automated steering','automatic steering','自动驾驶','自动转向']],
    ['海报',['poster','海报']],['横幅',['banner','横幅']],['易拉宝',['roll up','roll-up','易拉宝']],
    ['认证',['certification','certificate','认证','证书']],['测试',['testing','test','测试']],
    ['介绍',['introduction','介绍']],['解决方案',['solution','解决方案']],
    ['后处理',['post-processing','post processing','后处理']],['测量',['surveying','survey','测量']],
    ['日志',['log','日志']],['附录',['appendix','附录']],['简化版',['simplified version','简化版']],
    ['系列',['series','系列']],['手持',['handheld','手持']],['系统',['system','系统']],
  ];
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const clean = s => s.normalize('NFKC').toLowerCase().replace(/[\s_\-–—]+/g,'');
  const expression = term => new RegExp((/[a-z]/i.test(term) ? '\\b' : '') + escape(term).replace(/[ _-]+/g,'[\\s_-]*') + (/[a-z]/i.test(term) ? '\\b' : ''),'ig');
  const stem = name => name.replace(/\.(?:pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|webp|mp4|mov|txt|zip|rar|exe|bin|apk|dll|log)$/i,'');
  const translations = new Map();
  function translate(name) {
    if (translations.has(name)) return translations.get(name);
    let title = stem(name).replace(/_/g,' ');
    // Long phrases first, so "user manual" is translated as one phrase.
    const entries = groups.flatMap(([zh,terms])=>terms.filter(t=>/[a-z]/i.test(t)).map(term=>[term,zh])).sort((a,b)=>b[0].length-a[0].length);
    for (const [term,zh] of entries) title = title.replace(expression(term),zh);
    title = title.replace(/_/g,' ').replace(/\s+/g,' ').trim();
    translations.set(name,title); return title;
  }
  function autoKeywords(doc) { return [...new Set([stem(doc.name),translate(doc.name)])].filter(Boolean); }
  function match(doc,query,patternFor) {
    let rest = query.normalize('NFKC').trim();
    if (!rest) return false;
    const haystack = [stem(doc.name),translate(doc.name),...(doc.products || [])].join(' ');
    const models = [...rest.matchAll(/(?<![a-z0-9])[a-z]+\d+(?:\s*(?:pro|lite|plus|ins(?:-d)?|dual))?(?![a-z0-9])|\b(?:xbase|horus|orion\s*one|sfaira\s*one)\b/ig)].map(m=>m[0]);
    for (const model of models) {
      if (!patternFor(model).test(haystack)) return false;
      rest = rest.replace(model,' ');
    }
    let concepts = 0;
    for (const [zh,terms] of groups) {
      if (!terms.some(term=>expression(term).test(rest))) continue;
      if (!terms.some(term=>expression(term).test(haystack))) return false;
      concepts++;
      for (const term of [...terms].sort((a,b)=>b.length-a.length)) rest = rest.replace(expression(term),' ');
    }
    rest = rest.replace(/请帮我|帮我|查询|查找|搜索|相关资料|资料|的/g,' ').trim();
    const remaining = rest.split(/[\s,，;；]+/).filter(Boolean);
    if (!remaining.every(term=>clean(haystack).includes(clean(term)))) return false;
    return models.length + concepts + remaining.length > 0;
  }
  const api = {translate,autoKeywords,match};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.XGLibraryTitle = api;
})(globalThis);
