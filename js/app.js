/* =========================================================
   Nexus — Główny kontroler aplikacji
   Zarządza stanem, zakładkami, wyszukiwaniem, sortowaniem,
   watchlistą, odświeżaniem danych i silnikiem sygnałów AI.
   ========================================================= */

import { REFRESH_INTERVALS, STORAGE_KEYS } from './config.js';
import { FALLBACK_NEWS } from './data/fallbackData.js';
import { generateAiSignals } from './services/aiSignalEngine.js';
import {
  connectBinanceStream,
  createInitialMarketState,
  fetchCryptoMarkets,
  fetchGlobalStats,
  stepSimulatedEquities,
} from './services/marketService.js';
import { fetchMarketNews } from './services/newsService.js';
import { createChartModalController } from './ui/chartModal.js';
import { formatTime } from './ui/formatters.js';
import {
  renderAcademy,
  renderKpis,
  renderMarketsTable,
  renderNewsGrid,
  renderSignalsPanel,
  renderTickerBar,
} from './ui/renderers.js';

function loadWatchlist() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.watchlist) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveWatchlist(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(list));
  } catch {
    // Brak dostępu do localStorage (np. tryb prywatny)
  }
}

const state = {
  market: createInitialMarketState(),
  news: FALLBACK_NEWS.map((n) => ({ ...n })),
  newsSource: 'fallback',
  signals: [],
  activeView: 'dashboard', // dashboard | signals | news | academy
  activeCategory: 'all',   // all | crypto | meme | etf | stock | watch
  signalFilter: 'ALL',     // ALL | BUY | SELL | HOLD
  newsCategory: 'all',     // all | crypto | meme | etf | stock
  sortBy: 'marketCap',     // marketCap | price | change24h | confidence
  searchQuery: '',
  watchlist: loadWatchlist(),
  pendingWsTicks: new Map(),
};

const dom = {
  searchInput: document.getElementById('searchInput'),
  searchClear: document.getElementById('searchClear'),
  refreshBtn: document.getElementById('refreshBtn'),
  reanalyzeBtn: document.getElementById('reanalyzeBtn'),
  sortSelect: document.getElementById('sortSelect'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  statusTime: document.getElementById('statusTime'),
  watchCount: document.getElementById('watchCount'),
  tickerBar: document.getElementById('tickerBar'),
  kpiGrid: document.getElementById('kpiGrid'),
  marketsBody: document.getElementById('marketsBody'),
  signalsSummary: document.getElementById('signalsSummary'),
  signalsList: document.getElementById('signalsList'),
  newsGrid: document.getElementById('newsGrid'),
  newsBadge: document.getElementById('newsSourceBadge'),
  academyGrid: document.getElementById('academyGrid'),
  viewDashboard: document.getElementById('viewDashboard'),
  viewAcademy: document.getElementById('viewAcademy'),
  marketsSection: document.getElementById('marketsSection'),
  signalsSection: document.getElementById('signalsSection'),
  newsSection: document.getElementById('newsSection'),
  kpiSection: document.getElementById('kpiSection'),
};

const chartModal = createChartModalController();

function getSignalsMap() {
  const map = new Map();
  for (const sig of state.signals) {
    map.set(sig.assetId, sig);
  }
  return map;
}

function getFilteredAssets() {
  const query = state.searchQuery.trim().toLowerCase();
  const sigMap = getSignalsMap();

  const filtered = state.market.assets.filter((asset) => {
    if (state.activeCategory === 'watch') {
      if (!state.watchlist.includes(asset.id)) return false;
    } else if (state.activeCategory !== 'all' && asset.category !== state.activeCategory) {
      return false;
    }
    if (query) {
      return (
        asset.symbol.toLowerCase().includes(query) ||
        asset.name.toLowerCase().includes(query) ||
        asset.category.toLowerCase().includes(query)
      );
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (state.sortBy === 'price') return b.price - a.price;
    if (state.sortBy === 'change24h') return b.change24h - a.change24h;
    if (state.sortBy === 'confidence') {
      return (sigMap.get(b.id)?.confidence ?? 0) - (sigMap.get(a.id)?.confidence ?? 0);
    }
    return (b.marketCap || 0) - (a.marketCap || 0);
  });
}

function recomputeSignals() {
  state.signals = generateAiSignals(state.market.assets, state.news, state.market.global);
}

function updateConnectionStatus() {
  if (!dom.statusDot || !dom.statusText || !dom.statusTime) return;
  if (state.market.liveConnected) {
    dom.statusDot.className = 'status-dot live';
    dom.statusText.textContent = 'LIVE · Binance + CoinGecko';
  } else if (state.market.cryptoSource === 'live') {
    dom.statusDot.className = 'status-dot live';
    dom.statusText.textContent = 'Online · CoinGecko API';
  } else {
    dom.statusDot.className = 'status-dot syncing';
    dom.statusText.textContent = 'Tryb bazowy (fallback)';
  }
  dom.statusTime.textContent = `Akt.: ${formatTime(state.market.lastUpdated)}`;
}

function renderAll(flashedIds = new Set()) {
  const btc = state.market.assets.find((a) => a.symbol === 'BTC');
  const sigMap = getSignalsMap();

  if (dom.watchCount) {
    dom.watchCount.textContent = String(state.watchlist.length);
  }

  renderTickerBar(dom.tickerBar, state.market.assets);
  renderKpis(dom.kpiGrid, state.market.global, btc);
  renderMarketsTable(dom.marketsBody, getFilteredAssets(), sigMap, state.watchlist, flashedIds);
  renderSignalsPanel(dom.signalsSummary, dom.signalsList, state.signals, state.signalFilter);
  renderNewsGrid(dom.newsGrid, state.news, state.newsCategory);

  if (dom.newsBadge) {
    dom.newsBadge.textContent = state.newsSource === 'live' ? 'LIVE · GDELT' : 'PRZEGLĄD BAZOWY';
    dom.newsBadge.className = state.newsSource === 'live' ? 'badge badge-source' : 'badge badge-sim';
  }

  updateConnectionStatus();
}

function applyCategoryUi() {
  document.querySelectorAll('[data-category]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.category === state.activeCategory);
  });
}

function switchView(view) {
  state.activeView = view;
  const isAcademy = view === 'academy';
  if (dom.viewDashboard) dom.viewDashboard.hidden = isAcademy;
  if (dom.viewAcademy) dom.viewAcademy.hidden = !isAcademy;

  document.querySelectorAll('[data-nav-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.navView === view);
  });

  if (view === 'signals' && dom.signalsSection) {
    dom.signalsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (view === 'news' && dom.newsSection) {
    dom.newsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

async function syncAllData() {
  dom.refreshBtn?.classList.add('is-loading');
  try {
    const [marketsRes, globalRes, newsRes] = await Promise.all([
      fetchCryptoMarkets(),
      fetchGlobalStats(),
      fetchMarketNews(),
    ]);

    const equities = state.market.assets.filter((a) => a.category === 'etf' || a.category === 'stock');
    const prevCrypto = state.market.assets.filter((a) => a.category === 'crypto');
    const prevMeme = state.market.assets.filter((a) => a.category === 'meme');

    const nextCrypto = marketsRes.crypto || prevCrypto;
    const nextMeme = marketsRes.meme || prevMeme;

    if (marketsRes.crypto || marketsRes.meme) {
      state.market.cryptoSource = 'live';
    }
    state.market.assets = [...nextCrypto, ...nextMeme, ...equities];
    state.market.global = { ...state.market.global, ...globalRes };
    state.market.lastUpdated = new Date();

    state.news = newsRes.items;
    state.newsSource = newsRes.source;

    recomputeSignals();
    renderAll();
  } finally {
    dom.refreshBtn?.classList.remove('is-loading');
  }
}

function flushBinanceTicks() {
  if (!state.pendingWsTicks.size) return;
  const flashed = new Set();

  for (const asset of state.market.assets) {
    if (asset.category !== 'crypto' && asset.category !== 'meme') continue;
    const tick = state.pendingWsTicks.get(asset.symbol);
    if (!tick) continue;
    // Ochrona przed kolizją tickerów (np. dwa różne tokeny o tym samym symbolu)
    if (asset.price > 0 && Math.abs(tick.price / asset.price - 1) > 0.25) continue;

    if (tick.price !== asset.price) {
      asset.price = tick.price;
      asset.change24h = tick.change24h;
      asset.source = 'live';
      if (asset.sparkline.length > 0) {
        asset.sparkline[asset.sparkline.length - 1] = tick.price;
      }
      flashed.add(asset.id);
    }
  }

  state.pendingWsTicks.clear();
  if (flashed.size) {
    state.market.lastUpdated = new Date();
    renderTickerBar(dom.tickerBar, state.market.assets);
    renderMarketsTable(dom.marketsBody, getFilteredAssets(), getSignalsMap(), state.watchlist, flashed);
    updateConnectionStatus();
  }
}

function bindEvents() {
  // Nawigacja (sidebar + mobile bottom nav)
  document.addEventListener('click', (e) => {
    const watchBtn = e.target.closest('[data-toggle-watch]');
    if (watchBtn) {
      e.stopPropagation();
      const id = watchBtn.dataset.toggleWatch;
      if (state.watchlist.includes(id)) {
        state.watchlist = state.watchlist.filter((x) => x !== id);
      } else {
        state.watchlist = [...state.watchlist, id];
      }
      saveWatchlist(state.watchlist);
      renderAll();
      return;
    }

    const chartTrigger = e.target.closest('[data-open-chart]');
    if (chartTrigger) {
      const id = chartTrigger.dataset.openChart;
      const asset = state.market.assets.find((a) => a.id === id);
      if (asset) {
        chartModal.open(asset, getSignalsMap().get(id));
      }
      return;
    }

    const catBtn = e.target.closest('[data-category]');
    if (catBtn) {
      state.activeCategory = catBtn.dataset.category;
      applyCategoryUi();
      if (state.activeView === 'academy') switchView('dashboard');
      renderMarketsTable(dom.marketsBody, getFilteredAssets(), getSignalsMap(), state.watchlist);
      if (catBtn.closest('.sidebar') && dom.marketsSection) {
        dom.marketsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    const navViewBtn = e.target.closest('[data-nav-view]');
    if (navViewBtn) {
      switchView(navViewBtn.dataset.navView);
      return;
    }

    const sigFilterBtn = e.target.closest('[data-signal-filter]');
    if (sigFilterBtn) {
      state.signalFilter = sigFilterBtn.dataset.signalFilter;
      document.querySelectorAll('[data-signal-filter]').forEach((b) => {
        b.classList.toggle('active', b === sigFilterBtn);
      });
      renderSignalsPanel(dom.signalsSummary, dom.signalsList, state.signals, state.signalFilter);
      return;
    }

    const newsFilterBtn = e.target.closest('[data-news-filter]');
    if (newsFilterBtn) {
      state.newsCategory = newsFilterBtn.dataset.newsFilter;
      document.querySelectorAll('[data-news-filter]').forEach((b) => {
        b.classList.toggle('active', b === newsFilterBtn);
      });
      renderNewsGrid(dom.newsGrid, state.news, state.newsCategory);
    }
  });

  // Obsługa Enter w wierszach tabeli i kartach sygnałów
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const target = e.target.closest('[data-open-chart]');
    if (!target || e.target.matches('button, a')) return;
    const asset = state.market.assets.find((a) => a.id === target.dataset.openChart);
    if (asset) chartModal.open(asset, getSignalsMap().get(asset.id));
  });

  // Wyszukiwarka
  dom.searchInput?.addEventListener('input', () => {
    state.searchQuery = dom.searchInput.value;
    if (dom.searchClear) dom.searchClear.hidden = !state.searchQuery;
    renderMarketsTable(dom.marketsBody, getFilteredAssets(), getSignalsMap(), state.watchlist);
  });

  dom.searchClear?.addEventListener('click', () => {
    state.searchQuery = '';
    if (dom.searchInput) dom.searchInput.value = '';
    dom.searchClear.hidden = true;
    renderMarketsTable(dom.marketsBody, getFilteredAssets(), getSignalsMap(), state.watchlist);
    dom.searchInput?.focus();
  });

  // Sortowanie
  dom.sortSelect?.addEventListener('change', () => {
    state.sortBy = dom.sortSelect.value;
    renderMarketsTable(dom.marketsBody, getFilteredAssets(), getSignalsMap(), state.watchlist);
  });

  // Odświeżenie danych
  dom.refreshBtn?.addEventListener('click', () => {
    syncAllData();
  });

  // Ręczne przeliczenie analizy AI
  dom.reanalyzeBtn?.addEventListener('click', () => {
    dom.reanalyzeBtn.classList.add('is-loading');
    recomputeSignals();
    renderSignalsPanel(dom.signalsSummary, dom.signalsList, state.signals, state.signalFilter);
    renderMarketsTable(dom.marketsBody, getFilteredAssets(), getSignalsMap(), state.watchlist);
    setTimeout(() => dom.reanalyzeBtn?.classList.remove('is-loading'), 450);
  });
}

function init() {
  renderAcademy(dom.academyGrid);
  recomputeSignals();
  applyCategoryUi();
  renderAll();
  bindEvents();

  // Pierwsza synchronizacja z publicznymi API
  syncAllData();

  // WebSocket Binance na żywo dla krypto i memecoinów
  connectBinanceStream({
    onTicks: (tickMap) => {
      for (const [symbol, val] of tickMap.entries()) {
        state.pendingWsTicks.set(symbol, val);
      }
    },
    onStatus: (connected) => {
      state.market.liveConnected = connected;
      updateConnectionStatus();
    },
  });

  setInterval(flushBinanceTicks, REFRESH_INTERVALS.wsUiFlushMs);
  setInterval(() => {
    const flashed = stepSimulatedEquities(state.market.assets);
    if (flashed.size && state.activeView === 'dashboard') {
      renderMarketsTable(dom.marketsBody, getFilteredAssets(), getSignalsMap(), state.watchlist, flashed);
    }
  }, REFRESH_INTERVALS.simTickMs);
  setInterval(syncAllData, REFRESH_INTERVALS.marketsMs);
}

init();
