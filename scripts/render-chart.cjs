#!/usr/bin/env node
'use strict';

/*
 * ECharts figure renderer.
 *
 * Built-in ECharts charts: Node SSR -> SVG -> (Chrome/Edge headless) PNG.
 * Extension charts (liquidFill, wordCloud, echarts-gl): browser page -> PNG.
 *
 * Usage:
 *   node render-chart.cjs --option figure.option.cjs --out figure.png --theme paper --scale 3
 *   node render-chart.cjs --help
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawn, spawnSync } = require('child_process');
const http = require('http');

const SKILL_DIR = path.resolve(__dirname, '..');
const VENDOR_DIR = path.join(SKILL_DIR, 'assets', 'vendor');
const THEME_DIR = path.join(SKILL_DIR, 'assets', 'themes');
const WebSocket = require(path.join(VENDOR_DIR, 'ws'));

const THEME_DIMS = {
  paper: { width: 680, height: 420 },
  ppt: { width: 1280, height: 720 },
  report: { width: 1100, height: 620 }
};

const GL_TYPES = new Set([
  'bar3D', 'line3D', 'scatter3D', 'lines3D', 'polygons3D', 'surface', 'map3D',
  'scatterGL', 'graphGL', 'flowGL', 'linesGL'
]);
const EXT_TYPES = new Set(['liquidFill', 'wordCloud', ...GL_TYPES]);

// Online map SDK adapter extensions. The adapters themselves are bundled, but the
// map vendors' JS SDKs (and their tiles/services) still need an API key + network.
const MAP_COMPONENTS = {
  amap: {
    label: '高德地图',
    extension: 'echarts-extension-amap.min.js',
    keyEnv: ['AMAP_KEY', 'AMAP_JSAPI_KEY'],
    readyExpr: 'window.AMap && typeof window.AMap.Map === "function"',
    notReady: '高德地图 JSAPI 未就绪：请检查 AMAP_KEY 是否为有效的 Web 端（JS API）key，并确认可访问 webapi.amap.com。',
    applyUrl: 'https://console.amap.com/dev/key/app'
  },
  bmap: {
    label: '百度地图',
    extension: 'echarts-extension-bmap.min.js',
    keyEnv: ['BAIDU_MAP_AK', 'BAIDU_MAP_KEY', 'BAIDU_AK'],
    readyExpr: 'window.BMap && typeof window.BMap.Map === "function"',
    notReady: '百度地图 JSAPI 未就绪：请检查百度地图开放平台的浏览器端 ak（BAIDU_MAP_AK）及 Referer 白名单。',
    applyUrl: 'https://lbsyun.baidu.com/apiconsole/key'
  },
  gmap: {
    label: '谷歌地图',
    extension: 'echarts-extension-gmap.min.js',
    keyEnv: ['GOOGLE_MAPS_API_KEY', 'GOOGLE_MAP_API_KEY'],
    readyExpr: 'window.google && window.google.maps && typeof window.google.maps.Map === "function"',
    notReady: 'Google Maps JavaScript API 未就绪：请检查 GOOGLE_MAPS_API_KEY、是否启用 Maps JavaScript API、账单及 HTTP Referer 限制。',
    applyUrl: 'https://console.cloud.google.com/google/maps-apis/credentials'
  }
};

const HELP = `
ECharts figure renderer (bundled ECharts 6.1.0)

Usage:
  node render-chart.cjs --option <option file> [options]

Required:
  --option <file>     .json, .cjs, .mjs or .js. Export an ECharts option object,
                      or a descriptor { option, width, height, theme },
                      or a function (ctx) => option|descriptor.

Options:
  --out <file>        Output stem; writes <stem>.svg and <stem>.png.
                      Default: next to the option file, same base name.
  --theme <name>      paper | ppt | report | none | path-to-theme.json
                      Default: descriptor.theme, else paper.
  --width <px>        CSS pixel width. Default: descriptor.width or theme default.
  --height <px>       CSS pixel height. Default: descriptor.height or theme default.
  --scale <n>         PNG pixel-density multiplier (1-4). Default: 2.
  --mode <mode>       auto | ssr | browser. Default auto:
                      extension series (liquidFill / wordCloud / *3D / *GL) or
                      map components (amap / bmap / gmap) -> browser,
                      everything else -> SSR.
  --map-wait <ms>     Extra wait after the page reports ready, for map tiles to paint.
                      Default: descriptor.mapSettleMs or 4000.
  --svg-only          Do not take a PNG screenshot.
  --png-only          Do not write the SVG (SSR mode).
  --transparent       Transparent background for the PNG (and SVG page wrapper).
  --runtime <file>    Override ECharts UMD bundle (default: bundled echarts.min.js).
  --chrome <file>     Override Chrome/Edge executable (or set CHROME_PATH).
  --help              Show this help.

Notes:
  * SSR mode injects animation:false and only covers built-in ECharts series.
  * Browser mode uses the bundled extension builds; GL charts additionally enable
    software WebGL, so they also work in headless environments without a GPU.
  * Map charts (amap / bmap / gmap) use the bundled ECharts adapters, but still load
    the vendor's online JS SDK with your own key. Keys are read from env vars:
      AMAP_KEY (+ optional AMAP_SECURITY_CODE), BAIDU_MAP_AK, GOOGLE_MAPS_API_KEY
    or from descriptor.mapConfig.<provider>.key. They are not bundled and cannot
    be used offline. See README.md for details.
  * Extension and map charts currently produce PNG only; --svg-only with them is an error.
  * --transparent (or option.backgroundColor set to transparent) makes PNG alpha transparent.
`;

function parseArgs(argv) {
  const out = { scale: 2, mode: 'auto', svg: true, png: true };
  const valueOpts = new Set([
    'option', 'out', 'theme', 'width', 'height', 'scale', 'mode', 'runtime', 'chrome', 'map-wait'
  ]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      out.help = true;
    } else if (arg === '--svg-only') {
      out.png = false;
    } else if (arg === '--png-only') {
      out.svg = false;
    } else if (arg === '--transparent') {
      out.transparent = true;
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      if (!valueOpts.has(key)) {
        throw new Error(`Unknown argument: ${arg} (use --help)`);
      }
      const value = argv[++i];
      if (value === undefined) {
        throw new Error(`Missing value for ${arg}`);
      }
      out[key] = value;
    } else {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }
  }
  return out;
}

function toPositiveInt(value, name) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 40 || n > 20000) {
    throw new Error(`${name} must be a number between 40 and 20000`);
  }
  return Math.round(n);
}

function resolveTheme(spec, cwd) {
  if (spec === undefined || spec === null || spec === '' || spec === 'none' || spec === 'default') {
    return {
      name: 'none',
      theme: null,
      palette: null,
      dims: { width: 1000, height: 600 }
    };
  }
  const text = String(spec);
  const looksLikePath = /[\\/]/.test(text) || /\.json$/i.test(text);
  const file = looksLikePath
    ? path.resolve(cwd, text)
    : path.join(THEME_DIR, `${text}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Theme not found: ${spec} (looked at ${file})`);
  }
  const theme = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const base = path.basename(file, '.json');
  return {
    name: base,
    theme,
    palette: Array.isArray(theme.color) ? theme.color : [],
    dims: THEME_DIMS[base] || { width: 1000, height: 600 }
  };
}

function isDescriptor(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v)
    && Object.prototype.hasOwnProperty.call(v, 'option');
}

async function importOptionFile(absPath) {
  if (absPath.toLowerCase().endsWith('.json')) {
    const raw = fs.readFileSync(absPath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  }
  const url = pathToFileURL(absPath).href + `?v=${Date.now()}`;
  const mod = await import(url);
  return mod && mod.default !== undefined ? mod.default : mod;
}

function seriesTypes(option) {
  const s = option && option.series;
  const arr = Array.isArray(s) ? s : (s ? [s] : []);
  return arr.map(item => item && item.type).filter(Boolean);
}

function findChrome(explicit) {
  if (explicit) {
    if (!fs.existsSync(explicit)) throw new Error(`Chrome/Edge not found: ${explicit}`);
    return explicit;
  }
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [];
  if (process.platform === 'win32') {
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env.LOCALAPPDATA || '';
    candidates.push(
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Chromium', 'Application', 'chrome.exe')
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium', '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge', '/snap/bin/chromium'
    );
    for (const name of ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) {
      const probe = spawnSync('which', [name], { encoding: 'utf8' });
      if (probe.status === 0 && probe.stdout.trim()) candidates.push(probe.stdout.trim());
    }
  }
  return candidates.find(p => p && fs.existsSync(p)) || null;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return undefined;
}

function envFirst(names) {
  for (const name of names) {
    const value = process.env[name];
    if (value && String(value).trim()) return String(value).trim();
  }
  return undefined;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function detectMapProviders(option) {
  const found = new Set();
  for (const provider of Object.keys(MAP_COMPONENTS)) {
    if (option && option[provider] !== undefined && option[provider] !== null) found.add(provider);
  }
  const raw = option && option.series;
  const series = Array.isArray(raw) ? raw : (raw ? [raw] : []);
  for (const item of series) {
    if (item && typeof item.coordinateSystem === 'string'
      && Object.prototype.hasOwnProperty.call(MAP_COMPONENTS, item.coordinateSystem)) {
      found.add(item.coordinateSystem);
    }
  }
  return found;
}

function buildMapSdkUrl(provider, cfg) {
  const params = new URL('https://example.invalid');
  if (cfg.params && typeof cfg.params === 'object') {
    for (const [key, value] of Object.entries(cfg.params)) {
      if (value !== undefined && value !== null && value !== '') params.searchParams.set(key, String(value));
    }
  }
  if (provider === 'amap') {
    params.searchParams.set('v', cfg.version || '2.0');
    params.searchParams.set('key', cfg.key);
    if (cfg.plugins && cfg.plugins.length) {
      params.searchParams.set('plugin', Array.isArray(cfg.plugins) ? cfg.plugins.join(',') : String(cfg.plugins));
    }
  } else if (provider === 'bmap') {
    params.searchParams.set('v', cfg.version || '3.0');
    params.searchParams.set('ak', cfg.key);
  } else if (provider === 'gmap') {
    params.searchParams.set('key', cfg.key);
    if (cfg.language) params.searchParams.set('language', cfg.language);
    if (cfg.region) params.searchParams.set('region', cfg.region);
    if (cfg.version) params.searchParams.set('v', cfg.version);
    if (cfg.libraries && cfg.libraries.length) {
      params.searchParams.set('libraries', Array.isArray(cfg.libraries) ? cfg.libraries.join(',') : String(cfg.libraries));
    }
  }
  const base = provider === 'amap'
    ? 'https://webapi.amap.com/maps'
    : (provider === 'bmap'
      ? 'https://api.map.baidu.com/api'
      : 'https://maps.googleapis.com/maps/api/js');
  return base + (params.search ? '?' + params.search.slice(1) : '');
}

function resolveMapSettings(descriptor, providers) {
  const raw = (descriptor && descriptor.mapConfig) || {};
  if (raw && typeof raw !== 'object') {
    throw new Error('descriptor.mapConfig must be an object keyed by amap / bmap / gmap.');
  }
  const sdkUrlEnv = {
    amap: ['AMAP_SDK_URL'],
    bmap: ['BAIDU_MAP_SDK_URL'],
    gmap: ['GOOGLE_MAPS_SDK_URL']
  };
  const result = [];
  const missing = [];
  for (const provider of providers) {
    const info = MAP_COMPONENTS[provider];
    const source = raw[provider] || {};
    if (typeof source !== 'object') throw new Error(`descriptor.mapConfig.${provider} must be an object.`);
    const key = firstNonEmpty(source.key, source.ak, envFirst(info.keyEnv));
    const sdkUrl = firstNonEmpty(source.sdkUrl, envFirst(sdkUrlEnv[provider]));
    if (!key && !sdkUrl) {
      missing.push(`  • ${info.label}（${provider}）：设置环境变量 ${info.keyEnv[0]}=…，` +
        `或在 descriptor.mapConfig.${provider}.key 提供密钥。申请入口：${info.applyUrl}`);
      continue;
    }
    const cfg = { ...source, key };
    if (provider === 'amap') {
      cfg.version = firstNonEmpty(source.version, envFirst(['AMAP_VERSION']), '2.0');
      cfg.plugins = source.plugins || envFirst(['AMAP_PLUGINS']);
      cfg.securityJsCode = firstNonEmpty(source.securityJsCode, source.securityCode, envFirst(['AMAP_SECURITY_CODE']));
    } else if (provider === 'bmap') {
      cfg.version = firstNonEmpty(source.version, envFirst(['BAIDU_MAP_VERSION']), '3.0');
    } else if (provider === 'gmap') {
      cfg.language = firstNonEmpty(source.language, envFirst(['GOOGLE_MAPS_LANGUAGE']));
      cfg.region = firstNonEmpty(source.region, envFirst(['GOOGLE_MAPS_REGION']));
      cfg.version = firstNonEmpty(source.version, envFirst(['GOOGLE_MAPS_VERSION']));
    }
    const url = sdkUrl || buildMapSdkUrl(provider, cfg);
    result.push({
      provider,
      label: info.label,
      extension: info.extension,
      url,
      securityJsCode: cfg.securityJsCode,
      secrets: [key, cfg.securityJsCode].filter(Boolean)
    });
  }
  if (missing.length) {
    throw new Error(
      '地图图表需要在线地图 JS SDK 的密钥：\n' + missing.join('\n') +
      '\n适配器已内置，但地图 SDK/瓦片必须联网并由你自己的账号授权；' +
      '也可用 mapConfig.<provider>.sdkUrl 指向你自建/授权的加载地址。详见 README.md 的“地图”一节。'
    );
  }
  return result;
}

function redactSecrets(text, secrets) {
  let out = String(text === undefined || text === null ? '' : text);
  for (const secret of secrets || []) {
    if (!secret) continue;
    for (const variant of [String(secret), encodeURIComponent(String(secret))]) {
      if (variant.length >= 4) out = out.split(variant).join('***');
    }
  }
  return out;
}

function pngDimensions(buffer) {
  if (buffer.length >= 24 && buffer.toString('ascii', 1, 4) === 'PNG') {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  return null;
}

function takeScreenshot({ htmlPath, pngPath, width, height, scale, chromePath, webgl, transparent }) {
  const chrome = findChrome(chromePath);
  if (!chrome) {
    throw new Error(
      'PNG output needs Chrome or Edge. Set CHROME_PATH to the executable, ' +
      'or rerun with --svg-only to keep the SVG only.'
    );
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echarts-fig-'));
  const userDataDir = path.join(tmp, 'profile');
  const flags = [
    '--headless=new',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-extensions',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    `--force-device-scale-factor=${scale}`,
    `--screenshot=${pngPath}`,
    '--virtual-time-budget=5000',
    '--run-all-compositor-stages-before-draw'
  ];
  if (webgl) {
    flags.push('--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist');
  } else {
    flags.push('--disable-gpu');
  }
  if (transparent) flags.push('--default-background-color=00000000');
  flags.push(pathToFileURL(htmlPath).href);

  let result;
  try {
    result = spawnSync(chrome, flags, {
      timeout: 120000,
      windowsHide: true,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024
    });
  } finally {
    // Chrome may still hold a lock for a moment on Windows; cleanup is best-effort.
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  }
  if (result.error) throw new Error(`Failed to launch Chrome/Edge: ${result.error.message}`);
  if (result.status !== 0) {
    throw new Error(`Chrome/Edge exited with code ${result.status}: ${(result.stderr || '').slice(-1500)}`);
  }
  if (!fs.existsSync(pngPath) || fs.statSync(pngPath).size === 0) {
    throw new Error(
      `Chrome/Edge did not write the screenshot. stderr: ${(result.stderr || '').slice(-1500)}`
    );
  }
  return pngDimensions(fs.readFileSync(pngPath));
}

function httpGetJson(url, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(new Error(`Chrome DevTools endpoint returned invalid JSON: ${body.slice(0, 200)}`));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Chrome DevTools endpoint timed out')));
    req.on('error', reject);
  });
}

/*
 * Map screenshots go through the DevTools protocol. Unlike the one-shot
 * --screenshot CLI, this lets us wait for an online map SDK, read the page's
 * own readiness/error state, wait a little for tiles, and report JS/SDK errors
 * instead of silently screenshotting a blank page.
 */
async function takeMapScreenshot({
  htmlPath, pngPath, width, height, scale, chromePath, webgl, transparent,
  settleMs = 4000, timeoutMs = 75000, secrets = [], mapProviders = []
}) {
  const chrome = findChrome(chromePath);
  if (!chrome) {
    throw new Error('地图 PNG 需要 Chrome 或 Edge。设置 CHROME_PATH 或 --chrome。');
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echarts-map-'));
  const userDataDir = path.join(tmp, 'profile');
  const flags = [
    '--headless=new',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-extensions',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--remote-debugging-port=0',
    '--remote-allow-origins=*',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    `--force-device-scale-factor=${scale}`
  ];
  if (webgl) {
    flags.push('--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist');
  } else {
    flags.push('--disable-gpu');
  }
  if (transparent) flags.push('--default-background-color=00000000');
  flags.push('about:blank');

  let child;
  let ws;
  let spawnError = null;
  let stderr = '';
  let nextId = 1;
  const pending = new Map();
  const consoleLines = [];
  const seenLines = new Set();
  const inFlight = new Set();
  let loaded = false;
  let fatalDialog = null;
  let send = null;

  const pushLine = line => {
    const clean = redactSecrets(String(line || '').replace(/\s+/g, ' ').trim(), secrets).slice(0, 1200);
    if (!clean || seenLines.has(clean)) return;
    seenLines.add(clean);
    consoleLines.push(clean);
    if (consoleLines.length > 30) consoleLines.shift();
  };

  try {
    child = spawn(chrome, flags, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    child.on('error', err => { spawnError = err; });
    child.stderr.on('data', chunk => {
      stderr = (stderr + chunk.toString()).slice(-5000);
    });

    const portFile = path.join(userDataDir, 'DevToolsActivePort');
    const bootDeadline = Date.now() + 20000;
    while (!fs.existsSync(portFile)) {
      if (spawnError) throw spawnError;
      if (child.exitCode !== null) {
        throw new Error(`Chrome/Edge 在启用远程调试前退出（code ${child.exitCode}）。${stderr.slice(-1000)}`);
      }
      if (Date.now() > bootDeadline) throw new Error('Chrome/Edge DevTools 端口等待超时。');
      await sleep(100);
    }
    const port = Number(fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0]);
    if (!Number.isFinite(port) || port <= 0) throw new Error('Chrome/Edge 没有返回有效的 DevTools 端口。');

    const targets = await httpGetJson(`http://127.0.0.1:${port}/json/list`);
    const target = (Array.isArray(targets) ? targets : []).find(t => t && t.type === 'page');
    if (!target || !target.webSocketDebuggerUrl) throw new Error('找不到 Chrome 页面调试目标。');
    const wsUrl = target.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${port}`);

    ws = new WebSocket(wsUrl, { perMessageDeflate: false, maxPayload: 128 * 1024 * 1024 });
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
    send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }), err => {
        if (err && pending.has(id)) {
          pending.delete(id);
          reject(err);
        }
      });
    });
    ws.on('message', raw => {
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch (_) { return; }
      if (msg.id !== undefined) {
        const item = pending.get(msg.id);
        if (!item) return;
        pending.delete(msg.id);
        if (msg.error) item.reject(new Error(`${msg.error.message || 'CDP error'} (${msg.error.code || '?'})`));
        else item.resolve(msg.result);
        return;
      }
      const params = msg.params || {};
      switch (msg.method) {
        case 'Page.loadEventFired':
          loaded = true;
          break;
        case 'Runtime.exceptionThrown': {
          const details = params.exceptionDetails || {};
          const description = details.exception && (details.exception.description || details.exception.value);
          pushLine('JS exception: ' + (description || details.text || 'unknown exception'));
          break;
        }
        case 'Runtime.consoleAPICalled': {
          const text = (params.args || []).map(arg => {
            if (arg.value !== undefined) return typeof arg.value === 'string' ? arg.value : JSON.stringify(arg.value);
            return arg.description || arg.type || '';
          }).join(' ');
          if (['error', 'warning', 'assert'].includes(params.type)) {
            pushLine(`console.${params.type}: ${text}`);
          } else if (params.type === 'log' && /\b(error|invalid|fail|denied|quota|referer|auth|key)\b/i.test(text)) {
            // Some map SDKs (e.g. AMap) report a bad key only through console.log.
            pushLine(`console.log: ${text}`);
          }
          break;
        }
        case 'Log.entryAdded': {
          const entry = params.entry || {};
          if (entry.level === 'error') pushLine(`${entry.source || 'log'}: ${entry.text || ''} ${entry.url || ''}`);
          break;
        }
        case 'Network.requestWillBeSent':
          if (params.requestId) inFlight.add(params.requestId);
          break;
        case 'Network.loadingFinished':
        case 'Network.loadingFailed':
          if (params.requestId) inFlight.delete(params.requestId);
          break;
        case 'Page.javascriptDialogOpening':
          fatalDialog = params.message || params.type || 'javascript dialog';
          pushLine(`JS dialog: ${fatalDialog}`);
          if (send) send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
          break;
        default:
          break;
      }
    });
    ws.on('close', () => {
      for (const item of pending.values()) item.reject(new Error('Chrome DevTools 连接已关闭。'));
      pending.clear();
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    try { await send('Log.enable'); } catch (_) { /* optional */ }
    try { await send('Page.bringToFront'); } catch (_) { /* optional */ }
    await send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: scale, mobile: false,
      screenWidth: width, screenHeight: height
    });
    if (transparent) {
      try {
        await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
      } catch (_) { /* optional */ }
    }

    const nav = await send('Page.navigate', { url: pathToFileURL(htmlPath).href });
    if (nav && nav.errorText) throw new Error(`页面导航失败：${nav.errorText}`);
    const deadline = Date.now() + timeoutMs;
    while (!loaded && Date.now() < deadline) await sleep(120);
    if (!loaded) {
      throw new Error('在线地图 SDK 加载超时（网络被阻断、密钥校验卡住，或 SDK 地址不可达）。');
    }
    if (fatalDialog) throw new Error('地图 SDK 鉴权/运行弹窗：' + fatalDialog);

    const readState = async () => {
      try {
        const res = await send('Runtime.evaluate', {
          expression: 'JSON.stringify(window.__ECHARTS_STATE__ || null)',
          returnByValue: true
        });
        if (!res || res.exceptionDetails || !res.result || typeof res.result.value !== 'string') return null;
        return JSON.parse(res.result.value);
      } catch (_) {
        return null;
      }
    };

    let state = null;
    while (Date.now() < deadline) {
      if (fatalDialog) throw new Error('地图 SDK 鉴权/运行弹窗：' + fatalDialog);
      state = await readState();
      if (state && state.status === 'error') throw new Error(state.error || '地图页面报告了错误。');
      if (state && state.status === 'ok') break;
      await sleep(200);
    }
    if (!state || state.status !== 'ok') {
      throw new Error('地图图层初始化超时。请检查密钥类型/权限、配额以及网络是否可访问地图服务。');
    }

    if (settleMs > 0) await sleep(settleMs);
    if (fatalDialog) throw new Error('地图 SDK 鉴权/运行弹窗：' + fatalDialog);
    const afterWait = await readState();
    if (afterWait && afterWait.status === 'error') throw new Error(afterWait.error || '地图页面报告了错误。');
    // Wait for in-flight requests (usually map tiles) to go quiet. Do not fail if a
    // provider keeps a long-lived request open; the screenshot is still useful.
    const idleDeadline = Math.min(deadline, Date.now() + 12000);
    let idleSince = 0;
    while (Date.now() < idleDeadline) {
      if (inFlight.size === 0) {
        if (!idleSince) idleSince = Date.now();
        else if (Date.now() - idleSince >= 700) break;
      } else {
        idleSince = 0;
      }
      await sleep(150);
    }

    // Some providers report auth/quota failures only as an in-map error panel,
    // not as a thrown error or rejection. Catch those before calling it a success.
    if (mapProviders.includes('gmap')) {
      try {
        const textRes = await send('Runtime.evaluate', {
          expression: 'document.body.innerText || ""', returnByValue: true
        });
        const pageText = String(textRes && textRes.result && textRes.result.value || '');
        const googleFailure = [
          '未能正确加载 Google 地图',
          '未能正確載入 Google 地圖',
          'Google 地图出了点问题',
          'load Google Maps correctly',
          'For development purposes only',
          '仅用于开发目的',
          '僅供開發用途'
        ].find(marker => pageText.includes(marker));
        if (googleFailure) {
          throw new Error(
            `Google Maps 地图没有正常加载（页面提示：${googleFailure}）。` +
            '常见原因是 key 无效、Maps JavaScript API 未启用、未开通账单或 Referer 限制。'
          );
        }
      } catch (err) {
        if (err && /Google Maps 地图没有正常加载/.test(err.message || '')) throw err;
      }
    }

    const shot = await send('Page.captureScreenshot', {
      format: 'png', fromSurface: true, captureBeyondViewport: false
    });
    if (!shot || !shot.data) throw new Error('Chrome 没有返回地图截图数据。');
    fs.writeFileSync(pngPath, Buffer.from(shot.data, 'base64'));
    const dims = pngDimensions(fs.readFileSync(pngPath));
    if (!dims) throw new Error('地图截图不是有效的 PNG。');
    return dims;
  } catch (err) {
    const parts = [redactSecrets(err && err.message ? err.message : err, secrets)];
    if (consoleLines.length) {
      parts.push('浏览器诊断（最近 ' + Math.min(consoleLines.length, 10) + ' 条）：\n  - ' +
        consoleLines.slice(-10).join('\n  - '));
    }
    if (stderr.trim()) parts.push('Chrome stderr：' + redactSecrets(stderr.trim().slice(-1200), secrets));
    throw new Error(parts.join('\n'));
  } finally {
    if (ws) {
      try { ws.terminate(); } catch (_) { /* ignore */ }
    }
    if (child && child.exitCode === null) {
      try { child.kill(); } catch (_) { /* ignore */ }
      await sleep(200);
      if (child.exitCode === null) {
        if (process.platform === 'win32') {
          try { spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch (_) { /* ignore */ }
        } else {
          try { child.kill('SIGKILL'); } catch (_) { /* ignore */ }
        }
      }
    }
    await sleep(100);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  }
}

function registerStatTransforms(echarts) {
  try {
    const stat = require(path.join(VENDOR_DIR, 'ecStat.js'));
    for (const key of ['histogram', 'regression', 'clustering']) {
      if (stat && stat.transform && stat.transform[key]) {
        echarts.registerTransform(stat.transform[key]);
      }
    }
  } catch (err) {
    console.warn(`[warn] could not register echarts-stat transforms: ${err.message}`);
  }
}

function sanitizeSvgFontFamilyQuotes(svg) {
  // ECharts 6.1's SSR output does not escape double quotes inside style="...".
  // A fontFamily like "Times New Roman", serif therefore produces invalid XML.
  // Convert those font-family declarations to CSS single quotes as a safety net.
  return svg.replace(/font-family:([^;]*);/g, (match, families) => {
    if (families.indexOf('"') === -1) return match;
    return 'font-family:' + families.replace(/"/g, "'") + ';';
  });
}

function svgHasUnsafeQuotes(svg) {
  const tagRe = /<[^>]*>/g;
  let tag;
  while ((tag = tagRe.exec(svg))) {
    const withoutQuotedAttrs = tag[0].replace(/\s+[A-Za-z_:][-A-Za-z0-9_.:]*\s*=\s*"[^"]*"/g, ' ');
    if (withoutQuotedAttrs.includes('"')) return true;
  }
  return false;
}

function writeSvgPage(svg, htmlPath, width, height, transparent) {
  const background = transparent ? 'transparent' : '#ffffff';
  const html = [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<style>html,body{margin:0;padding:0;background:${background};overflow:hidden}svg{display:block}</style>`,
    '</head><body>',
    svg,
    '</body></html>'
  ].join('\n');
  fs.writeFileSync(htmlPath, html, 'utf8');
}

function renderSsr({ runtime, option, theme, width, height, svgPath, htmlPath, writeSvgFile, transparent }) {
  const echarts = require(runtime);
  registerStatTransforms(echarts);
  const chart = echarts.init(null, theme || null, {
    renderer: 'svg',
    ssr: true,
    width,
    height
  });
  try {
    chart.setOption(option, { notMerge: true });
    let svg = chart.renderToSVGString();
    if (!svg || !svg.includes('<svg')) throw new Error('ECharts returned an empty SVG');
    svg = sanitizeSvgFontFamilyQuotes(svg);
    if (svgHasUnsafeQuotes(svg)) {
      throw new Error(
        'Generated SVG still contains unescaped quotes in an attribute. ' +
        'Use single-quoted font family names (fontFamily) and avoid double quotes inside style strings.'
      );
    }
    if (writeSvgFile) {
      fs.mkdirSync(path.dirname(svgPath), { recursive: true });
      fs.writeFileSync(svgPath, svg, 'utf8');
    }
    writeSvgPage(svg, htmlPath, width, height, transparent);
    return svg.length;
  } finally {
    chart.dispose();
  }
}

function browserExpr(value, seen) {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'undefined') return 'undefined';
  if (t === 'string' || t === 'boolean') return JSON.stringify(value);
  if (t === 'number') return Number.isFinite(value) ? String(value) : (Number.isNaN(value) ? 'NaN' : (value > 0 ? 'Infinity' : '-Infinity'));
  if (t === 'bigint') return `${value}n`;
  if (t === 'function') return '(' + value.toString() + ')';
  if (value instanceof Date) return `new Date(${value.getTime()})`;
  if (value instanceof RegExp) return value.toString();
  if (t !== 'object') return 'undefined';
  if (seen.has(value)) throw new Error('Cannot serialize a cyclic option for the browser renderer');
  seen.add(value);
  let out;
  if (Array.isArray(value)) {
    out = '[' + value.map(v => browserExpr(v, seen)).join(',') + ']';
  } else {
    const parts = [];
    for (const k of Object.keys(value)) {
      const v = value[k];
      if (typeof v === 'function' || typeof v === 'undefined' || typeof v === 'bigint') {
        parts.push(JSON.stringify(k) + ':' + browserExpr(v, seen));
      } else if (typeof v === 'symbol') {
        continue;
      } else {
        parts.push(JSON.stringify(k) + ':' + browserExpr(v, seen));
      }
    }
    out = '{' + parts.join(',') + '}';
  }
  seen.delete(value);
  return out;
}

function writeBrowserPage({
  htmlPath, option, theme, width, height, types, transformNeeded, runtime, transparent,
  mapSettings = []
}) {
  const echartsUrl = pathToFileURL(runtime).href;
  const scripts = [echartsUrl];
  // Map adapters register themselves against the global echarts instance.
  for (const setting of mapSettings) {
    scripts.push(pathToFileURL(path.join(VENDOR_DIR, setting.extension)).href);
  }
  if (types.has('liquidFill')) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'echarts-liquidfill.min.js')).href);
  if (types.has('wordCloud')) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'echarts-wordcloud.min.js')).href);
  if ([...types].some(t => GL_TYPES.has(t))) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'echarts-gl.min.js')).href);
  if (transformNeeded) scripts.push(pathToFileURL(path.join(VENDOR_DIR, 'ecStat.js')).href);

  let optionExpr = browserExpr(option, new Set());
  optionExpr = optionExpr.replace(/<\/script/gi, '<\\/script');
  const themeExpr = theme ? browserExpr(theme, new Set()) : 'null';

  const bootstrap = [
    'window.__ECHARTS_STATE__ = { status: "pending", error: null };',
    'window.__ECHARTS_FAIL__ = function (message) {',
    '  window.__ECHARTS_STATE__.status = "error";',
    '  window.__ECHARTS_STATE__.error = String(message || "unknown error");',
    '};',
    'window.__ECHARTS_SHOW_ERROR__ = function (message) {',
    '  if (document.getElementById("__echarts_error__")) return;',
    '  var pre = document.createElement("pre");',
    '  pre.id = "__echarts_error__";',
    '  pre.style.cssText = "position:fixed;inset:0;margin:0;padding:16px;background:#fff;color:#b91c1c;font:14px/1.5 monospace;white-space:pre-wrap;z-index:99999";',
    '  pre.textContent = "Chart error: " + message;',
    '  document.body.appendChild(pre);',
    '};',
    'window.addEventListener("error", function (e) {',
    '  if (e && e.message && e.message !== "Script error.") {',
    '    var message = (e.error && e.error.message) || e.message;',
    '    window.__ECHARTS_FAIL__(message);',
    '    if (document.body) window.__ECHARTS_SHOW_ERROR__(message);',
    '  }',
    '}, true);',
    'window.addEventListener("unhandledrejection", function (e) {',
    '  var message = (e.reason && (e.reason.message || e.reason.stack)) || e.reason || "unhandled rejection";',
    '  window.__ECHARTS_FAIL__(message);',
    '  if (document.body) window.__ECHARTS_SHOW_ERROR__(message);',
    '});'
  ];
  const amapSetting = mapSettings.find(s => s.provider === 'amap');
  if (amapSetting && amapSetting.securityJsCode) {
    const security = JSON.stringify(amapSetting.securityJsCode).replace(/</g, '\\u003c');
    bootstrap.push(`window._AMapSecurityConfig = { securityJsCode: ${security} };`);
  }
  if (mapSettings.some(s => s.provider === 'gmap')) {
    bootstrap.push(
      'window.gm_authFailure = function () { window.__ECHARTS_FAIL__(' +
      JSON.stringify('Google Maps 鉴权失败（gm_authFailure）：请检查 GOOGLE_MAPS_API_KEY、Maps JavaScript API 启用状态、账单和 HTTP Referer 限制。') +
      '); };'
    );
  }

  const mapCheckLines = mapSettings.map(setting => {
    const info = MAP_COMPONENTS[setting.provider];
    return `  if (!(${info.readyExpr})) throw new Error(${JSON.stringify(info.notReady)});`;
  }).join('\n');

  const inline = [
    '(function () {',
    'try {',
    `  var __option = ${optionExpr};`,
    '  __option.animation = false;',
    '  var __series = Array.isArray(__option.series) ? __option.series : (__option.series ? [__option.series] : []);',
    '  __series.forEach(function (s) {',
    '    if (!s) return;',
    '    if (s.type === "wordCloud" && s.layoutAnimation === undefined) s.layoutAnimation = false;',
    '    if (s.type === "liquidFill" && s.waveAnimation === undefined) s.waveAnimation = false;',
    '  });',
    '  if (window.ecStat) {',
    '    ["histogram", "regression", "clustering"].forEach(function (k) {',
    '      if (ecStat.transform && ecStat.transform[k]) echarts.registerTransform(ecStat.transform[k]);',
    '    });',
    '  }',
    mapCheckLines,
    '  var __chart = echarts.init(document.getElementById("chart"), ' + themeExpr + ', {',
    '    renderer: "canvas", width: ' + width + ', height: ' + height + '});',
    '  __chart.setOption(__option);',
    '  if (window.__ECHARTS_STATE__.status !== "error") window.__ECHARTS_STATE__.status = "ok";',
    '} catch (err) {',
    '  var __message = String((err && err.message) || err);',
    '  window.__ECHARTS_FAIL__(__message);',
    '  window.__ECHARTS_SHOW_ERROR__(String((err && err.stack) || err));',
    '}',
    '})();'
  ].filter(Boolean).join('\n');

  const scriptTags = scripts.map(src =>
    `<script src="${escapeHtml(src)}"></script>`
  ).join('\n');
  const mapScriptTags = mapSettings.map(setting => {
    const failCall = `window.__ECHARTS_FAIL__(${JSON.stringify('地图 SDK 脚本加载失败：' + setting.provider)})`;
    return `<script src="${escapeHtml(setting.url)}" onerror="${escapeHtml(failCall)}"></script>`;
  }).join('\n');

  const html = [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<style>html,body{margin:0;padding:0;background:${transparent ? 'transparent' : '#ffffff'};overflow:hidden}#chart{width:${width}px;height:${height}px}</style>`,
    '</head><body>',
    '<div id="chart"></div>',
    `<script>\n${bootstrap.join('\n')}\n</script>`,
    mapScriptTags,
    scriptTags,
    `<script>\n${inline}\n</script>`,
    '</body></html>'
  ].filter(Boolean).join('\n');
  fs.writeFileSync(htmlPath, html, 'utf8');
}

function detectTransformNeeded(option) {
  const datasets = option && option.dataset;
  const arr = Array.isArray(datasets) ? datasets : (datasets ? [datasets] : []);
  for (const d of arr) {
    if (!d) continue;
    const tr = d.transform;
    const types = Array.isArray(tr) ? tr : (tr ? [tr] : []);
    for (const t of types) {
      const name = typeof t === 'string' ? t : (t && t.type);
      if (typeof name === 'string' && name.startsWith('ecStat:')) return true;
    }
  }
  return false;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return 0;
  }
  if (!args.option) throw new Error('Missing --option <file>. Use --help for usage.');

  const cwd = process.cwd();
  const optionPath = path.resolve(cwd, args.option);
  if (!fs.existsSync(optionPath)) throw new Error(`Option file not found: ${optionPath}`);

  let loaded = await importOptionFile(optionPath);

  const explicitTheme = args.theme !== undefined;
  let themeSpec = explicitTheme
    ? args.theme
    : (isDescriptor(loaded) && loaded.theme) || 'paper';
  let themeInfo = resolveTheme(themeSpec, cwd);

  let width = args.width !== undefined
    ? toPositiveInt(args.width, '--width')
    : ((isDescriptor(loaded) && loaded.width) || themeInfo.dims.width);
  let height = args.height !== undefined
    ? toPositiveInt(args.height, '--height')
    : ((isDescriptor(loaded) && loaded.height) || themeInfo.dims.height);
  width = toPositiveInt(width, 'width');
  height = toPositiveInt(height, 'height');

  if (typeof loaded === 'function') {
    loaded = await loaded({
      width,
      height,
      theme: themeInfo.name,
      palette: themeInfo.palette,
      scale: Number(args.scale) || 2
    });
  }

  let option;
  if (isDescriptor(loaded)) {
    option = loaded.option;
    if (!explicitTheme && loaded.theme && loaded.theme !== themeInfo.name) {
      const previousDims = themeInfo.dims;
      themeInfo = resolveTheme(loaded.theme, cwd);
      // If the caller did not choose a size, a theme returned by the descriptor
      // (including a function export) must also select that theme's default canvas.
      if (args.width === undefined && loaded.width === undefined && width === previousDims.width) {
        width = themeInfo.dims.width;
      }
      if (args.height === undefined && loaded.height === undefined && height === previousDims.height) {
        height = themeInfo.dims.height;
      }
    }
    if (args.width === undefined && loaded.width !== undefined) width = toPositiveInt(loaded.width, 'width');
    if (args.height === undefined && loaded.height !== undefined) height = toPositiveInt(loaded.height, 'height');
  } else {
    option = loaded;
  }
  if (!option || typeof option !== 'object' || Array.isArray(option)) {
    throw new Error('The option file must export an ECharts option object (or a descriptor with .option).');
  }

  const scale = Number(args.scale);
  if (!Number.isFinite(scale) || scale < 1 || scale > 4) {
    throw new Error('--scale must be a number between 1 and 4');
  }

  // Static output never needs animation; SSR in particular would otherwise freeze at frame 0.
  if (option.animation !== false) {
    option = Object.assign({}, option, { animation: false });
  }
  const background = option.backgroundColor;
  const backgroundIsTransparent = typeof background === 'string' && (
    background === 'transparent' ||
    background === 'none' ||
    /^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/i.test(background)
  );
  const transparent = !!args.transparent || backgroundIsTransparent;
  if (args.transparent) {
    // Theme defaults (paper/ppt/report) set backgroundColor:'#ffffff'. The CLI flag
    // must override that, otherwise ECharts still paints an opaque white SVG/Canvas.
    option = Object.assign({}, option, { backgroundColor: 'transparent' });
  }

  const outArg = args.out || path.join(
    path.dirname(optionPath),
    path.basename(optionPath).replace(/(\.option)?\.(cjs|mjs|js|json)$/i, '') + '.png'
  );
  const outAbs = path.resolve(cwd, outArg);
  const stem = outAbs.replace(/\.(png|svg)$/i, '');
  const svgPath = stem + '.svg';
  const pngPath = stem + '.png';
  fs.mkdirSync(path.dirname(stem), { recursive: true });

  const types = new Set(seriesTypes(option));
  const hasExtensionSeries = [...types].some(t => EXT_TYPES.has(t));
  const mapProviders = detectMapProviders(option);
  const hasMap = mapProviders.size > 0;
  const mode = args.mode && args.mode !== 'auto' ? args.mode : ((hasExtensionSeries || hasMap) ? 'browser' : 'ssr');
  if (!['ssr', 'browser', 'auto'].includes(args.mode || 'auto')) {
    throw new Error('--mode must be auto, ssr or browser');
  }
  if (mode === 'ssr' && (hasExtensionSeries || hasMap)) {
    const needs = [];
    if (hasMap) needs.push(`map component(s) ${[...mapProviders].join(', ')}`);
    if (hasExtensionSeries) needs.push(`extension series ${[...types].filter(t => EXT_TYPES.has(t)).join(', ')}`);
    throw new Error(
      `${needs.join(' and ')} need --mode browser ` +
      '(or omit --mode and let auto choose).'
    );
  }
  if (mode === 'browser' && !args.png) {
    throw new Error(
      'Map and extension charts (amap / bmap / gmap / liquidFill / wordCloud / *3D / *GL) use the browser/canvas pipeline and can only write PNG. ' +
      'Remove --svg-only and use the default output or --png-only; built-in chart types do support --svg-only.'
    );
  }

  let mapSettleMs = 4000;
  if (args['map-wait'] !== undefined) {
    const value = Number(args['map-wait']);
    if (!Number.isFinite(value) || value < 0 || value > 120000) {
      throw new Error('--map-wait must be a number between 0 and 120000 (milliseconds)');
    }
    mapSettleMs = Math.round(value);
  } else if (isDescriptor(loaded) && loaded.mapSettleMs !== undefined) {
    const value = Number(loaded.mapSettleMs);
    if (!Number.isFinite(value) || value < 0 || value > 120000) {
      throw new Error('descriptor.mapSettleMs must be a number between 0 and 120000 (milliseconds)');
    }
    mapSettleMs = Math.round(value);
  }
  const mapSettings = hasMap
    ? resolveMapSettings(isDescriptor(loaded) ? loaded : null, mapProviders)
    : [];

  const runtime = path.resolve(args.runtime || process.env.ECHARTS_RUNTIME || path.join(VENDOR_DIR, 'echarts.min.js'));
  if (!fs.existsSync(runtime)) throw new Error(`ECharts runtime not found: ${runtime}`);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'echarts-fig-'));
  const htmlPath = path.join(tmpDir, 'page.html');
  let svgBytes = 0;
  let dims = null;

  try {
    if (mode === 'browser') {
      const transformNeeded = detectTransformNeeded(option);
      // Map tiles live behind ECharts' canvas. A theme backgroundColor is painted
      // inside that canvas and would cover the map, so drop it for map charts unless
      // the option explicitly sets its own backgroundColor.
      let browserTheme = themeInfo.theme;
      if (hasMap && browserTheme) {
        browserTheme = Object.assign({}, browserTheme, { backgroundColor: 'transparent' });
      }
      writeBrowserPage({
        htmlPath,
        option,
        theme: browserTheme,
        width,
        height,
        types,
        transformNeeded,
        runtime,
        transparent,
        mapSettings
      });
      if (args.png) {
        if (hasMap) {
          console.log(`[map] ${[...mapProviders].map(p => MAP_COMPONENTS[p].label).join(' + ')}（在线 SDK，浏览器渲染）`);
          dims = await takeMapScreenshot({
            htmlPath,
            pngPath,
            width,
            height,
            scale,
            chromePath: args.chrome,
            webgl: true,
            transparent,
            settleMs: mapSettleMs,
            timeoutMs: 75000,
            secrets: mapSettings.flatMap(s => s.secrets),
            mapProviders: [...mapProviders]
          });
        } else {
          dims = takeScreenshot({
            htmlPath,
            pngPath,
            width,
            height,
            scale,
            chromePath: args.chrome,
            webgl: [...types].some(t => GL_TYPES.has(t)),
            transparent
          });
        }
      }
      console.log(`[theme] ${themeInfo.name}  [canvas] ${width}x${height} css px  [scale] ${scale}  [mode] browser`);
      if (args.svg) {
        console.log(hasMap
          ? '[info] Map charts use the browser/canvas pipeline; no SVG was written.'
          : '[info] Extension charts use the browser/canvas pipeline; no SVG was written.');
      }
      if (args.png) {
        const d = dims ? `${dims.width}x${dims.height}px` : `${width * scale}x${height * scale}px`;
        console.log(`[png] ${pngPath} (${d})`);
      }
    } else {
      svgBytes = renderSsr({
        runtime,
        option,
        theme: themeInfo.theme,
        width,
        height,
        svgPath,
        htmlPath,
        writeSvgFile: args.svg,
        transparent
      });
      console.log(`[theme] ${themeInfo.name}  [canvas] ${width}x${height} css px  [scale] ${scale}  [mode] ssr`);
      if (args.svg) console.log(`[svg] ${svgPath} (${svgBytes} bytes)`);
      if (args.png) {
        dims = takeScreenshot({
          htmlPath,
          pngPath,
          width,
          height,
          scale,
          chromePath: args.chrome,
          webgl: false,
          transparent
        });
        const d = dims ? `${dims.width}x${dims.height}px` : `${width * scale}x${height * scale}px`;
        console.log(`[png] ${pngPath} (${d})`);
      }
    }
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  }
  return 0;
}

main().then(code => {
  process.exitCode = code || 0;
}).catch(err => {
  console.error(`[render-chart] ${err && err.stack ? err.stack : err}`);
  process.exitCode = 1;
});
