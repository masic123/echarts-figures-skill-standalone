// 示例：PPT 三维柱图（echarts-gl 扩展，浏览器 + WebGL）。数据为示意数据。
// 3D 图只建议用于演示、开场或真实的三维/空间数据；论文中定量比较优先用二维图。
// 小技巧：把最矮的系列放前排、最高的放后排，减少 3D 遮挡；业务线之间用颜色区分。
const years = ['2022', '2023', '2024', '2025', '2026'];
const lines = ['硬件', '广告', '云计算'];
const values = [
  [9, 8, 7, 6, 5],
  [7, 8, 9, 10, 12],
  [6, 8, 11, 15, 20]
];
const colors = ['#F97316', '#10B981', '#2563EB'];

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
    legend: {
      top: 64,
      right: 44,
      icon: 'roundRect',
      textStyle: { fontSize: 15, color: '#334155' },
      data: lines
    },
    grid3D: {
      boxWidth: 120,
      boxDepth: 80,
      viewControl: { projection: 'perspective' }
    },
    xAxis3D: {
      type: 'category', data: years, name: '年份',
      axisLabel: { fontSize: 13, color: '#334155' },
      nameTextStyle: { fontSize: 13, color: '#334155' }
    },
    yAxis3D: {
      type: 'category', data: lines, name: '业务线',
      axisLabel: { fontSize: 13, color: '#334155' },
      nameTextStyle: { fontSize: 13, color: '#334155' }
    },
    zAxis3D: {
      type: 'value', name: '收入（亿元）',
      axisLabel: {
        fontSize: 13,
        color: '#334155',
        // 3D 视角下 z 轴的 0 会和 x 轴的 “2022” 贴在一起，隐藏这个重复的 0 更干净。
        formatter: value => (String(value) === '0' ? '' : value)
      },
      nameTextStyle: { fontSize: 13, color: '#334155' }
    },
    series: lines.map((name, yIdx) => ({
      type: 'bar3D',
      name,
      shading: 'lambert',
      bevelSize: 0.3,
      itemStyle: { color: colors[yIdx] },
      data: years.map((_, xIdx) => [xIdx, yIdx, values[yIdx][xIdx]])
    }))
  }
};
