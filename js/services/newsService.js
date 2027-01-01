/* =========================================================
   Nexus — Serwis wiadomości rynkowych
   GDELT Project API + klasyfikacja kategorii, sentymentu
   i powiązanych tickerów.
   ========================================================= */

import { API_ENDPOINTS } from '../config.js';
import { FALLBACK_NEWS } from '../data/fallbackData.js';

const TICKER_KEYWORDS = {
  BTC: ['bitcoin', 'btc'],
  ETH: ['ethereum', 'ether', 'eth '],
  SOL: ['solana', 'sol '],
  BNB: ['binance', 'bnb'],
  XRP: ['ripple', 'xrp'],
  DOGE: ['dogecoin', 'doge', 'musk'],
  SHIB: ['shiba', 'shib'],
  PEPE: ['pepe'],
  WIF: ['dogwifhat', 'wif'],
  BONK: ['bonk'],
  IBIT: ['blackrock', 'bitcoin etf', 'spot etf', 'ibit'],
  SPY: ['s&p 500', 'sp500', 'wall street', 'fed', 'interest rate'],
  QQQ: ['nasdaq', 'big tech', 'tech stock'],
  GLD: ['gold', 'złot', 'safe haven'],
  NVDA: ['nvidia', 'nvda', 'chip', 'ai chip'],
  AAPL: ['apple', 'iphone', 'aapl'],
  MSFT: ['microsoft', 'msft'],
  TSLA: ['tesla', 'tsla'],
  META: ['meta platforms', 'zuckerberg'],
  AMZN: ['amazon', 'aws'],
  PLTR: ['palantir', 'pltr'],
};

const POSITIVE_WORDS = [
  'surge', 'rally', 'record', 'high', 'bull', 'gain', 'growth', 'inflow', 'approve', 'adoption',
  'boost', 'breakout', 'upgrade', 'profit', 'beat', 'jump', 'soar', 'wzrost', 'rekord', 'napływ',
  'popyt', 'zysk', 'optymizm', 'przebicie', 'wspiera',
];

const NEGATIVE_WORDS = [
  'crash', 'plunge', 'drop', 'fall', 'bear', 'sell-off', 'selloff', 'hack', 'ban', 'lawsuit',
  'sec', 'inflation', 'fear', 'warning', 'delay', 'cut', 'loss', 'spadek', 'korekta', 'ryzyko',
  'ostrze', 'presja', 'strach', 'regulacj', 'panika',
];

export function detectSentiment(text) {
  const lower = String(text || '').toLowerCase();
  let score = 0;
  for (const w of POSITIVE_WORDS) if (lower.includes(w)) score += 1;
  for (const w of NEGATIVE_WORDS) if (lower.includes(w)) score -= 1;
  if (score > 0) return 'positive';
  if (score < 0) return 'negative';
  return 'neutral';
}

function detectTickers(text) {
  const lower = String(text || '').toLowerCase();
  const hits = [];
  for (const [ticker, words] of Object.entries(TICKER_KEYWORDS)) {
    if (words.some((w) => lower.includes(w))) {
      hits.push(ticker);
    }
  }
  return hits.slice(0, 3);
}

function detectCategory(text, tickers) {
  const lower = String(text || '').toLowerCase();
  if (tickers.some((t) => ['DOGE', 'SHIB', 'PEPE', 'WIF', 'BONK'].includes(t)) || lower.includes('meme')) {
    return 'meme';
  }
  if (
    tickers.some((t) => ['NVDA', 'AAPL', 'MSFT', 'TSLA', 'META', 'AMZN', 'PLTR'].includes(t)) ||
    lower.includes('stock') ||
    lower.includes('earnings')
  ) {
    return 'stock';
  }
  if (
    tickers.some((t) => ['SPY', 'QQQ', 'IBIT', 'GLD'].includes(t)) ||
    lower.includes('etf') ||
    lower.includes('fed') ||
    lower.includes('interest rate')
  ) {
    return 'etf';
  }
  return 'crypto';
}

function parseGdeltDate(seendate) {
  const raw = String(seendate || '');
  const match = raw.match(/^(\d{4})(\d{2})(\d{2})T?(\d{2})?(\d{2})?/);
  if (!match) return new Date().toISOString();
  const [, y, m, d, hh = '12', mm = '00'] = match;
  return `${y}-${m}-${d}T${hh}:${mm}:00Z`;
}

/**
 * Pobiera wiadomości ze świata przez GDELT API i uzupełnia kontekst lokalnym zestawem.
 */
export async function fetchMarketNews() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const response = await fetch(API_ENDPOINTS.gdeltNews, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const articles = Array.isArray(data.articles) ? data.articles : [];

    const mapped = articles
      .filter((a) => a.title && /^https?:\/\//i.test(a.url || ''))
      .slice(0, 12)
      .map((a, idx) => {
        const title = String(a.title).trim();
        const tickers = detectTickers(title);
        const category = detectCategory(title, tickers);
        return {
          id: `gdelt-${idx}-${Date.now()}`,
          title,
          summary: `Artykuł zewnętrzny z serwisu ${a.domain || 'światowych mediów'} zaklasyfikowany przez Nexus AI do kategorii ${category.toUpperCase()}.`,
          source: a.domain || 'gdeltproject.org',
          url: a.url,
          category,
          sentiment: detectSentiment(title),
          tickers: tickers.length ? tickers : category === 'stock' ? ['NVDA'] : category === 'etf' ? ['SPY'] : ['BTC'],
          publishedAt: parseGdeltDate(a.seendate),
        };
      });

    if (mapped.length >= 4) {
      // Łączymy świeże artykuły GDELT z wybranymi newsami przekrojowymi (akcje/ETF)
      return {
        source: 'live',
        items: [...mapped.slice(0, 6), ...FALLBACK_NEWS.slice(0, 3)],
      };
    }
    throw new Error('Za mało artykułów');
  } catch {
    return {
      source: 'fallback',
      items: FALLBACK_NEWS.map((n) => ({ ...n })),
    };
  } finally {
    clearTimeout(timer);
  }
}
