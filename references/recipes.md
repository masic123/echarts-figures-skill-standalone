# 常用 ECharts option 配方（可直接复制）

所有 option 都是普通 JS 对象。推荐保存为 `fig.option.cjs`：

```js
module.exports = {
  width: 680,          // 最终摆放宽度的 CSS px
  height: 380,
  theme: 'paper',      // paper | ppt | report
  option: { /* ECharts option */ }
};
```

渲染：

```bash
node "<skill>/scripts/render-chart.cjs" \
  --option ./fig.option.cjs --out ./fig.png --scale 3
```

下面省略 `module.exports` 外壳，只写 `option` 内部。完整可运行版见 `assets/examples/`。

## 1. 分组柱状图（论文首选）

```js
{
  legend: { top: 0, left: 'center', data: ['A', 'B', 'C'] },
  grid: { left: 64, right: 16, top: 50, bottom: 30, containLabel: true },
  xAxis: { type: 'category', name: '数据集', nameLocation: 'middle', nameGap: 30,
           data: ['CIFAR-10', 'CIFAR-100', 'ImageNet'] },
  yAxis: { type: 'value', min: 0, max: 100, name: 'Top-1 准确率（%）', nameTextStyle: { padding: [0,0,6,0] } },
  series: [
    { name: 'A', type: 'bar', data: [76.4, 72.8, 64.1], barGap: '16%',
      label: { show: true, position: 'top', fontSize: 9.5, color: '#475569' } },
    { name: 'B', type: 'bar', data: [84.9, 83.7, 79.8], barGap: '16%' },
    { name: 'C', type: 'bar', data: [81.2, 79.6, 74.3], barGap: '16%' }
  ]
}
```
- `grid.left` 要给 y 轴名留地方；`containLabel` 不保证轴名不裁切。
- 系列 >4 时：重点系列彩色，其余灰色；或改用折线/小多图。
- 简化：柱太多可只给最后一个系列/所有系列加薄标签，或去掉标签、靠轴刻度读数。

## 2. 横向排序条形图（排名/类别多）

```js
{
  grid: { left: 24, right: 84, top: 112, bottom: 32, containLabel: true },
  xAxis: { type: 'value', min: 0, max: 100, name: '满意度评分', nameLocation: 'middle', nameGap: 36 },
  yAxis: { type: 'category', data: ['西北','东北','华中','西南','华北','华南','华东'],
           axisLine: { show: false } },
  series: [{
    type: 'bar', barWidth: 24,
    data: [68,71,76,79,84,88,92].map((v, i, a) => ({
      value: v,
      itemStyle: { color: i === a.length - 1 ? '#1F5FA8' : '#B7C4D3' },
      label: {
        show: true, position: 'insideLeft', distance: 12,
        fontWeight: i === a.length - 1 ? 'bold' : 'normal',
        color: i === a.length - 1 ? '#ffffff' : '#1e293b',
        formatter: '{c}'
      }
    })),
    markLine: {
      symbol: 'none', lineStyle: { type: 'dashed', color: '#E07B39' },
      label: { formatter: '平均 79.7', rotate: 0, position: 'insideEndTop', color: '#C2410C' },
      data: [{ xAxis: 79.7 }]
    }
  }]
}
```
- y 轴 `data` 按**从小到大**放，ECharts 从下往上画；这样第一项在底部、最大值在顶部。
- 想要前几名高亮：`itemStyle.color` 函数或逐项对象；不要给每个柱不同颜色。
- 叠加均值虚线时，右侧数值标签可能被虚线穿过；本示例把数值标签放在 `insideLeft`（或加白底）避开。

## 3. 折线图 + 重点标注（PPT 叙事）

```js
{
  title: { text: '订阅收入首次超过硬件，成为第一大收入来源', subtext: '季度收入（百万元）· 示例数据', left: 56, top: 36 },
  legend: { top: 60, right: 56, data: ['订阅收入','硬件销售'], icon: 'roundRect' },
  grid: { left: 66, right: 100, top: 164, bottom: 44, containLabel: true },
  xAxis: { type: 'category', boundaryGap: false, data: ['2024 Q1','2024 Q2','2024 Q3','2024 Q4','2025 Q1'] },
  yAxis: { type: 'value', min: 0, max: 120, name: '百万元', nameTextStyle: { padding: [0,0,8,0] } },
  series: [
    { name: '订阅收入', type: 'line', showSymbol: true, symbolSize: 7, symbol: 'circle',
      data: [42,48,55,63,72].map((v, i) => i === 3
        ? { value: v, label: { show: true, position: 'top', distance: 12, fontSize: 15,
                               color: '#64748B', formatter: '2024 Q4 起反超' } }
        : v),
      lineStyle: { width: 5, color: '#2563EB' },
      itemStyle: { color: '#2563EB' }, areaStyle: { color: 'rgba(37,99,235,0.12)' },
      endLabel: { show: true, formatter: '{c}', color: '#2563EB', fontSize: 22, fontWeight: 'bold' } },
    { name: '硬件销售', type: 'line', showSymbol: false, data: [64,62,61,59,57],
      lineStyle: { width: 3, color: '#94A3B8', type: 'dashed' }, itemStyle: { color: '#94A3B8' } }
  ]
}
```
- 重点系列粗+彩色+淡填充；背景系列细+灰+虚线。
- 静态图标注：`endLabel`、最后一个点 `label`、`markPoint`/`markLine`/`graphic` 都可用；
  注意 `showSymbol:false` 时数据项级 `label` 可能不显示。
- 注释优先绑定到数据（数据点 `label`、`markPoint`、`markLine`）；`graphic` 的位置按像素写死，换宽度后要重新检查。

## 4. 100% 堆叠条形图（类别多/多时点占比）

```js
const parts = ['研发', '市场', '运营'];
const raw = [ [52, 30, 18], [48, 31, 21], [43, 32, 25] ];  // 每行的三个数
const shares = raw.map(r => { const s = r.reduce((a,b)=>a+b,0); return r.map(v => +(v/s*100).toFixed(1)); });
const option = {
  legend: { top: 0 }, grid: { left: 20, right: 20, top: 44, bottom: 20, containLabel: true },
  xAxis: { type: 'category', data: ['2024', '2025', '2026'] },
  yAxis: { type: 'value', min: 0, max: 100, axisLabel: { formatter: '{value}%' } },
  series: parts.map((name, j) => ({
    name, type: 'bar', stack: 'share', barWidth: '46%',
    data: shares.map(row => row[j]),
    itemStyle: { borderColor: '#fff', borderWidth: 1 },
    label: { show: true, position: 'inside', formatter: p => p.value >= 8 ? p.value + '%' : '', color: '#fff', fontSize: 11 }
  }))
};
```
- 先算好百分比再画；ECharts 没有自动百分比堆叠。
- 类别颜色沿用主题；段内数值太小的标签可以隐藏。

## 5. 环图（≤5–6 个部分）

```js
{
  tooltip: { trigger: 'item' },              // 只对交互有意义；静态可删
  legend: { orient: 'vertical', left: 'left', top: 'middle' },
  series: [{
    type: 'pie', radius: ['52%', '72%'], center: ['55%', '50%'],
    avoidLabelOverlap: true,
    itemStyle: { borderColor: '#fff', borderWidth: 2 },
    label: { formatter: '{b}\n{d}%' },
    data: [
      { value: 42, name: '直接访问' }, { value: 28, name: '邮件' },
      { value: 18, name: '广告' }, { value: 12, name: '合作' }
    ].sort((a,b) => b.value - a.value)
  }]
}
```
- 按数值降序；超 6 类/数值接近 → 改排序条形图；不要 `roseType`、3D、`selected` 拉出。

## 6. 散点图 / 气泡图 + 趋势

```js
{
  grid: { left: 60, right: 24, top: 24, bottom: 44, containLabel: true },
  xAxis: { type: 'value', name: '温度（℃）' },
  yAxis: { type: 'value', name: '销量（件）' },
  series: [{
    type: 'scatter', symbolSize: 10, itemStyle: { opacity: 0.65 },
    data: [[12,80],[15,92],[18,101],[21,120],[24,132],[27,141]],
    markLine: { symbol: 'none', lineStyle: { type: 'dashed', color: '#64748B' },
                data: [[{ coord: [12, 80] }, { coord: [27, 141] }]] }   // 只是示例；正式拟合用 ecStat:regression
  }]
}
```
- 气泡：数据项 `{value:[x,y,z], symbolSize: Math.sqrt(z)*k}`；用「面积」正确映射 z，不要直接用 z 当直径。
- 回归线：`dataset.transform: {type:'ecStat:regression', config:{method:'linear'}}`，或在 option 模块里用 `ecStat.regression()` 算点后加入一条 `line` 系列。
- 大样本降低 `opacity`（0.15–0.4），或用 `visualMap` + 密度热力图。

## 7. 箱线图（多组分布）

```js
{
  xAxis: { type: 'category', data: ['A', 'B', 'C'] },
  yAxis: { type: 'value', name: '响应时间（ms）', min: 0 },
  series: [{
    type: 'boxplot',
    data: [ [10, 18, 25, 33, 48], [12, 20, 27, 38, 60], [8, 15, 21, 29, 42] ], // [min,Q1,median,Q3,max]
    itemStyle: { borderWidth: 1.5 },
    label: { show: false }
  }, {
    type: 'scatter', symbolSize: 3, itemStyle: { opacity: 0.35 }, data: []   // 可选：叠加原始点
  }]
}
```
- 可自己算四分位数；如需 `prepareBoxplotData(rawData)` 得到 `boxData` / `outliers` / `axisData`，可从 apache/echarts 仓库的 `dist/extension/dataTool.js` 引入（本 skill 未打包 dataTool）。
- 中位数线要清楚；须线定义（1.5×IQR 或 min/max）写进题注。

## 8. 热力图 / 相关矩阵

```js
{
  grid: { left: 70, right: 80, top: 30, bottom: 60, containLabel: true },
  xAxis: { type: 'category', data: ['A','B','C','D'] },
  yAxis: { type: 'category', data: ['A','B','C','D'] },
  visualMap: { min: 0, max: 1, calculable: false, orient: 'horizontal', left: 'center', bottom: 0,
               inRange: { color: ['#F7FBFF','#C6DBEF','#6BAED6','#2171B5','#08306B'] } },
  series: [{ type: 'heatmap', data: [[0,0,1],[0,1,.32],[0,2,.18],[0,3,.15]],
    label: { show: true, formatter: p => p.value[2].toFixed(2), fontSize: 11 } }]
}
```
- 相关矩阵用发散色并把中点设为 0（-1..1）；色标要显示，数值放格子内。
- 数据项 `[xIndex, yIndex, value]`。

## 9. 带统计变换的直方图（`ecStat:histogram`）

```js
{
  dataset: [
    { source: values.map((v, i) => [v, i]) },
    { transform: { type: 'ecStat:histogram', config: { method: 'sturges', dimensions: [0] } } }
  ],
  xAxis: { type: 'category', name: '数值', nameLocation: 'middle', nameGap: 34 },
  yAxis: { type: 'value', name: '频数' },
  grid: { left: 24, right: 28, top: 110, bottom: 36, containLabel: true },
  series: [{
    type: 'bar', datasetIndex: 1,
    barWidth: '100%', barMaxWidth: null, barCategoryGap: '0%',   // 覆盖主题的 barMaxWidth
    itemStyle: { borderColor: '#ffffff', borderWidth: 1 },
    label: { show: true, position: 'top' }
  }]
}
```
- 输出行：`[MeanOfV0V1, VCount, V0, V1, DisplayableName]`，默认 x 用均值、y 用频数。
  要显示区间名就加对应 `encode` 或 `axisLabel.formatter`。`method` 可选 `squareRoot | scott | freedmanDiaconis | sturges`。
- 直方图各箱应**连续**。三套主题为了普通柱图美观设置了 `bar.barMaxWidth`，若不覆盖会把直方图
  压成间距很大的细柱；所以系列里必须显式写 `barMaxWidth: null`（或足够大的数）并配
  `barWidth:'100%'`、`barCategoryGap:'0%'`，再用 1px 白边区分相邻箱。

## 10. 常用注释

```js
series: [{
  /* ... */
  markLine: { symbol: 'none', lineStyle: { type: 'dashed', color: '#E07B39' },
              label: { formatter: '目标 90', position: 'insideEndTop', rotate: 0 }, data: [{ yAxis: 90 }] },
  markPoint: { symbol: 'pin', symbolSize: 44, data: [{ type: 'max', name: '最大值' }] },
  markArea: { data: [[{ xAxis: '2025 Q2' }, { xAxis: '2025 Q3' }]] }
}],
graphic: [{ type: 'text', right: 24, top: 24, style: { text: '注：…', fill: '#64748B', fontSize: 12 } }]
```
- `markLine` 的平均线、目标线、参考线在论文/报告里比网格线更有信息量。
- `markPoint` 的 pin 会遮挡数据，论文里改用小圆点/细引线或直接在最后一个点标 label。
- 标注文字位置在调整画布后必须重新查看 PNG。

## 11. 常用格式

```js
axisLabel: { formatter: '{value}%' }             // 轴刻度
label: { formatter: p => Number(p.value).toFixed(1) }  // 回调函数可写，脚本序列化到浏览器
dataset: [{ source: rows }]                      // rows 为二维数组或对象数组
grid: { left: 64, right: 16, top: 50, bottom: 30, containLabel: true }
legend: { top: 0, left: 'center', icon: 'roundRect', itemGap: 14 }
```

## 12. 论文分组柱 + mean ± std 误差条 + 黑白纹理

这是一个在 SSR（SVG/PNG）下实际跑通过的完整组合：主题柱图 + `custom` 系列画误差条，
再用 `aria.decal` 自动生成黑白打印也能区分的柱体纹理。把数据换成你的即可。

```js
const datasets = ['SST-2', 'MNLI', 'QNLI', 'RTE'];
const methods = [
  { name: 'Baseline',    mean: [82.4, 76.1, 80.5, 65.2], std: [1.1, 1.4, 1.2, 2.3] },
  { name: 'Transformer', mean: [86.8, 81.3, 85.1, 71.6], std: [0.9, 1.1, 1.0, 1.9] },
  { name: 'Ours',        mean: [90.2, 85.4, 88.7, 76.8], std: [0.7, 0.8, 0.9, 1.5] }
];
const gap = '18%', categoryGap = '34%';

const errorSeries = methods.map((m, seriesIdx) => ({
  type: 'custom', name: m.name, silent: true, z: 10,
  renderItem(params, api) {
    const catIdx = api.value(0), low = api.value(1), high = api.value(2);
    // 与下面 bar 系列的 barGap / barCategoryGap / count 保持一致，才能对准柱子中心
    const layout = api.barLayout({ barGap: gap, barCategoryGap: categoryGap, count: methods.length });
    const x = api.coord([catIdx, high])[0] + layout[seriesIdx].offsetCenter;
    const yHigh = api.coord([catIdx, high])[1];
    const yLow = api.coord([catIdx, low])[1];
    const cap = 3.5;
    const line = (x1, y1, x2, y2) =>
      ({ type: 'line', shape: { x1, y1, x2, y2 }, style: { stroke: '#111827', lineWidth: 1.2 } });
    return { type: 'group', children: [
      line(x, yHigh, x, yLow), line(x - cap, yHigh, x + cap, yHigh), line(x - cap, yLow, x + cap, yLow)
    ] };
  },
  data: m.mean.map((v, i) => [i, +(v - m.std[i]).toFixed(2), +(v + m.std[i]).toFixed(2)])
}));

module.exports = {
  width: 680, height: 380, theme: 'paper',
  option: {
    aria: { enabled: true, decal: { show: true } },              // 黑白打印的纹理
    legend: { top: 4, left: 'center', icon: 'roundRect', data: methods.map(m => m.name) },
    grid: { left: 66, right: 18, top: 52, bottom: 42, containLabel: true },
    xAxis: { type: 'category', name: '数据集', nameLocation: 'middle', nameGap: 28,
             data: datasets, axisLabel: { interval: 0 } },
    yAxis: { type: 'value', min: 0, max: 100, name: 'Macro-F1 (%)' },
    series: [
      ...methods.map(m => ({ name: m.name, type: 'bar', barGap: gap, barCategoryGap: categoryGap, data: m.mean })),
      ...errorSeries
    ]
  }
};
```

- `api.barLayout` 的 `count` 与柱系列的 gap 参数必须和实际柱图一致，否则误差条会偏位。
- `custom` 的 `data` 用 `[类别索引, 下限, 上限]`，这里示例是均值 ± 标准差；箱线/置信区间同理。
- 更严谨的论文要写清是 SD 还是 95% CI；本示例的 `std` 是示意数据。

更多可运行完整文件：
- `assets/examples/paper-grouped-bar.option.cjs`
- `assets/examples/ppt-line-highlight.option.cjs`
- `assets/examples/report-ranked-bar.option.cjs`
- `assets/examples/report-liquidfill.option.cjs`
- `assets/examples/ppt-wordcloud.option.cjs`
- `assets/examples/ppt-bar3d.option.cjs`

## 13. 在线地图散点（高德 / 百度 / 谷歌）

适配器已打包，但必须先设置对应 key 并联网；否则渲染器会报错，不要用空底图冒充结果。
高德用 `AMAP_KEY`（2.0 安全密钥再设 `AMAP_SECURITY_CODE`），百度用 `BAIDU_MAP_AK`，谷歌用 `GOOGLE_MAPS_API_KEY`。
下面只是高德的最简骨架（数据是示例数据）；完整可运行版见 `assets/examples/maps/amap-scatter.option.cjs`。

```js
module.exports = {
  width: 1100, height: 660, theme: 'report',
  option: {
    title: { text: '城市地标打卡热度（示例数据）', left: 24, top: 18,
             backgroundColor: 'rgba(255,255,255,0.86)', padding: [10, 14] },
    amap: {
      viewMode: '3D',                 // 官方适配器建议；用 2D 亦可
      center: [116.397, 39.918], zoom: 13,
      resizeEnable: true, renderOnMoving: false, echartsLayerInteractive: false
    },
    series: [{
      type: 'scatter', coordinateSystem: 'amap',
      data: [{ name: '故宫', value: [116.397, 39.918, 96] }],
      encode: { value: 2 },
      symbolSize: v => 12 + v[2] * 0.22
    }]
  }
};
```

把 `amap` 换成 `bmap` 或 `gmap`、`coordinateSystem` 同名即可；中心/缩放等底图选项参照官方适配器。
`--mode auto` 会自动切到浏览器：只输出 PNG，不出 SVG；默认页面就绪后再等 4 秒+网络空闲，
瓦片慢时加 `--map-wait 6000`。也可用 descriptor 的 `mapConfig.<provider>.{key,securityJsCode,sdkUrl,...}`。
不要把不透明 `option.backgroundColor` 写在地图 option 里——它会盖住底图。
