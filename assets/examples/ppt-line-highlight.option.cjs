// 示例：16:9 PPT 主图 —— 折线图 + 重点标注。数据为示意数据。
// 用“结论式标题”直接说出这一页想让观众记住的话。
const quarters = ['2024 Q1', '2024 Q2', '2024 Q3', '2024 Q4', '2025 Q1', '2025 Q2', '2025 Q3', '2025 Q4'];
const subscription = [42, 48, 55, 63, 72, 81, 93, 108];
const hardware = [64, 62, 61, 59, 57, 55, 53, 51];
const last = subscription.length - 1;

module.exports = {
  width: 1280,
  height: 720,
  theme: 'ppt',
  option: {
    title: {
      text: '订阅收入首次超过硬件，成为第一大收入来源',
      subtext: '季度收入（百万元）· 示例数据',
      left: 56,
      top: 36,
      itemGap: 12
    },
    legend: {
      top: 60,
      right: 56,
      data: ['订阅收入', '硬件销售'],
      icon: 'roundRect'
    },
    grid: { left: 66, right: 100, top: 164, bottom: 44, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: quarters,
      axisLabel: { interval: 0 }
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 120,
      interval: 30,
      name: '百万元',
      nameTextStyle: { padding: [0, 0, 8, 0] }
    },
    series: [
      {
        name: '订阅收入',
        type: 'line',
        data: subscription.map((value, i) => {
          if (i === last) {
            return {
              value,
              label: {
                show: true,
                position: 'top',
                distance: 14,
                fontSize: 24,
                fontWeight: 'bold',
                color: '#2563EB',
                formatter: '{c}'
              }
            };
          }
          if (i === 3) {
            // 把注释绑在 2024 Q4 这个数据点上，改画布尺寸也不用重算像素坐标。
            return {
              value,
              label: {
                show: true,
                position: 'top',
                distance: 12,
                fontSize: 15,
                color: '#64748B',
                formatter: '2024 Q4 起反超'
              }
            };
          }
          return value;
        }),
        symbol: 'circle',
        symbolSize: 7,
        showSymbol: true,
        lineStyle: { width: 5, color: '#2563EB' },
        itemStyle: { color: '#2563EB' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(37, 99, 235, 0.20)' },
              { offset: 1, color: 'rgba(37, 99, 235, 0.01)' }
            ]
          }
        }
      },
      {
        name: '硬件销售',
        type: 'line',
        data: hardware,
        symbol: 'circle',
        symbolSize: 5,
        showSymbol: false,
        lineStyle: { width: 3, color: '#94A3B8', type: 'dashed' },
        itemStyle: { color: '#94A3B8' }
      }
    ]
  }
};
