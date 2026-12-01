const track = process.env.XIAOGUA_BUILD_TRACK || 'preview';
const version = process.env.XIAOGUA_BUILD_VERSION;
if (!['preview', 'qa', 'release'].includes(track)) throw new Error(`Unknown build track: ${track}`);
if (version && !/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Use a numeric major.minor.patch version.');

const release = track === 'release';
const qa = track === 'qa';
const suffix = release ? '' : qa ? ' QA' : ' Preview';
const icon = 'assets/xiaogua.ico';
const appId = `com.xiaogua.tool${release ? '' : '.' + track}`;
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const authenticode=Boolean(process.env.WIN_CSC_LINK||process.env.CSC_LINK);
let updatePublicKey;
let queryManifest;
if(release){
  const keyFile=process.env.ELECTRON_BUILDER_UPDATE_SIGN_KEY_FILE;
  if(!keyFile||!fs.existsSync(keyFile))throw Error('正式版必须提供持久OTA签名密钥文件。');
  updatePublicKey=fs.readFileSync(path.join(__dirname,'update-public-key.pem'),'utf8');
  const actual=crypto.createPublicKey(fs.readFileSync(keyFile)).export({format:'der',type:'spki'});
  const trusted=crypto.createPublicKey(updatePublicKey).export({format:'der',type:'spki'});
  if(!actual.equals(trusted))throw Error('OTA签名密钥与软件固定公钥不匹配，禁止生成不可升级的正式包。');
}
queryManifest = release ? require('./build-query-data.cjs').build()
  : JSON.parse(fs.readFileSync(path.join(__dirname, 'query-data', 'latest.json'), 'utf8'));

module.exports = {
  appId,
  productName: `Xiaogua Tool${suffix}`,
  artifactName: `Xiaogua-Tool-${track}-\${version}-\${arch}-Setup.\${ext}`,
  extraMetadata: { xiaoguaTrack: track, xiaoguaAppId: appId, ...(version ? { version } : {}) },
  directories: { output: `dist/${track}${version ? '-' + version : ''}` },
  fileOptions: {
    files: ['main.cjs', 'updates.cjs', 'query-data.cjs', 'ftp-bridge.cjs', 'ftp-preload.cjs', 'update-public-key.pem', 'site/**/*', 'package.json', 'query-data/latest.json', `query-data/${queryManifest.payload.file}`],
    extraResources: [{ from: icon, to: 'xiaogua-taskbar.ico' }],
  },
  forceCodeSigning: release && authenticode,
  ...(release?{updateManifest:{publicKey:updatePublicKey}}:{}),
  ...(qa ? { compression: 'store' } : {}),
  ...(process.env.XIAOGUA_ELECTRON_DIST ? { electronDist: process.env.XIAOGUA_ELECTRON_DIST } : {}),
  win: { target: 'nsis', icon, ...(release && authenticode ? {} : { sign: false, verifyUpdateCodeSignature: false }) },
  nsis: {
    oneClick: true, perMachine: false, deleteAppDataOnUninstall: false,
    createDesktopShortcut: 'always',
    installerIcon: icon, installerHeaderIcon: icon, uninstallerIcon: icon,
  },
  publish: release
    ? { provider: 'github', owner: 'wumike074-cloud', repo: 'xiaogua-chatbot', releaseType: 'draft' }
    : qa ? { provider: 'generic', url: 'http://127.0.0.1:49325/' } : null,
};
