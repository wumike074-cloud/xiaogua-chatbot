(() => {
  const panels = [...document.querySelectorAll('[data-panel]')];
  const nav = [...document.querySelectorAll('.xg-sidebar nav [data-view]')];
  const main = document.querySelector('.xg-main');
  let activeView = 'home';
  for (const button of document.querySelectorAll('[data-view]')) {
    button.addEventListener('click', () => {
      const next = button.dataset.view;
      const changed = activeView !== next;
      for (const panel of panels) panel.hidden = panel.dataset.panel !== next;
      for (const item of nav) {
        if (item.dataset.view === next) item.setAttribute('aria-current', 'page');
        else item.removeAttribute('aria-current');
      }
      main.scrollTop = 0;
      activeView = next;
      if (next === 'sn') document.getElementById('userInput').focus({ preventScroll: true });
      else if (!button.closest('nav')) {
        const heading = panels.find(panel => panel.dataset.panel === next)?.querySelector('h1');
        heading?.setAttribute('tabindex', '-1');
        heading?.focus({ preventScroll: true });
      }
      if (changed) window.XGMotion?.reveal(panels.find(panel => panel.dataset.panel === next), next === 'sn' ? 0 : 6, next === 'sn' ? 120 : 180);
    });
  }

  const tiltAllowed = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  for (const tile of document.querySelectorAll('.xg-tile')) {
    let frame = 0;
    let pointerX, pointerY;
    const reset = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      delete tile.dataset.tilting;
      tile.style.removeProperty('--xg-tilt-x');
      tile.style.removeProperty('--xg-tilt-y');
    };
    const limit = n => Math.max(-1, Math.min(1, n));
    tile.addEventListener('pointermove', event => {
      if (!tiltAllowed.matches || event.pointerType !== 'mouse') return;
      ({ clientX: pointerX, clientY: pointerY } = event);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const bounds = tile.getBoundingClientRect();
        const x = limit(((pointerX - bounds.left) / bounds.width) * 2 - 1);
        const y = limit(((pointerY - bounds.top) / bounds.height) * 2 - 1);
        tile.style.setProperty('--xg-tilt-x', `${-y * 1.5}deg`);
        tile.style.setProperty('--xg-tilt-y', `${x * 2}deg`);
        tile.dataset.tilting = '';
      });
    });
    for (const event of ['pointerleave', 'pointercancel', 'click']) tile.addEventListener(event, reset);
    tiltAllowed.addEventListener('change', reset);
    window.addEventListener('blur', reset);
  }

  const library = document.getElementById('xg-library-form');
  const status = document.getElementById('xg-library-status');
  const list = document.getElementById('xg-library-list');
  const more = document.getElementById('xg-library-more');
  const catalog = window.XG_LIBRARY;
  const reviewStore = window.XGLibraryReview;
  const reviewStatus = document.getElementById('xg-library-review-status');
  let reviews = Object.create(null);
  try { if (catalog?.documents) reviews = reviewStore.load(catalog.documents); }
  catch { reviewStatus.textContent = '无法读取本地标注，请重新导入标注备份。'; }
  if (Object.keys(reviews).length) reviewStatus.textContent = `已加载 ${Object.keys(reviews).length} 条资料标注，已排除 ${Object.values(reviews).filter(r => r.included === false).length} 个文件。`;
  let matches = [], shown = 0, searched = false;
  const element = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  function showMore() {
    const next = matches.slice(shown, shown + 40);
    for (const doc of next) {
      const row = element('li');
      const info = element('div');
      const icon=element('span',null,'xg-document-icon');icon.setAttribute('aria-hidden','true');icon.append(window.XGIcons.create('file'));
      const title=element('h2',doc.name);title.title=doc.name;info.append(title);
      const actions = element('div', '', 'xg-library-actions');
      if (doc.cloud && window.XGFtpLibrary) {
        const download = element('button','下载'); download.className = 'xg-secondary';
        download.addEventListener('click',() => window.XGFtpLibrary.download(doc));
        actions.append(download); row.append(icon,info,actions); list.append(row); continue;
      }
      const previewable = doc.source === 'official' || /\.(?:pdf|png|jpe?g|webp|gif|bmp|mp4|webm|mp3|wav|txt|md|csv|json)$/i.test(doc.name);
      for (const [label, url] of [...(previewable ? [['打开',doc.url]] : []), ['下载',doc.download]]) {
        if (!window.XGLibrarySearch.safeUrl(url)) continue;
        const link = element('a', label);
        link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', `${label} ${doc.name}`);
        actions.append(link);
      }
      row.append(icon, info, actions); list.append(row);
    }
    shown += next.length;
    more.hidden = shown >= matches.length;
    more.textContent = '显示更多';
  }
  function runSearch() {
    searched = true;
    document.getElementById('xg-library-results').hidden=false;status.hidden=false;
    list.replaceChildren(); shown = 0; more.hidden = true;
    if (!catalog?.documents || !window.XGLibrarySearch) {
      status.textContent = '资料索引未加载，请重新打开页面或联系管理员更新资料索引。';
      return;
    }
    const model = library.elements.model.value.trim();
    const cloud = window.XGFtpLibrary?.documents();
    const documents = cloud ? [...catalog.documents.filter(d=>d.source!=='internal'),...cloud.filter(d=>!(d.aliases || []).some(alias=>reviews[alias.source_url]?.included===false))] : catalog.documents;
    matches = window.XGLibrarySearch.search(reviewStore.apply(documents, reviews), model, library.elements.source.value);
    status.textContent = matches.length ? '' : '未找到相关资料';status.hidden=matches.length>0;
    showMore();
    window.XGMotion?.reveal(document.getElementById('xg-library-results'),4,120);
  }
  library.addEventListener('submit', event => {
    event.preventDefault();
    runSearch();
  });
  library.elements.source.addEventListener('change', () => { if (searched) runSearch(); });
  document.getElementById('xg-library-all').addEventListener('click', () => { library.elements.model.value = ''; runSearch(); });
  more.addEventListener('click', showMore);
  document.getElementById('xg-library-import').addEventListener('click', () => document.getElementById('xg-library-import-file').click());
  document.getElementById('xg-library-import-file').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file) return;
    try {
      if (!catalog?.documents) throw Error('资料清单未加载，请重新打开页面。');
      const imported = reviewStore.validate(JSON.parse(await file.text()), catalog.documents);
      reviews = { ...reviews, ...imported.reviews };
      let saved = true;
      try { reviewStore.save(reviews); } catch { saved = false; }
      reviewStatus.textContent = `已应用 ${Object.keys(imported.reviews).length} 条资料标注${imported.ignored ? `，跳过 ${imported.ignored} 个清单外文件` : ''}。${saved ? '已保存在当前浏览器。' : '本次查询已生效，但无法自动保存，请保留备份，下次重新导入。'}`;
      runSearch();
    } catch (error) { reviewStatus.textContent = `导入失败：${error.message} 原有标注已保留。`; }
    finally { event.target.value = ''; }
  });
})();
