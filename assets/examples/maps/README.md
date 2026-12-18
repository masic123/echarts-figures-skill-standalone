# 在线地图示例

这三个示例都使用**示例数据**。ECharts 地图适配器已随 skill 打包，但官方地图 JS SDK 与瓦片仍需联网，
并且要用你自己的 key：

| 示例 | 需要的环境变量 |
| --- | --- |
| `amap-scatter.option.cjs` | `AMAP_KEY`（需要时再加 `AMAP_SECURITY_CODE`） |
| `bmap-scatter.option.cjs` | `BAIDU_MAP_AK` |
| `gmap-scatter.option.cjs` | `GOOGLE_MAPS_API_KEY` |

```powershell
$env:AMAP_KEY = '你的高德 Web端 JS API Key'
node ../../../scripts/render-chart.cjs --option ./amap-scatter.option.cjs --out ./amap-scatter.png --scale 2
```

```bash
export BAIDU_MAP_AK='你的百度浏览器端 AK'
node ../../../scripts/render-chart.cjs --option ./bmap-scatter.option.cjs --out ./bmap-scatter.png --scale 2
```

这些示例不在默认 `npm run render:examples` 里（没 key 时会明确报错，不会生成预览）。
完整说明（申请入口、`mapConfig`、`--map-wait`、常见鉴权错误）见 skill 根目录的 `README.md` “地图（在线）”一节。
