# Registro delle Fasi, Stato Attuale e Backlog — TERRARKANA

Questo documento separa la cronologia evolutiva del progetto e il backlog operativo dalla specifica tecnica di architettura (`docs/ARCHITECTURE.md`).

---

## 1. Cronologia delle Fasi Completate

| Fase | Ambito | Sintesi delle Realizzazioni |
|---|---|---|
| **Fase 1** | Fondamenta Core | Tipizzazioni (`types.ts`), persistenza `localStorage` con chiavi a 2 parole, progressione XP/stelle, obiettivi sbloccabili, sintetizzatore audio Web Audio API. |
| **Fase 2** | Regno di Summaterra | Mappa interattiva dei 12 territori matematici, generatori procedurali con spiegazioni passo-passo e `MathView`. |
| **Fase 3** | Chora ton Ainigmaton & 12 Giochi Logici | Secondo regno dedicato alla logica pura con 12 santuari interattivi e 12 minigiochi completi (handcrafted + procedurali). |
| **Fase 4** | Fisica, Giocabilità & Viewport Adattivo | Revisione tangram (figure significative e posizionamento guidato), controllo giocabilità/fisica di tutti i giochi e adattamento full-screen `16:9` e `9:16`. |
| **Fase 5** | Consolidamento Qualità, Coerenza & Test | Unificazione nomenclatura, PRNG unico Mulberry32, note di sicurezza/privacy, accessibilità mappe da tastiera, test automatici sui 12 giochi logici e separazione documentazione. |
| **Fase 6** | Audit Accessibilità & Test Browser E2E | Semantica ARIA completa, `Escape` gerarchico su tutte le modali `Teoria`, navigazione da tastiera del Tangram e suite Playwright Chromium `16:9` / `9:16`. |
| **Fase 7** | Potenziamento Completo: Doppia Regione, Tappe a Spirale, Widget Interattivi & Campagne 10×8 | Schermata iniziale a doppia regione (`RegionSelectionScreen`), flusso in 7 passi con *Prossimo Territorio*, ristrutturazione a spirale in **Numeralia / Arithmos / Enigmora** (Geometria nei 3 livelli, banner dinamico di tappa su mappa) con **6 widget matematici interattivi**, migrazione lossless v2->v3, campagne deterministiche **10 livelli × 8 prove** per ciascuno dei 12 giochi logici (incluso Labirinto 2D BFS, Guardiano Finale, difficoltà e ricompense per tutti i santuari) e asset SVG fantasy dedicati. |

---

## 2. Registro delle Decisioni Approvate

| # | Decisione Approvata | Esito e Implementazione |
|---|---|---|
| **1** | **Nomenclatura unica**: prodotto `TERRARKANA – Il Regno di Sommaterra`, regioni `Ars Mathematica (Regnum Summaterrae)` e `Ludus Aenigmatum (Chora ton Ainigmaton)`. | **Completata** su `index.html`, `public/manifest.webmanifest`, intestazioni, modali, dashboard docente, generatori e commenti. Mantenuto `Polis ton Ainigmaton` come capitale interna della regione logica. |
| **2** | **Ruolo di Fibonacci**: correggere `"Calcistore"` in `"Calcolatore"`. | **Completata** in `src/config/characters.config.ts` e `src/components/PartyHUD.tsx`. |
| **3** | **PRNG unico (Mulberry32)** in tutto il progetto. | **Completata**: nessun utilizzo di `Math.random()` in `src/`. Aggiunti `nextInt` e `nextBoolean` su `PRNG` per copertura uniforme dei 12 giochi. |
| **4** | **Sicurezza e Privacy**: disclaimer offuscamento client-side e Codici Allievo nei salvataggi. | **Completata** in `TeacherDashboard.tsx`, `passwords.config.ts`, `saveKeys.config.ts` e `persistence.ts`. |
| **5** | **Accessibilità delle mappe**: alternativa testuale navigabile da tastiera e screen reader. | **Completata** in `CanvasMap.tsx` e `LogicCanvasMap.tsx` con drawer **Elenco**, navigazione `Tab`/`Frecce`/`Invio`/`Esc`. |
| **6** | **Schermata Iniziale, 3 Tappe a Spirale & Widget Interattivi**. | **Completata**: creata `RegionSelectionScreen.tsx`, configurate le tappe **Numeralia / Arithmos / Enigmora** (`chapters.config.ts`), 84 generatori registrati con 6 widget reali (operazioni in colonna, frazioni visive, geometria interattiva, espressioni, abbinamento/ordinamento, problemi a tappe) e rimozione totale di diciture scolastiche improprie. |
| **7** | **12 Giochi Logici con Campagna 10 Livelli × 8 Prove**. | **Completata**: ogni santuario offre esclusivamente il proprio gioco con progressione sbloccabile `Livello 1..10` fino al **Guardiano Finale** e generazione deterministica verificata da `logicGames.test.ts`. |
| **8** | **Retrocompatibilità e Migrazione Salvataggi v3**. | **Completata**: `persistence.ts` migra automaticamente i salvataggi v1/v2 sui nuovi territori senza azzerare i progressi degli utenti. |

---

## 3. Stato Attuale e Backlog

### Stato Attuale
- **Build & Type-check (`npm run build`, `npm run lint`)**: compilazione Vite e controllo `tsc --noEmit` verdi con 0 errori.
- **Suite Automatica Node (`npm test`)**: `core.test.ts` (9/9), `generators.test.ts` (84 generatori × 3 difficoltà, distribuzione spirale) e `logicGames.test.ts` (12 giochi × 10 livelli, 5 motori, Labirinto 2D BFS) verdi al 100%.
- **Suite Browser E2E (`npm run test:e2e`)**: verifica completa su desktop `1280×720`, `1440×900` e mobile `390×844` per Doppia Regione, 3 Tappe, Widget Interattivi, Campagna 10 Livelli, 12 Minigiochi, Accessibilità e Area Docente.

### Backlog (Prossimi Miglioramenti Valutabili)
- **Nessuno step pendente bloccante**: tutte le fasi e i potenziamenti richiesti sono implementati e verificati. Eventuali estensioni future restano facoltative (es. ulteriori illustrazioni PNG dedicate per ciascun santuario o nuove prove a tappe tematiche).
