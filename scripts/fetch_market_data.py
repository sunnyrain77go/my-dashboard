#!/usr/bin/env python3
"""
抓取台灣加權指數 (^TWII) 30分K / 60分K / 日K 資料，
計算均線 (MA) 與布林通道 (BBand 20, 2, ddof=0)，輸出為靜態 JSON 供前端繪圖使用。

參考來源：~/work/strategy_tw30minATR/market_data.py 與 indicators/bband.py
"""
from __future__ import annotations

import json
import math
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pandas as pd
import yfinance as yf

SYMBOL = "^TWII"
NAME = "台灣加權指數"
TZ = ZoneInfo("Asia/Taipei")

TIMEFRAME_CONFIGS = [
    {
        "key": "15m",
        "label": "15分K",
        "interval": "15m",
        "period": "60d",
        "ma_periods": [20, 50, 100],
        "bb_period": 20,
        "bb_std": 2.0,
        "max_bars": 260,
        "is_daily": False,
    },
    {
        "key": "30m",
        "label": "30分K",
        "interval": "30m",
        "period": "60d",
        "ma_periods": [10, 20, 60],
        "bb_period": 20,
        "bb_std": 2.0,
        "max_bars": 260,
        "is_daily": False,
    },
    {
        "key": "60m",
        "label": "60分K",
        "interval": "60m",
        "period": "1y",
        "ma_periods": [20, 50, 100],
        "bb_period": 20,
        "bb_std": 2.0,
        "max_bars": 260,
        "is_daily": False,
    },
    {
        "key": "1d",
        "label": "日K",
        "interval": "1d",
        "period": "5y",
        "ma_periods": [5, 10, 20, 60, 100],
        "bb_period": 20,
        "bb_std": 2.0,
        "max_bars": 360,
        "is_daily": True,
    },
]


def _round_or_none(val: float, digits: int = 2) -> float | None:
    if val is None or (isinstance(val, float) and (math.isnan(val) or math.isinf(val))):
        return None
    if pd.isna(val):
        return None
    return round(float(val), digits)


def _fetch_ohlcv(symbol: str, interval: str, period: str) -> pd.DataFrame:
    """抓取並清理 yfinance OHLCV 資料，時區統一轉為 Asia/Taipei。"""
    df = yf.download(symbol, interval=interval, period=period, progress=False)
    if df.empty:
        raise ValueError(f"{interval} 資料為空")

    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)

    if df.index.tz is not None:
        df.index = df.index.tz_convert("Asia/Taipei")

    df = df[["Open", "High", "Low", "Close", "Volume"]].copy()
    df = df.dropna(subset=["Open", "High", "Low", "Close"])
    df["Volume"] = df["Volume"].fillna(0)
    df = df[~df.index.duplicated(keep="last")].sort_index()
    return df


def _build_timeframe_payload(cfg: dict) -> dict:
    df = _fetch_ohlcv(SYMBOL, cfg["interval"], cfg["period"])
    close = df["Close"].astype(float)

    # 計算均線
    for p in cfg["ma_periods"]:
        df[f"ma{p}"] = close.rolling(p).mean()

    # 計算布林通道 (與 strategy_tw30minATR 一致：ddof=0)
    bb_p = cfg["bb_period"]
    bb_std = cfg["bb_std"]
    bb_mid = close.rolling(bb_p).mean()
    bb_sd = close.rolling(bb_p).std(ddof=0)
    df["bb_upper"] = bb_mid + bb_std * bb_sd
    df["bb_mid"] = bb_mid
    df["bb_lower"] = bb_mid - bb_std * bb_sd

    # 保留最後 N 根供前端呈現（所有指標皆已用完整歷史計算）
    sliced = df.tail(cfg["max_bars"])

    bars = []
    has_volume = False
    for ts, row in sliced.iterrows():
        vol = int(round(float(row["Volume"]))) if not pd.isna(row["Volume"]) else 0
        if vol > 0:
            has_volume = True

        if cfg["is_daily"]:
            time_val: int | str = ts.strftime("%Y-%m-%d")
            label_str = ts.strftime("%Y/%m/%d")
        else:
            time_val = int(ts.timestamp())
            label_str = ts.strftime("%Y/%m/%d %H:%M")

        item = {
            "time": time_val,
            "label": label_str,
            "open": _round_or_none(row["Open"]),
            "high": _round_or_none(row["High"]),
            "low": _round_or_none(row["Low"]),
            "close": _round_or_none(row["Close"]),
            "volume": vol,
            "bb_upper": _round_or_none(row["bb_upper"]),
            "bb_mid": _round_or_none(row["bb_mid"]),
            "bb_lower": _round_or_none(row["bb_lower"]),
        }
        for p in cfg["ma_periods"]:
            item[f"ma{p}"] = _round_or_none(row[f"ma{p}"])
        bars.append(item)

    latest_bar = bars[-1]
    prev_bar = bars[-2] if len(bars) >= 2 else latest_bar
    change = round(latest_bar["close"] - prev_bar["close"], 2)
    change_pct = round((change / prev_bar["close"]) * 100, 2) if prev_bar["close"] else 0.0

    return {
        "label": cfg["label"],
        "interval": cfg["interval"],
        "is_daily": cfg["is_daily"],
        "ma_periods": cfg["ma_periods"],
        "bb_period": bb_p,
        "bb_std": bb_std,
        "has_volume": has_volume,
        "latest": {
            "time": latest_bar["label"],
            "close": latest_bar["close"],
            "change": change,
            "change_pct": change_pct,
        },
        "bars": bars,
    }


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    out_path = repo_root / "data" / "market_data.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)

    payload = {
        "symbol": SYMBOL,
        "name": NAME,
        "updated_at": datetime.now(TZ).strftime("%Y-%m-%d %H:%M:%S"),
        "timezone": "Asia/Taipei",
        "timeframes": {},
    }

    for cfg in TIMEFRAME_CONFIGS:
        print(f"[INFO] 載入 {cfg['label']} ({cfg['interval']}, {cfg['period']})...")
        payload["timeframes"][cfg["key"]] = _build_timeframe_payload(cfg)
        bars_count = len(payload["timeframes"][cfg["key"]]["bars"])
        has_vol = payload["timeframes"][cfg["key"]]["has_volume"]
        print(f"[OK]   {cfg['label']}: {bars_count} 根 K 棒 (has_volume={has_vol})")

    out_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    size_kb = out_path.stat().st_size / 1024
    print(f"[DONE] 已輸出 {out_path} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
