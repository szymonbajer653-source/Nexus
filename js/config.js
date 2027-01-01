/* =========================================================
   Nexus — Konfiguracja API i kategorii rynkowych
   ========================================================= */

export const API_ENDPOINTS = {
  coingeckoMarkets:
    'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&sparkline=true&price_change_percentage=24h',
  coingeckoGlobal: 'https://api.coingecko.com/api/v3/global',
  coingeckoOhlc: (id, days = 7) =>
    `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/ohlc?vs_currency=usd&days=${days}`,
  binanceWs: 'wss://data-stream.binance.vision/ws/!miniTicker@arr',
  binanceKlines: (symbol, interval = '1h', limit = 160) =>
    `https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(symbol)}USDT&interval=${encodeURIComponent(interval)}&limit=${limit}`,
  fearGreed: 'https://api.alternative.me/fng/?limit=1',
  gdeltNews:
    'https://api.gdeltproject.org/api/v2/doc/doc?mode=artlist&format=json&maxrecords=18&sort=datedesc&timespan=3d&query=' +
    encodeURIComponent(
      '(bitcoin OR ethereum OR solana OR memecoin OR dogecoin OR ETF OR "S&P 500" OR nvidia OR fed OR "interest rates") sourcelang:english'
    ),
};

export const REFRESH_INTERVALS = {
  marketsMs: 120_000,   // CoinGecko co 2 min (limity darmowego API)
  globalMs: 180_000,    // Statystyki globalne i Fear & Greed co 3 min
  newsMs: 600_000,      // GDELT news co 10 min
  simTickMs: 3_000,     // Delikatna symulacja zmian dla ETF-ów i spółek bez klucza API
  wsUiFlushMs: 1_200,   // Odświeżanie cen LIVE z WebSocket w interfejsie
};

export const CATEGORY_META = {
  all: { label: 'Wszystkie', shortLabel: 'ALL' },
  crypto: { label: 'Krypto', shortLabel: 'KRYPTO' },
  meme: { label: 'Memecoiny', shortLabel: 'MEME' },
  etf: { label: 'ETF-y', shortLabel: 'ETF' },
  stock: { label: 'Spółki', shortLabel: 'AKCJE' },
  watch: { label: 'Obserwowane', shortLabel: 'WATCH' },
};

export const SIGNAL_META = {
  BUY: { label: 'KUP', cssClass: 'buy', badgeClass: 'badge-buy' },
  SELL: { label: 'SPRZEDAJ', cssClass: 'sell', badgeClass: 'badge-sell' },
  HOLD: { label: 'TRZYMAJ', cssClass: 'hold', badgeClass: 'badge-hold' },
};

export const STORAGE_KEYS = {
  watchlist: 'nexus_watchlist_v1',
};

export const ACADEMY_TOPICS = [
  {
    title: 'Czym jest kryptowaluta i blockchain?',
    body: 'Kryptowaluta to cyfrowy środek wymiany zapisywany w rozproszonym rejestrze (blockchain). Transakcje potwierdzane są przez sieć komputerów bez udziału banku. Pamiętaj: kto straci klucz prywatny lub frazę odzyskiwania (seed phrase), traci dostęp do środków.',
  },
  {
    title: 'Memecoiny — skąd bierze się ogromna zmienność?',
    body: 'Memecoiny opierają się na kulturze internetu, humorze i uwadze społeczności, a nie na realnych przychodach czy technologii. Gdy trend wygasa, spadki potrafią przekroczyć 80–90%. Traktuj je jako aktywa skrajnie wysokiego ryzyka.',
  },
  {
    title: 'Co to jest fundusz ETF?',
    body: 'ETF (Exchange-Traded Fund) to fundusz notowany na giełdzie, który odwzorowuje koszyk aktywów — np. 500 największych spółek z USA (S&P 500), sektor technologiczny (Nasdaq-100), złoto lub cenę Bitcoina (ETF spot). Ułatwia dywersyfikację jedną pozycją.',
  },
  {
    title: 'Jak czytać sygnały bota AI?',
    body: 'Moduł AI w Nexusie łączy sentyment wiadomości rynkowych (słowa kluczowe pozytywne i negatywne), dynamikę ceny 24h oraz ogólny indeks nastrojów (Fear & Greed). Sygnały KUP / SPRZEDAJ / TRZYMAJ to wyłącznie pomoc dydaktyczna — nie zastępują własnej analizy.',
  },
  {
    title: 'Kapitalizacja rynkowa (Market Cap) vs cena jednej jednostki',
    body: 'Niska cena pojedynczego tokena nie oznacza, że jest on „tani”. O wielkości projektu decyduje kapitalizacja = cena × liczba sztuk w obiegu. Sprawdzaj również maksymalną podaż, aby uniknąć rozwodnienia wartości.',
  },
  {
    title: 'Indeks Strachu i Chciwości (Fear & Greed)',
    body: 'Wskaźnik od 0 do 100 opisujący emocje na rynku krypto. Niskie wartości (0–25) oznaczają skrajny strach, a wysokie (75–100) chciwość i przegrzanie rynku. Pomaga ocenić kontekst, ale sam w sobie nie wskazuje momentu zakupu.',
  },
  {
    title: 'Zarządzanie ryzykiem i zasada FOMO',
    body: 'FOMO (Fear Of Missing Out) to impulsywne kupowanie na szczycie wzrostów ze strachu przed utratą okazji. Po spadku o 50% potrzebny jest wzrost o 100%, aby wrócić do zera. Nigdy nie inwestuj środków, których utrata zaburzy Twoje bezpieczeństwo.',
  },
  {
    title: 'Rug pull oraz schemat Pump & Dump',
    body: 'Rug pull to nagłe wycofanie płynności przez twórców projektu, przez co posiadacze nie mogą sprzedać tokenów. Pump & Dump polega na sztucznym nakręcaniu ceny i sprzedaży nowym kupującym. Uważaj na obietnice „pewnego zysku”.',
  },
];
