/* =========================================================
   Nexus — Modal z interaktywnym wykresem świecowym
   Wykorzystuje Lightweight Charts (CDN) z własnym fallbackiem Canvas.
   ========================================================= */

import { SIGNAL_META } from '../config.js';
import { fetchChartCandles } from '../services/marketService.js';
import { escapeHtml, formatPercent, formatPrice } from './formatters.js';

export function createChartModalController() {
  const backdrop = document.getElementById('chartModal');
  const titleEl = document.getElementById('chartTitle');
  const subtitleEl = document.getElementById('chartSubtitle');
  const priceEl = document.getElementById('chartPrice');
  const changeEl = document.getElementById('chartChange');
  const sourceNoteEl = document.getElementById('chartSourceNote');
  const plotEl = document.getElementById('chartPlot');
  const signalBadgeEl = document.getElementById('chartSignalBadge');
  const signalTextEl = document.getElementById('chartSignalText');
  const closeBtn = document.getElementById('closeChartBtn');
  const tfButtons = Array.from(document.querySelectorAll('[data-tf]'));

  let activeAsset = null;
  let activeInterval = '1h';
  let chartInstance = null;
  let requestSeq = 0;

  function destroyChart() {
    if (chartInstance && typeof chartInstance.remove === 'function') {
      chartInstance.remove();
    }
    chartInstance = null;
    if (plotEl) plotEl.innerHTML = '';
  }

  function renderFallbackCanvas(candles) {
    if (!plotEl) return;
    const canvas = document.createElement('canvas');
    const width = Math.max(320, plotEl.clientWidth || 860);
    const height = Math.max(220, plotEl.clientHeight || 340);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    plotEl.innerHTML = '';
    plotEl.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, width, height);

    if (!candles.length) return;
    const padX = 16;
    const padRight = 72;
    const padY = 20;
    const minPrice = Math.min(...candles.map((c) => c.low));
    const maxPrice = Math.max(...candles.map((c) => c.high));
    const range = maxPrice - minPrice || 1;
    const plotW = width - padX - padRight;
    const plotH = height - padY * 2;

    const toY = (p) => padY + plotH - ((p - minPrice) / range) * plotH;

    // Siatka pozioma
    ctx.strokeStyle = '#1c2633';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#68778a';
    ctx.font = '11px JetBrains Mono, monospace';
    for (let i = 0; i <= 4; i++) {
      const y = padY + (plotH / 4) * i;
      const val = maxPrice - (range / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();
      ctx.fillText(formatPrice(val), width - padRight + 8, y + 4);
    }

    // Świece
    const step = plotW / candles.length;
    const bodyW = Math.max(2, step * 0.62);
    candles.forEach((c, idx) => {
      const cx = padX + idx * step + step / 2;
      const isUp = c.close >= c.open;
      const color = isUp ? '#10b981' : '#f43f5e';
      ctx.strokeStyle = color;
      ctx.fillStyle = color;

      ctx.beginPath();
      ctx.moveTo(cx, toY(c.high));
      ctx.lineTo(cx, toY(c.low));
      ctx.stroke();

      const yOpen = toY(c.open);
      const yClose = toY(c.close);
      const top = Math.min(yOpen, yClose);
      const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
      ctx.fillRect(cx - bodyW / 2, top, bodyW, bodyH);
    });
  }

  async function loadSeries() {
    if (!activeAsset || !backdrop || backdrop.hidden) return;
    const seq = ++requestSeq;
    sourceNoteEl.textContent = 'Ładowanie danych wykresu…';
    destroyChart();

    const result = await fetchChartCandles(activeAsset, activeInterval);
    if (seq !== requestSeq || backdrop.hidden) return;

    sourceNoteEl.textContent = result.note;

    const LWC = window.LightweightCharts;
    if (LWC && typeof LWC.createChart === 'function' && result.candles.length) {
      chartInstance = LWC.createChart(plotEl, {
        autoSize: true,
        layout: {
          background: { color: '#090d12' },
          textColor: '#8d9cb0',
          fontFamily: 'JetBrains Mono, monospace',
        },
        grid: {
          vertLines: { color: '#141d28' },
          horzLines: { color: '#141d28' },
        },
        rightPriceScale: { borderColor: '#1c2633' },
        timeScale: { borderColor: '#1c2633', timeVisible: true },
        crosshair: {
          vertLine: { color: '#33445a' },
          horzLine: { color: '#33445a' },
        },
      });

      const lastClose = result.candles[result.candles.length - 1].close || 1;
      const precision = Math.min(8, Math.max(2, 4 - Math.floor(Math.log10(Math.max(lastClose, 1e-8)))));

      const series = chartInstance.addCandlestickSeries({
        upColor: '#10b981',
        downColor: '#f43f5e',
        wickUpColor: '#10b981',
        wickDownColor: '#f43f5e',
        borderVisible: false,
        priceFormat: {
          type: 'price',
          precision,
          minMove: 10 ** -precision,
        },
      });

      series.setData(result.candles);
      chartInstance.timeScale().fitContent();
    } else {
      renderFallbackCanvas(result.candles);
    }
  }

  function open(asset, signal) {
    if (!asset || !backdrop) return;
    activeAsset = asset;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';

    titleEl.textContent = `${asset.name}`;
    subtitleEl.textContent = asset.symbol;
    priceEl.textContent = formatPrice(asset.price);
    changeEl.textContent = formatPercent(asset.change24h);
    changeEl.className = asset.change24h > 0 ? 'up' : asset.change24h < 0 ? 'down' : 'flat';

    const meta = signal ? SIGNAL_META[signal.action] : SIGNAL_META.HOLD;
    signalBadgeEl.className = `badge ${meta.badgeClass}`;
    signalBadgeEl.textContent = `Nexus AI: ${meta.label} (${signal ? signal.confidence : 50}%)`;
    signalTextEl.textContent = signal
      ? signal.rationale
      : 'Brak wystarczających danych newsowych do wyliczenia szczegółowego uzasadnienia.';

    loadSeries();
  }

  function close() {
    if (!backdrop) return;
    backdrop.hidden = true;
    document.body.style.overflow = '';
    destroyChart();
  }

  closeBtn?.addEventListener('click', close);
  backdrop?.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop && !backdrop.hidden) {
      close();
    }
  });

  tfButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeInterval = btn.dataset.tf || '1h';
      tfButtons.forEach((b) => b.classList.toggle('active', b === btn));
      loadSeries();
    });
  });

  return { open, close };
}
