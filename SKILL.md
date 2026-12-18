---
name: masic-echarts-skill
description: 为论文、PPT、汇报和报告推荐并绘制 ECharts 图表：根据数据形状与沟通目标选出合适图型，再用本地 ECharts 6.1.0 产出出版级 SVG/PNG（扩展图支持 3D、水球图、词云；高德/百度/谷歌地图适配器已打包，需在线 JS SDK 与密钥）。当用户要画图、选图、美化图表、做论文配图、答辩或汇报图表时使用。
---

# masic-echarts-skill — 选对图，再画好图

基于 Apache ECharts 6.1.0 的选图 + 制图 skill。常规图和扩展运行时已打包，无需联网安装依赖；
只有高德/百度/谷歌在线地图还需要联网加载官方 JS SDK，并用你自己申请的密钥（见下文“在线地图”）。
下文 `<skill>` 指本 skill 所在目录（即包含这份 `SKILL.md` 的目录；如果加载工具给出了 Base directory，以它为准）。

## 两条铁律

1. **先推荐，再画图**。任何绘图请求，先根据“沟通目标 + 数据形状 + 场景”给出图型推荐和一句理由；不确定时给主选 + 备选。**不要一上来就写 option。**
2. **渲染成功 ≠ 画对了**。每次渲染后必须**打开 PNG 用眼睛检查**（裁切、重叠、字号、配色、数据），发现问题改完重渲染。

## 工作流

### 1. 需求分析 → 推荐图型（先做）

提取四件事：**沟通目标**（比较/趋势/构成/分布/相关/排名/流向/地理/层级）、**数据形状**
（类别、数值、时间、分组、维度数量）、**场景**（paper / ppt / report）、**约束**
（类别/系列数、黑白打印、语言、最终显示尺寸）。用户没说的按上下文推断并声明假设。

读 `references/chart-selection.md`，先输出一段短推荐：

```
推荐：分组柱状图（series.type='bar'，每个方法一个系列）
理由：同一类目下比较 3 个方法的准确率，长度编码最准确。
备选：若只关心排名 → 横向排序条形图。
注意：y 轴从 0 开始；单位写进轴名；系列 >4 时改折线或小多图。
```

- 信息足够且用户明确要图 → 推荐之后直接继续画，不必等确认。
- 信息关键缺失（没有数据、目标不明、场景不定）→ 最多问 2 个问题，或说明假设。
- 用户只是问“该用什么图” → 给推荐 + 理由 + 备选即可，不要擅自渲染。
- 用户指定了图型 → 尊重用户选择；如果该图型明显误导（如 >6 类用饼图），提醒一次并给出替代。
- 需要确认 ECharts 是否有该图型、有哪些限制 → 查 `references/chart-catalog.md`。

### 2. 设计版式与 option

读 `references/styles.md`：先定**最终摆放尺寸**（CSS px = 1/96 in），再定字号、主题、导出格式。
三个主题：`paper`（论文，克制/色盲安全/衬线）、`ppt`（大字号/强调）、`report`（均衡）。

- 复制 `references/recipes.md` 的骨架，或参考 `assets/examples/*.option.cjs`；
  写完保存为 `<输出目录>/<name>.option.cjs`（用 `.cjs`，避免受目录里的 `"type":"module"` 影响）。
- option 模块推荐导出 descriptor：`module.exports = { width, height, theme, option }`；
  也可以直接导出 option 对象，或导出函数 `(ctx) => descriptor`。
- 用 ECharts 原生的 `series.type`：
  - 内置 23 种：`line` `bar` `pie` `scatter` `radar` `map` `tree` `treemap` `graph`
    `chord` `gauge` `funnel` `parallel` `sankey` `boxplot` `candlestick` `effectScatter`
    `lines` `heatmap` `pictorialBar` `themeRiver` `sunburst` `custom`
  - 扩展：`liquidFill`、`wordCloud`；echarts-gl 的 `bar3D`/`scatter3D`/`surface` 等系列，以及 `grid3D`/`globe` 等组件
  - 面积图 = `line` + `areaStyle`；直方图 = 分箱后的 `bar`（可用 `ecStat:histogram` transform）；
    甘特/误差条/区间条 = `custom` 系列。
- 扩展图（liquidFill、wordCloud、*3D、*GL）会自动走浏览器渲染（PNG only）；其余走 Node SSR（SVG + PNG）。
  静态图里 `tooltip`/`dataZoom`/`toolbox` 不可见，用数据标签、`markPoint`/`markLine`/`graphic` 代替。
- **在线地图**：ECharts 的百度/高德/谷歌适配器（`echarts-extension-bmap/amap/gmap`）已打包。
  option 里用了 `bmap`、`amap`、`gmap` 组件或 `coordinateSystem` 时自动走浏览器渲染、只出 PNG。
  仍需联网加载三家官方 JS SDK，并提供你自己的密钥：高德 `AMAP_KEY`（需要安全密钥时再加 `AMAP_SECURITY_CODE`）、
  百度 `BAIDU_MAP_AK`、谷歌 `GOOGLE_MAPS_API_KEY`；也可在 descriptor 的 `mapConfig.<provider>.key` 提供。
  示例见 `assets/examples/maps/`，完整说明见 `README.md` 的“地图（在线）”一节。
  没有密钥时脚本会明确报错并给出申请入口，**不要伪造 key 或把空白底图当作成功结果**。
- 大多数坑在 `references/styles.md` 第 4–6 节：零基线、双轴、色板、标签、轴名裁切。

### 3. 渲染

```bash
node "<skill>/scripts/render-chart.cjs" \
  --option "<输出目录>/<name>.option.cjs" \
  --out "<输出目录>/<name>.png" --scale 3
```

- `--out foo.png` 同时产生 `foo.svg` 和 `foo.png`（内置图）；扩展图和地图只出 PNG；`--scale` 是 PNG 像素倍率（1–4），
  不改变物理字号。`--theme paper|ppt|report` 可覆盖 descriptor 里的 theme；`--width/--height` 可覆盖尺寸。
- 论文：`--theme paper --scale 3`（或 4）；PPT：`--theme ppt --scale 2`；报告：`--theme report --scale 2`。
- 需要 Chrome/Edge 做 PNG 截图：脚本自动查找，找不到时设 `CHROME_PATH`；纯内置图可先 `--svg-only` 只出 SVG。
- 只想快速看效果可用 `--png-only --scale 1`；交付前再按目标倍率渲染最终版。
- 不要直接读取或修改 `assets/vendor/*.min.js`（打包的运行时，体积大）。
- 用户有指定输出目录就服从；否则在当前工作区新建 `figures/` 放 option 与图片。

### 4. 质检（必须）

用可用的图像查看工具打开**实际 PNG**（不是只看渲染日志）。对照 `references/styles.md` 的 QA 清单：

- 数据核对：每个数、单位、类别顺序、时间范围、n；示例数据明确写“示例数据”。
- 柱图从 0 起；折线/双轴是否诚实；饼图是否该换成条形图。
- 文字在最终尺寸可读；**轴名、首尾刻度、最后一个点的 label、图例**没有裁切/重叠。
  重点检查：`grid` 边距、`axis.name`（`containLabel` 不保护轴名）、折线 `showSymbol:false` 时
  数据项 `label` 可能不显示、3D 图默认视角易被裁切。
- 配色语义一致；顺序色有 `visualMap` 图例；色盲/灰度仍可区分。
- 发现问题就改 option → 重新渲染 → 再看图，直到干净。

### 5. 交付

简短说明：**推荐图型 + 一句理由**；列出交付文件（`.option.cjs`、`.svg`、`.png`）；
给 1–2 个可直接用的**图注/标题/alt 文本**（按场景）；必要时提示插入方式
（论文用 SVG；PPT 用 PNG/SVG）和假设。不要在最终回复里倾倒整份 option 或长日志。

## 快速示例

```bash
# 论文：680×380 CSS px，3 倍清晰度 → 2040×1140 PNG + SVG
node "<skill>/scripts/render-chart.cjs" \
  --option "<skill>/assets/examples/paper-grouped-bar.option.cjs" \
  --out ./figures/paper-grouped-bar.png --scale 3

# PPT：16:9 主图（内置折线图，SSR）
node "<skill>/scripts/render-chart.cjs" \
  --option "<skill>/assets/examples/ppt-line-highlight.option.cjs" \
  --out ./figures/ppt-line-highlight.png --scale 2

# 扩展图：自动切到浏览器/canvas 模式（liquidFill 等，PNG only）
node "<skill>/scripts/render-chart.cjs" \
  --option "<skill>/assets/examples/report-liquidfill.option.cjs" \
  --out ./figures/report-liquidfill.png --scale 2

node "<skill>/scripts/render-chart.cjs" --help
```

示例预览见 `assets/previews/`；完整示例见 `assets/examples/`。
在线地图示例见 `assets/examples/maps/`（需先配置对应密钥）。

## 资源索引

| 路径 | 什么时候读 |
|---|---|
| `references/chart-selection.md` | **每个选图/绘图请求**：按目标 + 数据形状的决策表、场景偏好、红线、推荐输出模板 |
| `references/styles.md` | 设计版式前：尺寸/字号、三主题、色板、轴/标签/图例规则、QA 清单 |
| `references/chart-catalog.md` | 查 ECharts 6.1 的 23 种内置图型、组件、feature、扩展与限制 |
| `references/recipes.md` | 写 option 时：分组柱、排序条形、折线高亮、100% 堆叠、环图、散点、箱线、热力、直方图、注释 |
| `references/repo-notes.md` | 需要出处/版本/许可/更新方法时 |
| `scripts/render-chart.cjs` | 渲染入口（SSR SVG→PNG；扩展图/地图走 Chrome canvas 截图） |
| `assets/themes/{paper,ppt,report}.json` | 主题定义；不要删除，`--theme` 依赖它 |
| `assets/examples/*.option.cjs` | 可直接运行的完整示例（含扩展示例） |
| `assets/examples/maps/*.option.cjs` | 高德/百度/谷歌在线地图示例（需设置对应密钥） |
| `assets/vendor/` | 已打包的 ECharts / 扩展运行时与许可文本 |

## 关键提醒

- `fontFamily` 里给带空格的字体名加引号时一律用**单引号**（双引号会破坏 ECharts 6.1 SSR 的 SVG 属性；渲染脚本有兜底，但不要依赖它）。
- 不要编造数据、统计显著性、n；不确定就标注假设或向用户要数据。
- 不要为“好看”在论文里用 3D、词云、仪表盘或渐变色。
- 没有 `registerMap` 地图数据时不要画内置 `map` 地理图；`bmap/amap/gmap` 的 ECharts 适配器虽已打包，
  但底图 SDK 与瓦片仍需联网和你自己的密钥，不能离线使用。
- 扩展图（liquidFill、wordCloud、*3D、*GL）与在线地图只能出 PNG（浏览器 canvas）；纯内置图优先出 SVG。
- 同一份文档里的多张图：统一主题、色板、字号和系列颜色。
- 本 skill 基于本地 ECharts 6.1.0 仓库的图表导出面、组件、扩展源码与文档整理；
  不声称逐行理解全部 ECharts 核心实现，遇到不确定的 option 先渲染验证。
