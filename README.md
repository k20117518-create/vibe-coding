# Vibe Coding · Android 工具项目

使用 AI 辅助实现、调试和迭代的个人 Android 工具项目。各项已验证范围和已知限制见源码说明。

| 项目 | 用途 | 文件 |
| --- | --- | --- |
| 弱网管家 | 指定应用/当前用户 VPN 流量的限速、概率丢包和延迟模拟 | [公开源码 ZIP](./WeakNet_Manager_Public_Source_v0.1.0.zip) |
| 网络瞭望 2 | 出口 IP 归属地、流量估算、延迟、TCP/ICMP 探测 | [安装 APK](./downloads/NetWatch_v0.2.0.apk) · [源码](./android-suite/netwatch/) |
| 安卓连接体检 | 谷歌组件状态、系统条件、DNS/TCP/TLS/HTTP 分阶段检测及 VPN 前后报告对照 | [安装 APK](./downloads/ConnectionCheck_v0.1.0.apk) · [源码](./android-suite/connection-check/) |
| 泰听 1.12 | 中泰双向翻译、悬浮球扫屏、逐句对照、分词释义与泰语跟读 | [精简版](https://github.com/k20117518-create/vibe-coding/releases/download/taiting-v1.12/Taiting-1.12-compact-arm64.apk) · [完整版](https://github.com/k20117518-create/vibe-coding/releases/download/taiting-v1.12/Taiting-1.12-full-arm64.apk) · [版本说明](https://github.com/k20117518-create/vibe-coding/releases/tag/taiting-v1.12) · [源码与用法](./android-suite/taiting/) |

## 新项目源码与说明

- [完整源码 ZIP（网络瞭望 2 + 安卓连接体检）](./downloads/AndroidConnectionTools_Source.zip)
- [构建、权限、隐私、使用方法和已知限制](./android-suite/README.md)
- 两个新项目共用 `android-suite/common/`，构建时请下载整个工程。
- 所有公开源码均不包含私有 APK 签名密钥和密码；APK 内的公开签名证书不是私钥。

## 版本状态

网络瞭望 2 是基于保留的需求和实现记录恢复并调整的版本，不是原源码的逐字恢复。
它使用新包名，可与旧版共存，不能覆盖旧版。多源查询改善单一 IP 服务不可达的情况，但不保证任意 VPN 都可用。

连接体检不安装谷歌框架，不修改系统。组件已安装不代表认证、登录或推送一定正常；它也不能代替其他 App 的分流路径进行测试。

新安装包已通过编译、资源/DEX 打包、签名及元数据检查；统计逻辑边界测试通过。
尚未进行 Android 模拟器和荣耀真机运行验收。未宣称全机型或生产级验证。
