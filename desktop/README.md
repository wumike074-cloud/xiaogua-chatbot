# 小瓜 Tool Windows 查询客户端

正式版 1.1.2，Windows x64。包含 SN / 订单、花键、资料查询和内网 FTP 入口。

SN / 订单数据由现有阿里云数据接口独立同步，保留离线缓存，详见 DATA-UPDATES.md。界面和功能更新通过 GitHub Releases OTA 发布，详见 RELEASE.md。预览版需要先手动安装一次正式版，正式版后续可 OTA。

在本目录执行 npm ci 安装锁定依赖。正式构建需要在环境变量 ELECTRON_BUILDER_UPDATE_SIGN_KEY_FILE 中指定现有持久 Ed25519 签名私钥文件，XIAOGUA_BUILD_TRACK 设为 release，XIAOGUA_BUILD_VERSION 设为 1.1.2，然后运行 npm run pack。

发布同一次构建的 EXE、blockmap 和 latest.yml。不能更换客户端固定公钥，不能手工改动已签名清单。

当前安装器未配置 Windows Authenticode 发布者证书；OTA 清单采用独立的 Ed25519 签名和文件完整性校验。取得 Windows 证书后可配置 WIN_CSC_LINK 或 CSC_LINK。

内部资料目录、花键源表等本地导出数据不进入源码仓库。维护环境中的 library-catalog.local.json、library-content-index.local.json 和 spline-data.local.json 由各自导入流程生成。正式客户端中包含维护者审核过的本地数据。