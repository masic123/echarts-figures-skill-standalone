// 示例：报告/驾驶舱 KPI 卡 —— 水球图（echarts-liquidfill 扩展，浏览器模式）。数据为示意数据。
const font = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif";

function gauge(name, value, color, centerX) {
  return {
    type: 'liquidFill',
    name,
    center: [centerX, '52%'],
    radius: '46%',
    data: [value],
    color: [color],
    waveAnimation: false,
    label: { show: true, fontSize: 30, fontWeight: 'bold', color: '#334155', insideColor: '#ffffff' },
    outline: {
      show: true,
      borderDistance: 5,
      itemStyle: { borderColor: color, borderWidth: 3, shadowBlur: 0 }
    },
    backgroundStyle: { color: '#F1F5F9' },
    itemStyle: { opacity: 0.92, shadowBlur: 0 }
  };
}

function caption(text, left) {
  return {
    type: 'text',
    left,
    top: 374,
    silent: true,
    style: { text, fill: '#475569', fontSize: 17, fontWeight: 'bold', fontFamily: font }
  };
}

module.exports = {
  width: 1000,
  height: 460,
  theme: 'report',
  option: {
    title: {
      text: '三季度核心指标完成率',
      subtext: '2026 年 Q3 · 示例数据',
      left: 36,
      top: 24,
      itemGap: 8
    },
    series: [
      gauge('交付准时率', 0.86, '#1F5FA8', '20%'),
      gauge('回款完成率', 0.74, '#0F8B72', '50%'),
      gauge('客户满意度', 0.92, '#7C5CBF', '80%')
    ],
    graphic: [
      // 5 个汉字的文本宽度约 85 px：left = 圆心 x（20%/50%/80% × 1000）− 42
      caption('交付准时率', 158),
      caption('回款完成率', 458),
      caption('客户满意度', 758)
    ]
  }
};
