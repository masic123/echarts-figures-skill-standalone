# ECharts 6.1.0 能力地图

事实来源：本地 apache/echarts 仓库（master, v6.1.0）。图表类型以 `src/export/charts.ts`
为准；组件以 `src/export/components.ts` 为准；可选特性以 `src/export/features.ts` 为准；
两个内置扩展在 `extension-src/`。

## 1. 23 种内置系列（`option.series[].type`）

| type | 中文 | 适合 | 要点 / 注意 |
|---|---|---|---|
| `line` | 折线图 | 时间趋势、有序类别 | `smooth:false` 更准确；`areaStyle` 变面积图；`stack` 堆叠；`symbolSize`、`lineStyle.type:'dashed'` 区分系列 |
| `bar` | 柱状 / 条形图 | 类别比较、排名、构成 | 横向条形：x 为 value、y 为 category；`stack` 堆叠；100% 需自己算百分比；y 轴从 0 |
| `pie` | 饼 / 环图 | 少量类别的占比 | 环图 `radius:['55%','75%']`；按大小排序；≤5–6 类；不要 3D/玫瑰图做精确比较 |
| `scatter` | 散点图 | 相关、分布、异常点 | `symbolSize` 气泡；大样本降低 `itemStyle.opacity`；二维密度可改热力图；可用 ScatterJitter 特性抖动 |
| `effectScatter` | 涟漪散点 | 强调位置（PPT、地图） | 有动画，静态图意义有限；论文慎用 |
| `radar` | 雷达图 | 少量维度的画像/评估 | 各指标先归一化到同一尺度；不适合差距精确比较 |
| `map` | 地图 | 区域分级着色 | 需 `echarts.registerMap('name', geoJSON)` 或地图数据；本仓库不内置世界/中国地图数据 |
| `tree` | 树图 | 层级关系、组织架构 | 关注结构，不擅长数值比较；适合 `collapsible:false` 的静态展示 |
| `treemap` | 矩形树图 | 层级 + 占比 | 面积编码；`levels`/`itemStyle` 分层样式；层级太深文字易挤 |
| `sunburst` | 旭日图 | 多层级占比 | 外圈层级多时注意标签空间；圆环角度编码不如条形精确 |
| `graph` | 关系图 | 节点-边网络 | 布局：force/circular；`force` 布局有随机性；静态图可设 `layoutAnimation:false` + 固定坐标更稳定 |
| `chord` | 和弦图 | 实体间往来/双向关系 | ECharts 6 仓库已有；节点为环形弧段，边为弦；适合同一层级的流 |
| `gauge` | 仪表盘 | 单个指标/进度（演示） | 读数精度低；PPT/报告 KPI 用；论文换成条形或数字 |
| `funnel` | 漏斗图 | 阶段转化、流失 | `sort:'descending'`; `label.formatter` 标人数与转化率；漏斗宽度应与真实数量比例一致 |
| `parallel` | 平行坐标 | 多变量比较 | `parallelAxis` 每维独立尺度；线条多时降透明度/高亮 |
| `sankey` | 桑基图 | 多对多流向、能量/预算/流量 | 节点名称唯一；`layoutIterations`；数据是有向的 `{source,target,value}` |
| `boxplot` | 箱线图 | 多组分布对比 | 数据项 `[min, Q1, median, Q3, max]`；可自己算分位数，或用 ECharts 仓库 `dist/extension/dataTool.js` 的 `prepareBoxplotData`（本 skill 未打包） |
| `candlestick` | K 线图 | OHLC 金融数据 | 数据序 `[open, close, low, high]`；常配成交量柱、均线 |
| `lines` | 路径图 | 地图/经纬度路线 | 配 `coordinateSystem:'geo'` 或 `'cartesian2d'`；可配 `effect` 轨迹（静态无意义） |
| `heatmap` | 热力图 | 矩阵、相关矩阵、二维密度 | 需要 `visualMap` 颜色映射；必须提供颜色图例；带坐标轴或 geo |
| `pictorialBar` | 象形柱图 | 信息图/PPT 装饰 | 图标比例要诚实，否则误导；论文不用 |
| `themeRiver` | 主题河流 | 构成随时间连续变化 | 单一时间轴；适合看多个成分的此消彼长；读数不如堆叠面积精确 |
| `custom` | 自定义系列 | 甘特图、区间条、误差条、区间面积等 | `renderItem` 接收 `params` 与 `api`，返回图形元素；没有现成图型时才用 |

> 常见“图”的 ECharts 写法：面积图 = `line` + `areaStyle`；直方图 = `bar`（分箱后）或用 `ecStat:histogram`；
> 哑铃图/棒棒糖图 = `scatter` + 参考线 / `custom`；甘特图 = `custom`；误差条 = `custom` + `graphic`。

> **在线底图**：`bmap` / `amap` / `gmap` 是地图**组件**（根级 `option.bmap` / `option.amap` / `option.gmap`），
> 不是 series.type。series 用 `coordinateSystem:'bmap'|'amap'|'gmap'` 叠在底图上（scatter/effectScatter/lines/heatmap/pie 等，取决于适配器）。
> 三家适配器随 skill 打包；官方 JS SDK 与瓦片必须联网 + 用户自己的 key，详见 README“地图（在线）”。

## 2. 组件与坐标系（`option.*`）

- **数据**：`dataset`（`source` 二维表，支持 `dimensions`）；`transform`（配合 `dataset` 做过滤/排序/统计计算）；`visualMap`（连续/分段颜色映射，热力图与地图必需）。
- **坐标**：`grid`+`xAxis`/`yAxis`（cartesian2d）、`polar` + `radiusAxis`/`angleAxis`、`geo`、`parallel` + `parallelAxis`、`calendar`、`singleAxis`、`radar`、`matrix`。ECharts 6 的 `matrix` 与 `thumbnail` 组件、`AxisBreak` 轴断点、ScatterJitter 散点抖动也可按需使用。
- **注释**：`markPoint`（最值/特殊点）、`markLine`（目标线、均值线、参考线、阈值）、`markArea`（区间/阶段）；`graphic` 可放任意文本、箭头、矩形、图片，用来做论文/PPT 的标注。
- **标题/说明**：`title`（`text`, `subtext`）；`legend`（`data`、`icon: 'roundRect'`、`top`、`right`）；`aria`（`enabled:true`，`decal.show:true` 增加黑白图案）。
- **交互（静态导出中不可见）**：`tooltip`、`axisPointer`、`dataZoom`、`toolbox`、`brush`、`timeline`。导出 PNG/SVG 时不要依赖它们传递信息。

## 3. 可选特性（`src/export/features.ts`，完整包已包含）

- `UniversalTransition` —— 多图间形变动画（交互，静态不需要）
- `LabelLayout` —— 标签布局/隐藏重叠（`labelLayout: {hideOverlap:true}`，静态图有用）
- `AxisBreak` —— 轴断点，适合含极端离群值但仍要展示主体时
- `LegacyGridContainLabel` —— 旧版 `grid.containLabel` 行为
- `ScatterJitter` —— 抖动散点（分布重叠时用）

最小按需打包时需 `echarts.use([...])`；本 skill 使用的是包含全部内置与特性的完整 `echarts.min.js`。

## 4. 扩展（本 skill 已打包运行时，自动选择浏览器渲染）

| 扩展 | option 里的 type | 说明 / 坑 |
|---|---|---|
| **echarts-liquidfill** 3.1.0 | `series.type:'liquidFill'` | 百分比水球图。`data:[0.6, 0.5]` 多波；`color:[...]`、`amplitude`、`waveLength`、`phase`、`period`、`direction`、`shape`、`outline`、`backgroundStyle`、`label`；静态图设 `waveAnimation:false`（脚本自动补默认） |
| **echarts-wordcloud** 2.1.0 | `series.type:'wordCloud'` | 词云。`data:[{name,value}]`；`shape`、`maskImage`、`keepAspect`、`sizeRange`、`rotationRange`、`rotationStep`、`gridSize`、`drawOutOfBound`、`shrinkToFit`、`layoutAnimation:false`；数据项可带 `textStyle.color`。浏览器 canvas 布局，**不产生 SVG** |
| **echarts-gl** 2.1.0 | `bar3D` `line3D` `scatter3D` `lines3D` `polygons3D` `surface` `map3D` `scatterGL` `graphGL` `flowGL` `linesGL` | 3D/WebGL 图。组件 `grid3D`、`geo3D`、`globe`、`mapbox3D`、`maptalks3D`；`xAxis3D/yAxis3D/zAxis3D`。需要 WebGL；脚本用软件 WebGL 也能在无 GPU 的 Chrome 里跑。**PNG only**；3D 柱默认视角可能被裁切，调 `grid3D.boxWidth/boxDepth` 或 `viewControl`，渲染后一定肉眼检查 |
| **echarts-stat** 1.2.0 | `dataset.transform: {type:'ecStat:histogram' \| 'ecStat:regression' \| 'ecStat:clustering'}` | 纯 JS 统计工具：直方图（`method: squareRoot/scott/freedmanDiaconis/sturges`）、回归（linear/linearThroughOrigin/exponential/logarithmic/polynomial）、系统聚类 `hierarchicalKMeans`、统计量 mean/median/quantile/sampleVariance 等。脚本会自动注册三个 transform；也可在 Node 直接 `require('assets/vendor/ecStat.js')` |
| **bmap / amap / gmap 地图适配器** | 组件 `bmap` / `amap` / `gmap`；series 的 `coordinateSystem` 同名 | **适配器已打包**：`echarts-extension-bmap.min.js`（ECharts 6.1.0 官方 dist）、`echarts-extension-amap.min.js` 1.12.0、`echarts-extension-gmap.min.js` 1.7.0。含地图组件时自动走浏览器 canvas（PNG only）。**官方地图 JS SDK 与瓦片仍需在线**，密钥用 `BAIDU_MAP_AK` / `AMAP_KEY`（可选 `AMAP_SECURITY_CODE`）/ `GOOGLE_MAPS_API_KEY`，或 descriptor `mapConfig`；没有密钥时直接报错。地图截图经 Chrome DevTools 等就绪、等瓦片并检测错误后再保存，`--map-wait` 可调等待 |

扩展版本来源：ecomfe/echarts-liquidfill@3.1.0、ecomfe/echarts-wordcloud@2.1.0、
ecomfe/echarts-gl@2.1.0（peer 已声明支持 ECharts 6）、ecomfe/echarts-stat@1.2.0。
liquidfill 与 wordcloud 的 peer 只声明 ECharts 5，但本 skill 实测在 6.1.0 下渲染正常；
如遇边界 bug，可到上游反馈或改用内置图型。

## 5. 重要限制

- `dist/echarts.min.js` 不包含地图 GeoJSON；内置 `map` 前必须提供地图数据并 `registerMap`。
  在线地图（`bmap/amap/gmap`）的适配器已打包，但**官方 JS SDK、瓦片、key 都没有离线打包**，仍须联网并使用用户自己的账号授权。
- Node SSR（内置图）没有 DOM：不能截图 tooltip；`animation:false` 必需。扩展图走浏览器 canvas，不支持 SVG 导出。
- `echarts-gl` 的 3D 坐标轴标签/视角在不同画布尺寸下容易被裁切，脚本能渲染 ≠ 版式正确，必须看 PNG。
- SSR 生成的 SVG 是矢量，可在 Inkscape / Illustrator / PowerPoint 中继续编辑；文字通常会变成 `<text>`，字体取决于打开文件的机器，投稿前建议转曲或同时导出 300–600 dpi PNG。
- 所有脚本用 Node ≥ 18 即可运行；PNG 需要系统有 Chrome 或 Edge（脚本自动查找，也可 `--chrome` 或 `CHROME_PATH` 指定）。
