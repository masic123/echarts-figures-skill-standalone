// 示例：PPT 三维柱图（echarts-gl 扩展，浏览器 + WebGL）。数据为示意数据。
// 3D 图只建议用于演示、开场或真实的三维/空间数据；论文中定量比较优先用二维图。
const years = ['2022', '2023', '2024', '2025', '2026'];
const lines = ['云计算', '广告', '硬件'];
const values = [
  [6, 8, 11, 15, 20],
  [7, 8, 9, 10, 12],
  [9, 8, 7, 6, 5]
];
const data = [];
for (let y = 0; y < lines.length; y++) {
  for (let x = 0; x < years.length; x++) {
    data.push([x, y, values[y][x]]);
  }
}

module.exports = {
  width: 1000,
  height: 620,
  theme: 'ppt',
  option: {
    title: {
      text: '云计算成为第二增长曲线',
      subtext: '各业务线收入（亿元）· 2022–2026 · 示例数据',
      left: 40,
      top: 24,
      itemGap: 10
    },
    grid3D: {
      boxWidth: 120,
      boxDepth: 80,
      viewControl: { projection: 'perspective' }
    },
    xAxis3D: { type: 'category', data: years, name: '年份' },
    yAxis3D: { type: 'category', data: lines, name: '业务线' },
    zAxis3D: { type: 'value', name: '收入（亿元）' },
    series: [
      {
        type: 'bar3D',
        name: '收入',
        shading: 'lambert',
        data,
        bevelSize: 0.3
      }
    ]
  }
};
