# Nexus — Dashboard finansowy z botem AI

Nowoczesny, szybki i w pełni responsywny dashboard finansowy stworzony do śledzenia **kryptowalut, memecoinów, ETF-ów oraz spółek giełdowych** w jednym miejscu — z wbudowanym silnikiem analizującym wiadomości rynkowe i generującym edukacyjne sygnały **KUP / SPRZEDAJ / TRZYMAJ**.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript_ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Status](https://img.shields.io/badge/Status-Aktywny_rozwój-10B981?style=for-the-badge)
![License](https://img.shields.io/badge/Licencja-MIT-38BDF8?style=for-the-badge)

---

## ✨ Główne funkcje

- **Ceny na żywo (LIVE):** Publiczny strumień WebSocket **Binance** + dane rynkowe **CoinGecko** dla kryptowalut i memecoinów, z automatycznym odświeżaniem oraz płynnym trybem awaryjnym (fallback) przy limitach API.
- **4 klasy aktywów w jednym panelu:** Zakładki i filtry dla **Krypto**, **Memecoinów**, **ETF-ów** (`SPY`, `QQQ`, `IBIT`, `VOO`, `GLD`, `ARKK`) oraz **Spółek giełdowych** (`NVDA`, `AAPL`, `MSFT`, `TSLA`, `META`, `AMZN`, `PLTR`). *(ETF-y i spółki korzystają z jawnie oznaczonych kwotowań symulowanych `SIM`, aby projekt działał od razu bez płatnych kluczy API).*
- **Wskaźniki makro (KPI):** Kapitalizacja całego rynku krypto, wolumen 24h, dominacja BTC (ze sparkline'em 7d) oraz **Fear & Greed Index** (Alternative.me) w formie wizualnego wskaźnika.
- **Moduł sygnałów Nexus AI Bot:** Heurystyczny silnik ocenia sentyment wiadomości, dynamikę ceny 24h oraz indeks nastrojów, generując sygnały **KUP / SPRZEDAJ / TRZYMAJ** wraz z poziomem pewności i czytelnym uzasadnieniem po polsku.
- **Wiadomości rynkowe:** Agregacja nagłówków z **GDELT Project API** z automatyczną klasyfikacją sentymentu (*Pozytywny / Negatywny / Neutralny*), kategorii i powiązanych tickerów.
- **Interaktywne wykresy świecowe:** Po kliknięciu w dowolne aktywo otwiera się modal z wykresem (`15m`, `1H`, `4H`, `1D`) opartym o **Lightweight Charts** (z własnym fallbackiem Canvas).
- **Lista obserwowanych (Watchlist) i Akademia:** Zapisywanie ulubionych aktywów w `localStorage` oraz przystępny słownik pojęć dla początkujących.
- **Wyszukiwanie, sortowanie i pełna responsywność:** Działa płynnie na komputerze, tablecie i telefonie (dedykowana nawigacja dolna na mobile).

---

## 🛠️ Stack technologiczny

Projekt został celowo zbudowany w architekturze **zero-build** (bez `node_modules` i skomplikowanej konfiguracji), dzięki czemu uruchamia się błyskawicznie i jest gotowy do natychmiastowego wdrożenia na GitHub Pages lub Vercel:

- **Struktura:** semantyczny HTML5
- **Stylowanie:** modularny Vanilla CSS (zmienne CSS, responsywny CSS Grid & Flexbox, ciemny motyw fintech)
- **Logika:** natywne moduły JavaScript ES6 (`import`/`export`)
- **Wykresy:** TradingView Lightweight Charts (CDN) + własny renderer HTML5 Canvas
- **Źródła danych:** CoinGecko REST API, Binance Public WebSocket & Klines, Alternative.me Fear & Greed API, GDELT Project API

---

## 📁 Struktura projektu

```text
Nexus/
├── index.html                    # Główny dokument HTML5 i struktura widoków
├── css/
│   ├── variables.css             # Tokeny design systemu (kolory, typografia, cienie)
│   ├── layout.css                # Układ aplikacji, sidebar, topbar, responsive grid
│   └── components.css            # Karty KPI, tabela, sygnały AI, newsy, modal wykresu
├── js/
│   ├── config.js                 # Endpointy API, interwały, kategorie i baza Akademii
│   ├── data/
│   │   └── fallbackData.js       # Dane bazowe (fallback oraz ETF-y / spółki SIM)
│   ├── services/
│   │   ├── marketService.js      # CoinGecko, Binance WebSocket, Fear & Greed, świece
│   │   ├── newsService.js        # GDELT API, kategoryzacja i wykrywanie sentymentu
│   │   └── aiSignalEngine.js     # Silnik sygnałów KUP / SPRZEDAJ / TRZYMAJ
│   ├── ui/
│   │   ├── formatters.js         # Formatowanie cen, dat i bezpieczny escape HTML
│   │   ├── renderers.js          # Renderowanie tickera, KPI, tabeli, AI i newsów
│   │   └── chartModal.js         # Modal wykresu świecowego (LWC + Canvas fallback)
│   └── app.js                    # Główny kontroler stanu i zdarzeń
├── assets/
│   └── favicon.svg               # Ikona wektorowa marki Nexus
├── .github/
│   └── workflows/
│       └── deploy.yml            # Automatyczny deploy na GitHub Pages
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🚀 Uruchomienie krok po kroku

### Lokalnie

Ze względu na wykorzystanie natywnych modułów ES (`<script type="module">`), uruchamiaj projekt przez lokalny serwer HTTP:

1. Sklonuj repozytorium:
   ```bash
   git clone https://github.com/szymonbajer653-source/Nexus.git
   cd Nexus
   ```
2. Uruchom lokalny serwer (wybierz jedną opcję):
   - **Python 3:**
     ```bash
     python3 -m http.server 8080
     ```
   - **Node.js (`npx serve`):**
     ```bash
     npx serve .
     ```
   - **VS Code:** zainstaluj rozszerzenie **Live Server** i kliknij *Go Live* na pliku `index.html`.
3. Otwórz w przeglądarce `http://localhost:8080`.

### Wdrożenie na GitHub Pages

1. Wejdź w ustawienia repozytorium: **Settings → Pages**.
2. W sekcji *Build and deployment → Source* wybierz **GitHub Actions** (gotowy plik `.github/workflows/deploy.yml` jest już w repozytorium).
3. Po każdym `git push` na gałąź `main` strona wdroży się automatycznie pod adresem:
   `https://szymonbajer653-source.github.io/Nexus/`

### Wdrożenie na Vercel

1. Zaloguj się na [vercel.com](https://vercel.com) i kliknij **Add New → Project**.
2. Zaimportuj repozytorium `szymonbajer653-source/Nexus`.
3. Framework preset ustaw na **Other** (bez komendy buildu, katalog wyjściowy `.`) i kliknij **Deploy**.

---

## 📸 Screenshots / Demo

> **Live Demo:** *dodaj link po włączeniu GitHub Pages / Vercel*

<!--
Aby dodać zrzuty ekranu, wrzuć pliki PNG do folderu assets/screenshots/ i odkomentuj poniższe linie:

![Nexus — Pulpit główny](./assets/screenshots/desktop-dashboard.png)
![Nexus — Sygnały AI i wykres](./assets/screenshots/chart-modal.png)
![Nexus — Widok mobilny](./assets/screenshots/mobile-view.png)
-->

---

## ⚠️ Disclaimer (charakter edukacyjny)

Wszystkie informacje, kwotowania (w tym dane symulowane `SIM` dla ETF-ów i spółek), analizy wiadomości oraz sygnały bota AI (**KUP / SPRZEDAJ / TRZYMAJ**) prezentowane w projekcie **Nexus** mają charakter **wyłącznie edukacyjny i informacyjny**. Projekt nie stanowi porady inwestycyjnej, finansowej ani rekomendacji kupna lub sprzedaży jakichkolwiek instrumentów finansowych. Inwestowanie w kryptowaluty, memecoiny i akcje wiąże się z wysokim ryzykiem utraty środków.

---

## 👤 Autor i kontakt

- **Autor:** [@szymonbajer653-source](https://github.com/szymonbajer653-source)
- **Repozytorium:** [github.com/szymonbajer653-source/Nexus](https://github.com/szymonbajer653-source/Nexus)
- **Licencja:** [MIT](./LICENSE)

Masz pomysł na nową funkcję albo znalazłeś błąd? Otwórz **Issue** lub prześlij **Pull Request**!
