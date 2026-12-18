// 示例：论文双栏配图 —— 分组柱状图。数据为示意数据。
// 论文中通常不在图内写标题，图注由正文/LaTeX 提供。
module.exports = {
  width: 680,
  height: 380,
  theme: 'paper',
  option: {
    legend: {
      top: 2,
      left: 'center',
      icon: 'roundRect',
      data: ['ResNet-50', 'ViT-B/16', 'Ours']
    },
    grid: { left: 64, right: 16, top: 50, bottom: 30, containLabel: true },
    xAxis: {
      type: 'category',
      name: '数据集',
      nameLocation: 'middle',
      nameGap: 30,
      data: ['CIFAR-10', 'CIFAR-100', 'ImageNet', 'Places365'],
      axisLabel: { interval: 0 }
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      name: 'Top-1 准确率（%）',
      nameTextStyle: { padding: [0, 0, 6, 0] },
      splitNumber: 5
    },
    series: [
      {
        name: 'ResNet-50',
        type: 'bar',
        data: [76.4, 72.8, 64.1, 58.9]
      },
      {
        name: 'ViT-B/16',
        type: 'bar',
        data: [81.2, 79.6, 74.3, 63.5]
      },
      {
        name: 'Ours',
        type: 'bar',
        data: [84.9, 83.7, 79.8, 68.2]
      }
    ].map(s => ({
      ...s,
      barGap: '16%',
      barCategoryGap: '36%',
      label: {
        show: true,
        position: 'top',
        fontSize: 9.5,
        color: '#475569',
        formatter: p => Number(p.value).toFixed(1)
      }
    }))
  }
};
