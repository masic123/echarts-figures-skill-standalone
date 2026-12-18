# Third-party notices

This repository bundles the following third-party runtime files under `assets/vendor/`
so that the skill works offline. They are not covered by the repository's MIT license.
Their upstream projects, versions, and licenses:

| Bundled file | Upstream | Version | License |
|---|---|---|---|
| `assets/vendor/echarts.min.js` | [apache/echarts](https://github.com/apache/echarts) | 6.1.0 (`master` @ `51b1f214`, 2026-12-16) | Apache-2.0 — full text in `assets/vendor/licenses/Apache-ECharts-LICENSE.txt`, notice in `assets/vendor/licenses/Apache-ECharts-NOTICE.txt` |
| `assets/vendor/echarts-liquidfill.min.js` | [ecomfe/echarts-liquidfill](https://github.com/ecomfe/echarts-liquidfill) | 3.1.0 | BSD-3-Clause — text in `assets/vendor/licenses/liquidfill-LICENSE.txt` |
| `assets/vendor/echarts-wordcloud.min.js` | [ecomfe/echarts-wordcloud](https://github.com/ecomfe/echarts-wordcloud) | 2.1.0 | ISC (per upstream `package.json`); bundles [wordcloud2.js](https://github.com/timdream/wordcloud2.js) © 2011–2019 Tim Guan-tin Chien and contributors, MIT (notice preserved in the minified file header) |
| `assets/vendor/echarts-gl.min.js` | [ecomfe/echarts-gl](https://github.com/ecomfe/echarts-gl) | 2.1.0 | BSD-3-Clause — text in `assets/vendor/licenses/echarts-gl-LICENSE.txt` |
| `assets/vendor/ecStat.js` | [ecomfe/echarts-stat](https://github.com/ecomfe/echarts-stat) | 1.2.0 | BSD (per upstream `package.json`) |

Upstream files were obtained from the projects' published `dist/` builds as of 2026-12-18.
No modifications were made to the bundled runtime files.

The MIT license in the root `LICENSE` applies only to this project's own code, docs,
themes, and examples.
