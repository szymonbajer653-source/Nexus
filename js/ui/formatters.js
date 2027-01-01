/* =========================================================
   Nexus — Formatowanie liczb, dat i bezpieczny escape HTML
   ========================================================= */

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return char;
    }
  });
}

export function formatPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '—';
  if (num >= 1000) {
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (num >= 1) {
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (num >= 0.01) {
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 4 });
  }
  return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 7 });
}

export function formatCompactUsd(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '—';
  if (num >= 1e12) return '$' + (num / 1e12).toFixed(2) + ' bln';
  if (num >= 1e9) return '$' + (num / 1e9).toFixed(1) + ' mld';
  if (num >= 1e6) return '$' + (num / 1e6).toFixed(1) + ' mln';
  return '$' + num.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export function formatPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `${num > 0 ? '+' : ''}${num.toFixed(2)}%`;
}

export function formatTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatRelativeTime(isoDate) {
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return '';
  const diffMin = Math.max(1, Math.round((Date.now() - time) / 60_000));
  if (diffMin < 60) return `${diffMin} min temu`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `${diffH} godz. temu`;
  const diffD = Math.round(diffH / 24);
  return `${diffD} dn. temu`;
}

export function safeExternalUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Nieprawidłowy URL
  }
  return '#';
}
