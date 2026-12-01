/* Model/path search shared with catalog validation. No network or file mutations. */
(function (root) {
  const titles = typeof module === 'object' && module.exports ? require('./library-title.js') : root.XGLibraryTitle;
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const normalize = value => value.normalize('NFKC').trim().replace(/(\d)(?=(?:lite|pro|plus|ins|dual)\b)/ig, '$1 ').replace(/orion\s*one/ig, 'Orion ONE').replace(/sfaira\s*one/ig, 'Sfaira ONE');
  function patternFor(value) {
    const text = normalize(value);
    const pattern = text ? new RegExp('(?:^|[^a-z0-9])' +
      text.split(/[\s_\-–—]+/).map(escape).join('[\\s_\\-–—]*') +
      '(?![a-z0-9])' + (/^(?:x1|z1|p2|t8|sv100|orion\s*one|sfaira\s*one)$/i.test(text) ? '(?![\\s_-]*(?:pro|lite|plus|ins|dual|ar|laser)\\b)' : ''), 'i') : null;
    return pattern;
  }
  function search(documents, query, source = 'all') {
    const text = normalize(query);
    const fallback = patternFor(text);
    const partialText = [...new Map(text.split(/\s+/).map(word => [word.toLocaleLowerCase(),word])).values()].join(' ');
    const partialPattern = patternFor(partialText);
    const blocked = new Set(documents.filter(d=>d.included===false && d.contentHash).map(d=>d.contentHash));
    const ranked = documents.filter(doc => doc.included !== false && !blocked.has(doc.contentHash) && (source === 'all' || doc.source === source))
      .map(doc => {
        const seen = new Set();
        const automatic = new Set(titles.autoKeywords(doc).map(k=>normalize(k).toLocaleLowerCase().replace(/[\s_\-–—]+/g,'')));
        const onlyAutomatic = (doc.keywords || []).every(k=>automatic.has(normalize(k).toLocaleLowerCase().replace(/[\s_\-–—]+/g,'')));
        const matchedKeywords = (doc.keywords || []).filter(keyword => {
          const key = normalize(keyword).toLocaleLowerCase().replace(/[\s_\-–—]+/g,'');
          if (!key || seen.has(key)) return false;
          seen.add(key);
          if (onlyAutomatic && automatic.has(key)) return false; // Original and translated titles count together after model/type checks.
          // Match both a complete tag in the query and a query within a longer tag.
          // Keep model boundaries so X1 does not also return X10 or X1 Pro.
          const expression = patternFor(keyword);
          const fullTag = /[a-z0-9]/i.test(keyword) ? expression.test(text) : text.includes(keyword.normalize('NFKC'));
          const partialTag = /[a-z0-9]/i.test(partialText) ? partialPattern?.test(normalize(keyword)) : normalize(keyword).includes(partialText);
          return Boolean(text && (fullTag || partialTag));
        });
        const titleMatch = titles.match(doc,text,patternFor);
        if (titleMatch && !matchedKeywords.length) matchedKeywords.push(doc.name);
        const legacyMatch = !(doc.keywords || []).length && (!fallback ||
          [doc.name, doc.path || '', ...(doc.products || [])].some(value => fallback.test(value.normalize('NFKC'))));
        return { ...doc, translatedTitle:titles.translate(doc.name), matchedKeywords, keywordMatches:matchedKeywords.length, legacyMatch };
      })
      .filter(doc => !text || doc.keywordMatches > 0 || doc.legacyMatch)
      .sort((a,b) => b.keywordMatches - a.keywordMatches || a.name.localeCompare(b.name,'zh-CN') || a.url.localeCompare(b.url));
    const seen = new Set();
    return ranked.filter(doc=>{
      const identity=doc.contentHash || doc.url;
      if(seen.has(identity)) return false;
      seen.add(identity); return true;
    });
  }
  function safeUrl(value) {
    try {
      const url = new URL(value);
      return !url.username && !url.password && (
        (url.origin === 'http://192.168.110.242:3000' && ['/api/preview','/api/download'].includes(url.pathname)) ||
        (url.origin === 'https://www.singularxyz.com' && /^\/(?:uploads\/files\/|download-file\/)/.test(url.pathname)));
    } catch { return false; }
  }
  const api = { search, safeUrl };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.XGLibrarySearch = api;
})(globalThis);
