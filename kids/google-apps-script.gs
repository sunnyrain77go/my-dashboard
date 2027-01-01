/**
 * ⚡ 寶可夢上學小助手 - Google 試算表雲端同步腳本 (Apps Script)
 *
 * 使用方式：
 * 1. 開啟一份新的 Google 試算表
 * 2. 點選上方選單「擴充功能」→「Apps Script」
 * 3. 清空編輯器原本的內容，把這整份程式碼完整貼上並儲存
 * 4. 點選右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 5. 複製產生的「網頁應用程式網址」(結尾為 /exec)，貼到 iPad「⚙️ 家長設定 → Google 試算表雲端同步」即可！
 */

// 選填：如果想加一道家庭密碼保護，把空字串改成密碼（例如 'pikachu123'），
// 並在 iPad 的「⚙️ 家長設定」輸入相同密碼。留空代表不設密碼。
const FAMILY_TOKEN = '';

const SHEET_NAMES = {
  TASKS: '待辦清單',
  DAILY: '每日打卡',
  POKEDEX: '寶可夢圖鑑',
  SETTINGS: '系統設定',
};

const DEFAULT_TASKS = [
  { id: 't1', emoji: '🍱', text: '拿便當盒和水壺', isWeatherLinked: false },
  { id: 't2', emoji: '✍️', text: '聯絡簿給爸爸媽媽簽名', isWeatherLinked: false },
  { id: 't3', emoji: '😷', text: '準備乾淨口罩放書包', isWeatherLinked: false },
  { id: 't4', emoji: '✏️', text: '削好鉛筆放進鉛筆盒', isWeatherLinked: false },
  { id: 't5', emoji: '🎒', text: '整理課本和功課進書包', isWeatherLinked: false },
  { id: 't6', emoji: '☂️', text: '確認明天衣服和雨傘', isWeatherLinked: true },
];

const POKEMON_LIST = [
  { id: 25, name: '皮卡丘' },
  { id: 143, name: '卡比獸' },
  { id: 4, name: '小火龍' },
  { id: 7, name: '傑尼龜' },
  { id: 1, name: '妙蛙種子' },
  { id: 133, name: '伊布' },
  { id: 94, name: '耿鬼' },
  { id: 393, name: '波加曼' },
  { id: 149, name: '快龍' },
  { id: 448, name: '路卡利歐' },
  { id: 658, name: '甲賀忍蛙' },
  { id: 6, name: '噴火龍' },
];

/**
 * 可在 Apps Script 編輯器手動執行一次，立刻建立並美化 4 個工作表
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureTasksSheet_(ss);
  ensureDailySheet_(ss);
  ensurePokedexSheet_(ss);
  ensureSettingsSheet_(ss);
}

/**
 * GET：讀取最新待辦清單、今日打卡進度、寶可夢圖鑑與設定
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!verifyToken_(params.token)) {
      return jsonResponse_({ ok: false, error: '家庭密碼不正確' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const todayKey = params.date || formatTaipeiDate_(new Date());
    const state = readAllState_(ss, todayKey);
    return jsonResponse_({ ok: true, data: state });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * POST：寫入待辦清單、今日打卡進度、寶可夢圖鑑或系統設定
 * 注意：前端使用 text/plain 送出 JSON 字串以避開 Safari CORS preflight
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);

    if (!verifyToken_(body.token)) {
      return jsonResponse_({ ok: false, error: '家庭密碼不正確' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = body.action || 'syncAll';
    const todayKey = body.date || formatTaipeiDate_(new Date());

    if ((action === 'saveTasks' || action === 'syncAll') && Array.isArray(body.tasks)) {
      writeTasks_(ss, body.tasks);
    }
    if ((action === 'saveSettings' || action === 'syncAll') && body.settings) {
      writeSettings_(ss, body.settings);
    }
    if ((action === 'saveChecks' || action === 'syncAll') && body.checksState) {
      writeDailyCheck_(ss, body.checksState, body.tasksCount || 0, body.caughtPokemonName || '');
    }
    if ((action === 'savePokedex' || action === 'syncAll') && body.pokedex) {
      writePokedex_(ss, body.pokedex, todayKey);
    }

    const latest = readAllState_(ss, todayKey);
    return jsonResponse_({ ok: true, data: latest });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ================= 工作表初始化與樣式 ================= */

function ensureTasksSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_NAMES.TASKS);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAMES.TASKS);
    sh.appendRow(['ID', '圖示', '待辦事項', '天氣連動', '啟用']);
    styleHeader_(sh, 5, '#2563eb');
    DEFAULT_TASKS.forEach((t) => {
      sh.appendRow([t.id, t.emoji, t.text, t.isWeatherLinked ? 'YES' : '', 'TRUE']);
    });
    sh.setColumnWidths(1, 5, 130);
    sh.setColumnWidth(2, 65);
    sh.setColumnWidth(3, 280);
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensureDailySheet_(ss) {
  let sh = ss.getSheetByName(SHEET_NAMES.DAILY);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAMES.DAILY);
    sh.appendRow(['日期', '已完成數', '總任務數', '已完成項目ID', '今日收服寶可夢', '已領取今日獎勵', '最後更新時間']);
    styleHeader_(sh, 7, '#059669');
    sh.setColumnWidth(1, 120);
    sh.setColumnWidth(4, 220);
    sh.setColumnWidth(5, 150);
    sh.setColumnWidth(7, 180);
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensurePokedexSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_NAMES.POKEDEX);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAMES.POKEDEX);
    sh.appendRow(['編號', '圖片', '名稱', '狀態', '收服次數', '最近收服日期']);
    styleHeader_(sh, 6, '#dc2626');
    POKEMON_LIST.forEach((p, idx) => {
      const rowNum = idx + 2;
      const formula = `=IMAGE("https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/"&A${rowNum}&".png")`;
      sh.appendRow([p.id, formula, p.name, '未遇見', 0, '']);
      sh.setRowHeight(rowNum, 52);
    });
    sh.setColumnWidth(1, 70);
    sh.setColumnWidth(2, 70);
    sh.setColumnWidth(3, 110);
    sh.setColumnWidth(4, 100);
    sh.setColumnWidth(5, 95);
    sh.setColumnWidth(6, 130);
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensureSettingsSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAMES.SETTINGS);
    sh.appendRow(['設定項目', '數值', '說明']);
    styleHeader_(sh, 3, '#4f46e5');
    sh.appendRow(['cityId', 'taipei', '預設縣市代碼（taipei / newtaipei / taoyuan / taichung / kaohsiung 等）']);
    sh.appendRow(['hotTemp', 25, '穿短袖門檻（日間平均 >= 幾度）']);
    sh.appendRow(['coldTemp', 19, '穿厚長袖＋外套門檻（日間平均 < 幾度）']);
    sh.appendRow(['rainProb', 40, '提醒帶傘門檻（降雨機率 >= 幾%）']);
    sh.setColumnWidth(1, 130);
    sh.setColumnWidth(2, 120);
    sh.setColumnWidth(3, 420);
    sh.setFrozenRows(1);
  }
  return sh;
}

function styleHeader_(sh, colCount, bgColor) {
  const range = sh.getRange(1, 1, 1, colCount);
  range.setBackground(bgColor);
  range.setFontColor('#ffffff');
  range.setFontWeight('bold');
  range.setHorizontalAlignment('center');
}

/* ================= 讀取邏輯 ================= */

function readAllState_(ss, todayKey) {
  const tasks = readTasks_(ss);
  const checksState = readDailyCheck_(ss, todayKey);
  const pokedex = readPokedex_(ss);
  const settings = readSettings_(ss);
  return {
    tasks,
    checksState,
    pokedex,
    settings,
    serverTime: new Date().toISOString(),
  };
}

function readTasks_(ss) {
  const sh = ensureTasksSheet_(ss);
  const values = sh.getDataRange().getValues();
  const tasks = [];
  for (let i = 1; i < values.length; i++) {
    const [rawId, rawEmoji, rawText, rawWeather, rawEnabled] = values[i];
    const text = String(rawText || '').trim();
    if (!text) continue;
    const enabledStr = String(rawEnabled === undefined ? 'TRUE' : rawEnabled).trim().toUpperCase();
    if (enabledStr === 'FALSE' || enabledStr === '0' || enabledStr === 'NO' || enabledStr === '否') {
      continue;
    }
    let id = String(rawId || '').trim();
    if (!id) {
      id = `sheet_row_${i}`;
      sh.getRange(i + 1, 1).setValue(id);
    }
    const emoji = String(rawEmoji || '⭐').trim() || '⭐';
    const isWeatherLinked = ['YES', 'TRUE', '1', '是'].includes(String(rawWeather || '').trim().toUpperCase());
    tasks.push({ id, emoji, text, isWeatherLinked });
  }
  return tasks.length > 0 ? tasks : DEFAULT_TASKS;
}

function readDailyCheck_(ss, todayKey) {
  const sh = ensureDailySheet_(ss);
  const values = sh.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    const rowDate = normalizeDateCell_(values[i][0]);
    if (rowDate === todayKey) {
      const doneStr = String(values[i][3] || '').trim();
      const doneIds = doneStr ? doneStr.split(',').map((s) => s.trim()).filter(Boolean) : [];
      const rewarded = ['TRUE', 'YES', '1', '是'].includes(String(values[i][5] || '').trim().toUpperCase());
      return {
        date: todayKey,
        doneIds,
        rewardedToday: rewarded,
      };
    }
  }
  return { date: todayKey, doneIds: [], rewardedToday: false };
}

function readPokedex_(ss) {
  const sh = ensurePokedexSheet_(ss);
  const values = sh.getDataRange().getValues();
  const caught = {};
  for (let i = 1; i < values.length; i++) {
    const id = Number(values[i][0]);
    const count = Number(values[i][4]) || 0;
    if (id && count > 0) {
      caught[String(id)] = count;
    }
  }

  // 從「每日打卡」彙整有領取獎勵的日期作為累計天數
  const dailySh = ensureDailySheet_(ss);
  const dailyVals = dailySh.getDataRange().getValues();
  const dateSet = {};
  for (let i = 1; i < dailyVals.length; i++) {
    const d = normalizeDateCell_(dailyVals[i][0]);
    const rewarded = ['TRUE', 'YES', '1', '是'].includes(String(dailyVals[i][5] || '').trim().toUpperCase());
    if (d && rewarded) dateSet[d] = true;
  }

  return {
    caught,
    dates: Object.keys(dateSet).sort(),
  };
}

function readSettings_(ss) {
  const sh = ensureSettingsSheet_(ss);
  const values = sh.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < values.length; i++) {
    const k = String(values[i][0] || '').trim();
    if (k) map[k] = values[i][1];
  }
  return {
    cityId: String(map.cityId || 'taipei'),
    thresholds: {
      hotTemp: Number(map.hotTemp) || 25,
      coldTemp: Number(map.coldTemp) || 19,
      rainProb: Number(map.rainProb) || 40,
    },
  };
}

/* ================= 寫入邏輯 ================= */

function writeTasks_(ss, tasks) {
  const sh = ensureTasksSheet_(ss);
  const lastRow = sh.getLastRow();
  if (lastRow > 1) {
    sh.getRange(2, 1, lastRow - 1, 5).clearContent();
  }
  if (!tasks.length) return;
  const rows = tasks.map((t, idx) => [
    t.id || `t${idx + 1}`,
    t.emoji || '⭐',
    t.text || '',
    t.isWeatherLinked ? 'YES' : '',
    'TRUE',
  ]);
  sh.getRange(2, 1, rows.length, 5).setValues(rows);
}

function writeDailyCheck_(ss, checksState, tasksCount, caughtPokemonName) {
  const sh = ensureDailySheet_(ss);
  const targetDate = checksState.date || formatTaipeiDate_(new Date());
  const doneIds = Array.isArray(checksState.doneIds) ? checksState.doneIds : [];
  const rewarded = Boolean(checksState.rewardedToday);
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');

  const values = sh.getDataRange().getValues();
  let foundRow = -1;
  let existingPokemon = '';
  for (let i = values.length - 1; i >= 1; i--) {
    if (normalizeDateCell_(values[i][0]) === targetDate) {
      foundRow = i + 1;
      existingPokemon = String(values[i][4] || '');
      break;
    }
  }

  const pokeLabel = caughtPokemonName || existingPokemon;
  const rowData = [
    targetDate,
    doneIds.length,
    tasksCount || doneIds.length,
    doneIds.join(','),
    pokeLabel,
    rewarded ? 'TRUE' : 'FALSE',
    nowStr,
  ];

  if (foundRow > 0) {
    sh.getRange(foundRow, 1, 1, 7).setValues([rowData]);
  } else {
    sh.appendRow(rowData);
  }
}

function writePokedex_(ss, pokedex, todayKey) {
  const sh = ensurePokedexSheet_(ss);
  const caught = (pokedex && pokedex.caught) || {};
  const values = sh.getDataRange().getValues();

  for (let i = 1; i < values.length; i++) {
    const idStr = String(values[i][0]);
    const oldCount = Number(values[i][4]) || 0;
    const newCount = Math.max(oldCount, Number(caught[idStr]) || 0);
    const status = newCount > 0 ? '已收服' : '未遇見';
    const lastDate = newCount > oldCount ? todayKey : (values[i][5] || '');
    sh.getRange(i + 1, 4, 1, 3).setValues([[status, newCount, lastDate]]);
  }
}

function writeSettings_(ss, settings) {
  const sh = ensureSettingsSheet_(ss);
  const values = sh.getDataRange().getValues();
  const updates = {};
  if (settings.cityId) updates.cityId = settings.cityId;
  if (settings.thresholds) {
    if (settings.thresholds.hotTemp) updates.hotTemp = Number(settings.thresholds.hotTemp);
    if (settings.thresholds.coldTemp) updates.coldTemp = Number(settings.thresholds.coldTemp);
    if (settings.thresholds.rainProb) updates.rainProb = Number(settings.thresholds.rainProb);
  }

  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0] || '').trim();
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      sh.getRange(i + 1, 2).setValue(updates[key]);
    }
  }
}

/* ================= 小工具 ================= */

function verifyToken_(token) {
  if (!FAMILY_TOKEN) return true;
  return String(token || '').trim() === FAMILY_TOKEN;
}

function formatTaipeiDate_(date) {
  return Utilities.formatDate(date, 'Asia/Taipei', 'yyyy-MM-dd');
}

function normalizeDateCell_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return formatTaipeiDate_(val);
  }
  return String(val).trim().slice(0, 10);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
