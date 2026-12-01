# 小瓜 Tool 正式版发布与后续 OTA

当前正式版：1.2.2，Windows x64，应用 ID `com.xiaogua.tool`。
1.2.2 使用审核通过的黑白灰工作台、分组侧栏和底部帮助，提供 SN / 订单号 / 花键料号复制、平滑车型展开，修复 SN 页面切换抖动。原查询逻辑、数据同步和托盘行为保持。
1.1.2 接入独立的 SN / 订单数据同步。启动和每10分钟后台检查，“帮助 → 同步查询数据”可立即检查；离线继续使用缓存。以后仅更新查询数据无需重新打包客户端。详细发布步骤见 DATA-UPDATES.md。
1.1.1 新增订单 XYZINDLML2508 的 18 个 SN，国家印度，发货日期 2026-03-17。型号等未提供信息留空，没有修改其他记录。
预览版使用独立应用 ID；第一次从 Preview 转到正式版需要运行正式版安装程序一次。随后由正式版升级正式版。

## 签名与密钥

正式版固定信任 `update-public-key.pem` 中的 Ed25519 公钥，更新清单必须通过签名验证，安装包必须通过 SHA512 校验。
持久私钥保存在构建电脑 `C:/Users/吴浩/.codex/signing/xiaogua-tool/update-private-key.pem`，不在源码、安装包或发布资产中。
后续版本必须沿用这把密钥。请将它单独加密备份；不能为了构建方便重新生成密钥或替换客户端公钥。

当前未配置 Windows Authenticode 发布者证书，安装程序没有 Windows 发布者签名；OTA 清单签名是另一项独立验证。将来取得证书后通过 `WIN_CSC_LINK` 或 `CSC_LINK` 配置，构建会启用发布者签名并要求其成功。

## 构建

在此 desktop 目录完成 npm 依赖安装后，使用 PowerShell：

```powershell
$env:XIAOGUA_BUILD_TRACK = 'release'
$env:XIAOGUA_BUILD_VERSION = '1.2.3' # 必须高于已发布正式版
$env:ELECTRON_BUILDER_UPDATE_SIGN_KEY_FILE = 'C:/Users/吴浩/.codex/signing/xiaogua-tool/update-private-key.pem'
node stage-site.cjs
node node_modules/electron-builder/cli.js --win nsis --x64 --publish never --config electron-builder.cjs
```

缺少私钥或公私钥不一致时构建会停止。生成文件位于 `dist/release-版本/`。正式发布前对最终安装包进行查询和 OTA 验证。

## 发布更新

固定更新源为 GitHub 仓库 `wumike074-cloud/xiaogua-chatbot` 的公开稳定 Releases。
需要正式发布时建立同版本的 release，例如 `v1.2.3`，上传该版本构建输出的以下三个原始文件：

- `Xiaogua-Tool-release-1.2.3-x64-Setup.exe`
- `Xiaogua-Tool-release-1.2.3-x64-Setup.exe.blockmap`
- `latest.yml`

不要手工修改已签名的 latest.yml，不要混用不同构建输出，不要修改安装包名称。检查完成后再将草稿正式发布，不能标记为预发布。
安装器、清单与 blockmap 必须同时可访问。只有草稿或没有公开 Releases 时客户端无法取得线上更新；自动检查失败保持静默，手动检查会显示重试提示。
客户端启动后自动检查，用户也可在“帮助 → 检查更新”中检查。下载后由用户选择重启升级，关闭普通窗口只进入托盘。

## 本次验证

1.1.0 已验证本地数据库 17,312 个 SN、2,723 个订单以及确认的修正。1.1.1 增加印度订单后共 17,330 个 SN、2,724 个订单。
使用隔离的本机更新源和同一应用 ID、同一公钥的 1.1.1 测试包，验证了被篡改清单拒绝、被篡改安装包拒绝、有效签名包下载和升级前确认。
测试没有执行安装器。1.1.1 已在随后加入印度订单数据后重新构建，不再使用先前仅用于 OTA 验证的旧测试产物。未公开发布此版本。
1.1.2 的查询数据发布到阿里云 query-data 接口，与软件 OTA 的 GitHub Release 分开。
1.1.2 是首个公开正式发行版本，发布地址为 https://github.com/wumike074-cloud/xiaogua-chatbot/releases/tag/v1.1.2 。正式版1.1.0/1.1.1可通过“帮助 → 检查更新”升级；预览版需手动安装正式版。获得1.1.2后，后续订单和SN数据由后台同步。

1.2.2 已完成正式客户端交互、8 组 SN 切换与旧客户端 OTA 测试；签名和安装包篡改均被拒绝，合法更新下载后提示重启。安装器未在测试中执行。内置查询数据共 17,345 个 SN、2,724 个订单。
