# Judy's Dashboard

個人 AI 助理 Dashboard，整合台股大盤 K 線圖、Google Tasks 待辦、天氣、保健品與投資提醒。

## 功能

| 功能 | 資料來源 |
|---|---|
| 大盤 4 張 K 線圖（2×2：15K / 30K / 60K / 日K，均線＋布林通道合一） | `yfinance` (`^TWII`) → 靜態 `data/market_data.json` |
| 待辦事項（含到期日） | Google Sheets `表單回覆 1` 分頁 |
| 保健品 / 飲食提醒 | 內建清單（`localStorage` 按日紀錄） |
| 天氣 + 攜帶提醒 | Open-Meteo（免費，台北） |
| 心情標語 | 內建輪換 |
| AI 摘要 / 對話 | Gemini API |
| 期貨換月提醒 | 自動計算第三個星期三 |

## 大盤 K 線圖更新方式

由 `scripts/fetch_market_data.py` 透過 `yfinance` 下載 `^TWII`（參考 `strategy_tw30minATR` 的做法），計算均線與布林通道 `BB(20, 2, ddof=0)` 後輸出至 `data/market_data.json`：

- **15分K**：均線 `MA50 / MA100` ＋ 布林通道 `(20, 2)`（中軌即 MA20）
- **30分K**：均線 `MA10 / MA60` ＋ 布林通道 `(20, 2)`（中軌即 MA20）
- **60分K**：均線 `MA50 / MA100` ＋ 布林通道 `(20, 2)`（中軌即 MA20）
- **日K**：均線 `MA5 / MA10 / MA60 / MA100` ＋ 布林通道 `(20, 2)`（中軌即 MA20，含成交量柱狀圖；Yahoo Finance 分K未提供大盤量能）

### 自動更新（GitHub Actions）
`.github/workflows/deploy.yml` 已設定週一至週五台灣時間 `09:37`、`10:05`、`11:05`、`12:05`、`13:05`、`13:50` 自動抓取最新資料並直接部署至 GitHub Pages（不會產生自動 commit）。

### 按鈕即時更新（Google Apps Script Web App，選配）
若希望在 GitHub Pages 上點擊「🔄 即時更新」按鈕於 2～5 秒內抓取當下最新盤中報價：
1. 前往 https://script.google.com 建立新專案（或在 Google Sheet 點「擴充功能 → Apps Script」）。
2. 將 `scripts/gas_market_proxy.gs` 全部內容貼入 `Code.gs` 並儲存。
3. 上方選擇 `testFetch` 點「執行」完成第一次授權並確認抓取成功。
4. 右上角點「**部署 → 新增部署作業**」，類型選「**網頁應用程式**」，執行身分選「**我**」、誰可以存取選「**所有人**」，按部署並複製產生的 `/exec` 網址。
5. 將網址設定到以下任一位置即可啟用按鈕即時更新：
   - GitHub Repo → Settings → Secrets and variables → Actions → Variables 新增 `MARKET_API_URL`（推薦，所有裝置共用）
   - 或直接點 Dashboard 右下角 ⚙️ 設定面板貼上網址（存於該瀏覽器 `localStorage`）

### 本機手動 / Crontab 更新
```bash
# 使用已安裝 yfinance / pandas 的 Python 環境
~/work/strategy_tw30minATR/.venv/bin/python scripts/fetch_market_data.py
```
或在本專案建立虛擬環境：
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python scripts/fetch_market_data.py
```

## Google Sheet 結構

### 待辦事項（`表單回覆 1` / `TODO` 分頁）
| 事項 | 標籤 | 狀態 | 到期日 | 備註 |
|---|---|---|---|---|

- 標籤：工作 / 採買 / 健康 / 投資 / 其他
- 狀態：待辦 / 完成
- 到期日格式：`2026/5/20`

### Fridge 分頁
| 品項 | 狀態 |
|---|---|

- 狀態：充足 / 快用完 / 已用完

## 部署步驟

### 1. Fork / Clone 這個 Repo

### 2. 設定 GitHub Secrets（或 Variables）
- Repo → Settings → Secrets and variables → Actions
- 新增 `GEMINI_API_KEY` = 你的 Gemini API Key
  （取得方式：[Google AI Studio](https://aistudio.google.com/app/apikey)）
- 新增 `SHEET_ID` = 你的 Google Sheet ID

### 3. 修改 config.js（僅名稱）
```js
const CONFIG = {
  GEMINI_KEY: '%%GEMINI_API_KEY%%',   // 不要動，由 Actions 注入
  SHEET_ID:   '%%SHEET_ID%%',         // 不要動，由 Actions 注入
  USER_NAME:  'Judy',                  // ← 改成你的名字
};
```

### 4. 確認 Google Sheet 公開
- Google Sheet → 右上角「共用」
- 改為「知道連結的任何人」→「檢視者」

### 5. 開啟 GitHub Pages
- Repo → Settings → Pages
- Source 選「GitHub Actions」
- Push 到 main branch 即自動 deploy

## 注意事項

- Gemini API Key 與 Sheet ID 透過 GitHub Actions 在 build 時注入，不會出現在原始碼裡
- deploy 後的 `config.js` 在瀏覽器開發者工具仍可看到 Key（靜態網頁的限制）
- 待辦勾選狀態存在瀏覽器 localStorage，清除瀏覽器資料會重置


## local 測試
進到專案目錄
C:\Users\user\Documents\Projects\gitclondir\my-dashboard

啟一個本機靜態伺服器（不要直接雙擊 html）
PowerShell 執行：
python -m http.server 5500

瀏覽器開：
http://localhost:5500

你會看到完整 dashboard，Google Sheet 資料會直接從公開 Sheet 讀取（本機可用 `js/config.local.js` 覆蓋 `SHEET_ID` 與 `GEMINI_KEY`）。