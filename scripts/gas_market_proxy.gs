/**
 * ═══════════════════════════════════════════════════════════════════
 * Google Apps Script — 台灣加權指數 (^TWII) 即時行情代理 Web App
 * ═══════════════════════════════════════════════════════════════════
 *
 * 部署步驟：
 * 1. 前往 https://script.google.com → 點「新專案」（或在 Google Sheet 點「擴充功能 → Apps Script」）
 * 2. 將本檔案全部內容貼入 Code.gs 並儲存（Ctrl+S）
 * 3. （選用）上方函式選 testFetch → 點「執行」完成第一次授權並確認抓得到資料
 * 4. 右上角「部署」→「新增部署作業」
 *    - 類型：網頁應用程式
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 5. 點「部署」，複製產生的網頁應用程式網址（結尾為 /exec）
 * 6. 將網址填入 Dashboard 右下角 ⚙️ 設定面板，或 GitHub Variables 的 MARKET_API_URL
 *
 * 注意：
 * - 本腳本僅抓取 ^TWII（15m / 30m / 60m / 1d），不寫入任何試算表
 * - 每次前端按下「即時更新」時，使用 UrlFetchApp.fetchAll 平行抓取 4 個週期並即時計算均線與布林通道
 */

const SYMBOL = '^TWII';
const SYMBOL_ENCODED = '%5ETWII';
const NAME = '台灣加權指數';
const TZ = 'Asia/Taipei';

const TIMEFRAME_CONFIGS = [
  {
    key: '15m',
    label: '15分K',
    interval: '15m',
    range: '60d',
    maPeriods: [20, 50, 100],
    bbPeriod: 20,
    bbStd: 2.0,
    maxBars: 260,
    isDaily: false,
  },
  {
    key: '30m',
    label: '30分K',
    interval: '30m',
    range: '60d',
    maPeriods: [10, 20, 60],
    bbPeriod: 20,
    bbStd: 2.0,
    maxBars: 260,
    isDaily: false,
  },
  {
    key: '60m',
    label: '60分K',
    interval: '60m',
    range: '1y',
    maPeriods: [20, 50, 100],
    bbPeriod: 20,
    bbStd: 2.0,
    maxBars: 260,
    isDaily: false,
  },
  {
    key: '1d',
    label: '日K',
    interval: '1d',
    range: '5y',
    maPeriods: [5, 10, 20, 60, 100],
    bbPeriod: 20,
    bbStd: 2.0,
    maxBars: 360,
    isDaily: true,
  },
];

function doGet(e) {
  try {
    const payload = buildMarketPayload();
    return ContentService
      .createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    const errPayload = {
      error: true,
      message: err && err.message ? err.message : String(err),
    };
    return ContentService
      .createTextOutput(JSON.stringify(errPayload))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function buildMarketPayload() {
  const requests = TIMEFRAME_CONFIGS.map(function (cfg) {
    return {
      url: 'https://query1.finance.yahoo.com/v8/finance/chart/' + SYMBOL_ENCODED
        + '?interval=' + cfg.interval + '&range=' + cfg.range,
      method: 'get',
      muteHttpExceptions: true,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TWII-Dashboard/1.0)',
      },
    };
  });

  const responses = UrlFetchApp.fetchAll(requests);
  const nowStr = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');

  const payload = {
    symbol: SYMBOL,
    name: NAME,
    updated_at: nowStr,
    timezone: TZ,
    source: 'gas',
    timeframes: {},
  };

  for (var i = 0; i < TIMEFRAME_CONFIGS.length; i++) {
    var cfg = TIMEFRAME_CONFIGS[i];
    var resp = responses[i];
    var code = resp.getResponseCode();
    if (code !== 200) {
      throw new Error(cfg.label + ' 抓取失敗（HTTP ' + code + '）');
    }
    var raw = JSON.parse(resp.getContentText());
    payload.timeframes[cfg.key] = parseAndComputeTimeframe(raw, cfg);
  }

  return payload;
}

function round2(v) {
  if (v === null || v === undefined || isNaN(v) || !isFinite(v)) return null;
  return Math.round(v * 100) / 100;
}

function parseAndComputeTimeframe(raw, cfg) {
  var result = raw && raw.chart && raw.chart.result && raw.chart.result[0];
  if (!result || !result.timestamp || !result.indicators || !result.indicators.quote) {
    throw new Error(cfg.label + ' Yahoo 回傳格式異常');
  }

  var timestamps = result.timestamp;
  var quote = result.indicators.quote[0];
  var opens = quote.open || [];
  var highs = quote.high || [];
  var lows = quote.low || [];
  var closes = quote.close || [];
  var volumes = quote.volume || [];

  // 清理缺值並依時間去重（同時間保留最後一筆）
  var dedup = {};
  for (var i = 0; i < timestamps.length; i++) {
    var ts = timestamps[i];
    var o = opens[i];
    var h = highs[i];
    var l = lows[i];
    var c = closes[i];
    if (ts == null || o == null || h == null || l == null || c == null) continue;
    if (isNaN(o) || isNaN(h) || isNaN(l) || isNaN(c)) continue;

    if (!cfg.isDaily) {
      // 與 yfinance 一致：排除台股 13:30 收盤集合競價單點假 K 棒（一般盤中為 09:00 ~ 13:29）
      var hhmm = Utilities.formatDate(new Date(ts * 1000), TZ, 'HH:mm');
      if (hhmm >= '13:30' || hhmm < '09:00') continue;
    }

    var key = cfg.isDaily
      ? Utilities.formatDate(new Date(ts * 1000), TZ, 'yyyy-MM-dd')
      : String(ts);

    dedup[key] = {
      ts: ts,
      open: Number(o),
      high: Number(h),
      low: Number(l),
      close: Number(c),
      volume: volumes[i] != null && !isNaN(volumes[i]) ? Math.round(Number(volumes[i])) : 0,
    };
  }

  var rows = Object.keys(dedup).map(function (k) { return dedup[k]; });
  rows.sort(function (a, b) { return a.ts - b.ts; });

  if (rows.length === 0) {
    throw new Error(cfg.label + ' 有效 K 棒為空');
  }

  // 計算各均線（Rolling SMA）與布林通道（ddof=0，與 strategy_tw30minATR 一致）
  var n = rows.length;
  var closeArr = rows.map(function (r) { return r.close; });
  var maMap = {};

  for (var m = 0; m < cfg.maPeriods.length; m++) {
    var p = cfg.maPeriods[m];
    var vals = new Array(n);
    var sum = 0;
    for (var idx = 0; idx < n; idx++) {
      sum += closeArr[idx];
      if (idx >= p) sum -= closeArr[idx - p];
      vals[idx] = idx >= p - 1 ? sum / p : null;
    }
    maMap[p] = vals;
  }

  var bbP = cfg.bbPeriod;
  var bbStd = cfg.bbStd;
  var bbMid = new Array(n);
  var bbUpper = new Array(n);
  var bbLower = new Array(n);

  for (var idx = 0; idx < n; idx++) {
    if (idx < bbP - 1) {
      bbMid[idx] = null;
      bbUpper[idx] = null;
      bbLower[idx] = null;
    } else {
      var mean = 0;
      for (var k = idx - bbP + 1; k <= idx; k++) mean += closeArr[k];
      mean /= bbP;

      var sqDiff = 0;
      for (var k = idx - bbP + 1; k <= idx; k++) {
        var diff = closeArr[k] - mean;
        sqDiff += diff * diff;
      }
      var sd = Math.sqrt(sqDiff / bbP); // ddof = 0
      bbMid[idx] = mean;
      bbUpper[idx] = mean + bbStd * sd;
      bbLower[idx] = mean - bbStd * sd;
    }
  }

  var start = Math.max(0, n - cfg.maxBars);
  var bars = [];
  var hasVolume = false;

  for (var idx = start; idx < n; idx++) {
    var r = rows[idx];
    if (r.volume > 0) hasVolume = true;

    var dt = new Date(r.ts * 1000);
    var timeVal = cfg.isDaily ? Utilities.formatDate(dt, TZ, 'yyyy-MM-dd') : r.ts;
    var labelStr = cfg.isDaily
      ? Utilities.formatDate(dt, TZ, 'yyyy/MM/dd')
      : Utilities.formatDate(dt, TZ, 'yyyy/MM/dd HH:mm');

    var item = {
      time: timeVal,
      label: labelStr,
      open: round2(r.open),
      high: round2(r.high),
      low: round2(r.low),
      close: round2(r.close),
      volume: r.volume,
      bb_upper: round2(bbUpper[idx]),
      bb_mid: round2(bbMid[idx]),
      bb_lower: round2(bbLower[idx]),
    };

    for (var m = 0; m < cfg.maPeriods.length; m++) {
      var p = cfg.maPeriods[m];
      item['ma' + p] = round2(maMap[p][idx]);
    }
    bars.push(item);
  }

  var latestBar = bars[bars.length - 1];
  var prevBar = bars.length >= 2 ? bars[bars.length - 2] : latestBar;
  var change = round2(latestBar.close - prevBar.close);
  var changePct = prevBar.close ? round2((change / prevBar.close) * 100) : 0;

  return {
    label: cfg.label,
    interval: cfg.interval,
    is_daily: cfg.isDaily,
    ma_periods: cfg.maPeriods,
    bb_period: bbP,
    bb_std: bbStd,
    has_volume: hasVolume,
    latest: {
      time: latestBar.label,
      close: latestBar.close,
      change: change,
      change_pct: changePct,
    },
    bars: bars,
  };
}

/**
 * 在 Apps Script 編輯器手動測試用（執行後看下方執行紀錄）
 */
function testFetch() {
  var data = buildMarketPayload();
  Logger.log('updated_at: ' + data.updated_at);
  Object.keys(data.timeframes).forEach(function (k) {
    var tf = data.timeframes[k];
    Logger.log(k + ': ' + tf.bars.length + ' bars, latest=' + JSON.stringify(tf.latest));
  });
}
