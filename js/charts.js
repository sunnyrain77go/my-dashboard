// ═══════════════════════════════════════════════
// charts.js — 大盤 (^TWII) 4 張 K 線圖（2×2：15K / 30K / 60K / 日K，均線＋布林通道合併）
// 使用 TradingView Lightweight Charts v4
// 資料來源：data/market_data.json（由 scripts/fetch_market_data.py 產生）
// ═══════════════════════════════════════════════

window.marketData = null;

const MARKET_API_STORAGE_KEY = 'twii_market_api_url';
const MARKET_CACHE_STORAGE_KEY = 'twii_live_market_cache';
const MOBILE_TAB_STORAGE_KEY = 'twii_mobile_kline_tab';
const MOBILE_MQ = window.matchMedia ? window.matchMedia('(max-width: 820px)') : null;
let activeChartHandles = [];
let isRefreshingMarket = false;
let activeMobileTab = sessionStorage.getItem(MOBILE_TAB_STORAGE_KEY) || '15m';

function isMobileViewport() {
  return MOBILE_MQ ? MOBILE_MQ.matches : window.innerWidth <= 820;
}

function getChartHeight() {
  return isMobileViewport() ? 330 : 290;
}

function getDefaultVisibleBars() {
  return isMobileViewport() ? 48 : 80;
}

function getMarketApiUrl() {
  const localUrl = (localStorage.getItem(MARKET_API_STORAGE_KEY) || '').trim();
  if (localUrl && /^https?:\/\//i.test(localUrl)) return localUrl;

  const cfgUrl = (typeof CONFIG !== 'undefined' && CONFIG.MARKET_API_URL)
    ? String(CONFIG.MARKET_API_URL).trim()
    : '';
  if (cfgUrl && cfgUrl !== '%%MARKET_API_URL%%' && /^https?:\/\//i.test(cfgUrl)) {
    return cfgUrl;
  }
  return '';
}

function cleanupMarketCharts() {
  activeChartHandles.forEach(handle => {
    try { if (handle.ro) handle.ro.disconnect(); } catch (_) {}
    try { if (handle.chart) handle.chart.remove(); } catch (_) {}
  });
  activeChartHandles = [];
}

const KLINE_COLORS = {
  up: '#D64545',         // 台股紅漲
  down: '#2E8B57',       // 台股綠跌
  volUp: 'rgba(214, 69, 69, 0.36)',
  volDown: 'rgba(46, 139, 87, 0.36)',
  ma: {
    5:   '#E07A18',      // 琥珀橘
    10:  '#2563EB',      // 鈷藍
    50:  '#9333EA',      // 亮紫
    60:  '#9333EA',      // 亮紫
    100: '#DB2777',      // 玫紅
  },
  bb: {
    upper: '#64748B',    // 灰藍虛線（上軌）
    mid:   '#4A7C6F',    // 主題森綠實線（中軌 = 20MA）
    lower: '#64748B',    // 灰藍虛線（下軌）
  },
};

const CHART_SPECS = [
  { id: 'chart-15m', tf: '15m', title: '1. 大盤 15分K', sub: 'MA50 / 100 ＋ BB(20, 2σ)' },
  { id: 'chart-30m', tf: '30m', title: '2. 大盤 30分K', sub: 'MA10 / 60 ＋ BB(20, 2σ)' },
  { id: 'chart-60m', tf: '60m', title: '3. 大盤 60分K', sub: 'MA50 / 100 ＋ BB(20, 2σ)' },
  { id: 'chart-1d',  tf: '1d',  title: '4. 大盤 日K',   sub: 'MA5 / 10 / 60 / 100 ＋ BB(20, 2σ)' },
];

const TAIPEI_PARTS_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function getTaipeiParts(unixSec) {
  const parts = {};
  for (const p of TAIPEI_PARTS_FMT.formatToParts(new Date(unixSec * 1000))) {
    parts[p.type] = p.value;
  }
  return parts;
}

function normalizeTimeKey(time) {
  if (typeof time === 'string') return time;
  if (typeof time === 'number') return String(time);
  if (time && typeof time === 'object' && 'year' in time) {
    const mm = String(time.month).padStart(2, '0');
    const dd = String(time.day).padStart(2, '0');
    return `${time.year}-${mm}-${dd}`;
  }
  return '';
}

function formatCrosshairTime(time, isDaily) {
  if (isDaily) {
    return normalizeTimeKey(time).replace(/-/g, '/');
  }
  if (typeof time === 'number') {
    const p = getTaipeiParts(time);
    return `${p.month}/${p.day} ${p.hour}:${p.minute}`;
  }
  return '';
}

function formatTickMark(time, tickMarkType, isDaily) {
  if (isDaily) {
    const key = normalizeTimeKey(time);
    const [y, m, d] = key.split('-');
    if (tickMarkType === 0) return y;
    if (tickMarkType === 1) return `${y}/${Number(m)}`;
    return `${Number(m)}/${Number(d)}`;
  }
  if (typeof time === 'number') {
    const p = getTaipeiParts(time);
    if (tickMarkType === 0) return p.year;
    if (tickMarkType === 1) return `${p.year}/${Number(p.month)}`;
    if (tickMarkType === 2) return `${Number(p.month)}/${Number(p.day)}`;
    return `${p.hour}:${p.minute}`;
  }
  return '';
}

function fmtPrice(val) {
  if (val == null || Number.isNaN(val)) return '—';
  return Number(val).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function fmtVolume(val) {
  if (val == null || val <= 0) return '—';
  if (val >= 1e8) return (val / 1e8).toFixed(2) + '億';
  if (val >= 1e4) return (val / 1e4).toFixed(1) + '萬';
  return Number(val).toLocaleString('en-US');
}

function getPlotMaPeriods(tfData) {
  // 布林中軌本身即為 20MA，均線不再重複繪製 MA20
  return (tfData.ma_periods || []).filter(p => p !== 20);
}

function renderBarLegend(legendEl, bar, tfData) {
  if (!legendEl || !bar) return;

  const isUp = bar.close >= bar.open;
  const dirCls = isUp ? 'k-up' : 'k-down';

  const ohlcHtml = `
    <div class="kline-ohlc">
      <span class="k-time">${bar.label}</span>
      <span>開 <b>${fmtPrice(bar.open)}</b></span>
      <span>高 <b>${fmtPrice(bar.high)}</b></span>
      <span>低 <b>${fmtPrice(bar.low)}</b></span>
      <span>收 <b class="${dirCls}">${fmtPrice(bar.close)}</b></span>
      ${tfData.has_volume ? `<span>量 <b>${fmtVolume(bar.volume)}</b></span>` : ''}
    </div>
  `;

  const maHtml = getPlotMaPeriods(tfData).map(p => {
    const color = KLINE_COLORS.ma[p] || '#6B6858';
    const val = bar[`ma${p}`];
    return `<span class="k-ind"><i style="background:${color}"></i>MA${p} <b>${fmtPrice(val)}</b></span>`;
  }).join('');

  const bbHtml = `
    <span class="k-ind"><i class="dashed" style="border-color:${KLINE_COLORS.bb.upper}"></i>上軌 <b>${fmtPrice(bar.bb_upper)}</b></span>
    <span class="k-ind"><i style="background:${KLINE_COLORS.bb.mid}"></i>中軌(20MA) <b>${fmtPrice(bar.bb_mid)}</b></span>
    <span class="k-ind"><i class="dashed" style="border-color:${KLINE_COLORS.bb.lower}"></i>下軌 <b>${fmtPrice(bar.bb_lower)}</b></span>
  `;

  legendEl.innerHTML = `${ohlcHtml}<div class="kline-ind-row">${maHtml}${bbHtml}</div>`;
}

function mountKlineChart(spec, tfData) {
  const card = document.getElementById(spec.id);
  if (!card) return;

  const bars = tfData.bars || [];
  if (bars.length === 0) {
    card.innerHTML = `<div class="kline-error">${spec.title}：無資料</div>`;
    return;
  }

  const volBadge = tfData.has_volume
    ? '<span class="kline-badge">含成交量</span>'
    : '<span class="kline-badge muted">分K無量能</span>';

  card.innerHTML = `
    <div class="kline-card-head">
      <div class="kline-title-wrap">
        <span class="kline-title">${spec.title}</span>
        <span class="kline-sub">${spec.sub}</span>
        ${volBadge}
      </div>
      <button type="button" class="kline-reset-btn" title="重設縮放範圍">重設</button>
    </div>
    <div class="kline-legend"></div>
    <div class="kline-canvas"></div>
  `;

  const legendEl = card.querySelector('.kline-legend');
  const canvasEl = card.querySelector('.kline-canvas');
  const resetBtn = card.querySelector('.kline-reset-btn');

  const latestBar = bars[bars.length - 1];
  renderBarLegend(legendEl, latestBar, tfData);

  const chart = LightweightCharts.createChart(canvasEl, {
    width: canvasEl.clientWidth || (isMobileViewport() ? 340 : 520),
    height: getChartHeight(),
    layout: {
      background: { type: 'solid', color: 'transparent' },
      textColor: '#6B6858',
      fontFamily: "'Noto Sans TC', sans-serif",
      fontSize: 11,
    },
    grid: {
      vertLines: { color: 'rgba(42, 40, 32, 0.06)' },
      horzLines: { color: 'rgba(42, 40, 32, 0.06)' },
    },
    crosshair: {
      mode: LightweightCharts.CrosshairMode.Normal,
      vertLine: {
        color: 'rgba(74, 124, 111, 0.45)',
        style: LightweightCharts.LineStyle.Dashed,
        width: 1,
        labelBackgroundColor: '#4A7C6F',
      },
      horzLine: {
        color: 'rgba(74, 124, 111, 0.45)',
        style: LightweightCharts.LineStyle.Dashed,
        width: 1,
        labelBackgroundColor: '#4A7C6F',
      },
    },
    rightPriceScale: {
      borderColor: 'rgba(42, 40, 32, 0.12)',
      scaleMargins: tfData.has_volume
        ? { top: 0.09, bottom: 0.25 }
        : { top: 0.09, bottom: 0.08 },
    },
    timeScale: {
      borderColor: 'rgba(42, 40, 32, 0.12)',
      timeVisible: !tfData.is_daily,
      secondsVisible: false,
      rightOffset: 3,
      barSpacing: 7,
      minBarSpacing: 2,
      tickMarkFormatter: (time, tickMarkType) =>
        formatTickMark(time, tickMarkType, tfData.is_daily),
    },
    localization: {
      locale: 'zh-TW',
      timeFormatter: (time) => formatCrosshairTime(time, tfData.is_daily),
    },
    handleScroll: {
      mouseWheel: true,
      pressedMouseMove: true,
      horzTouchDrag: true,
      vertTouchDrag: false,
    },
    handleScale: {
      axisPressedMouseMove: true,
      mouseWheel: true,
      pinch: true,
    },
  });

  // 1. K 線本體（台股紅漲綠跌）
  const candleSeries = chart.addCandlestickSeries({
    upColor: KLINE_COLORS.up,
    downColor: KLINE_COLORS.down,
    borderUpColor: KLINE_COLORS.up,
    borderDownColor: KLINE_COLORS.down,
    wickUpColor: KLINE_COLORS.up,
    wickDownColor: KLINE_COLORS.down,
    priceLineVisible: true,
    lastValueVisible: true,
  });

  candleSeries.setData(
    bars.map(b => ({
      time: b.time,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    }))
  );

  // 2. 下方成交量柱狀圖（有成交量時顯示）
  if (tfData.has_volume) {
    const volSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.79, bottom: 0 },
    });
    volSeries.setData(
      bars.map(b => ({
        time: b.time,
        value: b.volume || 0,
        color: b.close >= b.open ? KLINE_COLORS.volUp : KLINE_COLORS.volDown,
      }))
    );
  }

  // 3. 布林通道（上/下軌虛線、中軌即 20MA 實線）
  const bbLines = [
    { key: 'bb_upper', color: KLINE_COLORS.bb.upper, width: 1.2, style: LightweightCharts.LineStyle.Dashed },
    { key: 'bb_mid',   color: KLINE_COLORS.bb.mid,   width: 1.7, style: LightweightCharts.LineStyle.Solid },
    { key: 'bb_lower', color: KLINE_COLORS.bb.lower, width: 1.2, style: LightweightCharts.LineStyle.Dashed },
  ];
  bbLines.forEach(cfg => {
    const series = chart.addLineSeries({
      color: cfg.color,
      lineWidth: cfg.width,
      lineStyle: cfg.style,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerRadius: 3,
    });
    const data = bars
      .filter(b => b[cfg.key] != null)
      .map(b => ({ time: b.time, value: b[cfg.key] }));
    series.setData(data);
  });

  // 4. 疊加均線（排除 MA20，避免與布林中軌重疊）
  getPlotMaPeriods(tfData).forEach(p => {
    const series = chart.addLineSeries({
      color: KLINE_COLORS.ma[p] || '#6B6858',
      lineWidth: 1.5,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerRadius: 3,
    });
    const data = bars
      .filter(b => b[`ma${p}`] != null)
      .map(b => ({ time: b.time, value: b[`ma${p}`] }));
    series.setData(data);
  });

  // 桌機 2×2 預設 80 根；手機單欄預設 48 根讓 K 棒更清晰
  const setDefaultRange = () => {
    const visibleCount = getDefaultVisibleBars();
    const from = Math.max(0, bars.length - visibleCount);
    chart.timeScale().setVisibleLogicalRange({ from, to: bars.length + 2 });
  };
  setDefaultRange();

  resetBtn.addEventListener('click', setDefaultRange);

  // 十字游標查價
  const barByTime = new Map();
  bars.forEach(b => barByTime.set(normalizeTimeKey(b.time), b));

  chart.subscribeCrosshairMove(param => {
    if (!param || !param.time) {
      renderBarLegend(legendEl, latestBar, tfData);
      return;
    }
    const matched = barByTime.get(normalizeTimeKey(param.time));
    renderBarLegend(legendEl, matched || latestBar, tfData);
  });

  // 自動響應寬度變化
  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 0) chart.applyOptions({ width: w, height: getChartHeight() });
      }
    });
    ro.observe(canvasEl);
  }

  activeChartHandles.push({
    tf: spec.tf,
    card,
    canvasEl,
    chart,
    ro,
    setDefaultRange,
  });
}

function applyMobileTabVisibility(resetRevealed = false) {
  const tabs = document.querySelectorAll('#kline-tabs .kline-tab');
  tabs.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tf === activeMobileTab);
  });

  const mobile = isMobileViewport();
  activeChartHandles.forEach(h => {
    const shouldHide = mobile && activeMobileTab !== 'all' && h.tf !== activeMobileTab;
    const wasHidden = h.card.classList.contains('mobile-hidden');
    h.card.classList.toggle('mobile-hidden', shouldHide);

    if (!shouldHide) {
      const w = Math.floor(h.canvasEl.clientWidth);
      if (w > 0) {
        h.chart.applyOptions({ width: w, height: getChartHeight() });
      }
      if (resetRevealed && wasHidden) {
        h.setDefaultRange();
      }
    }
  });
}

function selectKlineTab(tf) {
  activeMobileTab = tf;
  try { sessionStorage.setItem(MOBILE_TAB_STORAGE_KEY, tf); } catch (_) {}
  applyMobileTabVisibility(true);
}

if (MOBILE_MQ && typeof MOBILE_MQ.addEventListener === 'function') {
  MOBILE_MQ.addEventListener('change', () => applyMobileTabVisibility(true));
}

function renderMarketHeader(data) {
  const quoteEl = document.getElementById('market-quote');
  const updatedEl = document.getElementById('market-updated');
  const daily = data.timeframes?.['1d']?.latest;
  const intraday = data.timeframes?.['30m']?.latest;

  if (quoteEl && daily) {
    const chg = daily.change;
    const sign = chg > 0 ? '+' : '';
    const cls = chg > 0 ? 'k-up' : chg < 0 ? 'k-down' : '';
    quoteEl.innerHTML = `
      <span class="mkt-symbol">${data.name} (${data.symbol})</span>
      <span class="mkt-price ${cls}">${fmtPrice(daily.close)}</span>
      <span class="mkt-chg ${cls}">${sign}${fmtPrice(chg)} (${sign}${daily.change_pct}%)</span>
      ${intraday ? `<span class="mkt-intra">30K最新 ${fmtPrice(intraday.close)}</span>` : ''}
    `;
  }
  if (updatedEl) {
    const srcTag = data.source === 'gas' ? '・即時' : '';
    updatedEl.textContent = `資料更新：${data.updated_at}（台北時間${srcTag}）`;
  }
}

function setMarketStatus(msg, isError = false) {
  const el = document.getElementById('market-status');
  if (!el) return;
  if (!msg) {
    el.style.display = 'none';
    el.textContent = '';
    el.className = 'market-status';
    return;
  }
  el.style.display = 'block';
  el.className = 'market-status' + (isError ? ' error' : '');
  el.textContent = msg;
}

function renderAllMarketCharts(data) {
  const grid = document.getElementById('kline-grid');
  if (!grid) return;

  cleanupMarketCharts();
  window.marketData = data;
  renderMarketHeader(data);

  grid.innerHTML = CHART_SPECS.map(
    spec => `<div class="kline-card" id="${spec.id}"></div>`
  ).join('');

  CHART_SPECS.forEach(spec => {
    const tfData = data.timeframes?.[spec.tf];
    if (tfData) {
      mountKlineChart(spec, tfData);
    }
  });

  applyMobileTabVisibility(false);
}

function readCachedLiveMarket() {
  try {
    const raw = localStorage.getItem(MARKET_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.timeframes && parsed.updated_at) return parsed;
  } catch (_) {}
  return null;
}

function saveCachedLiveMarket(data) {
  try {
    localStorage.setItem(MARKET_CACHE_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
}

async function fetchStaticMarketData() {
  const res = await fetch(`data/market_data.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchLiveMarketData(apiUrl) {
  const sep = apiUrl.includes('?') ? '&' : '?';
  // 純 GET、不附加自訂 Header，避免觸發 CORS preflight 讓 Google Apps Script 302 順利回傳
  const res = await fetch(`${apiUrl}${sep}t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.message || '即時 API 回傳錯誤');
  if (!data.timeframes) throw new Error('即時 API 回傳格式不正確');
  return data;
}

async function refreshMarketData() {
  if (isRefreshingMarket) return;
  const btn = document.getElementById('market-refresh-btn');
  isRefreshingMarket = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ 更新中…';
  }
  setMarketStatus('');

  try {
    const apiUrl = getMarketApiUrl();
    if (apiUrl) {
      const liveData = await fetchLiveMarketData(apiUrl);
      saveCachedLiveMarket(liveData);
      renderAllMarketCharts(liveData);
      setMarketStatus(`✓ 已透過即時 API 更新（${liveData.updated_at}）`);
    } else {
      const staticData = await fetchStaticMarketData();
      renderAllMarketCharts(staticData);
      setMarketStatus('已重新讀取靜態資料。如需盤中即時抓最新股價，請點右下角 ⚙️ 填入 Google Apps Script 網址。');
    }
  } catch (err) {
    console.error('Failed to refresh market data:', err);
    setMarketStatus(`⚠️ 即時更新失敗：${err.message || err}（目前仍顯示既有資料）`, true);
  } finally {
    isRefreshingMarket = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔄 即時更新';
    }
  }
}

async function loadMarketCharts() {
  const grid = document.getElementById('kline-grid');
  if (!grid) return;

  if (typeof LightweightCharts === 'undefined') {
    grid.innerHTML = '<div class="kline-error">⚠️ 圖表套件 Lightweight Charts 載入失敗，請檢查網路連線。</div>';
    return;
  }

  try {
    const staticData = await fetchStaticMarketData();
    const cachedLive = readCachedLiveMarket();
    const useCached = cachedLive && cachedLive.updated_at > staticData.updated_at;
    renderAllMarketCharts(useCached ? cachedLive : staticData);
  } catch (err) {
    const cachedLive = readCachedLiveMarket();
    if (cachedLive) {
      renderAllMarketCharts(cachedLive);
      return;
    }
    console.error('Failed to load market_data.json:', err);
    grid.innerHTML = `
      <div class="kline-error">
        ⚠️ 無法讀取股市資料（<code>data/market_data.json</code>）。<br>
        請先執行 <code>python scripts/fetch_market_data.py</code> 產生行情資料，或於右下角 ⚙️ 設定即時 API 網址後按「即時更新」。
      </div>
    `;
  }
}

loadMarketCharts();
