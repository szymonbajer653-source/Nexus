/* =========================================================
   Nexus — Serwis danych rynkowych
   CoinGecko REST + Binance WebSocket LIVE + Alternative.me
   + bezpieczny fallback i symulacja ticków dla ETF/Akcji.
   ========================================================= */

import { API_ENDPOINTS } from '../config.js';
import {
  FALLBACK_CRYPTO,
  FALLBACK_GLOBAL,
  FALLBACK_MEME,
  SIMULATED_ETFS,
  SIMULATED_STOCKS,
} from '../data/fallbackData.js';

const FEAR_GREED_PL = {
  'Extreme Fear': 'Skrajny strach',
  Fear: 'Strach',
  Neutral: 'Neutralnie',
  Greed: 'Chciwość',
  'Extreme Greed': 'Skrajna chciwość',
};

function cloneAsset(asset) {
  return {
    ...asset,
    sparkline: Array.isArray(asset.sparkline) ? [...asset.sparkline] : [],
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function mapCoinGeckoItem(coin, category) {
  return {
    id: coin.id,
    symbol: String(coin.symbol || '').toUpperCase(),
    name: coin.name || '',
    category,
    price: Number(coin.current_price ?? 0),
    change24h: Number(coin.price_change_percentage_24h ?? 0),
    marketCap: Number(coin.market_cap ?? 0),
    volume24h: Number(coin.total_volume ?? 0),
    image: coin.image || '',
    source: 'live',
    sparkline: Array.isArray(coin.sparkline_in_7d?.price)
      ? coin.sparkline_in_7d.price.filter((_, idx, arr) => idx % Math.max(1, Math.floor(arr.length / 24)) === 0)
      : [],
  };
}

/**
 * Zwraca natychmiastowy stan startowy z danych bazowych.
 */
export function createInitialMarketState() {
  return {
    assets: [
      ...FALLBACK_CRYPTO.map(cloneAsset),
      ...FALLBACK_MEME.map(cloneAsset),
      ...SIMULATED_ETFS.map(cloneAsset),
      ...SIMULATED_STOCKS.map(cloneAsset),
    ],
    global: { ...FALLBACK_GLOBAL },
    liveConnected: false,
    cryptoSource: 'fallback',
    lastUpdated: new Date(),
  };
}

/**
 * Pobiera aktualne ceny kryptowalut i memecoinów z CoinGecko.
 */
export async function fetchCryptoMarkets() {
  const [cryptoRes, memeRes] = await Promise.allSettled([
    fetchJsonWithTimeout(`${API_ENDPOINTS.coingeckoMarkets}&order=market_cap_desc&per_page=12&page=1`),
    fetchJsonWithTimeout(
      `${API_ENDPOINTS.coingeckoMarkets}&category=meme-token&order=market_cap_desc&per_page=10&page=1`
    ),
  ]);

  const EXCLUDED_IDS = new Set([
    'tether', 'usd-coin', 'staked-ether', 'wrapped-bitcoin', 'usds', 'wrapped-steth',
    'wrapped-eeth', 'binance-bridged-usdt-bnb-smart-chain', 'figure-heloc', 'ethena-usde',
    'dai', 'first-digital-usd', 'weth', 'leo-token',
  ]);

  const crypto =
    cryptoRes.status === 'fulfilled' && Array.isArray(cryptoRes.value) && cryptoRes.value.length
      ? cryptoRes.value
          .filter((c) => !EXCLUDED_IDS.has(c.id) && !String(c.symbol || '').includes('_'))
          .slice(0, 8)
          .map((c) => mapCoinGeckoItem(c, 'crypto'))
      : null;

  const meme =
    memeRes.status === 'fulfilled' && Array.isArray(memeRes.value) && memeRes.value.length
      ? memeRes.value.slice(0, 7).map((c) => mapCoinGeckoItem(c, 'meme'))
      : null;

  return { crypto, meme };
}

/**
 * Pobiera globalne metryki rynku krypto oraz indeks Fear & Greed.
 */
export async function fetchGlobalStats() {
  const [globalRes, fngRes] = await Promise.allSettled([
    fetchJsonWithTimeout(API_ENDPOINTS.coingeckoGlobal),
    fetchJsonWithTimeout(API_ENDPOINTS.fearGreed),
  ]);

  const updates = {};

  if (globalRes.status === 'fulfilled' && globalRes.value?.data) {
    const d = globalRes.value.data;
    updates.marketCap = Number(d.total_market_cap?.usd || FALLBACK_GLOBAL.marketCap);
    updates.volume24h = Number(d.total_volume?.usd || FALLBACK_GLOBAL.volume24h);
    updates.btcDominance = Number(d.market_cap_percentage?.btc || FALLBACK_GLOBAL.btcDominance);
    updates.source = 'live';
  }

  if (fngRes.status === 'fulfilled' && Array.isArray(fngRes.value?.data) && fngRes.value.data[0]) {
    const f = fngRes.value.data[0];
    updates.fearGreedValue = Number(f.value ?? FALLBACK_GLOBAL.fearGreedValue);
    updates.fearGreedLabel = FEAR_GREED_PL[f.value_classification] || f.value_classification || 'Neutralnie';
  }

  return updates;
}

/**
 * Łączy się z publicznym strumieniem WebSocket Binance dla krypto na żywo.
 */
export function connectBinanceStream({ onTicks, onStatus }) {
  let socket = null;
  let reconnectTimer = null;
  let closedByUser = false;

  const open = () => {
    if (closedByUser) return;
    try {
      socket = new WebSocket(API_ENDPOINTS.binanceWs);
    } catch {
      onStatus?.(false);
      return;
    }

    socket.onopen = () => onStatus?.(true);

    socket.onmessage = (event) => {
      try {
        const list = JSON.parse(event.data);
        if (!Array.isArray(list)) return;
        const map = new Map();
        for (const item of list) {
          if (item.s && item.s.endsWith('USDT')) {
            const symbol = item.s.slice(0, -4);
            const price = Number(item.c);
            const openPrice = Number(item.o);
            if (price > 0 && openPrice > 0) {
              map.set(symbol, {
                price,
                change24h: ((price - openPrice) / openPrice) * 100,
              });
            }
          }
        }
        onTicks?.(map);
      } catch {
        // Ignorujemy pojedyncze błędne ramki
      }
    };

    socket.onerror = () => {
      onStatus?.(false);
    };

    socket.onclose = () => {
      onStatus?.(false);
      if (!closedByUser) {
        reconnectTimer = setTimeout(open, 5000);
      }
    };
  };

  open();

  return () => {
    closedByUser = true;
    clearTimeout(reconnectTimer);
    if (socket && socket.readyState < 2) {
      socket.close();
    }
  };
}

/**
 * Delikatny ruch symulacyjny wyłącznie dla ETF-ów i spółek giełdowych
 * (oznaczone w UI jako SIM).
 */
export function stepSimulatedEquities(assets) {
  const changed = new Set();
  for (const asset of assets) {
    if (asset.source !== 'sim') continue;
    const drift = (Math.random() - 0.495) * 0.0022;
    const nextPrice = Math.max(0.01, asset.price * (1 + drift));
    const prevPrice = asset.price;
    asset.price = Number(nextPrice.toFixed(nextPrice >= 100 ? 2 : 3));
    asset.change24h = Number((asset.change24h + drift * 100).toFixed(2));
    if (asset.sparkline.length > 0) {
      asset.sparkline[asset.sparkline.length - 1] = asset.price;
    }
    if (asset.price !== prevPrice) {
      changed.add(asset.id);
    }
  }
  return changed;
}

/**
 * Pobiera świece historyczne do wykresu w modalu (Binance -> CoinGecko -> syntetyczne dla SIM).
 */
export async function fetchChartCandles(asset, interval = '1h') {
  if (asset.category === 'crypto' || asset.category === 'meme') {
    // 1. Binance public klines
    try {
      const klines = await fetchJsonWithTimeout(API_ENDPOINTS.binanceKlines(asset.symbol, interval, 120), 6000);
      if (Array.isArray(klines) && klines.length > 10) {
        const lastClose = Number(klines[klines.length - 1][4]);
        // Weryfikacja, czy ticker Binance odpowiada tej samej monecie (różnica < 25%)
        if (!asset.price || Math.abs(lastClose / asset.price - 1) < 0.25) {
          return {
            note: `Świece na żywo z Binance (${asset.symbol}/USDT, ${interval.toUpperCase()})`,
            candles: klines.map((k) => ({
              time: Math.floor(Number(k[0]) / 1000),
              open: Number(k[1]),
              high: Number(k[2]),
              low: Number(k[3]),
              close: Number(k[4]),
            })),
          };
        }
      }
    } catch {
      // Fallback do CoinGecko
    }

    // 2. CoinGecko OHLC fallback
    if (asset.id && !asset.id.startsWith('etf-') && !asset.id.startsWith('stock-')) {
      try {
        const days = interval === '1d' ? 30 : 7;
        const ohlc = await fetchJsonWithTimeout(API_ENDPOINTS.coingeckoOhlc(asset.id, days), 6000);
        if (Array.isArray(ohlc) && ohlc.length > 5) {
          return {
            note: `Dane OHLC z CoinGecko (ostatnie ${days} dni)`,
            candles: ohlc.map((r) => ({
              time: Math.floor(Number(r[0]) / 1000),
              open: Number(r[1]),
              high: Number(r[2]),
              low: Number(r[3]),
              close: Number(r[4]),
            })),
          };
        }
      } catch {
        // Fallback do serii syntetycznej
      }
    }
  }

  // 3. Wykres poglądowy dla ETF/spółek lub w trybie offline
  const stepSeconds =
    interval === '15m' ? 900 : interval === '4h' ? 14_400 : interval === '1d' ? 86_400 : 3_600;
  const count = 80;
  const nowSec = Math.floor(Date.now() / 1000);
  const candles = [];
  const startPrice = asset.price / (1 + (asset.change24h / 100) * (interval === '1d' ? 3.5 : 1.3));
  let prev = startPrice;
  const volScale = asset.category === 'meme' ? 0.028 : asset.category === 'crypto' ? 0.016 : 0.008;

  for (let i = 0; i < count; i++) {
    const progress = i / (count - 1);
    const target = startPrice + (asset.price - startPrice) * progress;
    const seed = (asset.symbol.charCodeAt(0) * 13 + i * 7.3) % 360;
    const noise = Math.sin(seed) * volScale + Math.cos(i * 1.9) * volScale * 0.6;
    const open = prev;
    const close = i === count - 1 ? asset.price : Math.max(asset.price * 0.5, target * (1 + noise));
    const spread = Math.max(Math.abs(close - open), asset.price * volScale * 0.45);
    const high = Math.max(open, close) + spread * (0.4 + Math.abs(Math.sin(i * 2.1)) * 0.5);
    const low = Math.max(asset.price * 0.4, Math.min(open, close) - spread * (0.4 + Math.abs(Math.cos(i * 1.7)) * 0.5));
    candles.push({
      time: nowSec - (count - 1 - i) * stepSeconds,
      open,
      high,
      low,
      close,
    });
    prev = close;
  }

  return {
    note:
      asset.source === 'sim'
        ? `Wykres poglądowy (dane symulowane — bez klucza giełdowego API)`
        : `Wykres awaryjny offline (ostatnie znane kwotowanie)`,
    candles,
  };
}
