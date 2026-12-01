(() => {
  const paths = {
    home: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.4"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.4"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.4"/><rect x="14" y="14" width="6.5" height="6.5" rx="1.4"/>',
    scan: '<path d="M8 3.5H5a1.5 1.5 0 0 0-1.5 1.5v3M16 3.5h3A1.5 1.5 0 0 1 20.5 5v3M3.5 16v3A1.5 1.5 0 0 0 5 20.5h3M20.5 16v3a1.5 1.5 0 0 1-1.5 1.5h-3M8 8v8M11 8v8M14 8v8M17 8v8"/>',
    spline: '<path d="m9 3 .7 2.1a7 7 0 0 1 4.6 0L15 3l3 1.8-.7 2.1a7 7 0 0 1 2.3 4L22 11v3l-2.4.1a7 7 0 0 1-2.3 4l.7 2.1L15 22l-.7-2.1a7 7 0 0 1-4.6 0L9 22l-3-1.8.7-2.1a7 7 0 0 1-2.3-4L2 14v-3l2.4-.1a7 7 0 0 1 2.3-4L6 4.8Z" transform="translate(0 -.5) scale(1 .96)"/><circle cx="12" cy="11.7" r="3.2"/>',
    library: '<path d="M5 3.5h11l3 3V20.5H5zM15.5 3.5v4H19M8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
    folder: '<path d="M3 7V5.5A1.5 1.5 0 0 1 4.5 4H9l2 2h8.5A1.5 1.5 0 0 1 21 7.5V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 2h18"/>',
    arrow: '<path d="m9 6 6 6-6 6"/>',
    file: '<path d="M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 15.5h6"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-1 .7-1.6 1.1-1.6 2.6M12 16.5h.01"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15.5 8V5.5A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5H8"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
  };
  const svg = name => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name] || paths.file}</svg>`;
  const create = name => { const span = document.createElement('span'); span.innerHTML = svg(name); return span.firstElementChild; };
  for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = svg(element.dataset.icon);
  window.XGIcons = { create, markup: svg };
})();
