# Android 连接工具

包含两个独立 Android App，使用原生 Java 和 Android SDK，无广告、无账号系统、无第三方运行库。
这是 AI 辅助开发的个人测试项目，不宣称完成生产级验证。

## 安装包

- [网络瞭望 2 · v0.2.0](../downloads/NetWatch_v0.2.0.apk)
- [安卓连接体检 · v0.1.0](../downloads/ConnectionCheck_v0.1.0.apk)
- [两款 App 的完整公开源码 ZIP](../downloads/AndroidConnectionTools_Source.zip)

适用 Android 10+，目标 Android 16。面向荣耀设备的需求设计，但尚未完成荣耀真机验证。

## 网络瞭望 2

源码：`netwatch/` + `common/`。包名 `cn.zhixin.netwatch.rebuilt`。

本版根据既有项目需求和保留的实现记录恢复、调整，不是原 v0.1.1 源码的逐字还原。
原签名密钥不可用，因此采用新包名，可与原「网络瞭望」并存，不能覆盖更新旧版。

- 多个出口 IP 查询源：api.ipify.org、api64.ipify.org、ipwho.is，按顺序尝试；保留失败类型。
- 显示国家/地区、省州、城市和网络运营商；定位按已经查出的同一个 IP 查询，避免分流混淆。
- 手机总流量估算、最近 60 个下载采样点曲线、监测会话累计流量。
- 自定义数字 IPv4/IPv6 和 TCP 端口；TCP 连接延迟/失败率，或 ICMP Ping 延迟/目标无响应率。
- 最近 30 次窗口统计，相邻成功样本延迟差作为抖动；缺失样本不跨越计算。
- 通知栏停止、可拖动悬浮窗、网络改变时重置、诊断摘要复制。

开启后授予通知权限；悬浮窗需要另行授权。VPN 分应用和规则分流均影响测量路径。
App 不建立第二条 VPN，不强制绕过/修改现有代理。默认网络切换可检测，但同一 VPN 内的规则变化不一定能自动识别；更换节点后可手动刷新或重启监测。

流量是系统 TrafficStats 增量估算，VPN 可能使统计重复或不完整，不等于单个 VPN 的精确流量，也不是下载测速。
TCP 失败率不是数据包丢包率；ICMP 无响应可能是目标或 VPN 屏蔽、系统 ping 不可用。
IP 归属地是数据库估算，不是 GPS，缺失字段显示“未提供”。默认优先尝试 IPv4 查询，不是 IPv4/IPv6 泄漏检测。
每 5 分钟更新 IP，可手动刷新。公共查询服务可能故障或限流，多源不保证所有网络均可用。
前台服务不持有 CPU 唤醒锁，不保证锁屏后的固定采样频率；屏幕恢复后的速率可能是休眠期间平均值。

## 安卓连接体检

源码：`connection-check/` + `common/`。包名 `cn.zhixin.connectioncheck`。

检查当前用户中可见的 Google Play 服务、Google 服务框架、Play 商店、可选旧版登录组件、WebView、Chrome、ChatGPT 的安装/启用状态和版本。
通过 `<queries>` 精确声明目标包，不要求读取全部应用列表。

显示：
- Android 版本、安全补丁、自动时间/时区开关、系统时间；不访问 NTP，不保证时钟准确。
- 省电模式及本体检 App 的后台/电池限制；不能读取其他 App 的完整省电策略。
- 当前默认网络、VPN 标志、系统 DNS、私人 DNS、本地地址和 MTU；不作 DNS 泄漏保证。
- 5 个公开站点的 DNS、TCP、TLS、HTTP 结果：honor.com、gstatic.com、accounts.google.com、chatgpt.com、api.ipify.org。
- VPN 开/关各保存一份完整报告，带时间和实际网络模式。检测过程中默认网络变化则不保存混合结果。

网络测试使用标准证书链和主机名校验。HTTP 401/403/429 说明收到了服务响应，不等于 DNS 或 TLS 失败，也不保证目标 App 可用。
DNS 超时和网络错误只反映本次测试及本 App 路径；不作为“谷歌框架损坏”的结论。
网络探测在前台页面执行，可停止；退出/销毁页面会取消，不承担后台长期监测。

不能自动确定：荣耀专用 Google 服务开关、Play Protect 认证、Play Integrity、账号登录、FCM 注册/推送、其他用户/应用分身、组件签名真实性及是否最新版。
报告提供这些项目的手动检查提示。未检测到可选旧版账号组件不会自动认定缺组件。

### 推荐使用

1. 安装后先看本机组件状态，截图即可；不要因为一个红字就安装来源不明的谷歌组件。
2. 关闭 VPN，点“关闭 VPN 后测一次”。
3. 打开 Clash，把本体检 App 放入你希望验证的代理规则，再点“开启 VPN 后测一次”。
4. 点“复制诊断报告”，自行检查后分享。报告含机型、版本、本地网络地址和 DNS，但不读取账号密码、聊天或订阅链接。
5. 若仅 ChatGPT 路径异常，核对 ChatGPT 自身的分应用代理规则；本 App 不能代替它发请求。

## 构建

### Android Studio / Gradle

使用 JDK 17、SDK Platform 36、AGP 8.10.1、Gradle 8.13；打开本目录，使用本机 Gradle 8.13 执行：

```sh
gradle :netwatch:assembleDebug :connection-check:assembleDebug
```

仓库不含 Gradle wrapper 二进制，也不含签名密钥。Gradle 调试包由你本机调试密钥签名，不一定能覆盖这里的测试 APK。
Gradle 工程配置供后续维护，当前交付通过下述 SDK 直接构建方式验证，未独立运行 Gradle 流程。

### 已验证的 SDK 直接构建

需要 JDK 17、Android SDK Platform 36、Build Tools 36、zip、sed。先准备自己的私有 keystore（别名 `connectiontools`），设置：

```sh
export JAVA_HOME=/path/to/jdk17
export ANDROID_JAR=/path/to/sdk/platforms/android-36/android.jar
export BUILD_TOOLS=/path/to/sdk/build-tools/36.0.0
export KEYSTORE=/private/path/connectiontools.jks
# 在本地安全输入 KEYSTORE_PASSWORD，不写入仓库。
read -s -p 'Signing password: ' KEYSTORE_PASSWORD
export KEYSTORE_PASSWORD
bash build-local.sh
```

输出 `netwatch/build/netwatch.apk`、`connection-check/build/connection-check.apk`。

## 隐私与验证范围

不使用 Root、不读取 GPS、不安装 CA 证书、不跳过 TLS 校验，不上传诊断报告。
联网检查和 IP 查询会向上文列出的第三方发送请求；接收方会看到来源 IP。
归属地服务还会接收所查询的 IP，报告只保存在本地 SharedPreferences，可一键清除。
私有签名文件和密码不包含于 GitHub 或公开源码 ZIP。

已验证：两款 App 编译、资源与 DEX 打包、APK 签名校验、版本与权限检查、探测窗口边界测试。
未验证：Android 模拟器启动、荣耀真机界面与后台表现、实际 Clash 配置、谷歌服务真实登录/推送。
历史用户报告的网络故障不能在开发服务器上复现，最终排查需依赖真机报告。

### 参考

- Android package visibility: https://developer.android.com/training/package-visibility
- Android TrafficStats: https://developer.android.com/reference/android/net/TrafficStats
- Google Play Protect certification: https://support.google.com/android/answer/7165974
- 荣耀 Google Play 服务说明（具体菜单以设备版本为准）：https://www.honor.com/cn/support/content/zh-cn15909517/
- ipwho.is: https://ipwhois.io/documentation
