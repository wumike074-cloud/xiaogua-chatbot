const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const source = path.resolve(__dirname, '..');
const target = path.join(__dirname, 'site');
const original = fs.readFileSync(path.join(source, 'index.html'), 'utf8').replace(/\r\n/g, '\n');

function between(start, end, replacement = '', includeEnd = false) {
  const head = html.indexOf(start);
  const tail = html.indexOf(end, head + start.length);
  assert(head >= 0 && tail > head, `网页结构已变化：${start} / ${end}`);
  html = html.slice(0, head) + replacement + html.slice(tail + (includeEnd ? end.length : 0));
}

let html = original;
between('  <div class="tab-bar">', '  <div class="chat-panel active"');
between('  <div class="test-panel"', '<script src="sn_db_full.js">', '</div>\n\n');
const testModule = html.indexOf('// ==================== DEVICE TEST MODULE ====================');
assert(testModule > html.indexOf('function lookupSN('));
html = html.slice(0, testModule) + '</script>\n</body>\n</html>\n';
between('  syncTestRecordsIndex();', '  });', '', true);
assert.match(html, /apiKey:\s*"[^"\n]*"/);
html = html.replace(/apiKey:\s*"[^"\n]*"/, 'apiKey: ""');
html = html.replace('let currentLang = "zh";', 'let currentLang = "zh";\nconst _testRecordsIndex = Object.create(null);');
assert(!/id="testPanel"|SUPABASE_KEY|apiKey:\s*"[^"\n]+"/.test(html));

const workbench = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const chatStart = html.indexOf('<div class="app">');
const dbScripts = html.indexOf('<script src="sn_db_full.js">');
assert(chatStart >= 0 && dbScripts > chatStart);
const chat = html.slice(chatStart, dbScripts).trim();
const shell = workbench('workbench.html').replace('<!-- XG_CHAT -->', () => chat);
html = html.slice(0, chatStart) + shell + '\n' + html.slice(dbScripts);
html = html.replace('<title>tool</title>', '<title>小瓜 Tool</title>');
html = html.replace('</head>', () => `<style>${workbench('workbench.css')}</style>\n</head>`);
const catalogPath = path.join(__dirname, 'library-catalog.local.json');
const catalog = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : null;
const contentPath = path.join(__dirname,'library-content-index.local.json');
if (catalog && fs.existsSync(contentPath)) {
  const hashes=JSON.parse(fs.readFileSync(contentPath,'utf8'));
  for (const doc of catalog.documents) if (doc.source==='internal') doc.contentHash=hashes[doc.path];
}
const catalogJSON = JSON.stringify(catalog).replace(/</g, '\\u003c');
const splinePath=path.join(__dirname,'spline-data.local.json');
const splineJSON=JSON.stringify(fs.existsSync(splinePath)?JSON.parse(fs.readFileSync(splinePath,'utf8')):null).replace(/</g,'\\u003c');
html=html.replace('</head>',()=>`<script>window.XG_SPLINE=${splineJSON};</script>\n</head>`);
html = html.replace('</head>', () => `<script>${workbench('library-title.js')}</script>\n</head>`);
const previewVersion=process.env.XIAOGUA_BUILD_VERSION||require('./package.json').version;
const buildTrack=process.env.XIAOGUA_BUILD_TRACK||'preview';
assert(/^\d+\.\d+\.\d+$/.test(previewVersion));
html = html.replace(/<\/body>\s*<\/html>\s*$/, () => `<script>window.XG_PREVIEW_VERSION=${JSON.stringify(previewVersion)};window.XG_BUILD_TRACK=${JSON.stringify(buildTrack)};</script>\n<script>${workbench('workbench-icons.js')}</script>\n<script>${workbench('workbench-motion.js')}</script>\n<script>${workbench('workbench-copy.js')}</script>\n<script>${workbench('workbench-help.js')}</script>\n<script>window.XG_LIBRARY=${catalogJSON};</script>\n<script>${workbench('library-review-store.js')}</script>\n<script>${workbench('library-search.js')}</script>\n<script>${workbench('workbench.js')}</script>\n</body>\n</html>\n`);
if(buildTrack==='preview')html = html.replace('<title>小瓜 Tool</title>', '<title>小瓜 Tool · UI 预览</title>');
html = html.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]+>/, '');

fs.mkdirSync(target, { recursive: true });
html = html.replace(/<\/body>\s*<\/html>\s*$/, () => `<script>${workbench('spline-search.js')}</script>\n<script>${workbench('spline-workbench.js')}</script>\n<script>${workbench('ftp-workbench.js')}</script>\n</body>\n</html>`);
html = html.replace(/<\/body>\s*<\/html>\s*$/, () => `<script>${workbench('query-data-renderer.js')}</script>\n</body>\n</html>`);
for (const [index, match] of [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].entries()) {
  if (match[1].trim()) new vm.Script(match[1], { filename: `staged-site-script-${index}.js` });
}
fs.writeFileSync(path.join(target, 'index.html'), html);
for (const file of ['bot-avatar.png', 'sn_db_full.js', 'order_db.js', 'fw_db.js']) {
  fs.copyFileSync(path.join(source, file), path.join(target, file));
}
