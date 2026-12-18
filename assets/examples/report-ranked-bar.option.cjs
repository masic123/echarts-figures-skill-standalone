// 示例：报告用横向排序条形图（带重点与均值参考线）。数据为示意数据。
const regions = ['西北', '东北', '华中', '西南', '华北', '华南', '华东'];
const scores = [68, 71, 76, 79, 84, 88, 92];
const average = scores.reduce((a, b) => a + b, 0) / scores.length;

module.exports = {
  width: 1100,
  height: 620,
  theme: 'report',
  option: {
    title: {
      text: '华东与华南领跑客户满意度',
      subtext: '2026 年 Q3 客户满意度调研 · 满分 100 · n = 1,248（示例数据）',
      left: 36,
      top: 26,
      itemGap: 10
    },
    grid: { left: 24, right: 84, top: 112, bottom: 32, containLabel: true },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      interval: 20,
      name: '满意度评分（0–100）',
      nameLocation: 'middle',
      nameGap: 36
    },
    yAxis: {
      type: 'category',
      data: regions,
      axisLine: { show: false },
      axisLabel: { fontSize: 15, color: '#334155', margin: 14 }
    },
    series: [
      {
        type: 'bar',
        barWidth: 24,
        data: scores.map((value, i) => ({
          value,
          itemStyle: { color: i === scores.length - 1 ? '#1F5FA8' : '#B7C4D3' },
          label: {
            show: true,
            position: 'insideLeft',
            distance: 12,
            fontSize: 14,
            fontWeight: i === scores.length - 1 ? 'bold' : 'normal',
            color: i === scores.length - 1 ? '#ffffff' : '#1e293b',
            formatter: '{c}'
          }
        })),
        markLine: {
          symbol: 'none',
          silent: true,
          lineStyle: { color: '#E07B39', type: 'dashed', width: 1.5 },
          label: {
            formatter: `平均 ${average.toFixed(1)}`,
            position: 'insideEndTop',
            rotate: 0,
            color: '#C2410C',
            fontSize: 13
          },
          data: [{ xAxis: average }]
        }
      }
    ]
  }
};
