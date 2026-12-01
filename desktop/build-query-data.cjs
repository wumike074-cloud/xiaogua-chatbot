const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { hash, validateSnapshot, verifySnapshot } = require('./query-data.cjs');

function build({ keyFile = process.env.ELECTRON_BUILDER_UPDATE_SIGN_KEY_FILE, output = path.join(__dirname, 'query-data') } = {}) {
  if (!keyFile) throw Error('Specify the existing persistent signing key file');
  const key = fs.readFileSync(keyFile), publicKey = fs.readFileSync(path.join(__dirname, 'update-public-key.pem'));
  if (!crypto.createPublicKey(key).export({ type: 'spki', format: 'der' }).equals(crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' }))) throw Error('Data signing key does not match client public key');
  const context = {};
  for (const file of ['sn_db_full.js', 'order_db.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
  const snapshot = { schema: 1, snDB: context.snDB, orderDB: context.orderDB };
  const counts = validateSnapshot(snapshot), body = Buffer.from(JSON.stringify(snapshot)), digest = hash(body);
  fs.mkdirSync(output, { recursive: true });
  const latest = path.join(output, 'latest.json');
  if (fs.existsSync(latest)) {
    const existing = JSON.parse(fs.readFileSync(latest));
    if (existing.payload.sha256 === digest) { verifySnapshot(existing, body, publicKey); return existing; }
  }
  const payload = { schema: 1, revision: new Date().toISOString(), file: `snapshot-${digest}.json`, sha256: digest, bytes: body.length, ...counts };
  const manifest = { payload, signature: crypto.sign(null, Buffer.from(JSON.stringify(payload)), key).toString('base64') };
  verifySnapshot(manifest, body, publicKey);
  fs.writeFileSync(path.join(output, payload.file), body);
  fs.writeFileSync(latest, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
if (require.main === module) console.log(JSON.stringify(build().payload));
module.exports = { build };
