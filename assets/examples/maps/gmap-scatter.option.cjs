/*
 * Google Maps · ECharts scatter over Google Maps JS API
 * 示例数据（非真实统计）。需要环境变量 GOOGLE_MAPS_API_KEY（已启用 Maps JavaScript API）后运行：
 *   node scripts/render-chart.cjs --option assets/examples/maps/gmap-scatter.option.cjs --out out/gmap.png
 * 也可在 descriptor.mapConfig.gmap 中提供 key / sdkUrl。
 */
module.exports = {
  width: 1100,
  height: 660,
  theme: 'report',
  option: {
    title: {
      text: '北京文化地标打卡热度（示例数据）',
      subtext: 'Google Maps · 设置 GOOGLE_MAPS_API_KEY 后渲染 · 数值为示例',
      left: 24,
      top: 18,
      backgroundColor: 'rgba(255,255,255,0.86)',
      padding: [10, 14]
    },
    gmap: {
      center: [116.397, 39.918],
      zoom: 13,
      roam: false,
      renderOnMoving: false,
      disableDefaultUI: true
    },
    series: [
      {
        type: 'scatter',
        coordinateSystem: 'gmap',
        data: [
          { name: '故宫', value: [116.397, 39.918, 96] },
          { name: '天安门广场', value: [116.3975, 39.9087, 88] },
          { name: '景山公园', value: [116.396, 39.925, 65] },
          { name: '前门大街', value: [116.398, 39.899, 72] },
          { name: '钟鼓楼', value: [116.395, 39.940, 54] }
        ],
        encode: { value: 2 },
        symbolSize: value => 12 + value[2] * 0.22,
        itemStyle: {
          color: '#2563EB',
          borderColor: '#FFFFFF',
          borderWidth: 2,
          shadowBlur: 12,
          shadowColor: 'rgba(30,64,175,0.35)'
        },
        label: {
          show: true,
          position: 'right',
          formatter: '{b}',
          color: '#0F172A',
          fontSize: 13,
          fontWeight: 600,
          textBorderColor: '#FFFFFF',
          textBorderWidth: 3
        }
      }
    ]
  }
};
