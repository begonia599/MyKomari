# Begonia 海棠 · Komari 主题

旅行手账风格的 [Komari](https://github.com/komari-monitor/komari) 主题：

- **世界地图**：有服务器的国家和地区会被点亮，像收集成就一样。中国大陆、香港、澳门、台湾分开统计。
- **登机牌**：每台节点是一张机票，按节点名识别城市，配上城市地标和当地天色，显示时差、票价、有效期和累计流量。
- **掀开卷角**：点机票或拖动右下角的卷角，露出机器概况；再点「详细信息」进入节点详情。
- **护照页**：节点详情有实时指标、护照资料页、有效期、最近 30 天出勤，以及负载和延迟的历史图表。
- **成就**：按点亮的地区和大洲解锁徽章，还有几个隐藏成就。

明暗两套配色，跟随系统，也可以手动切换。

## 安装

1. 下载 `Begonia-<版本>.zip`（或者自己构建，见下文）。
2. Komari 后台 → 设置 → 主题管理 → 上传主题，选这个 zip。
3. 在主题列表里启用 Begonia，然后点「主题设置」调整选项。

`/admin` 和 `/terminal` 始终使用 Komari 自带的界面，不受主题影响。

## 主题设置

| 设置 | 说明 |
| --- | --- |
| 左上角名称 | 留空则使用站点名称 |
| 地图样式 | 色块 / 点阵 |
| 节点默认显示 | 机票 / 概况。访客在页面上切换后会记住自己的选择 |
| 手动指定城市 | 每行一个 `节点名称 = 城市代码`，见下文 |
| 显示价格和到期时间 | 关掉后机票和详情页不显示计费信息 |
| 显示成就 | 关掉后首页不显示成就区 |
| 页脚附加文字 | 显示在 Powered by Komari Monitor 后面 |

## 城市识别

主题从**节点名称**里认城市，支持中文、英文和机场代码，例如「东京」「Tokyo」「TYO」「洛杉矶」「LAX」「凤凰城」「德州」。名字里只有国家时（如「甲骨文法兰西」），按 Komari 记录的地区显示国家和代表性地标。

认不出或认错时，在主题设置的「手动指定城市」里写：

```
加拿大NAT = YVR
begonia主服务器 = SJC
```

主题不会根据 IP 查城市，也不会显示任何 IP。

## 在线率

详情页的「最近 30 天出勤」有 30 个格子，每格是一个 24 小时，最右一格截止到现在。

- **没装插件**：按 Komari 的监控记录估算，某段时间没有上报就算离线，标题显示「估算可用率」。Komari 1.6 上精确到小时；所有机器同时没数据的时段算主控没在记录，不算离线。
- **装了[节点在线率历史](https://github.com/Chen017/komari-plugin-availability-history)插件**（插件市场里搜「节点在线率历史」）：主题会自动读取插件记录的真实断线时间。
  - 详情页显示「近 N 天可用率」和宕机次数。插件安装前的日子仍按估算显示，格子颜色浅一些。
  - 插件统计满 1 小时后，机票背面概况里的「进程」会换成「在线率」。
  - 插件从安装那一刻才开始记录，满 30 天后数字才完整。主题不需要任何设置。

### 城市代码

| 国家 / 地区 | 城市 |
| --- | --- |
| 美国 | `LAX` 洛杉矶、`SJC` 圣何塞、`SFO` 旧金山、`SEA` 西雅图、`PHX` 凤凰城、`LAS` 拉斯维加斯、`DFW` 达拉斯、`CHI` 芝加哥、`KCX` 堪萨斯城、`NYC` 纽约、`IAD` 阿什本、`MIA` 迈阿密、`ATL` 亚特兰大、`BUF` 布法罗 |
| 加拿大 | `YYZ` 多伦多、`YUL` 蒙特利尔、`YVR` 温哥华 |
| 墨西哥 | `MEX` 墨西哥城 |
| 巴西 | `SAO` 圣保罗 |
| 智利 | `SCL` 圣地亚哥 |
| 阿根廷 | `BUE` 布宜诺斯艾利斯 |
| 日本 | `TYO` 东京、`OSA` 大阪 |
| 香港 | `HKG` 香港 |
| 澳门 | `MFM` 澳门 |
| 台湾 | `TPE` 台北、`KHH` 高雄、`TXG` 彰化 |
| 韩国 | `SEL` 首尔、`PUS` 釜山、`CCN` 春川 |
| 新加坡 | `SIN` 新加坡 |
| 马来西亚 | `KUL` 吉隆坡 |
| 泰国 | `BKK` 曼谷 |
| 越南 | `SGN` 胡志明市、`HAN` 河内 |
| 菲律宾 | `MNL` 马尼拉 |
| 印度尼西亚 | `JKT` 雅加达 |
| 印度 | `BOM` 孟买、`DEL` 新德里 |
| 阿拉伯联合酋长国 | `DXB` 迪拜 |
| 土耳其 | `IST` 伊斯坦布尔 |
| 中国 | `SHA` 上海、`BJS` 北京、`SZX` 深圳、`CAN` 广州、`HGH` 杭州、`NKG` 南京、`CTU` 成都、`CKG` 重庆、`WUH` 武汉、`TAO` 青岛、`ZHA` 张家口、`HUH` 呼和浩特 |
| 澳大利亚 | `SYD` 悉尼、`MEL` 墨尔本 |
| 新西兰 | `AKL` 奥克兰 |
| 德国 | `FRA` 法兰克福、`NUE` 纽伦堡、`FAL` 法尔肯施泰因、`DUS` 杜塞尔多夫 |
| 荷兰 | `AMS` 阿姆斯特丹 |
| 英国 | `LON` 伦敦、`MAN` 曼彻斯特 |
| 法国 | `PAR` 巴黎、`RBX` 鲁贝、`GRA` 格拉沃利讷、`SBG` 斯特拉斯堡、`MRS` 马赛 |
| 瑞士 | `ZRH` 苏黎世 |
| 意大利 | `MIL` 米兰 |
| 西班牙 | `MAD` 马德里 |
| 波兰 | `WAW` 华沙 |
| 瑞典 | `STO` 斯德哥尔摩 |
| 芬兰 | `HEL` 赫尔辛基 |
| 挪威 | `OSL` 奥斯陆 |
| 爱尔兰 | `DUB` 都柏林 |
| 俄罗斯 | `MOW` 莫斯科 |
| 摩尔多瓦 | `KIV` 基希讷乌 |
| 冰岛 | `REK` 雷克雅未克 |
| 南非 | `JNB` 约翰内斯堡 |
| 埃及 | `CAI` 开罗 |
| 尼日利亚 | `LOS` 拉各斯 |
| 肯尼亚 | `NBO` 内罗毕 |
| 朝鲜 | `FNJ` 平壤 |
## 构建

需要 Node.js 18 以上。

```bash
npm install
node scripts/build-map.mjs      # 生成地图数据（已提交，一般不用重跑）
node scripts/build-preview.mjs  # 演示页 build/preview.html
node scripts/mock-komari.cjs &  # 本地假 Komari，端口 8790
node scripts/build-theme.mjs    # 先打一次包，假服务器要用 dist
node scripts/theme-preview.cjs  # 截取主题预览图 build/preview.png
node scripts/build-theme.mjs    # 带预览图重新打包 → build/Begonia-<版本>.zip
```

`scripts/check-theme.cjs <端口> <输出前缀>` 会用浏览器打开假服务器上的主题，点进详情页并截图，用来回归测试。`mock-komari.cjs` 加 `--no-ws` 可以测试 WebSocket 不通时的轮询，加 `--private` 可以测试私有站点。加 `--avail-days=N` 假装在线率插件装了 N 天（默认 12），加 `--no-avail` 假装没装，加 `--no-metrics` 假装是没有指标接口的 Komari 1.5；`scripts/check-avail.cjs <端口> <输出前缀>` 检查在线率的显示。

## 用到的数据和字体

- 地图：[Natural Earth](https://www.naturalearthdata.com/) 1:110m，公有领域；藏南划入中国。
- 国旗字体：[Twemoji](https://github.com/twitter/twemoji) Country Flags，CC-BY 4.0，用来让 Windows 也能显示国旗。
- 标题字体：[Source Serif 4](https://github.com/adobe-fonts/source-serif)，SIL Open Font License。
