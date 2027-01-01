/* =========================================================
   Nexus — Silnik sygnałów AI (heurystyka edukacyjna)
   Łączy sentyment newsów + dynamikę ceny 24h + indeks Fear & Greed,
   aby generować czytelne sygnały KUP / SPRZEDAJ / TRZYMAJ.
   ========================================================= */

/**
 * Oblicza sygnał oraz polskie uzasadnienie dla każdego aktywa.
 * Zwraca tablicę posortowaną według pewności (confidence).
 */
export function generateAiSignals(assets, newsItems, globalStats) {
  const fearGreed = Number(globalStats?.fearGreedValue ?? 50);
  const now = new Date();

  const signals = assets.map((asset) => {
    const relatedNews = newsItems.filter(
      (n) => n.tickers?.includes(asset.symbol) || n.category === asset.category
    );
    const directNews = newsItems.filter((n) => n.tickers?.includes(asset.symbol));

    // 1. Wynik z wiadomości (waga wyższa dla bezpośrednich wzmianek)
    let newsScore = 0;
    for (const item of relatedNews) {
      const weight = item.tickers?.includes(asset.symbol) ? 2.0 : 0.6;
      if (item.sentiment === 'positive') newsScore += weight;
      if (item.sentiment === 'negative') newsScore -= weight;
    }

    // 2. Wynik momentum z ostatnich 24h
    const ch = Number(asset.change24h || 0);
    let momentumScore = 0;
    if (ch >= 4) momentumScore = 2.0;
    else if (ch >= 1.2) momentumScore = 1.1;
    else if (ch <= -3.5) momentumScore = -2.1;
    else if (ch <= -1.1) momentumScore = -1.1;

    // 3. Kontekst sentymentu makro (Fear & Greed)
    let sentimentBias = 0;
    if (asset.category === 'crypto' || asset.category === 'meme') {
      if (fearGreed >= 76) sentimentBias = -0.5; // ryzyko przegrzania
      else if (fearGreed >= 52) sentimentBias = 0.6;
      else if (fearGreed <= 28) sentimentBias = 0.4; // kontrariański spokój przy skrajnym strachu
      else sentimentBias = -0.4;
    }

    const totalScore = newsScore + momentumScore + sentimentBias;

    let action = 'HOLD';
    if (totalScore >= 1.55) action = 'BUY';
    else if (totalScore <= -1.25) action = 'SELL';

    const rawConfidence = Math.min(92, Math.max(48, Math.round(54 + Math.abs(totalScore) * 11)));
    const topNews = directNews[0] || relatedNews[0];

    // Budowa czytelnego, kontekstowego uzasadnienia po polsku
    const chText = `${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%`;
    let rationale = '';

    if (action === 'BUY') {
      if (topNews && topNews.sentiment === 'positive') {
        rationale = `Pozytywne doniesienia (${topNews.source === 'nexus-digest.local' ? 'przegląd makro' : topNews.source}) współgrają z rosnącym momentum (${chText} / 24h).`;
      } else {
        rationale = `Wyraźna przewaga kupujących w ostatnich 24h (${chText}) przy sprzyjającym otoczeniu rynkowym (Fear & Greed: ${fearGreed}).`;
      }
      if (asset.category === 'meme') {
        rationale += ' Uwaga: memecoiny mają podwyższone ryzyko nagłej korekty.';
      }
    } else if (action === 'SELL') {
      if (topNews && topNews.sentiment === 'negative') {
        rationale = `Negatywny wydźwięk newsów obniża nastroje wokół ${asset.symbol}, a presja podażowa spycha kurs (${chText} / 24h).`;
      } else {
        rationale = `Słabsza dynamika ceny (${chText} / 24h) wskazuje na realizację zysków — model zaleca ostrożność lub redukcję ekspozycji.`;
      }
    } else {
      if (topNews) {
        rationale = `Mieszane sygnały między bieżącymi wiadomościami a zmianą ceny (${chText} / 24h). Lepiej poczekać na wyraźniejsze wybicie kierunku.`;
      } else {
        rationale = `Stabilna konsolidacja kursu (${chText} / 24h) bez istotnego impulsu informacyjnego — utrzymanie pozycji i obserwacja.`;
      }
    }

    return {
      assetId: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      category: asset.category,
      action,
      score: Number(totalScore.toFixed(2)),
      confidence: rawConfidence,
      rationale,
      newsHeadline: topNews ? topNews.title : null,
      updatedAt: now,
    };
  });

  // Sortowanie: najpierw KUP/SPRZEDAJ o najwyższej pewności, potem TRZYMAJ
  const priority = { BUY: 2, SELL: 2, HOLD: 1 };
  return signals.sort((a, b) => priority[b.action] - priority[a.action] || b.confidence - a.confidence);
}
