# masic-echarts-skill

> 给 AI Agent 用的 **ECharts 选图 + 制图** skill：先根据用户的数据和沟通目标**推荐合适的图型**，再用 Apache ECharts 6.1.0 画出论文 / PPT / 报告可用的图。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

这是一个通用的 `SKILL.md` 技能包，不绑定任何特定 Agent 或模型。支持 Agent Skills 的工具可以直接发现它；不支持 skill 自动发现的其他 Agent，也可以直接读取 `SKILL.md` 按工作流执行，或只使用其中的 Node 渲染器。

- 🎯 **需求 → 图型推荐**：按“比较 / 趋势 / 构成 / 分布 / 相关 / 排名 / 流向 / 地理 / 层级”给出首选、备选和理由，并提醒误导红线。
- 🖼️ **论文 / PPT / 报告三套主题**：色盲安全色板、字号与画布规范、中英文字体栈。
- ⚡ **开箱即用渲染器**：内置 ECharts 6.1.0（另有 4 个扩展的打包运行时），无需 `npm install`；常规图无需联网。
- 🧾 **SVG + 高清 PNG**：内置图走 Node SSR（SVG）→ Chrome/Edge 无头截图（PNG）；3D / 水球 / 词云自动切浏览器渲染。
- 📊 **内置 23 种图型**：柱、折线、饼、散点、雷达、地图、树、矩形树、关系、和弦、仪表盘、漏斗、平行坐标、桑基、箱线、K 线、涟漪散点、路径、热力、象形柱、主题河流、旭日、custom。
- 🧩 **扩展已打包**：liquidfill（水球图）、wordcloud（词云）、echarts-gl（3D / WebGL）、echarts-stat（直方图 / 回归 / 聚类），以及高德/百度/谷歌三个 ECharts 地图适配器（官方地图 JS SDK 与瓦片仍需在线和用户自己的密钥）。

## 预览

| 论文 · 分组柱状图 `paper` | PPT · 折线重点标注 `ppt` |
| --- | --- |
| ![论文分组柱状图](assets/previews/paper-grouped-bar.png) | ![PPT 折线](assets/previews/ppt-line-highlight.png) |

| 报告 · 排序条形图 `report` | 扩展 · 水球图 `liquidFill` |
| --- | --- |
| ![报告排序条形图](assets/previews/report-ranked-bar.png) | ![水球图](assets/previews/report-liquidfill.png) |

<details>
<summary>更多扩展示例（词云、3D 柱图）</summary>

| 词云 `wordCloud` | 3D 柱图 `bar3D` |
| --- | --- |
| ![词云](assets/previews/ppt-wordcloud.png) | ![3D 柱图](assets/previews/ppt-bar3d.png) |

</details>

> 预览里的数据均为**示例数据**，不是真实统计结果。

## 安装

### 1. 克隆

```bash
git clone https://github.com/masic123/masic-echarts-skill.git masic-echarts-skill
```

### 2. 接入你的 Agent（任选其一）

- **支持 `SKILL.md` / Agent Skills 的 Agent**：把整个目录放进它约定的用户级或项目级 skills 目录即可。
  不同工具的目录约定不同，按其文档操作。skill 标识名来自 `SKILL.md` 的 `name: masic-echarts-skill`，请保持该字段不变。
- **任意能读文件并执行命令的 Agent**：把目录放在任意位置，告诉它
  “请阅读 `<路径>/masic-echarts-skill/SKILL.md`，严格按其工作流完成我的画图请求”。它就能按
  “需求 → 推荐图型 → 设计 → 渲染 → 看图质检 → 交付”的流程工作。
- **手动 / 脚本调用**：不经过 Agent，直接运行 `node scripts/render-chart.cjs ...` 也可以。

整个 skill 不调用任何宿主专有 API，核心只是普通文件（Markdown + Node 脚本 + 打包的 ECharts 运行时）。

### 环境要求

- Node.js ≥ 18（开发与测试使用 Node 24）
- PNG 输出需要本机有 Chrome 或 Edge；脚本会自动在 Windows / macOS / Linux 常见路径查找，也可用 `--chrome` 或 `CHROME_PATH` 指定。
- 无浏览器时可 `--svg-only` 只导出内置图的 SVG。
- 无需 `npm install`：所有运行库都打包在 `assets/vendor/`。
- 开发与测试环境：Windows 11 + Node 24 + Chrome；脚本不依赖 npm install：除 Node 内置模块外，只使用仓库内打包的 ws、ecStat 与 ECharts 运行库；其他平台理论可用但未逐一实测。

## 使用

在对话里直接说需求即可，例如：

> 我有 4 个数据集上 3 个方法的准确率，想放到论文双栏里。请推荐图并画出来。

Agent 会先给出类似下面的推荐，再渲染：

```
推荐：分组柱状图（series.type='bar'，每个方法一个系列）
理由：同一类目下比较 3 个方法的准确率，长度编码最准确。
备选：若只关心方法排名 → 横向排序条形图。
注意：y 轴从 0 开始；单位写进轴名。
```

也可以手动运行渲染器：

```bash
node scripts/render-chart.cjs \
  --option assets/examples/paper-grouped-bar.option.cjs \
  --out figures/paper-grouped-bar.png --scale 3
```

输出：

```
[theme] paper  [canvas] 680x380 css px  [scale] 3  [mode] ssr
[svg] .../figures/paper-grouped-bar.svg (11205 bytes)
[png] .../figures/paper-grouped-bar.png (2040x1140px)
```

常用参数：

| 参数 | 说明 |
| --- | --- |
| `--option <file>` | `.json` / `.cjs` / `.mjs` / `.js`；导出 ECharts option，或 `{option, width, height, theme}`，或函数 `(ctx) => option|descriptor` |
| `--out <file>` | 输出主干名；写 `<stem>.svg` 与 `<stem>.png`（扩展图、地图只写 PNG） |
| `--theme paper\|ppt\|report\|none\|<path>` | 主题；默认取 descriptor.theme，否则 `paper` |
| `--width N --height N` | CSS 像素尺寸（=1/96 in）；默认取 descriptor 或主题默认值 |
| `--scale 1..4` | PNG 像素倍率（不改变物理字号）；默认 2 |
| `--svg-only` / `--png-only` | 只出 SVG / 只出 PNG。扩展图、地图只能 PNG，`--svg-only` 会报错并退出 |
| `--transparent` | PNG 背景透明（SVG 本身保持透明）；也可设 `option.backgroundColor:'transparent'` 触发 |
| `--mode auto\|ssr\|browser` | 默认 auto：含 `liquidFill`/`wordCloud`/`*3D`/`*GL` 或 `amap`/`bmap`/`gmap` 时用浏览器 |
| `--map-wait <ms>` | 地图页面就绪后再等瓦片绘制的毫秒数（默认 4000；也可用 descriptor 的 `mapSettleMs`） |
| `--runtime <file>` | 换用其它 ECharts UMD 包（默认 `assets/vendor/echarts.min.js`，6.1.0） |
| `--chrome <file>` | 指定 Chrome / Edge 可执行文件 |

> 主题默认画布：`paper` 680×420、`ppt` 1280×720、`report` 1100×620。
> 这三个数字只是起点：**按最终摆放尺寸设置 `--width/--height`**，再按 `references/styles.md` 定字号。

完整用法：`node scripts/render-chart.cjs --help`。

## 地图（在线）

> **适配器已打包 ≠ 底图可以离线。** 三家地图的 JS SDK、瓦片和账号授权都是第三方在线服务。
> 本 skill 打包了 ECharts 侧的适配器，不内置任何地图密钥、SDK 源码或底图瓦片；渲染时用你的 key 联网加载官方 SDK。

已打包三个 ECharts 地图适配器，option 里出现 `bmap` / `amap` / `gmap` 组件，或 series 的
`coordinateSystem` 是这三者之一时，`--mode auto` 会自动切到浏览器渲染（PNG）。
支持该适配器原本支持的 `scatter` / `effectScatter` / `lines` / `heatmap` / `pie` 等叠加层。

| 地图 | option 写法 | 密钥环境变量 | 默认加载的 JS SDK |
| --- | --- | --- | --- |
| 高德地图 `amap` | `amap: {...}` + `coordinateSystem:'amap'` | `AMAP_KEY`；2.0 安全密钥 `AMAP_SECURITY_CODE` | `webapi.amap.com/maps?v=2.0` |
| 百度地图 `bmap` | `bmap: {...}` + `coordinateSystem:'bmap'` | `BAIDU_MAP_AK`（也兼容 `BAIDU_MAP_KEY` / `BAIDU_AK`） | `api.map.baidu.com/api?v=3.0` |
| 谷歌地图 `gmap` | `gmap: {...}` + `coordinateSystem:'gmap'` | `GOOGLE_MAPS_API_KEY`（也兼容 `GOOGLE_MAP_API_KEY`） | `maps.googleapis.com/maps/api/js` |

申请入口与注意事项：

- 高德：[高德开放平台 → 应用管理 → 添加 Key → Web 端 (JS API)](https://console.amap.com/dev/key/app)。
  JS API 2.0 通常需要同时提供「安全密钥」，设置 `AMAP_SECURITY_CODE` 即可（渲染器会写入
  `window._AMapSecurityConfig`）。也可用 `AMAP_PLUGINS` 追加 plugin（逗号分隔）。
- 百度：[百度地图开放平台 → 应用管理 → 浏览器端 AK](https://lbsyun.baidu.com/apiconsole/key)。
  请把本地页面的 Referer 白名单配好；默认用 JSAPI 3.0，需要 2.0 时在 `mapConfig.bmap.version` 写 `'2.0'`。
- 谷歌：[Google Cloud → Maps JavaScript API → Credentials](https://console.cloud.google.com/google/maps-apis/credentials)。
  需要启用 Maps JavaScript API 并开通账单；受限网络环境可能访问不了 `maps.googleapis.com`。

**三步画一张**：

```powershell
# 1) 设置环境变量（PowerShell；密钥不要写进仓库）
$env:AMAP_KEY = '你的高德 Web端 JS API Key'
$env:AMAP_SECURITY_CODE = '你的高德安全密钥'   # 如该 key 已开启安全密钥

# 2) 渲染（会自动用浏览器 + Chrome canvas，输出 PNG；地图不出 SVG）
node scripts/render-chart.cjs `
  --option assets/examples/maps/amap-scatter.option.cjs `
  --out figures/amap-scatter.png --scale 2
```

```bash
# macOS / Linux 等价写法
export AMAP_KEY='你的高德 Web端 JS API Key'
export AMAP_SECURITY_CODE='你的高德安全密钥'
node scripts/render-chart.cjs --option assets/examples/maps/amap-scatter.option.cjs --out figures/amap-scatter.png --scale 2
```

百度示例把 `AMAP_KEY` 换成 `BAIDU_MAP_AK`，谷歌示例换成 `GOOGLE_MAPS_API_KEY`。
三个示例在 `assets/examples/maps/`。

**不用环境变量时**，可在 option 模块里导出 descriptor 的 `mapConfig`（字段优先级高于环境变量）：

```js
module.exports = {
  width: 1100, height: 660, theme: 'report',
  option: { /* amap/bmap/gmap + series ... */ },
  mapConfig: {
    amap: {
      key: process.env.AMAP_KEY,
      securityJsCode: process.env.AMAP_SECURITY_CODE, // 可选：2.0 安全密钥
      version: '2.0',
      plugins: ['AMap.Scale']                       // 可选：追加 JSAPI plugin
    },
    bmap: { key: process.env.BAIDU_MAP_AK, version: '3.0' },
    gmap: { key: process.env.GOOGLE_MAPS_API_KEY, language: 'zh-CN', region: 'CN' }
  },
  mapSettleMs: 4000 // 可选：页面就绪后等瓦片绘制的毫秒数；也可用 --map-wait
};
```

每个 provider 还支持 `sdkUrl`（descriptor 的 `mapConfig.<provider>.sdkUrl`，或环境变量
`AMAP_SDK_URL` / `BAIDU_MAP_SDK_URL` / `GOOGLE_MAPS_SDK_URL`），可指向你自己的代理或授权加载地址。
未填 `sdkUrl`、由渲染器拼官方 URL 时，`params` 对象可追加厂商 query 参数。
使用 `sdkUrl` 时可以不提供 key（URL 自带鉴权即可）。

**行为与排错：**

- 地图只能输出 **PNG**；`--svg-only` 会直接报错。默认在页面渲染完成后等 4 秒并等网络请求静下来再截图，
  可用 `--map-wait <ms>` 或 `mapSettleMs` 调整（瓦片较慢时加长）。
- 地图主题的 `backgroundColor` 会自动设为透明，否则 ECharts 画布会盖住底图；你显式写
  `option.backgroundColor` 时仍以你的设置为准（不透明背景会盖住地图）。
- 缺 key 时**不会启动 Chrome**，直接报错并给出环境变量名和申请入口；key 无效、Referer 受限、
  API 未启用等会以非 0 退出，并打印浏览器诊断（如百度会弹密钥无效提示、谷歌会报 `InvalidKeyMapError`）。
  不要忽略这些报错去使用空白底图。
- key 只写入临时 HTML 的 URL 并随临时目录清理，不写入 PNG/SVG/option；但浏览器仍会向地图厂商发送请求。
  不要把 key 提交进 git；优先用环境变量。
- `bmap / amap / gmap` 是**在线底图坐标系**，与内置 `series.type:'map'`（需要 GeoJSON 的离线分级着色地图）
  是两套东西；后者仍需自行 `registerMap`，本仓库仍不内置 GeoJSON。

## 目录结构

```
masic-echarts-skill/
├── SKILL.md                     # Agent 读取的主指令（含工作流与铁律）
├── README.md
├── LICENSE                      # MIT（本项目）
├── THIRD_PARTY_NOTICES.md
├── package.json                 # 名称、脚本（npm run render:examples）
├── references/
│   ├── chart-selection.md       # 需求 → 图型推荐决策表、场景偏好、误导红线
│   ├── chart-catalog.md        # ECharts 6.1 内置图型 / 组件 / 特性 / 扩展地图
│   ├── styles.md               # 论文/PPT/报告 版式、色板、字号、QA 清单
│   ├── recipes.md              # 10+ 个可复制 option 配方
│   └── repo-notes.md           # 版本出处 / 测试记录 / 更新方法
├── scripts/
│   ├── render-chart.cjs        # SSR SVG → PNG / 扩展图、地图浏览器渲染
│   └── render-examples.cjs     # 批量刷新 examples 的预览并做基本校验
└── assets/
    ├── themes/{paper,ppt,report}.json
    ├── examples/*.option.cjs    # 6 个完整可运行示例
    ├── examples/maps/*.option.cjs # 高德 / 百度 / 谷歌在线地图示例（需 key）
    ├── previews/               # 示例渲染结果（PNG + SVG）
    └── vendor/                 # echarts.min.js、扩展 dist、地图适配器、ws、许可文本
```

## 它是怎么工作的

1. **需求分析**：提取沟通目标、数据形状、场景和约束；信息不足时最多问两个关键问题。
2. **选图推荐**：查 `references/chart-selection.md` 的决策表，输出「首选图型 + 理由 + 备选 + 注意」。用户只要建议时到此为止。
3. **设计 option**：读 `references/styles.md` 定最终尺寸/主题，用 `references/recipes.md` 或 `assets/examples/` 写 `.option.cjs`。
4. **渲染**：
   - 内置图 → Node 里 `echarts.init(null, theme, {renderer:'svg', ssr:true, width, height})` → SVG → Chrome/Edge 无头截图 PNG。
   - 扩展图（`liquidFill` / `wordCloud` / `*3D` / `*GL`）→ 生成 HTML → Chrome canvas 截图；GL 自动加软件 WebGL 参数。
   - 在线地图（`amap` / `bmap` / `gmap`）→ 用你的 key 联网加载官方 JS SDK → 地图适配器叠加 ECharts 图层 →
     Chrome DevTools 协议等待页面就绪、等瓦片、检查错误后截图。
5. **质检**：强制打开 PNG 检查裁切/重叠/字号/配色/数据；`paper` 图还检查零基线、双轴、色盲安全与印刷尺寸。
6. **交付**：推荐理由 + 文件列表 + 可用图注/alt 文本。

详细工作流见 [SKILL.md](SKILL.md)。

## 可选特性与限制

- **内置 23 种 series** 覆盖大多数科研 / 汇报图：`line` `bar` `pie` `scatter` `radar` `map` `tree` `treemap` `graph` `chord` `gauge` `funnel` `parallel` `sankey` `boxplot` `candlestick` `effectScatter` `lines` `heatmap` `pictorialBar` `themeRiver` `sunburst` `custom`。
- 面积图 = `line` + `areaStyle`；直方图 = 分箱后的 `bar`（脚本已注册 `ecStat:histogram` / `ecStat:regression` / `ecStat:clustering` dataset transform）；甘特图 / 误差条 / 区间条用 `custom`。
- 扩展图（liquidFill / wordCloud / echarts-gl）与在线地图使用**浏览器 canvas**，只输出 PNG，不输出 SVG。
- 内置 `map` 需要先 `echarts.registerMap('name', geoJSON)`；**本仓库不内置地图 JSON**。
  `bmap / amap / gmap` 的 ECharts 适配器已打包，但官方 JS SDK、瓦片与授权仍需联网，密钥须由使用者提供（见“地图（在线）”）。
- 静态图里看不到 `tooltip` / `dataZoom` / `toolbox` 等交互能力，请用数据标签、`markPoint` / `markLine` / `graphic` 表达信息。
- 3D 图默认视角在部分画布比例下可能被裁切；渲染后必须看图并调 `grid3D` / `viewControl`。
- `echarts-extension-amap` 1.12.0 与 `echarts-extension-gmap` 1.7.0 的上游 peer 仍写 ECharts 5；
  本包已在 ECharts 6.1.0 下用本地桩分别跑通 AMap / BMap / GMap 的适配层（不是真实地图预览）。
  真实 key 的在线底图仍需在你的账号与网络环境实测；若遇上游兼容问题，以厂商当前 JSAPI 与上游仓库为准。
- 详细依据、版本、已验证项见 [references/repo-notes.md](references/repo-notes.md)。

## 开发与测试

```bash
# 重新渲染全部示例并刷新 assets/previews（也会校验 6 个示例是否都能跑通）
npm run render:examples
```

`scripts/render-examples.cjs` 会依次渲染 `assets/examples/*.option.cjs`；其中 `paper-*` 用 scale 3，
其余用 scale 2。它不会自动跑 `assets/examples/maps/` 下的在线地图示例（那些需要你的密钥）；
设置好 `AMAP_KEY` / `BAIDU_MAP_AK` / `GOOGLE_MAPS_API_KEY` 后再逐个用 `--option` 渲染。单独渲染某个示例：

```bash
node scripts/render-chart.cjs --option assets/examples/paper-grouped-bar.option.cjs --out /tmp/paper.png --scale 3
node scripts/render-chart.cjs --option assets/examples/report-liquidfill.option.cjs --out /tmp/liquidfill.png --scale 2
node scripts/render-chart.cjs --option assets/examples/ppt-bar3d.option.cjs --out /tmp/bar3d.png --scale 2
```

贡献：欢迎 PR 补充图型配方、主题、选图规则或修复渲染脚本。请保持“先推荐图型、再画图”的 skill 行为，并给新示例附上渲染预览。

## 许可

本项目文档 / 脚本 / 主题采用 [MIT](LICENSE)。打包的 ECharts、echarts-liquidfill、echarts-wordcloud、echarts-gl、echarts-stat、
echarts-extension-amap、echarts-extension-gmap、ws 及其内含的 wordcloud2.js 归各自作者所有，许可见
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `assets/vendor/licenses/`。
三家地图厂商的 JS SDK 与瓦片不属于本仓库打包物，使用须遵守各自服务条款。

ECharts 是 Apache Software Foundation 的商标；本项目与 Apache ECharts 官方无隶属关系。

---

基于 [apache/echarts](https://github.com/apache/echarts)（v6.1.0）、[awesome-echarts](https://github.com/ecomfe/awesome-echarts) 与 ecomfe 系列扩展整理。
