// 示例：PPT 关键词页 —— 词云图（echarts-wordcloud 扩展，浏览器模式）。数据为示意数据。
// 词云只适合定性的“关键词印象”，不适合需要精确比较数值的论文结果图。
const palette = ['#2563EB', '#F97316', '#10B981', '#8B5CF6', '#0EA5E9', '#E11D48', '#64748B'];
const raw = [
  ['大模型', 100], ['ECharts', 92], ['数据可视化', 86], ['多模态', 78], ['推理', 72],
  ['RAG', 66], ['Agent', 62], ['开源', 56], ['评测', 52], ['部署', 48],
  ['微调', 42], ['对齐', 38], ['知识图谱', 34], ['检索', 32], ['强化学习', 28],
  ['量化', 24], ['蒸馏', 22], ['提示词', 20], ['上下文', 18], ['向量数据库', 26]
];

module.exports = {
  width: 1100,
  height: 560,
  theme: 'ppt',
  option: {
    title: {
      text: '2026 年度技术关键词',
      subtext: '词频越高，字号越大 · 示例数据',
      left: 44,
      top: 28,
      itemGap: 10
    },
    series: [
      {
        type: 'wordCloud',
        left: 'center',
        top: 112,
        width: '88%',
        height: '74%',
        shape: 'circle',
        sizeRange: [16, 64],
        rotationRange: [-30, 30],
        rotationStep: 30,
        gridSize: 6,
        layoutAnimation: false,
        drawOutOfBound: false,
        shrinkToFit: true,
        textStyle: { fontWeight: 'bold' },
        emphasis: { focus: 'self', textStyle: { textShadowBlur: 10, textShadowColor: '#CBD5E1' } },
        data: raw.map(([name, value], i) => ({
          name,
          value,
          textStyle: { color: palette[i % palette.length] }
        }))
      }
    ]
  }
};
