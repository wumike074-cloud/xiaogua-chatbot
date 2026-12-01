const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const SOURCE = 'http://59.110.23.5/query-data/';
const MAX_BYTES = 32 * 1024 * 1024;
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const bad = message => { throw new Error(message); };
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function validateSnapshot(value) {
  if (!object(value) || value.schema !== 1 || !object(value.snDB) || !object(value.orderDB)) bad('Invalid query data schema');
  const sns = Object.keys(value.snDB), orders = Object.keys(value.orderDB);
  if (!sns.length || sns.length > 500000 || !orders.length || orders.length > 100000) bad('Invalid query data counts');
  // A few historical identifiers contain line breaks; preserve their existing lookup behavior.
  const validKey = (key, max) => key.length > 0 && key.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(key) && !['__proto__','constructor','prototype'].includes(key);
  for (const sn of sns) {
    const row = value.snDB[sn];
    if (!validKey(sn, 256) || !Array.isArray(row) || row.length !== 8 || !row.every(field => typeof field === 'string' && field.length <= 20000)) bad('Invalid SN record');
  }
  const links = new Map();
  for (const order of orders) {
    const list = value.orderDB[order];
    if (!validKey(order, 512) || !Array.isArray(list) || list.length > 500000) bad('Invalid order record');
    const unique = new Set(list);
    if (unique.size !== list.length || list.some(sn => typeof sn !== 'string' || !has(value.snDB, sn))) bad('Invalid order links');
    links.set(order, unique);
  }
  for (const sn of sns) if (value.snDB[sn][0] && !links.get(value.snDB[sn][0])?.has(sn)) bad('SN is missing from its order');
  return { snCount: sns.length, orderCount: orders.length };
}

function verifyManifest(manifest, publicKey) {
  if (!object(manifest) || !object(manifest.payload) || typeof manifest.signature !== 'string') bad('Invalid data manifest');
  const p = manifest.payload;
  if (p.schema !== 1 || typeof p.revision !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(p.revision) || !Number.isFinite(Date.parse(p.revision))) bad('Invalid data revision');
  if (!/^[a-f0-9]{64}$/.test(p.sha256) || p.file !== `snapshot-${p.sha256}.json` || !Number.isSafeInteger(p.bytes) || p.bytes < 1 || p.bytes > MAX_BYTES) bad('Invalid data file');
  if (!Number.isSafeInteger(p.snCount) || !Number.isSafeInteger(p.orderCount) || p.snCount < 1 || p.orderCount < 1) bad('Invalid manifest counts');
  if (!crypto.verify(null, Buffer.from(JSON.stringify(p)), publicKey, Buffer.from(manifest.signature, 'base64'))) bad('Query data signature failed');
  return p;
}

function verifySnapshot(manifest, bytes, publicKey) {
  const p = verifyManifest(manifest, publicKey);
  if (bytes.length !== p.bytes || hash(bytes) !== p.sha256) bad('Query data hash failed');
  const body = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const snapshot = JSON.parse(body), counts = validateSnapshot(snapshot);
  if (counts.snCount !== p.snCount || counts.orderCount !== p.orderCount) bad('Query data counts do not match');
  return { manifest, body, snapshot };
}

async function atomicWrite(file, body) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${crypto.randomUUID()}.tmp`;
  try {
    const handle = await fs.open(temporary, 'wx');
    try { await handle.writeFile(body, 'utf8'); await handle.sync(); } finally { await handle.close(); }
    await fs.rename(temporary, file);
  } finally { await fs.unlink(temporary).catch(() => {}); }
}

class QueryDataStore {
  constructor({ bundledDir, cacheDir, publicKey, source = SOURCE, fetcher = (...args) => globalThis.fetch(...args), onUpdated = () => {} }) {
    Object.assign(this, { bundledDir, cacheDir, publicKey, source, fetcher, onUpdated });
    this.cacheFile = path.join(cacheDir, 'current.json');
    this.previousFile = path.join(cacheDir, 'previous.json');
    this.current = null;
    this.pending = null;
  }
  async init() {
    const candidates = [];
    try {
      const manifest = JSON.parse(await fs.readFile(path.join(this.bundledDir, 'latest.json'), 'utf8'));
      const p = verifyManifest(manifest, this.publicKey);
      candidates.push(verifySnapshot(manifest, await fs.readFile(path.join(this.bundledDir, p.file)), this.publicKey));
    } catch (error) { this.bundledError = error.message; }
    for (const file of [this.cacheFile, this.previousFile]) {
      try {
        if ((await fs.stat(file)).size > MAX_BYTES * 3) continue;
        const saved = JSON.parse(await fs.readFile(file, 'utf8'));
        if (typeof saved.body !== 'string') continue;
        candidates.push(verifySnapshot(saved.manifest, Buffer.from(saved.body), this.publicKey));
      } catch { /* A damaged cache never prevents using another valid snapshot. */ }
    }
    candidates.sort((a, b) => b.manifest.payload.revision.localeCompare(a.manifest.payload.revision));
    this.current = candidates[0];
    if (!this.current) bad('No valid local query data is available');
    return this.getSnapshot();
  }
  getSnapshot() {
    if (!this.current) bad('Query data is not initialized');
    return { schema: 1, revision: this.current.manifest.payload.revision, snDB: this.current.snapshot.snDB, orderDB: this.current.snapshot.orderDB };
  }
  async download(file, limit) {
    const response = await this.fetcher(new URL(file, this.source), { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      bad(`Data server returned ${response.status}`);
    }
    if (Number(response.headers.get('content-length')) > limit) {
      await response.body.cancel();
      bad('Data response is too large');
    }
    const reader = response.body.getReader(), chunks = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > limit) { await reader.cancel(); bad('Data response is too large'); }
        chunks.push(Buffer.from(value));
      }
    } finally { reader.releaseLock(); }
    return Buffer.concat(chunks);
  }
  refresh() {
    if (this.pending) return this.pending;
    this.pending = this.refreshOnce().finally(() => { this.pending = null; });
    return this.pending;
  }
  async refreshOnce() {
    const manifest = JSON.parse((await this.download('latest.json', 16384)).toString('utf8'));
    const p = verifyManifest(manifest, this.publicKey), previous = this.current.manifest.payload;
    if (p.revision < previous.revision) return { updated: false, stale: true, revision: previous.revision };
    if (p.revision === previous.revision) {
      if (p.sha256 !== previous.sha256) bad('Conflicting data revision');
      return { updated: false, revision: previous.revision };
    }
    const next = verifySnapshot(manifest, await this.download(p.file, p.bytes), this.publicKey);
    const serialize = value => JSON.stringify({ manifest: value.manifest, body: value.body });
    await atomicWrite(this.previousFile, serialize(this.current));
    await atomicWrite(this.cacheFile, serialize(next));
    this.current = next;
    this.onUpdated(this.getSnapshot());
    return { updated: true, revision: p.revision };
  }
}

module.exports = { QueryDataStore, SOURCE, MAX_BYTES, hash, validateSnapshot, verifyManifest, verifySnapshot };
