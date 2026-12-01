(function(root) {
  const titles = typeof module === 'object' && module.exports ? require('./library-title.js') : root.XGLibraryTitle;
  const KEY = 'xiaogua-library-review-v1';
  const normalize = value => String(value).normalize('NFKC').toLocaleLowerCase().replace(/[\s_\-–—]+/g, '').trim();
  function keywords(value) {
    const items = Array.isArray(value) ? value : String(value).split(/[,，;；\n]+/);
    const seen = new Set();
    return items.map(s => s.trim()).filter(s => {
      const key = normalize(s);
      if (!key || seen.has(key)) return false;
      seen.add(key); return true;
    });
  }
  function validate(data, documents) {
    if (!data || data.version !== 1 || !Array.isArray(data.entries)) throw Error('文件格式不正确，请使用资料整理页导出的 JSON。');
    const known = new Set(documents.map(d => d.url));
    const reviews = Object.create(null), seen = new Set();
    let ignored = 0;
    for (const entry of data.entries) {
      if (!entry || typeof entry.id !== 'string' || typeof entry.included !== 'boolean' ||
          !Array.isArray(entry.keywords) || entry.keywords.length > 80 ||
          entry.keywords.some(k => typeof k !== 'string' || k.length > 500) ||
          (entry.reviewed !== undefined && typeof entry.reviewed !== 'boolean')) throw Error('标注内容无效：每个文件需有加入选项和关键词列表（最多80个，每个500字）。');
      if (seen.has(entry.id)) throw Error('标注文件包含重复文件记录，请检查后重新导入。');
      seen.add(entry.id);
      if (!known.has(entry.id)) { ignored++; continue; }
      reviews[entry.id] = { included:entry.included, keywords:keywords(entry.keywords), reviewed:entry.reviewed !== false };
    }
    if (!Object.keys(reviews).length && data.entries.length) throw Error('标注中的文件与当前资料清单不对应。');
    return { reviews, ignored };
  }
  function load(documents, storage = root.localStorage) {
    const value = storage.getItem(KEY);
    return value ? validate(JSON.parse(value), documents).reviews : Object.create(null);
  }
  function snapshot(documents, reviews) {
    return { version:1, exportedAt:new Date().toISOString(), entries:documents.map(doc => ({
      id:doc.url, name:doc.name, path:doc.path || '', source:doc.source,
      included:reviews[doc.url]?.included !== false,
      keywords:reviews[doc.url]?.keywords || titles.autoKeywords(doc), reviewed:reviews[doc.url]?.reviewed === true,
    })) };
  }
  function save(reviews, storage = root.localStorage) {
    storage.setItem(KEY, JSON.stringify({ version:1, entries:Object.entries(reviews).map(([id,data]) => ({ id, ...data })) }));
  }
  function apply(documents, reviews) {
    return documents.map(doc => ({ ...doc, included:reviews[doc.url]?.included !== false,
      keywords:reviews[doc.url]?.keywords || doc.keywords || [] }));
  }
  const api = { KEY, normalize, keywords, validate, load, snapshot, save, apply };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.XGLibraryReview = api;
})(globalThis);
