# masic-echarts-skill

> 给 AI Agent 用的 **ECharts 选图 + 制图** skill：先根据用户的数据和沟通目标**推荐合适的图型**，再用 Apache ECharts 6.1.0 画出论文 / PPT / 报告可用的图。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

这是一个标准的 `SKILL.md` 技能包（可用于 DeepSeek Harness 等支持 Agent Skills 的 Agent 环境）：

- 🎯 **需求 → 图型推荐**：按“比较 / 趋势 / 构成 / 分布 / 相关 / 排名 / 流向 / 地理 / 层级”给出首选、备选和理由，并提醒误导红线。
- 🖼️ **论文 / PPT / 报告三套主题**：色盲安全色板、字号与画布规范、中英文字体栈。
- ⚡ **开箱即用渲染器**：内置 ECharts 6.1.0（另有 4 个扩展的打包运行时），无需 `npm install`、无需联网。
- 🧾 **SVG + 高清 PNG**：内置图走 Node SSR（SVG）→ Chrome/Edge 无头截图（PNG）；3D / 水球 / 词云自动切浏览器渲染。
- 📊 **内置 23 种图型**：柱、折线、饼、散点、雷达、地图、树、矩形树、关系、和弦、仪表盘、漏斗、平行坐标、桑基、箱线、K 线、涟漪散点、路径、热力、象形柱、主题河流、旭日、custom。
- 🧩 **扩展已打包**：liquidfill（水球图）、wordcloud（词云）、echarts-gl（3D / WebGL）、echarts-stat（直方图 / 回归 / 聚类）。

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

### 方式 A：作为 DSH 用户级 skill

```bash
git clone https://github.com/masic123/masic-echarts-skill.git \
  ~/.dsh/skills/masic-echarts-skill
```

Windows PowerShell：

```powershell
git clone https://github.com/masic123/masic-echarts-skill.git "$env:USERPROFILE\.dsh\skills\masic-echarts-skill"
```

新建一个 Session（或等技能目录的变更被自动发现）后，skill 名称为 `masic-echarts-skill`。
也可以克隆到任意目录后把整个文件夹复制/软链接到 `~/.dsh/skills/masic-echarts-skill`。

### 方式 B：项目级 skill

把本仓库放到项目的 `.dsh/skills/masic-echarts-skill`（或使用的 Agent 约定的 skills 目录）即可。
在其他 Agent Skills 兼容工具中，可把本目录放到该工具约定的用户级或项目级 skills 目录，
保持 `SKILL.md` 的 `name: masic-echarts-skill` 不变（例如常见约定为 `~/.claude/skills/masic-echarts-skill`，
以你所用版本的文档为准）。

### 环境要求

- Node.js ≥ 18（开发与测试使用 Node 24）
- PNG 输出需要本机有 Chrome 或 Edge；脚本会自动在 Windows / macOS / Linux 常见路径查找，也可用 `--chrome` 或 `CHROME_PATH` 指定。
- 无浏览器时可 `--svg-only` 只导出内置图的 SVG。
- 无需 `npm install`：所有运行库都打包在 `assets/vendor/`。
- 开发与测试环境：Windows 11 + Node 24 + Chrome；脚本仅用 Node 标准库，其他平台理论可用但未逐一实测。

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
| `--out <file>` | 输出主干名；写 `<stem>.svg` 与 `<stem>.png`（扩展图只写 PNG） |
| `--theme paper\|ppt\|report\|none\|<path>` | 主题；默认取 descriptor.theme，否则 `paper` |
| `--width N --height N` | CSS 像素尺寸（=1/96 in）；默认取 descriptor 或主题默认值 |
| `--scale 1..4` | PNG 像素倍率（不改变物理字号）；默认 2 |
| `--svg-only` / `--png-only` | 只出 SVG / 只出 PNG。扩展图只能 PNG，`--svg-only` 会报错并退出 |
| `--transparent` | PNG 背景透明（SVG 本身保持透明）；也可设 `option.backgroundColor:'transparent'` 触发 |
| `--mode auto\|ssr\|browser` | 默认 auto：含 `liquidFill`/`wordCloud`/`*3D`/`*GL` 时用浏览器 |
| `--runtime <file>` | 换用其它 ECharts UMD 包（默认 `assets/vendor/echarts.min.js`，6.1.0） |
| `--chrome <file>` | 指定 Chrome / Edge 可执行文件 |

> 主题默认画布：`paper` 680×420、`ppt` 1280×720、`report` 1100×620。
> 这三个数字只是起点：**按最终摆放尺寸设置 `--width/--height`**，再按 `references/styles.md` 定字号。

完整用法：`node scripts/render-chart.cjs --help`。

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
│   ├── render-chart.cjs        # SSR SVG → PNG / 扩展图浏览器渲染
│   └── render-examples.cjs     # 批量刷新 examples 的预览并做基本校验
└── assets/
    ├── themes/{paper,ppt,report}.json
    ├── examples/*.option.cjs    # 6 个完整可运行示例
    ├── previews/               # 示例渲染结果（PNG + SVG）
    └── vendor/                 # echarts.min.js、扩展 dist、许可文本
```

## 它是怎么工作的

1. **需求分析**：提取沟通目标、数据形状、场景和约束；信息不足时最多问两个关键问题。
2. **选图推荐**：查 `references/chart-selection.md` 的决策表，输出「首选图型 + 理由 + 备选 + 注意」。用户只要建议时到此为止。
3. **设计 option**：读 `references/styles.md` 定最终尺寸/主题，用 `references/recipes.md` 或 `assets/examples/` 写 `.option.cjs`。
4. **渲染**：
   - 内置图 → Node 里 `echarts.init(null, theme, {renderer:'svg', ssr:true, width, height})` → SVG → Chrome/Edge 无头截图 PNG。
   - 扩展图（`liquidFill` / `wordCloud` / `*3D` / `*GL`）→ 生成 HTML → Chrome canvas 截图；GL 自动加软件 WebGL 参数。
5. **质检**：强制打开 PNG 检查裁切/重叠/字号/配色/数据；`paper` 图还检查零基线、双轴、色盲安全与印刷尺寸。
6. **交付**：推荐理由 + 文件列表 + 可用图注/alt 文本。

详细工作流见 [SKILL.md](SKILL.md)。

## 可选特性与限制

- **内置 23 种 series** 覆盖大多数科研 / 汇报图：`line` `bar` `pie` `scatter` `radar` `map` `tree` `treemap` `graph` `chord` `gauge` `funnel` `parallel` `sankey` `boxplot` `candlestick` `effectScatter` `lines` `heatmap` `pictorialBar` `themeRiver` `sunburst` `custom`。
- 面积图 = `line` + `areaStyle`；直方图 = 分箱后的 `bar`（脚本已注册 `ecStat:histogram` / `ecStat:regression` / `ecStat:clustering` dataset transform）；甘特图 / 误差条 / 区间条用 `custom`。
- 扩展图（liquidFill / wordCloud / echarts-gl）使用**浏览器 canvas**，只输出 PNG，不输出 SVG。
- `map` 需要先 `echarts.registerMap('name', geoJSON)`；**本仓库不内置地图 JSON**。bmap / amap / gmap 需要外部 SDK + 密钥，不随本 skill 打包，也不适合离线静态图。
- 静态图里看不到 `tooltip` / `dataZoom` / `toolbox` 等交互能力，请用数据标签、`markPoint` / `markLine` / `graphic` 表达信息。
- 3D 图默认视角在部分画布比例下可能被裁切；渲染后必须看图并调 `grid3D` / `viewControl`。
- `liquidfill` 与 `wordcloud` 的上游 peer 仍写 ECharts 5，但本包实测在 ECharts 6.1.0 下渲染正常；上游行为以各自 README 为准。
- 详细依据、版本、已验证项见 [references/repo-notes.md](references/repo-notes.md)。

## 开发与测试

```bash
# 重新渲染全部示例并刷新 assets/previews（也会校验 6 个示例是否都能跑通）
npm run render:examples
```

`scripts/render-examples.cjs` 会依次渲染 `assets/examples/*.option.cjs`；其中 `paper-*` 用 scale 3，
其余用 scale 2。单独渲染某个示例：

```bash
node scripts/render-chart.cjs --option assets/examples/paper-grouped-bar.option.cjs --out /tmp/paper.png --scale 3
node scripts/render-chart.cjs --option assets/examples/report-liquidfill.option.cjs --out /tmp/liquidfill.png --scale 2
node scripts/render-chart.cjs --option assets/examples/ppt-bar3d.option.cjs --out /tmp/bar3d.png --scale 2
```

贡献：欢迎 PR 补充图型配方、主题、选图规则或修复渲染脚本。请保持“先推荐图型、再画图”的 skill 行为，并给新示例附上渲染预览。

## 许可

本项目文档 / 脚本 / 主题采用 [MIT](LICENSE)。打包的 ECharts、echarts-liquidfill、echarts-wordcloud、echarts-gl、echarts-stat 及其内含的 wordcloud2.js 归各自作者所有，许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `assets/vendor/licenses/`。

ECharts 是 Apache Software Foundation 的商标；本项目与 Apache ECharts 官方无隶属关系。

---

基于 [apache/echarts](https://github.com/apache/echarts)（v6.1.0）、[awesome-echarts](https://github.com/ecomfe/awesome-echarts) 与 ecomfe 系列扩展整理。
