# Third-party notices

This repository bundles the following third-party runtime files under `assets/vendor/`
so that the skill works offline. They are not covered by the repository's MIT license.
Their upstream projects, versions, and licenses:

| Bundled file | Upstream | Version | License |
|---|---|---|---|
| `assets/vendor/echarts.min.js` | [apache/echarts](https://github.com/apache/echarts) | 6.1.0 (`master` @ `51b1f214`, 2026-12-16) | Apache-2.0 — full text in `assets/vendor/licenses/Apache-ECharts-LICENSE.txt`, notice in `assets/vendor/licenses/Apache-ECharts-NOTICE.txt` |
| `assets/vendor/echarts-liquidfill.min.js` | [ecomfe/echarts-liquidfill](https://github.com/ecomfe/echarts-liquidfill) | 3.1.0 | BSD-3-Clause — text in `assets/vendor/licenses/liquidfill-LICENSE.txt` |
| `assets/vendor/echarts-wordcloud.min.js` | [ecomfe/echarts-wordcloud](https://github.com/ecomfe/echarts-wordcloud) | 2.1.0 | ISC (per upstream `package.json`) — text in `assets/vendor/licenses/echarts-wordcloud-LICENSE.txt`; bundles [wordcloud2.js](https://github.com/timdream/wordcloud2.js) © 2011– Timothy Guan-tin Chien and contributors, MIT — text in `assets/vendor/licenses/wordcloud2-LICENSE.txt` and `assets/vendor/echarts-wordcloud.min.js.LICENSE.txt` |
| `assets/vendor/echarts-gl.min.js` | [ecomfe/echarts-gl](https://github.com/ecomfe/echarts-gl) | 2.1.0 | BSD-3-Clause — text in `assets/vendor/licenses/echarts-gl-LICENSE.txt` |
| `assets/vendor/ecStat.js` | [ecomfe/echarts-stat](https://github.com/ecomfe/echarts-stat) | 1.2.0 | BSD (upstream `package.json`; BSD-2-Clause text) — text in `assets/vendor/licenses/echarts-stat-LICENSE.txt` |

Upstream files were obtained from the projects' published `dist/` builds as of 2026-12-18.
No modifications were made to the bundled runtime files.

`echarts-wordcloud` and `echarts-stat` do not ship a standalone LICENSE file upstream;
their package manifests only contain the license identifiers. The corresponding
copyright/notice texts under `assets/vendor/licenses/` include a note explaining this
and provide the standard SPDX license text for those identifiers.

The MIT license in the root `LICENSE` applies only to this project's own code, docs,
themes, and examples.
