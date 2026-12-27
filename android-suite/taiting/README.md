# 泰听 · 中泰翻译 1.3

安卓中泰双向翻译和泰语跟读工具。默认在手机上完成翻译、专名识别和发音。仅供个人非商业学习和测试。

**[下载泰听 1.3 安装包](https://github.com/k20117518-create/vibe-coding/releases/tag/taiting-v1.3)** · [离线识别截图](./泰听-1.3-新专名识别.png) · [跟读示例](./泰听-1.2-那空沙旺跟读.png) · [泰语试听](./泰听-1.2-那空沙旺试听.wav)

安装包约 478 MiB。适用于 Android 8.0 及以上的 ARM64 手机，需要系统 WebView。在手机文件管理器里打开 APK 安装。已安装相同签名的 1.0 至 1.2 版时可直接覆盖安装，保留收藏和记录。首次安装按手机提示授权该文件管理器即可。

## 1.3 版自动识别专名

- 点击「翻译」后，本机的字符级条件随机场模型会结合泰文前后文，识别词表以外的地名和节日。手填「加上文」后，短答也能参考前一句提出的地点或节庆问题。此功能默认开启，不联网。
- 「疑似地名」「疑似节日」表示推测。能按字面组合的名称用「≈」显示参考译名，不能确认的地名保留泰文。仅有上下文线索不能证明一个名称真实存在，也不能保证是正式中文名。混合语言、缩写或省略地点及节庆提示词时可能漏标，普通名词有时也会误标。点整个词组可重听。
- 演示用虚构例句 `ปีนี้ที่เมืองแสงดาวมีเทศกาลว่าวสายรุ้ง` 的两个完整名称都未收入词表。试译为「今年星光城有彩虹风筝节。」在「加上文」中分别填写「去哪里？」与「这是什么节？」再输入 `แสงดาว`，可以对比推测的类型。这里没有提供活动预告。
- 专名表收录 216 组常用专名，其中节日 53 组。地名扩展资料还包括 928 条县区数据、617 条景点及其他地点数据和 5,883 种带行政区前缀的乡或街区写法。部分名称重复，乡或街区采用拉丁拼写。县区可在「学说泰语」按中文、泰文及拉丁拼写搜索，重名地点应核对所在府。
- 地名取自 [Thailand Geography JSON](https://github.com/thailand-geography-data/thailand-geography-json) 和 [Wikidata](https://www.wikidata.org/)，不同地区的中文译名可能有差异。节庆名称参考[泰国观光局活动资料](https://www.tattpe.org.tw/News/Info.html?id=905)和[蜡烛节介绍](https://www.tattpe.org.tw/About/Festival/Info.html?id=35&month=7m)。
- 选用「联网精译」后，DeepSeek 同时给出专名标注。只有和本次泰文匹配的标注能进入跟读区。历史记录保留本次标注，没有把推测结果自动写成所有聊天通用的词条。未使用付费密钥验证实际联网返回，结构化结果的解析和展示以模拟数据测试。

## 泰语跟读

- 「泰语发音」按短句连读，默认 0.75×。「逐词跟读」默认 0.65×，在词组之间留出停顿。点击跟读区右侧的倍速数字可分别调节，选择会保存在本机。跟读的速度不超过连续朗读。
- 词义显示在泰文正下方，地名、景点、节日和文化词条有分类标签。播放时泰文和中文一起高亮，停止后保留释义。点击任一词即可单独重听。分隔只出现在跟读区，复制的泰文保留原样。
- 试着翻译 `เพราะที่นครสวรรค์มีเทศกาลหุ่นโคมไฟ`。跟读区有 5 段，分别是因为、在、那空沙旺（地名）、有、花灯节（节日）。[泰国观光局活动介绍](https://www.tattpe.org.tw/News/Info.html?id=1099)和[泰国文化部活动日历](https://calendar.m-culture.go.th/events/105606)可供核对名称。升级后，旧记录和收藏中由离线模型遗漏专名、且现在能用专名句式确定译文的泰语句子会显示修正后的译文。
- 试着翻译「我想去清迈过泼水节」。跟读区依次显示 อยาก / ไป / ฉลอง / สงกรานต์ / ที่ / เชียงใหม่。第 4 个是宋干节，第 6 个是清迈。
- 本地专名表有 216 组，涵盖地名、景点、节日和文化用语。「学说泰语」可以用中泰文搜索，也可用部分别名搜索。专名表用于独立查词、常用句式、译文检查和联网精译。普通句子中发现专名遗漏时，会尝试用标记保留名称再译。标记不全时保留原译文并提示核对。
- 「泰听-1.2-那空沙旺试听.wav」先连读，再逐词读。使用和手机应用相同的 Java 合成和音频处理代码。

## 日常使用

1. 在微信复制对话，切回泰听点「粘贴」和「翻译」。支持从其他应用分享纯文本或用选中文字菜单打开。不会在后台监视剪贴板。
2. 点「听原文」可直接听泰文。「泰语发音」和「逐词跟读」都读泰语那一侧，播放期间点同一按钮即可停止。系统使用媒体音量。
3. 点「加上文」输入紧邻的上一句。例如将 `ไม่เป็นไรค่ะ` 分别接在「对不起」「谢谢你」「需要我帮你吗」之后，离线短句规则会选择「没关系」「不客气」「不用了，谢谢」。页面会注明当前离线译文是否使用了上文。
4. 发消息前可指定说话人的礼貌口吻，试听后点「回译核对」。回译使用同一套本地模型和短句表，可能重复原有错误。事关金额、时间、地点或重要决定时请另外确认。
5. 「学说泰语」有 147 组聊天表达及 216 组专名。点击文字查看翻译和可用的语气说明，点喇叭直接听。星标可收藏。默认本机保留最近 80 条记录，可关闭和清空。上文输入框内容不会单独写入历史，联网生成的解释可能提到上文。
6. 「设置」中可填自己的 [DeepSeek API 密钥](https://platform.deepseek.com/api_keys)。填入后仍默认离线。只有点击「联网精译」才向 DeepSeek 发送本句、手填上文、翻译方向、匹配的专名及口吻。会使用个人 API 额度，密钥使用 Android Keystore 加密保存在本机，可在设置中移除。

## 能力和限制

- 词义提示会优先使用专名和常见聊天用法，再查离线词典。词典只选简短释义，多义词可能与语境不符。未收录的词会在空闲时由本机模型单独试译，用「≈」标识。没有可用简短释义时显示「待确认」。朗读和整句翻译优先。未收录的地名和节日可能无法识别。
- `assets/meanings.js` 的 2,299 条词典数据来自[中文维基词典](https://zh.wiktionary.org/)贡献者。通过 [Kaikki.org / Wiktextract](https://kaikki.org/zhwiktionary/rawdata.html) 取得 2026-12-01 数据，经过筛选、归类、缩写、简繁转换，词典文件依 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享。可在原站搜索对应的泰语词条，查看编辑历史和作者。再生成数据的方法见 `scripts/meanings.py`。府名译法也参考[中泰府名对照表](https://www.mingyang.co.th/77changwat)。

- 离线模型是通用机器翻译模型。常见聊天短句使用本机短句表。部分短句和询问地点、节日的短答能参考手填上文。其他句子的离线语气说明用词尾规则生成，不保证符合双方关系和实际情绪。模型偶尔会漏掉细节或误解否定。建议一次翻译一条消息。
- 新女声使用约 6.1 万条读音记录、专名校音和 24 kHz 本地语音模型。字典没有的生僻词可能转为备用声音，界面会给提示。词界与读音并非逐条由母语者校验。罕见拼写、人名、同形词、泰英混写和数字都可能有误。高亮按模型预测时长和播放器进度同步，蓝牙输出可能略有延迟。
- 已在 Android 15 ARM64 模拟器上从 1.2 覆盖安装，断网复测双向翻译、词组点读、播放进度、高亮、记录保留。未验证用户手机实际扬声器、内地移动网络延迟或带密钥的联网精译。

## 项目维护

泰听有独立的构建脚本。在仓库里先进入 `android-suite/taiting`，后续命令均从这里运行。模型权重、JDK、SDK、构建缓存和发布签名密钥均未提交。自行构建会生成新的本机签名，不能直接覆盖 Releases 中的安装包。妥善保管本地 `.keys` 文件夹，后续覆盖安装需要保持签名一致。

全新环境准备 JDK 17、Android SDK Platform 35、Build Tools 35.0.0、Python 3.12、Node、zip、unzip、openssl、curl 及 shasum。将 JAVA_HOME、BT、ANDROID_JAR 分别指向 JDK 根目录、SDK 的 build-tools/35.0.0 和 platforms/android-35/android.jar。执行 `bash scripts/prepare.sh` 获取并校验开发用依赖，再执行 `bash scripts/build.sh`。下载仅用于构建，手机端无此步骤。首次构建会生成个人签名。

- `node tests/names.cjs` 检查专名匹配、上下文、误判和联网标注过滤。`assets/name-model.js` 和 `assets/geo.js` 已随源码提供。重建时可参考 `scripts/geography.py` 中的数据路径和查询，用 opencc-python-reimplemented 0.1.7 生成地名表，再用 python-crfsuite 0.9.12 运行 `scripts/train_names.py` 生成模型。训练使用模拟聊天句子和公开县名，合成样本上的成绩不可视为真实聊天准确率。
- `node tests/chat.cjs` 检查常用表达、语气词、前文和口吻。
- `npm install --prefix .cache playwright && node tests/ui.cjs` 使用本机 Chrome 测试交互。
- 本机运行 `bash scripts/check.sh 'พรุ่งนี้เจอกันที่สถานีรถไฟนะ' '我明天早上九点去机场'` 测试 Java 推理，随后 `python3 scripts/sample.py` 生成试听 WAV。需要 Node 运行分词测试。
- 如需运行 `scripts/emulator.sh`，先在 `.tools` 安装 Android Emulator、platform-tools 和 Android 35 default arm64-v8a 系统镜像。它们只用于模拟器测试。

## 模型授权

供个人非商业学习和测试使用，NLLB 与 MMS 模型按 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 授权。

- Meta [NLLB-200 distilled 600M](https://huggingface.co/facebook/nllb-200-distilled-600M)，基于 [Xenova ONNX 量化版](https://huggingface.co/Xenova/nllb-200-distilled-600M) 精简词表与嵌入矩阵。
- 主音色使用 [PyThaiNLP MakHamTTS Paradee](https://huggingface.co/pythainlp/MakHamTTS)，保留浮点权重并增加发音时长输出。[FastThaiG2P](https://github.com/awslabs/FastThaiG2P) 的 IPA 词典转换为模型音素并补充专名。许可和来源见 assets/THAI-NOTICE.txt、assets/APACHE-2.0.txt。
- 部分节庆与专名核对资料包括[泰国政府宋干节介绍](https://thailand.go.th/issue-focus-detail/001_02_250?hl=cn)、[泰国政府佛教节庆介绍](https://thailand.go.th/issue-focus-detail/---6---?hl=cn)、[泰国旅游局文化手册](https://tourismproduct.tourismthailand.org/wp-content/uploads/2023/01/ASEAN-HT_2_Teak-Wood_Online-Spread144.pdf#page=15)、[素万那普读音](https://en.wiktionary.org/wiki/สุวรรณภูมิ)。
- 备用语音使用 Meta [MMS-TTS Thai](https://huggingface.co/facebook/mms-tts-tha)，使用 [VIZINTZOR 泰语女声 V2](https://huggingface.co/VIZINTZOR/MMS-TTS-THAI-FEMALEV2) 的 [tranhuyluyen 导出版](https://huggingface.co/tranhuyluyen/piper-voices-thai)，在此基础上对权重做了逐通道量化。
- Microsoft ONNX Runtime 1.22.0。许可和第三方声明见 assets/ONNX-LICENSE.txt 与 assets/ONNX-NOTICES.txt。
