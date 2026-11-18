# 本地验证

无 Android 运行时的统计边界测试：

```sh
mkdir -p tests/build
javac -encoding UTF-8 -d tests/build common/src/cn/zhixin/tools/ProbeWindow.java tests/ProbeWindowTest.java
java -cp tests/build ProbeWindowTest
```

真机验收：
1. 网络瞭望启动、停止、通知停止、悬浮窗开启/拒绝/拖动、旋转屏幕。
2. 普通网络/VPN/无网络切换后清除旧统计；检查查询失败日志和备用源。
3. TCP 正常目标、关闭端口、ICMP 不响应目标，确认失败统计与提示一致。
4. 连接体检在 VPN 开/关状态分别运行、取消、检测中切换网络，不混合保存。
5. Google Play 服务禁用/启用状态（只在测试设备安全操作）、缺少可选组件时不误报框架损坏。
6. 网络返回 HTTP 403/429 时显示服务响应，不标为 DNS/TLS 故障。
7. 复制与清除报告；核对报告无账号、聊天、订阅内容。

此清单是待执行的真机验收，不代表已完成。
