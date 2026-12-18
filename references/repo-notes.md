# 仓库依据与维护说明

## 事实来源（生成此 skill 时）

- **apache/echarts** `master`，版本 `6.1.0`，提交 `51b1f214ab522b2737f2833b43a55b42fa219dc2`（2026-12-16）
- 图表类型：`src/export/charts.ts` → 23 种内置 series（见 `chart-catalog.md`）
- 组件：`src/export/components.ts` → grid、polar、geo、singleAxis、parallel、calendar、
  matrix、graphic、toolbox、tooltip、axisPointer、brush、title、timeline、markPoint、
  markLine、markArea、legend、dataZoom、visualMap、thumbnail、aria、transform、dataset
- 可选特性：`src/export/features.ts` → UniversalTransition、LabelLayout、AxisBreak、
  LegacyGridContainLabel、ScatterJitter
- 扩展：`extension-src/bmap/`（官方适配器 `dist/extension/bmap.min.js` 已随 skill 打包；百度地图 JS SDK 与 ak 仍由用户在线提供）、
  `extension-src/dataTool/`（`gexf` 解析、`prepareBoxplotData`，未打包）
- 构建/测试入口：`package.json` 的 `build`、`checktype`、`lint`、`test`、`dev`
- 阅读笔记：主仓库的 `src/` 有 598 个文件、约 12.2 万行；此 skill 只基于图表导出面、
  入口文件、扩展源码与文档，并不声称掌握全部核心实现。

## 随 skill 打包的运行时

| 文件 | 来源 | 版本 | 许可 |
|---|---|---|---|
| `assets/vendor/echarts.min.js` | apache/echarts `dist/echarts.min.js` | 6.1.0 | Apache-2.0 |
| `assets/vendor/echarts-liquidfill.min.js` | ecomfe/echarts-liquidfill `dist` | 3.1.0 | BSD-3-Clause（见 licenses） |
| `assets/vendor/echarts-wordcloud.min.js` | ecomfe/echarts-wordcloud `dist` | 2.1.0 | ISC；内含 wordcloud2.js（MIT） |
| `assets/vendor/echarts-gl.min.js` | ecomfe/echarts-gl `dist` | 2.1.0 | BSD-3-Clause |
| `assets/vendor/ecStat.js` | ecomfe/echarts-stat `dist/ecStat.js` | 1.2.0 | BSD |
| `assets/vendor/echarts-extension-bmap.min.js` | apache/echarts@6.1.0 `dist/extension/bmap.min.js`（npm / jsDelivr） | 6.1.0 | Apache-2.0 |
| `assets/vendor/echarts-extension-amap.min.js` | npm `echarts-extension-amap@1.12.0/dist/echarts-extension-amap.min.js` | 1.12.0 | MIT |
| `assets/vendor/echarts-extension-gmap.min.js` | npm `echarts-extension-gmap@1.7.0/dist/echarts-extension-gmap.min.js` | 1.7.0 | MIT |
| `assets/vendor/ws/` | npm `ws@8.23.3`（用于 Chrome DevTools Protocol 连接） | 8.23.3 | MIT |

许可文本位于 `assets/vendor/licenses/`。本 skill 自己的脚本、文档与示例采用 MIT（见根目录 `LICENSE`）。
三家地图厂商的 JS SDK、瓦片、密钥不随 skill 打包，也没有被复制进 `assets/vendor/`。

地图适配器 2026-12-18 获取自 npm registry / jsDelivr，源文件未改动。SHA-256：

- `echarts-extension-bmap.min.js`: `c317a79bc8da28f3de7d5ba11cea6f13f9ebac1e6adc3c99c54703750e8981d8`
- `echarts-extension-amap.min.js`: `b3c97fd33fa9b0cadc3e83fc8673b7edcff746ad9792f90fe0f7605086fb50e0`
- `echarts-extension-gmap.min.js`: `cc0fbd8559f47ec210bc2dd31b41eb765f9ea2e0c499ef98bd323f439fe8c8c2`

## 更新方法

1. 用新的 `apache/echarts/dist/echarts.min.js` 覆盖 `assets/vendor/echarts.min.js`（或临时用
   `--runtime <你的仓库>/dist/echarts.min.js` 验证新版本）。
2. 更新扩展时重新复制对应的 `dist/*.min.js` / `ecStat.js`，并对照上游 README 检查 API 变化。
3. 改 `assets/themes/*.json` 时，分别用 `paper-grouped-bar`、`ppt-line-highlight`、
   `report-ranked-bar` 渲染一遍并打开 PNG 检查。
4. 改 `scripts/render-chart.cjs` 后，至少跑 `--help` 与 examples 中的代表用例；
   `node scripts/render-examples.cjs` 会顺带检查生成 SVG 的属性引号是否合法。
   字体名一律用单引号包裹（ECharts 6.1.0 SSR 不转义 style 属性里的双引号）。
5. 改地图相关代码时，验证：地图自动选择 browser 模式、`--svg-only` 拒绝、缺 key 清晰报错、
   无效 key 报错（Baidu 的 JS dialog、Google 的 `InvalidKeyMapError`、AMap 的 Error key）、
   以及带 `sdkUrl` 的本地桩能端到端出 PNG。真实底图还需要用自己的 key 按 README“地图（在线）”跑一遍。

## 已验证的冒烟测试（生成时）

- `paper-grouped-bar`：SSR → SVG（680×380）→ PNG 2040×1140（scale 3），中文/英文混排正常
- `ppt-line-highlight`：SSR → SVG → PNG 2560×1440（scale 2），主题色/字号/标注正常
- `report-ranked-bar`：SSR → SVG → PNG 2200×1240，横向条形、均值线正常
- `report-liquidfill`：浏览器 canvas → PNG 2000×920；水球与 3 个 KPI 指标正常
- `ppt-wordcloud`：浏览器 canvas → PNG 2200×1120；中文词云正常
- `ppt-bar3d`：浏览器 + 软件 WebGL → PNG 2000×1240；bar3D 正常
- `ecStat:histogram` dataset transform：SSR → PNG 正常，分箱/频数正确
- 内置 ECharts 6.1.0 + liquidfill 3.1.0 / wordcloud 2.1.0 / echarts-gl 2.1.0 的兼容性为
  实测通过；liquidfill/wordcloud 上游 peerDependencies 仍写 ECharts 5，若遇 bug 请以上游为准。
- SVG 合法性校验：3 个内置示例 `.svg` 通过 PowerShell `[xml]` 严格解析，Chrome 直接打开
  无 `<parsererror>`；`fontFamily` 双引号兜底清洗也已用自定义 option 验证。
- CLI 边界：`--png-only` 只写 PNG、`--svg-only` 只写 SVG；扩展图 + `--svg-only` 报错并
  以非 0 退出；函数导出返回 `theme` 时会采用该主题的默认画布；`--transparent` 的 PNG alpha=0
  已验证（内置图与 liquidfill 都验证过）。
- 地图（2026-12-18 新增）：
  - 三个适配器脚本都能在 ECharts 6.1.0 页面中加载并注册；`--mode auto` 选中 browser；
    地图主题背景自动透明（否则 canvas 会盖住底图）。
  - AMap / BMap / GMap 分别用离线桩（模拟 Map、投影、事件/Overlay 等必要 API）走通
    ECharts 地图适配层 → CDP 截图：AMap 900×560（scale 2 → 1800×1120）、BMap 1100×660、GMap 1100×660。
    三张截图中桩底图背景与 ECharts scatter 都可见。这些是适配层与地图管线的验证，**不是**真实地图预览。
  - Baidu 无效 key：SDK 弹 JS 对话框，脚本非 0 退出并附上诊断；Google 无效 key：捕获 `InvalidKeyMapError` 并失败；
    AMap 无效 key：缺少 `window.AMap` 检查失败；缺 key 均在启动 Chrome 前报错。
  - **未验证**：使用真实有效高德/百度/谷歌 key 的在线底图（本环境没有 key）。首次使用这些示例请按 README 设置 key 后打开 PNG 检查底图。

## 不做什么

- 不编造数据或统计显著性；示例数据一律标“示例数据”。
- 不把 `tooltip`/`dataZoom` 等交互能力当作静态图片的一部分。
- 不保证 ECharts 的所有 option 都在 SSR 下逐一验证；有疑问时先渲染、看 PNG、改 option。
