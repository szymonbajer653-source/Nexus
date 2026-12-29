const PRICES = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=meme-token&order=market_cap_desc&per_page=25&page=1';
const NEWS = 'https://api.gdeltproject.org/api/v2/doc/doc?mode=artlist&format=json&maxrecords=20&sort=datedesc&timespan=3d&query=' +
  encodeURIComponent('(memecoin OR dogecoin OR "shiba inu" OR "crypto regulation" OR "Elon Musk crypto") sourcelang:english');

const $ = id => document.getElementById(id);
let coins = [];

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function showCoins() {
  const q = $('search').value.toLowerCase();
  $('coins').replaceChildren(...coins
    .filter(c => (c.name + ' ' + c.symbol).toLowerCase().includes(q))
    .map(c => {
      const li = el('li');
      const img = el('img'); img.src = c.image; img.alt = '';
      const name = el('div', c.name, 'name');
      name.append(el('small', c.symbol.toUpperCase()));
      const ch = c.price_change_percentage_24h;
      const price = el('div', c.current_price == null ? '—' :
        '$' + c.current_price.toLocaleString('en-US', { maximumSignificantDigits: 5 }), 'price');
      price.append(el('small', ch == null ? '—' : (ch > 0 ? '+' : '') + ch.toFixed(2) + '% / 24h',
        ch > 0 ? 'up' : ch < 0 ? 'down' : ''));
      li.append(img, name, price);
      return li;
    }));
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

async function loadPrices() {
  try {
    coins = await getJSON(PRICES);
    showCoins();
    $('priceStatus').textContent = 'Aktualizacja: ' + new Date().toLocaleTimeString('pl-PL');
  } catch {
    $('priceStatus').textContent = 'Nie udało się pobrać cen. Spróbuj ponownie za minutę.';
  }
}

async function loadNews() {
  try {
    const data = await getJSON(NEWS);
    const list = (data.articles || []).filter(a => /^https?:\/\//.test(a.url));
    $('news').replaceChildren(...list.map(a => {
      const li = el('li');
      const box = el('div', '', 'name');
      const link = el('a', a.title); link.href = a.url; link.target = '_blank'; link.rel = 'noopener';
      const d = (a.seendate || '').slice(0, 8).replace(/(\d{4})(\d\d)(\d\d)/, '$3.$2.$1');
      box.append(link, el('small', a.domain + ', ' + d));
      li.append(box);
      return li;
    }));
    $('newsStatus').textContent = list.length ? '' : 'Brak nowych artykułów.';
  } catch {
    $('newsStatus').textContent = 'Nie udało się pobrać wiadomości. Spróbuj ponownie za minutę.';
  }
}

$('search').addEventListener('input', showCoins);
$('refresh').addEventListener('click', () => { loadPrices(); loadNews(); });
loadPrices();
loadNews();
setInterval(loadPrices, 120000);
setInterval(loadNews, 600000);
