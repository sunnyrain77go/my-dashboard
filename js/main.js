// ═══════════════════════════════════════════════
// main.js — 初始化 / 打招呼 / 設定面板
// ═══════════════════════════════════════════════

// ── 打招呼 & 日期 ──
(function initGreeting() {
  const now = new Date();
  const dayNames = ['日','一','二','三','四','五','六'];
  document.querySelector('.greeting-name').innerHTML =
    `${getGreeting()}，<em>${CONFIG.USER_NAME}</em> ✦`;
  document.getElementById('date-str').textContent =
    `${now.getFullYear()} 年 ${now.getMonth()+1} 月 ${now.getDate()} 日　星期${dayNames[now.getDay()]}`;
})();

// ── 設定面板 ──
function toggleSettings() {
  const p = document.getElementById('settings-panel');
  const willOpen = p.style.display !== 'block';
  p.style.display = willOpen ? 'block' : 'none';

  if (willOpen) {
    const input = document.getElementById('setting-market-api');
    if (input) {
      input.value = localStorage.getItem('twii_market_api_url') || '';
    }
  }
}

function saveSettings() {
  const input = document.getElementById('setting-market-api');
  if (input) {
    const url = input.value.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      alert('即時股價 API 網址格式不正確，請輸入 https:// 開頭的網址。');
      return;
    }
    if (url) {
      localStorage.setItem('twii_market_api_url', url);
    } else {
      localStorage.removeItem('twii_market_api_url');
    }
  }
  document.getElementById('settings-panel').style.display = 'none';
}
