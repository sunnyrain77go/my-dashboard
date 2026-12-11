// ═══════════════════════════════════════════════
// ai.js — Gemini AI 助理
// ═══════════════════════════════════════════════

async function callGemini(prompt) {
  const key = CONFIG.GEMINI_KEY;
  if (!key || key === '%%GEMINI_API_KEY%%') {
    return '⚠️ Gemini API Key 尚未設定，請確認 GitHub Secret GEMINI_API_KEY 已設定並重新 deploy。';
  }
  // const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${key}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  const data = await r.json();
  if (data.error) return `⚠️ API 錯誤：${data.error.message}`;
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '無法取得回應';
}

function buildContext() {
  const now = new Date();
  const mantraText = MANTRAS[mIdx].text;
  let marketSummary = '尚未載入';

  if (window.marketData && window.marketData.timeframes) {
    const tfs = window.marketData.timeframes;
    const parts = [];
    const d1 = tfs['1d']?.bars?.at(-1);
    const m60 = tfs['60m']?.bars?.at(-1);
    const m30 = tfs['30m']?.bars?.at(-1);
    const m15 = tfs['15m']?.bars?.at(-1);
    if (d1) {
      parts.push(`日K收 ${d1.close}（MA5:${d1.ma5}/MA10:${d1.ma10}/MA20:${d1.ma20}/MA60:${d1.ma60}/MA100:${d1.ma100}，BB中軌:${d1.bb_mid}）`);
    }
    if (m60) {
      parts.push(`60K收 ${m60.close}（MA20:${m60.ma20}/MA50:${m60.ma50}/MA100:${m60.ma100}）`);
    }
    if (m30) {
      parts.push(`30K收 ${m30.close}（MA10:${m30.ma10}/MA20:${m30.ma20}/MA60:${m30.ma60}）`);
    }
    if (m15) {
      parts.push(`15K收 ${m15.close}（MA20:${m15.ma20}/MA50:${m15.ma50}/MA100:${m15.ma100}）`);
    }
    if (parts.length > 0) marketSummary = parts.join('；');
  }

  return `今天是 ${now.getFullYear()}/${now.getMonth()+1}/${now.getDate()}，台灣加權指數概況：${marketSummary}。今日心境標語：「${mantraText}」。`;
}

async function toggleAiSum() {
  const card = document.getElementById('ai-sum-card');
  const isHidden = card.style.display !== 'block';
  card.style.display = isHidden ? 'block' : 'none';

  if (isHidden && card.dataset.loaded !== 'true') {
    card.className = 'ai-sum-card loading';
    card.textContent = '✦ AI 正在整理今日摘要…';
    const ctx = buildContext();
    const text = await callGemini(
      `你是 Judy 的私人助理，請用繁體中文、溫柔簡短的語氣，根據以下資訊給出今日重點提醒（3-4條，每條一行，加上適合的 emoji）：\n${ctx}`
    );
    card.className = 'ai-sum-card';
    card.textContent = text;
    card.dataset.loaded = 'true';
  }
}

async function askAI() {
  const q = document.getElementById('ai-q').value.trim();
  if (!q) return;
  const resp = document.getElementById('ai-resp');
  resp.style.display = 'block';
  resp.textContent = '⏳ 思考中…';
  const ctx = buildContext();
  const text = await callGemini(
    `你是 Judy 的私人助理，請用繁體中文回答。背景資訊：${ctx}\n\n問題：${q}`
  );
  resp.textContent = text;
}
