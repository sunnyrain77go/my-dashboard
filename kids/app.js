/* ==========================================================================
   寶可夢上學小助手 - iPad 兒童天氣穿衣與每日待辦資訊板
   純前端架構，支援本機 WiFi 伺服器或任何靜態網頁空間
   ========================================================================== */

const STORAGE_KEYS = {
  CITY: 'pokeDash_city',
  TASKS: 'pokeDash_tasks_v1',
  CHECKS: 'pokeDash_checks_v1',
  THRESHOLDS: 'pokeDash_thresholds_v1',
  POKEDEX: 'pokeDash_pokedex_v1',
  SOUND: 'pokeDash_sound_v1',
  WEATHER_CACHE: 'pokeDash_weatherCache_v1',
  SYNC_CONFIG: 'pokeDash_syncConfig_v1',
};

const TAIWAN_CITIES = [
  { id: 'taipei', name: '台北市', lat: 25.0330, lon: 121.5654 },
  { id: 'newtaipei', name: '新北市', lat: 25.0120, lon: 121.4657 },
  { id: 'keelung', name: '基隆市', lat: 25.1276, lon: 121.7392 },
  { id: 'taoyuan', name: '桃園市', lat: 24.9936, lon: 121.3010 },
  { id: 'hsinchu', name: '新竹市', lat: 24.8138, lon: 120.9675 },
  { id: 'miaoli', name: '苗栗縣', lat: 24.5602, lon: 120.8214 },
  { id: 'taichung', name: '台中市', lat: 24.1477, lon: 120.6736 },
  { id: 'changhua', name: '彰化縣', lat: 24.0518, lon: 120.5161 },
  { id: 'nantou', name: '南投縣', lat: 23.9610, lon: 120.9719 },
  { id: 'yunlin', name: '雲林縣', lat: 23.7092, lon: 120.4313 },
  { id: 'chiayi', name: '嘉義市', lat: 23.4801, lon: 120.4491 },
  { id: 'tainan', name: '台南市', lat: 22.9999, lon: 120.2269 },
  { id: 'kaohsiung', name: '高雄市', lat: 22.6273, lon: 120.3014 },
  { id: 'pingtung', name: '屏東縣', lat: 22.5519, lon: 120.5488 },
  { id: 'yilan', name: '宜蘭縣', lat: 24.7021, lon: 121.7378 },
  { id: 'hualien', name: '花蓮縣', lat: 23.9872, lon: 121.6016 },
  { id: 'taitung', name: '台東縣', lat: 22.7583, lon: 121.1444 },
  { id: 'penghu', name: '澎湖縣', lat: 23.5711, lon: 119.5793 },
];

const DEFAULT_TASKS = [
  { id: 't1', emoji: '🍱', text: '拿便當盒和水壺' },
  { id: 't2', emoji: '✍️', text: '聯絡簿給爸爸媽媽簽名' },
  { id: 't3', emoji: '😷', text: '準備乾淨口罩放書包' },
  { id: 't4', emoji: '✏️', text: '削好鉛筆放進鉛筆盒' },
  { id: 't5', emoji: '🎒', text: '整理課本和功課進書包' },
  { id: 't6', emoji: '☂️', text: '確認明天衣服和雨傘', isWeatherLinked: true },
];

const DEFAULT_THRESHOLDS = {
  hotTemp: 25,   // >= 25°C 短袖
  coldTemp: 19,  // < 19°C 厚長袖＋外套；19~24°C 薄長袖
  rainProb: 40,  // >= 40% 帶雨傘
};

const POKEMON_ROSTER = [
  { id: 25, name: '皮卡丘', cheer: '皮卡皮卡！準備好元氣滿滿去上學了嗎？' },
  { id: 143, name: '卡比獸', cheer: '吃飽睡飽才有力氣，便當盒和水壺記得帶喔！' },
  { id: 4, name: '小火龍', cheer: '天氣涼涼的時候，讓我暖呼呼地陪你出門吧！' },
  { id: 7, name: '傑尼龜', cheer: '傑尼傑尼！下雨天帶上雨傘就什麼都不怕！' },
  { id: 1, name: '妙蛙種子', cheer: '好天氣最適合去學校操場奔跑玩耍囉！' },
  { id: 133, name: '伊布', cheer: '你每天都這麼認真整理書包，真是超棒的訓練家！' },
  { id: 94, name: '耿鬼', cheer: '嘿嘿～鉛筆削尖尖、聯絡簿簽好名，老師一定稱讚你！' },
  { id: 393, name: '波加曼', cheer: '乾淨的口罩跟水壺都檢查好了嗎？出發！' },
  { id: 149, name: '快龍', cheer: '快龍為你加油！今天也會是很精彩的一天！' },
  { id: 448, name: '路卡利歐', cheer: '我感受到滿滿的正義波導，任務全部完成囉！' },
  { id: 658, name: '甲賀忍蛙', cheer: '像忍者一樣迅速整理好書包，帥氣滿分！' },
  { id: 6, name: '噴火龍', cheer: '超強訓練家就是你！帶著勇氣迎接明天吧！' },
];

const OUTFIT_META = {
  'short-sunny': {
    img: './assets/outfits/short-sunny.jpg',
    tierClass: 'tier-hot',
    outfitEmoji: '👕',
    outfitLabel: '穿短袖＋短褲',
    outfitSub: '天氣熱呼呼，穿短袖最涼快！',
    needUmbrella: false,
    umbrellaEmoji: '☀️',
    umbrellaLabel: '不用帶雨傘',
    umbrellaSub: '好天氣，放心去上學！',
    buddyId: 25,
    buddyMsg: '皮卡皮卡！太陽公公出來了，穿短袖記得多喝水喔！',
  },
  'short-rain': {
    img: './assets/outfits/short-rain.jpg',
    tierClass: 'tier-hot',
    outfitEmoji: '👕',
    outfitLabel: '穿短袖＋短褲',
    outfitSub: '悶熱容易下雨，穿短袖不怕濕黏！',
    needUmbrella: true,
    umbrellaEmoji: '☂️',
    umbrellaLabel: '要帶雨傘！',
    umbrellaSub: '可能會下雨，記得帶雨傘喔！',
    buddyId: 7,
    buddyMsg: '傑尼傑尼！天氣暖暖但會下雨，別忘了帶寶可夢雨傘！',
  },
  'light-sunny': {
    img: './assets/outfits/light-sunny.jpg',
    tierClass: 'tier-mild',
    outfitEmoji: '🧥',
    outfitLabel: '穿薄長袖／薄外套',
    outfitSub: '微涼舒適，洋蔥式穿法剛剛好！',
    needUmbrella: false,
    umbrellaEmoji: '🌤️',
    umbrellaLabel: '不用帶雨傘',
    umbrellaSub: '降雨機率低，天氣很舒服！',
    buddyId: 1,
    buddyMsg: '涼涼的天氣超舒服！穿薄長袖加小外套最厲害！',
  },
  'light-rain': {
    img: './assets/outfits/light-rain.jpg',
    tierClass: 'tier-mild',
    outfitEmoji: '🧥',
    outfitLabel: '穿薄長袖＋防風外套',
    outfitSub: '下雨有點涼，穿薄長袖才不著涼！',
    needUmbrella: true,
    umbrellaEmoji: '☔',
    umbrellaLabel: '要帶雨傘！',
    umbrellaSub: '出門記得帶雨傘，小心路滑喔！',
    buddyId: 393,
    buddyMsg: '波加曼提醒你：下雨天微涼，穿薄長袖再撐傘最安全！',
  },
  'thick-sunny': {
    img: './assets/outfits/thick-sunny.jpg',
    tierClass: 'tier-cold',
    outfitEmoji: '🧣',
    outfitLabel: '穿厚長袖＋保暖外套',
    outfitSub: '天氣冷颼颼，穿暖暖才不會感冒！',
    needUmbrella: false,
    umbrellaEmoji: '❄️',
    umbrellaLabel: '不用帶雨傘',
    umbrellaSub: '冷冷的乾爽天氣，注意保暖！',
    buddyId: 4,
    buddyMsg: '小火龍替你暖暖手！外面好冷，厚外套一定要穿好喔！',
  },
  'thick-rain': {
    img: './assets/outfits/thick-rain.jpg',
    tierClass: 'tier-cold',
    outfitEmoji: '🧣',
    outfitLabel: '穿厚長袖＋厚外套',
    outfitSub: '又濕又冷！穿厚外套保暖再出門！',
    needUmbrella: true,
    umbrellaEmoji: '☔',
    umbrellaLabel: '一定要帶雨傘！',
    umbrellaSub: '又濕又冷，記得帶傘跟穿保暖喔！',
    buddyId: 143,
    buddyMsg: '卡比獸提醒：濕濕冷冷的天氣，厚外套跟雨傘缺一不可！',
  },
};

// 全域狀態
const state = {
  cityId: loadStorage(STORAGE_KEYS.CITY, 'taipei'),
  selectedDay: 'tomorrow', // 預設顯示明天預報
  previewMode: false,
  previewOutfitKey: null,
  weatherData: null,
  tasks: loadStorage(STORAGE_KEYS.TASKS, DEFAULT_TASKS),
  thresholds: loadStorage(STORAGE_KEYS.THRESHOLDS, DEFAULT_THRESHOLDS),
  checksState: loadChecksForToday(),
  pokedex: loadStorage(STORAGE_KEYS.POKEDEX, { caught: {}, dates: [] }),
  soundEnabled: loadStorage(STORAGE_KEYS.SOUND, true),
  syncConfig: loadStorage(STORAGE_KEYS.SYNC_CONFIG, { url: '', token: '', lastSyncAt: null }),
  syncTimer: null,
  audioCtx: null,
  lastOutfitKey: null,
  currentTomorrowNeedsRain: false,
};

/* ================= 工具函式 ================= */

function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw);
  } catch {
    return structuredClone(fallback);
  }
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略隱私模式儲存限制
  }
}

function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadChecksForToday() {
  const todayKey = getTodayDateKey();
  const saved = loadStorage(STORAGE_KEYS.CHECKS, { date: todayKey, doneIds: [], rewardedToday: false });
  if (saved.date !== todayKey) {
    const fresh = { date: todayKey, doneIds: [], rewardedToday: false };
    saveStorage(STORAGE_KEYS.CHECKS, fresh);
    return fresh;
  }
  return saved;
}

function getPokemonArtworkUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

function getFallbackPokeballSvg() {
  return './assets/app-icon.svg';
}

function weatherCodeToInfo(code) {
  if (code === 0) return { emoji: '☀️', label: '大晴天' };
  if (code === 1) return { emoji: '🌤️', label: '晴時多雲' };
  if (code === 2) return { emoji: '⛅', label: '多雲' };
  if (code === 3) return { emoji: '☁️', label: '陰天' };
  if (code === 45 || code === 48) return { emoji: '🌫️', label: '有霧' };
  if (code >= 51 && code <= 57) return { emoji: '🌦️', label: '毛毛雨' };
  if (code >= 61 && code <= 65) return { emoji: '🌧️', label: '下雨' };
  if (code >= 66 && code <= 67) return { emoji: '🌨️', label: '凍雨' };
  if (code >= 80 && code <= 82) return { emoji: '🌦️', label: '陣雨' };
  if (code >= 95) return { emoji: '⛈️', label: '雷陣雨' };
  return { emoji: '⛅', label: '多雲' };
}

/* ================= 可愛 Web Audio 音效 ================= */

function ensureAudioContext() {
  if (!state.soundEnabled) return null;
  if (!state.audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) state.audioCtx = new Ctx();
  }
  if (state.audioCtx && state.audioCtx.state === 'suspended') {
    state.audioCtx.resume().catch(() => {});
  }
  return state.audioCtx;
}

function playTone(freq, duration, startDelay = 0, type = 'triangle', volume = 0.14) {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + startDelay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playCheckSound(isDone) {
  if (isDone) {
    playTone(587.33, 0.12, 0, 'triangle', 0.14); // D5
    playTone(880.0, 0.18, 0.08, 'triangle', 0.16); // A5
  } else {
    playTone(392.0, 0.1, 0, 'sine', 0.08);
  }
}

function playCaptureFanfare() {
  const notes = [
    [523.25, 0.12, 0.00], // C5
    [659.25, 0.12, 0.11], // E5
    [783.99, 0.12, 0.22], // G5
    [1046.5, 0.34, 0.34], // C6
  ];
  notes.forEach(([f, d, delay]) => playTone(f, d, delay, 'triangle', 0.17));
}

/* ================= 時鐘與跨日自動重置 ================= */

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');

  document.getElementById('clockMain').textContent = `${hh}:${mm}`;
  document.getElementById('clockSec').textContent = ss;

  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const dateStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${weekdays[now.getDay()]}`;
  document.getElementById('dateDisplay').textContent = dateStr;

  // 夜間橫幅色彩微調
  const banner = document.getElementById('heroBanner');
  if (now.getHours() >= 19 || now.getHours() < 5) {
    banner.classList.add('theme-night');
  } else {
    banner.classList.remove('theme-night');
  }

  // 檢查是否跨日，跨日自動重置今日清單勾選狀態
  const todayKey = getTodayDateKey();
  if (state.checksState.date !== todayKey) {
    state.checksState = { date: todayKey, doneIds: [], rewardedToday: false };
    saveStorage(STORAGE_KEYS.CHECKS, state.checksState);
    renderChecklist();
    fetchWeather();
  }
}

/* ================= 天氣抓取與穿衣演算法 ================= */

function getSelectedCity() {
  return TAIWAN_CITIES.find((c) => c.id === state.cityId) || TAIWAN_CITIES[0];
}

function buildFallbackWeather(cityName) {
  // 若完全離線且無快取，提供合理的台北預設天氣，讓畫面仍完整可互動
  return {
    isFallback: true,
    cityName,
    fetchedAt: Date.now(),
    current: { temp: 21, weatherCode: 2 },
    days: {
      today: {
        minTemp: 18,
        maxTemp: 23,
        maxRainProb: 30,
        schoolAvgTemp: 21,
        weatherCode: 2,
        periods: {
          morning: { temp: 19, rain: 20, code: 2 },
          noon: { temp: 23, rain: 30, code: 1 },
          evening: { temp: 20, rain: 25, code: 2 },
        },
      },
      tomorrow: {
        minTemp: 17,
        maxTemp: 22,
        maxRainProb: 60,
        schoolAvgTemp: 20,
        weatherCode: 61,
        periods: {
          morning: { temp: 18, rain: 50, code: 80 },
          noon: { temp: 22, rain: 60, code: 61 },
          evening: { temp: 19, rain: 40, code: 3 },
        },
      },
    },
  };
}

function parseOpenMeteoResponse(data, cityName) {
  const hourlyTimes = data.hourly?.time || [];
  const hourlyTemps = data.hourly?.temperature_2m || [];
  const hourlyRains = data.hourly?.precipitation_probability || [];
  const hourlyCodes = data.hourly?.weather_code || [];

  const extractDay = (dayIdx) => {
    const startIdx = dayIdx * 24;
    const sliceRange = (hStart, hEnd) => {
      const temps = [];
      const rains = [];
      const codes = [];
      for (let h = hStart; h <= hEnd; h++) {
        const idx = startIdx + h;
        if (idx < hourlyTemps.length) {
          if (typeof hourlyTemps[idx] === 'number') temps.push(hourlyTemps[idx]);
          if (typeof hourlyRains[idx] === 'number') rains.push(hourlyRains[idx]);
          if (typeof hourlyCodes[idx] === 'number') codes.push(hourlyCodes[idx]);
        }
      }
      const avgTemp = temps.length ? Math.round(temps.reduce((a, b) => a + b, 0) / temps.length) : 22;
      const maxRain = rains.length ? Math.round(Math.max(...rains)) : 0;
      // 挑選最具代表性（偏向較明顯天氣現象）的天氣代碼
      const repCode = codes.length ? Math.max(...codes) : 1;
      return { temp: avgTemp, rain: maxRain, code: repCode };
    };

    const morning = sliceRange(7, 10);
    const noon = sliceRange(11, 15);
    const evening = sliceRange(16, 20);

    // 上學時段 (07:00-18:00) 平均氣溫與最高降雨機率作為穿衣決策基準
    const schoolSlice = sliceRange(7, 18);
    const minTemp = Math.round(data.daily?.temperature_2m_min?.[dayIdx] ?? morning.temp);
    const maxTemp = Math.round(data.daily?.temperature_2m_max?.[dayIdx] ?? noon.temp);
    const dailyRainMax = Math.round(data.daily?.precipitation_probability_max?.[dayIdx] ?? schoolSlice.rain);
    const schoolRain = Math.max(morning.rain, noon.rain, evening.rain);

    return {
      minTemp,
      maxTemp,
      maxRainProb: Math.max(schoolRain, dailyRainMax),
      schoolRainProb: schoolRain,
      schoolAvgTemp: schoolSlice.temp,
      weatherCode: data.daily?.weather_code?.[dayIdx] ?? noon.code,
      periods: { morning, noon, evening },
    };
  };

  return {
    isFallback: false,
    cityName,
    fetchedAt: Date.now(),
    current: {
      temp: Math.round(data.current?.temperature_2m ?? hourlyTemps[new Date().getHours()] ?? 22),
      weatherCode: data.current?.weather_code ?? 1,
    },
    days: {
      today: extractDay(0),
      tomorrow: extractDay(1),
    },
  };
}

async function fetchWeather() {
  const city = getSelectedCity();
  const descEl = document.getElementById('nowDesc');
  descEl.textContent = '更新天氣中...';

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
    `&current=temperature_2m,weather_code` +
    `&hourly=temperature_2m,precipitation_probability,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=Asia%2FTaipei&forecast_days=2`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    state.weatherData = parseOpenMeteoResponse(json, city.name);
    saveStorage(STORAGE_KEYS.WEATHER_CACHE, { cityId: city.id, data: state.weatherData });
  } catch (err) {
    console.warn('天氣抓取失敗，使用快取或離線範例資料：', err);
    const cached = loadStorage(STORAGE_KEYS.WEATHER_CACHE, null);
    if (cached && cached.cityId === city.id && cached.data) {
      state.weatherData = { ...cached.data, isCached: true };
    } else {
      state.weatherData = buildFallbackWeather(city.name);
    }
  }

  renderWeather();
  renderChecklist();
}

function decideOutfitKey(dayForecast) {
  const temp = dayForecast.schoolAvgTemp;
  const rain = dayForecast.schoolRainProb ?? dayForecast.maxRainProb;
  const { hotTemp, coldTemp, rainProb } = state.thresholds;

  let sleeve = 'light';
  if (temp >= hotTemp) sleeve = 'short';
  else if (temp < coldTemp) sleeve = 'thick';

  const weather = rain >= rainProb ? 'rain' : 'sunny';
  return `${sleeve}-${weather}`;
}

function renderWeather() {
  const data = state.weatherData;
  if (!data) return;

  // 更新頂部目前天氣
  const curInfo = weatherCodeToInfo(data.current.weatherCode);
  document.getElementById('nowEmoji').textContent = curInfo.emoji;
  document.getElementById('nowTemp').textContent = `${data.current.temp}°`;

  let statusSuffix = '';
  if (data.isFallback) statusSuffix = ' (離線範例)';
  else if (data.isCached) statusSuffix = ' (快取)';
  document.getElementById('nowDesc').textContent = `現在 ${curInfo.label}${statusSuffix}`;

  // 記錄明天是否需帶傘（用於待辦清單的雨傘項目提示）
  const tomorrowKey = decideOutfitKey(data.days.tomorrow);
  state.currentTomorrowNeedsRain = tomorrowKey.endsWith('-rain');

  // 取得目前切換的「明天」或「今天」資料
  const isTomorrow = state.selectedDay === 'tomorrow';
  const dayData = isTomorrow ? data.days.tomorrow : data.days.today;
  const dayWord = isTomorrow ? '明天' : '今天';

  document.getElementById('forecastDayBadge').textContent = `${dayWord}預報`;
  document.getElementById('forecastHeadline').textContent = `${dayWord}怎麼穿？`;

  const realOutfitKey = decideOutfitKey(dayData);
  const displayKey = state.previewMode && state.previewOutfitKey ? state.previewOutfitKey : realOutfitKey;
  const meta = OUTFIT_META[displayKey];

  // 更新頂部天空下雨氛圍
  const banner = document.getElementById('heroBanner');
  banner.classList.toggle('theme-rain', meta.needUmbrella);

  // 切換兄弟 Q 版穿衣插圖（首次載入直接顯示，後續切換柔順淡入）
  const imgEl = document.getElementById('outfitImage');
  if (state.lastOutfitKey === null) {
    imgEl.src = meta.img;
    state.lastOutfitKey = displayKey;
  } else if (state.lastOutfitKey !== displayKey) {
    imgEl.classList.add('swapping');
    setTimeout(() => {
      imgEl.src = meta.img;
      imgEl.onload = () => imgEl.classList.remove('swapping');
      setTimeout(() => imgEl.classList.remove('swapping'), 180);
    }, 90);
    state.lastOutfitKey = displayKey;
  }

  // 更新穿衣建議徽章
  const outfitCard = document.getElementById('outfitBadgeCard');
  outfitCard.className = `decision-card outfit-card-badge ${meta.tierClass}`;
  document.getElementById('outfitEmoji').textContent = meta.outfitEmoji;
  document.getElementById('outfitLabel').textContent = meta.outfitLabel;
  document.getElementById('outfitSub').textContent = meta.outfitSub;

  // 更新雨傘提醒徽章
  const umbrellaCard = document.getElementById('umbrellaBadgeCard');
  umbrellaCard.className = `decision-card umbrella-card-badge ${meta.needUmbrella ? 'rain-high' : 'rain-low'}`;
  document.getElementById('umbrellaEmoji').textContent = meta.umbrellaEmoji;
  document.getElementById('umbrellaLabel').textContent = meta.umbrellaLabel;
  document.getElementById('umbrellaSub').textContent = meta.umbrellaSub;

  // 更新氣溫與降雨機率量條
  document.getElementById('tempRangeText').textContent = `${dayData.minTemp}° ~ ${dayData.maxTemp}°`;
  const tempPct = Math.max(12, Math.min(100, ((dayData.schoolAvgTemp - 8) / 28) * 100));
  document.getElementById('tempMeterFill').style.width = `${tempPct}%`;

  const displayRain = dayData.schoolRainProb ?? dayData.maxRainProb;
  document.getElementById('rainProbText').textContent = `${displayRain}%`;
  document.getElementById('rainMeterFill').style.width = `${Math.max(4, displayRain)}%`;

  // 更新早／午／晚分時段小卡
  const renderPeriod = (elId, pData) => {
    const card = document.getElementById(elId);
    const info = weatherCodeToInfo(pData.code);
    card.querySelector('.period-icon').textContent = info.emoji;
    card.querySelector('.period-temp').textContent = `${pData.temp}°`;
    card.querySelector('.period-rain').textContent = `💧 ${pData.rain}%`;
  };
  renderPeriod('periodMorning', dayData.periods.morning);
  renderPeriod('periodNoon', dayData.periods.noon);
  renderPeriod('periodEvening', dayData.periods.evening);

  // 更新寶可夢天氣夥伴叮嚀
  const buddy = POKEMON_ROSTER.find((p) => p.id === meta.buddyId) || POKEMON_ROSTER[0];
  const buddyImg = document.getElementById('buddyImg');
  buddyImg.src = getPokemonArtworkUrl(buddy.id);
  buddyImg.onerror = () => { buddyImg.src = getFallbackPokeballSvg(); };
  document.getElementById('buddyName').textContent = `${buddy.name}天氣小隊長`;
  document.getElementById('buddyMsg').textContent = meta.buddyMsg;

  // 同步試穿預覽按鈕高亮
  document.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.outfit === displayKey);
  });
}

/* ================= 每日寶可夢訓練家待辦清單 ================= */

function renderChecklist() {
  const tracker = document.getElementById('pokeballTracker');
  const listEl = document.getElementById('checklistItems');
  const progressEl = document.getElementById('checklistProgressText');
  const footerEl = document.getElementById('missionFooter');
  const statusTextEl = document.getElementById('missionStatusText');

  const tasks = state.tasks;
  const doneSet = new Set(state.checksState.doneIds);
  const doneCount = tasks.filter((t) => doneSet.has(t.id)).length;
  const total = tasks.length;
  const allDone = total > 0 && doneCount === total;

  progressEl.textContent = `${doneCount} / ${total}`;
  progressEl.classList.toggle('all-done', allDone);

  // 精靈球收集進度列
  tracker.innerHTML = '';
  tasks.forEach((task) => {
    const slot = document.createElement('div');
    slot.className = `ball-slot ${doneSet.has(task.id) ? 'caught' : ''}`;
    slot.title = task.text;
    tracker.appendChild(slot);
  });

  // 待辦項目大卡片
  listEl.innerHTML = '';
  tasks.forEach((task) => {
    const isDone = doneSet.has(task.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `task-card ${isDone ? 'done' : ''}`;
    btn.dataset.id = task.id;

    let dynamicHint = '';
    if (task.isWeatherLinked && state.weatherData) {
      dynamicHint = state.currentTomorrowNeedsRain
        ? '☔ 明天可能會下雨，記得把雨傘放進書包！'
        : '☀️ 明天降雨機率低，記得照左圖準備好衣服！';
    }

    btn.innerHTML = `
      <span class="task-emoji">${escapeHtml(task.emoji)}</span>
      <span class="task-content">
        <div class="task-title">${escapeHtml(task.text)}</div>
        ${dynamicHint ? `<div class="task-hint">${dynamicHint}</div>` : ''}
      </span>
      <span class="task-check">${isDone ? '✓' : ''}</span>
    `;

    btn.addEventListener('click', () => toggleTask(task.id));
    listEl.appendChild(btn);
  });

  footerEl.classList.toggle('completed', allDone);
  if (allDone) {
    statusTextEl.textContent = '🎉 任務全部達成！今天的寶可夢已經收服進圖鑑囉！';
  } else {
    const left = total - doneCount;
    statusTextEl.textContent = `還差 ${left} 個任務，全部完成就能收服寶可夢！`;
  }
}

function toggleTask(taskId) {
  const doneSet = new Set(state.checksState.doneIds);
  let nowDone = false;
  if (doneSet.has(taskId)) {
    doneSet.delete(taskId);
  } else {
    doneSet.add(taskId);
    nowDone = true;
  }

  state.checksState.doneIds = Array.from(doneSet);
  saveStorage(STORAGE_KEYS.CHECKS, state.checksState);
  playCheckSound(nowDone);
  renderChecklist();

  // 檢查是否剛完成全部任務
  const allDone = state.tasks.length > 0 && state.tasks.every((t) => doneSet.has(t.id));
  if (allDone && !state.checksState.rewardedToday) {
    awardDailyPokemon();
  } else {
    scheduleCloudPush('saveChecks');
  }
}

function awardDailyPokemon() {
  state.checksState.rewardedToday = true;
  saveStorage(STORAGE_KEYS.CHECKS, state.checksState);

  // 優先解鎖還沒收服過的寶可夢；全圖鑑解鎖後隨機獎勵
  const caughtMap = state.pokedex.caught || {};
  const locked = POKEMON_ROSTER.filter((p) => !caughtMap[p.id]);
  const pool = locked.length > 0 ? locked : POKEMON_ROSTER;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  caughtMap[chosen.id] = (caughtMap[chosen.id] || 0) + 1;
  state.pokedex.caught = caughtMap;

  const todayKey = getTodayDateKey();
  if (!state.pokedex.dates.includes(todayKey)) {
    state.pokedex.dates.push(todayKey);
  }
  saveStorage(STORAGE_KEYS.POKEDEX, state.pokedex);
  updatePokedexBadge();
  pushToGoogleSheet('syncAll', { caughtPokemonName: chosen.name });

  // 播放慶祝音效與彈窗
  playCaptureFanfare();
  const img = document.getElementById('celebPokemonImg');
  img.src = getPokemonArtworkUrl(chosen.id);
  img.onerror = () => { img.src = getFallbackPokeballSvg(); };
  document.getElementById('celebPokemonName').textContent = `✨ ${chosen.name} ✨`;
  document.getElementById('celebDesc').textContent = chosen.cheer;
  document.getElementById('celebrationModal').classList.remove('hidden');
}

function updatePokedexBadge() {
  const uniqueCount = Object.keys(state.pokedex.caught || {}).length;
  document.getElementById('pokedexCount').textContent = `${uniqueCount}/${POKEMON_ROSTER.length}`;
}

function openPokedexModal() {
  const grid = document.getElementById('pokedexGrid');
  const caughtMap = state.pokedex.caught || {};
  const totalDays = (state.pokedex.dates || []).length;
  const uniqueCount = Object.keys(caughtMap).length;

  document.getElementById('streakBanner').textContent =
    `🔥 已累計完成 ${totalDays} 天任務 ｜ 已解鎖 ${uniqueCount} / ${POKEMON_ROSTER.length} 隻寶可夢`;

  grid.innerHTML = '';
  POKEMON_ROSTER.forEach((poke) => {
    const count = caughtMap[poke.id] || 0;
    const unlocked = count > 0;
    const slot = document.createElement('div');
    slot.className = `poke-slot ${unlocked ? 'unlocked' : 'locked'}`;
    slot.innerHTML = `
      <img src="${getPokemonArtworkUrl(poke.id)}" alt="${poke.name}" onerror="this.src='./assets/app-icon.svg'" />
      <div class="poke-slot-name">${unlocked ? poke.name : '？？？'}</div>
      <div class="poke-slot-count">${unlocked ? `收服 ×${count}` : '尚未遇見'}</div>
    `;
    grid.appendChild(slot);
  });

  document.getElementById('pokedexModal').classList.remove('hidden');
}

/* ================= 家長設定與編輯清單 ================= */

let editingTasksDraft = [];

function openSettingsModal() {
  editingTasksDraft = structuredClone(state.tasks);
  renderEditorList();
  document.getElementById('inputHotTemp').value = state.thresholds.hotTemp;
  document.getElementById('inputColdTemp').value = state.thresholds.coldTemp;
  document.getElementById('inputRainProb').value = state.thresholds.rainProb;
  document.getElementById('inputSyncUrl').value = state.syncConfig.url || '';
  document.getElementById('inputSyncToken').value = state.syncConfig.token || '';
  refreshSettingsSyncStatusText();
  document.getElementById('settingsModal').classList.remove('hidden');
}

function renderEditorList() {
  const list = document.getElementById('editorList');
  list.innerHTML = '';
  editingTasksDraft.forEach((task, idx) => {
    const row = document.createElement('div');
    row.className = 'editor-row';
    row.innerHTML = `
      <span class="editor-emoji">${escapeHtml(task.emoji)}</span>
      <input type="text" class="editor-input" value="${escapeHtml(task.text)}" data-idx="${idx}" maxlength="24" />
      <button type="button" class="editor-del-btn" data-del="${idx}" title="刪除">✕</button>
    `;
    row.querySelector('.editor-input').addEventListener('input', (e) => {
      editingTasksDraft[idx].text = e.target.value;
    });
    row.querySelector('.editor-del-btn').addEventListener('click', () => {
      editingTasksDraft.splice(idx, 1);
      renderEditorList();
    });
    list.appendChild(row);
  });
}

function saveSettings() {
  const cleaned = editingTasksDraft
    .map((t) => ({ ...t, text: t.text.trim() }))
    .filter((t) => t.text.length > 0);

  if (cleaned.length === 0) {
    alert('至少需要保留一個待辦項目喔！');
    return;
  }

  const hot = Number(document.getElementById('inputHotTemp').value) || DEFAULT_THRESHOLDS.hotTemp;
  const cold = Number(document.getElementById('inputColdTemp').value) || DEFAULT_THRESHOLDS.coldTemp;
  const rain = Number(document.getElementById('inputRainProb').value) || DEFAULT_THRESHOLDS.rainProb;

  state.tasks = cleaned;
  state.thresholds = {
    hotTemp: Math.max(cold + 2, hot),
    coldTemp: Math.min(hot - 2, cold),
    rainProb: Math.max(10, Math.min(95, rain)),
  };

  const syncUrl = document.getElementById('inputSyncUrl').value.trim();
  const syncToken = document.getElementById('inputSyncToken').value.trim();
  state.syncConfig = {
    ...state.syncConfig,
    url: syncUrl,
    token: syncToken,
  };

  saveStorage(STORAGE_KEYS.TASKS, state.tasks);
  saveStorage(STORAGE_KEYS.THRESHOLDS, state.thresholds);
  saveStorage(STORAGE_KEYS.SYNC_CONFIG, state.syncConfig);

  document.getElementById('settingsModal').classList.add('hidden');
  renderWeather();
  renderChecklist();

  if (state.syncConfig.url) {
    pushToGoogleSheet('syncAll');
  } else {
    updateCloudIndicator('off', '尚未設定 Google 試算表同步');
  }
}

/* ================= Google 試算表雲端雙向同步 ================= */

function isCloudSyncEnabled() {
  return Boolean(state.syncConfig && state.syncConfig.url && state.syncConfig.url.startsWith('http'));
}

function updateCloudIndicator(status, tooltip) {
  const btn = document.getElementById('btnCloudStatus');
  if (!btn) return;
  btn.classList.remove('off', 'synced', 'syncing', 'error');
  btn.classList.add(status);
  if (tooltip) btn.title = tooltip;
}

function setSettingsSyncStatus(message, type = '') {
  const el = document.getElementById('syncStatusMsg');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('ok', 'err');
  if (type === 'ok') el.classList.add('ok');
  if (type === 'err') el.classList.add('err');
}

function refreshSettingsSyncStatusText() {
  if (!isCloudSyncEnabled()) {
    setSettingsSyncStatus('尚未設定 Google 試算表同步（目前僅儲存於這台平板）');
    return;
  }
  if (state.syncConfig.lastSyncAt) {
    const dt = new Date(state.syncConfig.lastSyncAt);
    const timeStr = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    setSettingsSyncStatus(`✅ 已連線 Google 試算表（上次同步：${timeStr}）`, 'ok');
  } else {
    setSettingsSyncStatus('已填入同步網址，請點擊「測試並立即同步」驗證連線');
  }
}

function mergePokedex(localDex, remoteDex) {
  const mergedCaught = { ...(localDex?.caught || {}) };
  const remoteCaught = (remoteDex && remoteDex.caught) || {};
  Object.keys(remoteCaught).forEach((id) => {
    mergedCaught[id] = Math.max(Number(mergedCaught[id]) || 0, Number(remoteCaught[id]) || 0);
  });
  const dateSet = new Set([...(localDex?.dates || []), ...(remoteDex?.dates || [])]);
  return {
    caught: mergedCaught,
    dates: Array.from(dateSet).sort(),
  };
}

function scheduleCloudPush(action = 'saveChecks') {
  if (!isCloudSyncEnabled()) return;
  clearTimeout(state.syncTimer);
  state.syncTimer = setTimeout(() => {
    pushToGoogleSheet(action);
  }, 650);
}

async function pullFromGoogleSheet({ fromSettings = false } = {}) {
  if (!isCloudSyncEnabled()) {
    updateCloudIndicator('off', '尚未設定 Google 試算表同步');
    if (fromSettings) setSettingsSyncStatus('請先貼上 Google Apps Script 網址（結尾為 /exec）', 'err');
    return false;
  }

  updateCloudIndicator('syncing', '正在與 Google 試算表同步...');
  if (fromSettings) setSettingsSyncStatus('🔄 正在連線 Google 試算表同步中...');

  try {
    const sep = state.syncConfig.url.includes('?') ? '&' : '?';
    const qs = new URLSearchParams({
      date: getTodayDateKey(),
      token: state.syncConfig.token || '',
      t: String(Date.now()),
    });
    const res = await fetch(`${state.syncConfig.url}${sep}${qs.toString()}`, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || '試算表回傳錯誤');

    const remote = json.data || {};
    let needPushBack = false;

    // 1. 套用雲端待辦清單（爸媽在手機試算表改的項目會自動出現）
    if (Array.isArray(remote.tasks) && remote.tasks.length > 0) {
      state.tasks = remote.tasks;
      saveStorage(STORAGE_KEYS.TASKS, state.tasks);
    }

    // 2. 合併今日勾選狀態（取聯集，避免覆蓋剛勾的項目）
    const todayKey = getTodayDateKey();
    if (remote.checksState && remote.checksState.date === todayKey) {
      const localIds = state.checksState.date === todayKey ? state.checksState.doneIds : [];
      const remoteIds = Array.isArray(remote.checksState.doneIds) ? remote.checksState.doneIds : [];
      const unionIds = Array.from(new Set([...localIds, ...remoteIds]));
      const rewarded = Boolean(state.checksState.rewardedToday || remote.checksState.rewardedToday);
      if (unionIds.length > remoteIds.length || (rewarded && !remote.checksState.rewardedToday)) {
        needPushBack = true;
      }
      state.checksState = { date: todayKey, doneIds: unionIds, rewardedToday: rewarded };
      saveStorage(STORAGE_KEYS.CHECKS, state.checksState);
    } else if (state.checksState.doneIds.length > 0) {
      needPushBack = true;
    }

    // 3. 安全合併寶可夢圖鑑（取最大值，絕不遺失任何已收服紀錄）
    const beforeLocalCount = JSON.stringify(state.pokedex);
    const mergedDex = mergePokedex(state.pokedex, remote.pokedex);
    const remoteDexStr = JSON.stringify(mergePokedex({ caught: {}, dates: [] }, remote.pokedex));
    if (JSON.stringify(mergedDex) !== remoteDexStr) {
      needPushBack = true;
    }
    state.pokedex = mergedDex;
    saveStorage(STORAGE_KEYS.POKEDEX, state.pokedex);
    if (beforeLocalCount !== JSON.stringify(mergedDex)) {
      updatePokedexBadge();
    }

    // 4. 套用雲端系統設定（縣市、溫度門檻）
    let cityChanged = false;
    if (remote.settings) {
      if (remote.settings.cityId && TAIWAN_CITIES.some((c) => c.id === remote.settings.cityId)) {
        if (state.cityId !== remote.settings.cityId) {
          state.cityId = remote.settings.cityId;
          saveStorage(STORAGE_KEYS.CITY, state.cityId);
          const citySelect = document.getElementById('citySelect');
          if (citySelect) citySelect.value = state.cityId;
          cityChanged = true;
        }
      }
      if (remote.settings.thresholds) {
        state.thresholds = { ...state.thresholds, ...remote.settings.thresholds };
        saveStorage(STORAGE_KEYS.THRESHOLDS, state.thresholds);
      }
    }

    state.syncConfig.lastSyncAt = Date.now();
    saveStorage(STORAGE_KEYS.SYNC_CONFIG, state.syncConfig);

    updatePokedexBadge();
    renderChecklist();
    renderWeather();
    if (cityChanged) fetchWeather();
    if (fromSettings) {
      editingTasksDraft = structuredClone(state.tasks);
      renderEditorList();
      document.getElementById('inputHotTemp').value = state.thresholds.hotTemp;
      document.getElementById('inputColdTemp').value = state.thresholds.coldTemp;
      document.getElementById('inputRainProb').value = state.thresholds.rainProb;
    }

    if (needPushBack) {
      await pushToGoogleSheet('syncAll', { silent: true });
    }

    updateCloudIndicator('synced', 'Google 試算表已同步');
    if (fromSettings) setSettingsSyncStatus('✅ 同步成功！已與 Google 試算表保持一致', 'ok');
    return true;
  } catch (err) {
    console.warn('Google 試算表讀取失敗：', err);
    updateCloudIndicator('error', `試算表同步失敗：${err.message}`);
    if (fromSettings) {
      setSettingsSyncStatus(`❌ 同步失敗：${err.message}（請確認網址為 /exec 且存取權限設為「所有人」）`, 'err');
    }
    return false;
  }
}

async function pushToGoogleSheet(action = 'syncAll', options = {}) {
  if (!isCloudSyncEnabled()) return false;
  if (!options.silent) {
    updateCloudIndicator('syncing', '正在儲存至 Google 試算表...');
  }
  if (options.fromSettings) {
    setSettingsSyncStatus('⬆️ 正在上傳本機清單與圖鑑到試算表...');
  }

  try {
    const payload = {
      action,
      token: state.syncConfig.token || '',
      date: getTodayDateKey(),
      tasks: state.tasks,
      tasksCount: state.tasks.length,
      checksState: state.checksState,
      pokedex: state.pokedex,
      caughtPokemonName: options.caughtPokemonName || '',
      settings: {
        cityId: state.cityId,
        thresholds: state.thresholds,
      },
    };

    // 使用 text/plain 以避開 Safari 對 Google Apps Script 的 CORS preflight 限制
    const res = await fetch(state.syncConfig.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || '試算表寫入失敗');

    state.syncConfig.lastSyncAt = Date.now();
    saveStorage(STORAGE_KEYS.SYNC_CONFIG, state.syncConfig);
    updateCloudIndicator('synced', '已自動儲存至 Google 試算表');
    if (options.fromSettings) {
      setSettingsSyncStatus('✅ 本機資料已成功上傳到 Google 試算表！', 'ok');
    }
    return true;
  } catch (err) {
    console.warn('Google 試算表寫入失敗：', err);
    updateCloudIndicator('error', `試算表上傳失敗：${err.message}`);
    if (options.fromSettings) {
      setSettingsSyncStatus(`❌ 上傳失敗：${err.message}`, 'err');
    }
    return false;
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/* ================= 預覽模式 & 初始化事件 ================= */

function setPreviewMode(enabled) {
  state.previewMode = enabled;
  document.getElementById('btnPreviewOutfits').classList.toggle('active', enabled);
  document.getElementById('previewRibbon').classList.toggle('hidden', !enabled);
  document.getElementById('outfitSwitcher').classList.toggle('hidden', !enabled);
  if (!enabled) state.previewOutfitKey = null;
  renderWeather();
}

function updateSoundIcon() {
  document.getElementById('btnSound').textContent = state.soundEnabled ? '🔊' : '🔇';
}

function bindEvents() {
  // 縣市下拉選單
  const citySelect = document.getElementById('citySelect');
  TAIWAN_CITIES.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `📍 ${c.name}`;
    if (c.id === state.cityId) opt.selected = true;
    citySelect.appendChild(opt);
  });
  citySelect.addEventListener('change', (e) => {
    state.cityId = e.target.value;
    saveStorage(STORAGE_KEYS.CITY, state.cityId);
    setPreviewMode(false);
    fetchWeather();
    scheduleCloudPush('saveSettings');
  });

  // 今天／明天切換
  document.querySelectorAll('.day-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedDay = btn.dataset.day;
      document.querySelectorAll('.day-btn').forEach((b) => {
        const active = b.dataset.day === state.selectedDay;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      setPreviewMode(false);
      playTone(660, 0.08, 0, 'sine', 0.08);
      renderWeather();
    });
  });

  // 試穿 6 款造型預覽
  document.getElementById('btnPreviewOutfits').addEventListener('click', () => {
    setPreviewMode(!state.previewMode);
  });
  document.getElementById('btnExitPreview').addEventListener('click', () => {
    setPreviewMode(false);
  });
  document.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.previewMode = true;
      state.previewOutfitKey = btn.dataset.outfit;
      playTone(720, 0.07, 0, 'triangle', 0.08);
      renderWeather();
    });
  });

  // 音效、重新整理、圖鑑、設定按鈕
  document.getElementById('btnSound').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    saveStorage(STORAGE_KEYS.SOUND, state.soundEnabled);
    updateSoundIcon();
    if (state.soundEnabled) playCheckSound(true);
  });

  document.getElementById('btnRefresh').addEventListener('click', () => {
    playTone(520, 0.09, 0, 'sine', 0.08);
    fetchWeather();
    if (isCloudSyncEnabled()) pullFromGoogleSheet();
  });

  document.getElementById('btnCloudStatus').addEventListener('click', () => {
    if (isCloudSyncEnabled()) {
      playTone(580, 0.08, 0, 'sine', 0.08);
      pullFromGoogleSheet();
    } else {
      openSettingsModal();
    }
  });

  document.getElementById('btnPokedex').addEventListener('click', openPokedexModal);
  document.getElementById('btnSettings').addEventListener('click', openSettingsModal);

  // 重置今日勾選
  document.getElementById('btnResetToday').addEventListener('click', () => {
    state.checksState = {
      date: getTodayDateKey(),
      doneIds: [],
      rewardedToday: state.checksState.rewardedToday,
    };
    saveStorage(STORAGE_KEYS.CHECKS, state.checksState);
    renderChecklist();
    scheduleCloudPush('saveChecks');
  });

  // 彈窗關閉
  document.getElementById('btnCloseCelebration').addEventListener('click', () => {
    document.getElementById('celebrationModal').classList.add('hidden');
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });

  // 家長新增待辦項目
  document.getElementById('addItemForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const emoji = document.getElementById('newItemEmoji').value;
    const input = document.getElementById('newItemText');
    const text = input.value.trim();
    if (!text) return;
    editingTasksDraft.push({
      id: `custom_${Date.now()}`,
      emoji,
      text,
    });
    input.value = '';
    renderEditorList();
  });

  document.getElementById('btnRestoreDefaults').addEventListener('click', () => {
    editingTasksDraft = structuredClone(DEFAULT_TASKS);
    document.getElementById('inputHotTemp').value = DEFAULT_THRESHOLDS.hotTemp;
    document.getElementById('inputColdTemp').value = DEFAULT_THRESHOLDS.coldTemp;
    document.getElementById('inputRainProb').value = DEFAULT_THRESHOLDS.rainProb;
    renderEditorList();
  });

  document.getElementById('btnSaveSettings').addEventListener('click', saveSettings);

  document.getElementById('btnSyncPull').addEventListener('click', () => {
    state.syncConfig = {
      ...state.syncConfig,
      url: document.getElementById('inputSyncUrl').value.trim(),
      token: document.getElementById('inputSyncToken').value.trim(),
    };
    saveStorage(STORAGE_KEYS.SYNC_CONFIG, state.syncConfig);
    pullFromGoogleSheet({ fromSettings: true });
  });

  document.getElementById('btnSyncPush').addEventListener('click', () => {
    state.syncConfig = {
      ...state.syncConfig,
      url: document.getElementById('inputSyncUrl').value.trim(),
      token: document.getElementById('inputSyncToken').value.trim(),
    };
    saveStorage(STORAGE_KEYS.SYNC_CONFIG, state.syncConfig);
    pushToGoogleSheet('syncAll', { fromSettings: true });
  });
}

function applyUrlSyncParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const url = params.get('syncUrl');
    const token = params.get('syncToken');
    if (url && url.startsWith('http')) {
      state.syncConfig = {
        ...state.syncConfig,
        url: url.trim(),
        token: token ? token.trim() : state.syncConfig.token || '',
      };
      saveStorage(STORAGE_KEYS.SYNC_CONFIG, state.syncConfig);
      // 清除網址列敏感參數
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  } catch {
    // 忽略網址解析錯誤
  }
}

/* ================= 啟動應用程式 ================= */

function init() {
  applyUrlSyncParams();
  bindEvents();
  updateSoundIcon();
  updatePokedexBadge();
  updateClock();
  renderChecklist();
  fetchWeather();

  if (isCloudSyncEnabled()) {
    pullFromGoogleSheet();
  } else {
    updateCloudIndicator('off', '尚未設定 Google 試算表同步（點此設定）');
  }

  setInterval(updateClock, 1000);
  // 每 30 分鐘自動更新一次最新天氣
  setInterval(fetchWeather, 30 * 60 * 1000);
  // 每 15 分鐘自動與 Google 試算表同步一次（接收爸媽在手機改的新清單）
  setInterval(() => {
    if (isCloudSyncEnabled()) pullFromGoogleSheet();
  }, 15 * 60 * 1000);
}

document.addEventListener('DOMContentLoaded', init);
