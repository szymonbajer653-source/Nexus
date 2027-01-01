/* =========================================================
   Nexus — Renderery elementów interfejsu
   ========================================================= */

import { ACADEMY_TOPICS, CATEGORY_META, SIGNAL_META } from '../config.js';
import {
  escapeHtml,
  formatCompactUsd,
  formatPercent,
  formatPrice,
  formatRelativeTime,
  formatTime,
  safeExternalUrl,
} from './formatters.js';

function buildSparklineSvg(points, isUp, className = 'row-spark') {
  if (!Array.isArray(points) || points.length < 2) {
    return '';
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const w = 78;
  const h = 24;
  const coords = points
    .map((v, i) => {
      const x = ((i / (points.length - 1)) * w).toFixed(1);
      const y = (h - 2 - ((v - min) / span) * (h - 4)).toFixed(1);
      return `${x},${y}`;
    })
    .join(' ');
  const color = isUp ? '#34d399' : '#fb7185';
  return `<svg class="${className}" viewBox="0 0 ${w} ${h}" aria-hidden="true" fill="none">
    <polyline points="${coords}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`;
}

export function renderTickerBar(container, assets) {
  if (!container) return;
  const featured = assets.slice(0, 12);
  const html = featured
    .map((asset) => {
      const dir = asset.change24h > 0 ? 'up' : asset.change24h < 0 ? 'down' : 'flat';
      return `<button type="button" class="ticker-item" data-open-chart="${escapeHtml(asset.id)}" title="Otwórz wykres ${escapeHtml(asset.symbol)}">
        <span class="ticker-symbol">${escapeHtml(asset.symbol)}</span>
        <span class="ticker-price">${escapeHtml(formatPrice(asset.price))}</span>
        <span class="ticker-change ${dir}">${escapeHtml(formatPercent(asset.change24h))}</span>
      </button>`;
    })
    .join('');
  container.innerHTML = `<div class="ticker-track">${html}</div>`;
}

export function renderKpis(container, globalStats, btcAsset) {
  if (!container) return;
  const fg = Math.max(0, Math.min(100, Number(globalStats.fearGreedValue ?? 50)));
  const fgColor = fg >= 60 ? '#10b981' : fg <= 35 ? '#f43f5e' : '#f59e0b';
  const btcUp = (btcAsset?.change24h ?? 0) >= 0;
  const btcSpark = buildSparklineSvg(btcAsset?.sparkline || [], btcUp, 'kpi-spark');

  container.innerHTML = `
    <article class="kpi-card">
      <div class="kpi-label">
        <span>Kapitalizacja Krypto</span>
        <span class="badge ${globalStats.source === 'live' ? 'badge-source' : 'badge-sim'}">${globalStats.source === 'live' ? 'LIVE' : 'BAZA'}</span>
      </div>
      <div class="kpi-value-row">
        <strong class="kpi-value">${escapeHtml(formatCompactUsd(globalStats.marketCap))}</strong>
        ${btcSpark}
      </div>
      <div class="kpi-foot">Trend 7d (BTC): <span class="${btcUp ? 'up' : 'down'} mono">${escapeHtml(formatPercent(btcAsset?.change24h ?? 0))}</span></div>
    </article>

    <article class="kpi-card">
      <div class="kpi-label">
        <span>Wolumen 24h</span>
      </div>
      <div class="kpi-value-row">
        <strong class="kpi-value">${escapeHtml(formatCompactUsd(globalStats.volume24h))}</strong>
      </div>
      <div class="kpi-foot">Łączny obrót na rynkach krypto</div>
    </article>

    <article class="kpi-card">
      <div class="kpi-label">
        <span>Dominacja BTC</span>
      </div>
      <div class="kpi-value-row">
        <strong class="kpi-value">${Number(globalStats.btcDominance ?? 0).toFixed(1)}%</strong>
      </div>
      <div class="kpi-foot">Udział Bitcoina w całym rynku</div>
    </article>

    <article class="kpi-card">
      <div class="kpi-label">
        <span>Fear &amp; Greed Index</span>
      </div>
      <div class="kpi-value-row">
        <strong class="kpi-value" style="color: ${fgColor}">${fg} / 100</strong>
        <svg class="kpi-gauge" viewBox="0 0 56 32" aria-hidden="true" fill="none">
          <path d="M5 28a23 23 0 0146 0" stroke="#1f2937" stroke-width="5" stroke-linecap="round" />
          <path d="M5 28a23 23 0 0146 0" stroke="${fgColor}" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${fg} 100" />
        </svg>
      </div>
      <div class="kpi-foot">Sentyment: <strong>${escapeHtml(globalStats.fearGreedLabel || 'Neutralnie')}</strong></div>
    </article>
  `;
}

function renderAssetIcon(asset) {
  if (asset.image && /^https?:\/\//i.test(asset.image)) {
    return `<img class="asset-icon" src="${escapeHtml(asset.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`;
  }
  const letters = escapeHtml((asset.symbol || '?').slice(0, 3));
  return `<span class="asset-icon cat-${escapeHtml(asset.category)}" aria-hidden="true">${letters}</span>`;
}

export function renderMarketsTable(tbody, assets, signalsById, watchlist, flashedIds = new Set()) {
  if (!tbody) return;
  if (!assets.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state">Brak aktywów pasujących do wybranych filtrów.</td></tr>`;
    return;
  }

  tbody.innerHTML = assets
    .map((asset) => {
      const dir = asset.change24h > 0 ? 'up' : asset.change24h < 0 ? 'down' : 'flat';
      const signal = signalsById.get(asset.id);
      const signalMeta = signal ? SIGNAL_META[signal.action] : SIGNAL_META.HOLD;
      const isSaved = watchlist.includes(asset.id);
      const catLabel = CATEGORY_META[asset.category]?.shortLabel || asset.category.toUpperCase();
      const flash = flashedIds.has(asset.id)
        ? asset.change24h >= 0
          ? 'price-flash-up'
          : 'price-flash-down'
        : '';
      const sourceBadge =
        asset.source === 'live'
          ? '<span class="badge badge-source" title="Dane na żywo">LIVE</span>'
          : asset.source === 'sim'
            ? '<span class="badge badge-sim" title="Kwotowania symulowane dla ETF/akcji (brak klucza API)">SIM</span>'
            : '<span class="badge badge-sim" title="Ostatnie zapisane kwotowanie">BAZA</span>';

      return `<tr data-open-chart="${escapeHtml(asset.id)}" tabindex="0" aria-label="Pokaż wykres dla ${escapeHtml(asset.name)}">
        <td>
          <div class="asset-cell">
            ${renderAssetIcon(asset)}
            <div class="asset-name-wrap">
              <div class="asset-symbol-row">
                <span class="asset-symbol">${escapeHtml(asset.symbol)}</span>
                <span class="cat-pill">${escapeHtml(catLabel)}</span>
                ${sourceBadge}
              </div>
              <span class="asset-name">${escapeHtml(asset.name)}</span>
            </div>
          </div>
        </td>
        <td class="num"><span class="price-val ${flash}">${escapeHtml(formatPrice(asset.price))}</span></td>
        <td class="num"><span class="change-val ${dir}">${escapeHtml(formatPercent(asset.change24h))}</span></td>
        <td class="num hide-mobile"><span class="cap-val">${escapeHtml(formatCompactUsd(asset.marketCap))}</span></td>
        <td class="num hide-mobile hide-laptop">${buildSparklineSvg(asset.sparkline, asset.change24h >= 0)}</td>
        <td>
          <span class="badge ${signalMeta.badgeClass}" title="Pewność modelu: ${signal ? signal.confidence : 50}%">
            ${escapeHtml(signalMeta.label)}
          </span>
        </td>
        <td class="num">
          <button type="button" class="watch-btn ${isSaved ? 'saved' : ''}" data-toggle-watch="${escapeHtml(asset.id)}" aria-label="${isSaved ? 'Usuń z obserwowanych' : 'Dodaj do obserwowanych'}" title="${isSaved ? 'Usuń z obserwowanych' : 'Obserwuj'}">
            <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 3z" />
            </svg>
          </button>
        </td>
      </tr>`;
    })
    .join('');
}

export function renderSignalsPanel(summaryEl, listEl, signals, filterAction = 'ALL') {
  if (!summaryEl || !listEl) return;

  const buyCount = signals.filter((s) => s.action === 'BUY').length;
  const sellCount = signals.filter((s) => s.action === 'SELL').length;
  const holdCount = signals.filter((s) => s.action === 'HOLD').length;

  summaryEl.innerHTML = `
    <div class="signal-stat">
      <strong class="up">${buyCount}</strong>
      <span>KUP</span>
    </div>
    <div class="signal-stat">
      <strong class="down">${sellCount}</strong>
      <span>SPRZEDAJ</span>
    </div>
    <div class="signal-stat">
      <strong style="color: var(--signal-hold-bright)">${holdCount}</strong>
      <span>TRZYMAJ</span>
    </div>
  `;

  const visible =
    filterAction === 'ALL' ? signals : signals.filter((s) => s.action === filterAction);

  if (!visible.length) {
    listEl.innerHTML = `<div class="empty-state">Brak sygnałów dla wybranego filtra.</div>`;
    return;
  }

  listEl.innerHTML = visible
    .slice(0, 10)
    .map((sig) => {
      const meta = SIGNAL_META[sig.action] || SIGNAL_META.HOLD;
      return `<article class="signal-card" data-open-chart="${escapeHtml(sig.assetId)}" tabindex="0">
        <div class="signal-card-top">
          <div class="signal-asset">
            <strong>${escapeHtml(sig.symbol)}</strong>
            <small>${escapeHtml(sig.name)}</small>
          </div>
          <span class="badge ${meta.badgeClass}">${escapeHtml(meta.label)}</span>
        </div>
        <p class="signal-reason">${escapeHtml(sig.rationale)}</p>
        <div class="signal-card-bottom">
          <div class="confidence-wrap" title="Poziom pewności modelu heurystycznego">
            <span>Pewność</span>
            <div class="confidence-track">
              <div class="confidence-fill ${meta.cssClass}" style="width: ${sig.confidence}%"></div>
            </div>
            <span class="mono">${sig.confidence}%</span>
          </div>
          <span class="mono">${escapeHtml(formatTime(sig.updatedAt))}</span>
        </div>
      </article>`;
    })
    .join('');
}

export function renderNewsGrid(container, newsItems, category = 'all') {
  if (!container) return;
  const visible =
    category === 'all' ? newsItems : newsItems.filter((n) => n.category === category);

  if (!visible.length) {
    container.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Brak wiadomości w tej kategorii.</div>`;
    return;
  }

  container.innerHTML = visible
    .map((item) => {
      const sentMeta =
        item.sentiment === 'positive'
          ? { label: 'Pozytywny', cls: 'badge-buy' }
          : item.sentiment === 'negative'
            ? { label: 'Negatywny', cls: 'badge-sell' }
            : { label: 'Neutralny', cls: 'badge-neutral' };

      const catLabel = CATEGORY_META[item.category]?.label || item.category;
      const tags = (item.tickers || [])
        .map((t) => `<span class="ticker-tag">${escapeHtml(t)}</span>`)
        .join('');

      return `<article class="news-card">
        <div class="news-card-top">
          <span class="badge ${sentMeta.cls}">${sentMeta.label}</span>
          <span class="cat-pill">${escapeHtml(catLabel)}</span>
        </div>
        <h3 class="news-title">
          <a href="${escapeHtml(safeExternalUrl(item.url))}" target="_blank" rel="noopener noreferrer">
            ${escapeHtml(item.title)}
          </a>
        </h3>
        <p class="news-summary">${escapeHtml(item.summary)}</p>
        <div class="news-footer">
          <div class="news-tags">${tags}</div>
          <span>${escapeHtml(item.source)} · ${escapeHtml(formatRelativeTime(item.publishedAt))}</span>
        </div>
      </article>`;
    })
    .join('');
}

export function renderAcademy(container) {
  if (!container) return;
  container.innerHTML = ACADEMY_TOPICS.map(
    (topic, index) => `<details class="academy-card" ${index < 2 ? 'open' : ''}>
      <summary>${escapeHtml(topic.title)}</summary>
      <p>${escapeHtml(topic.body)}</p>
    </details>`
  ).join('');
}
