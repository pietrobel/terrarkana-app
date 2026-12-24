# TERRARKANA — Il Regno di Sommaterra & Chora ton Ainigmaton

## Struttura monorepo Terrarkana

Il progetto contiene due applicazioni Vite:

- `src/`: l'app principale RPG didattica di Terrarkana.
- `studio-3d/`: editor 3D dei personaggi Terrarkana.

Comandi aggiuntivi:

```bash
# App principale
npm run dev

# Editor 3D, sulla porta 3001
npm run dev:studio

# Build di entrambe le applicazioni
npm run build:all
```

[![React](https://img.shields.io/badge/React-19.0-61dafb.svg?style=flat&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg?style=flat&logo=tailwindcss)](https://tailwindcss.com)
[![100% Client-Side](https://img.shields.io/badge/Architettura-100%25%20Client--Side-10b981.svg)](https://github.com)

**TERRARKANA** è un'applicazione web educativa dedicata alla matematica e alla logica pura, progettata attorno a due grandi regioni fantasy selezionabili dalla schermata iniziale:

- **Ars Mathematica — Regnum Summaterrae (Sommaterra)**: tre grandi tappe narrative (**Livello I – Numeralia: Il Regno dei Numeri**, **Livello II – Arithmos: Le Terre della Conoscenza**, **Livello III – Enigmora: Il Segreto delle Antiche Rune**) con progressione a spirale tra aritmetica, frazioni visive, proporzioni, percentuali, algebra, geometria e problemi a tappe.
- **Ludus Aenigmatum — Chora ton Ainigmaton** *(con capitale Polis ton Ainigmaton)*: 12 santuari dedicati ai 12 veri giochi di logica pura, ciascuno articolato in **10 livelli progressivi × 8 prove deterministiche** fino al Guardiano Finale.

---

## Caratteristiche Principali

- **Navigazione Avventurosa in 7 Passi**: Schermata Regioni → Mappa Pan/Zoom/Touch → Territorio/Tappa → Missioni o Campagna 10 Livelli → Gioco/Widget → Cerimonia di Vittoria → Passaggio al *Prossimo Territorio*.
- **Interazioni Matematiche Autentiche (84 Generatori)**: operazioni in colonna, completamento di caselle, manipolatore visivo di frazioni, laboratorio interattivo di geometria (angoli, Pitagora, solidi), costruttore di espressioni e formule inverse, abbinamento/ordinamento e problemi guidati a tappe.
- **12 Giochi Logici con Campagne 10×8**: Sequenze Numeriche, Matrici Logiche, Equazioni Visive, Bilancia del Mercante, Quadrati Magici 3×3, Fiammiferi a 7 segmenti, Codice Segreto, Sudoku (4×4/6×6/9×9), Nonogram Pixel Art, Tangram Euclideo, Enigma delle 5 Case e Labirinto 2D a Porte Logiche (generazione BFS verificata).
- **PRNG Unico Mulberry32 & Migrazione Salvataggi v3**: determinismo riproducibile tramite seed in tutto il progetto (`src/core/prng.ts`) e migrazione compatibile dei salvataggi storici senza perdita di progressi.
- **Accessibilità & Strumenti PDP/DSA**: mappe zoomabili con alternativa testuale navigabile da tastiera, font ad alta leggibilità, sintesi vocale, calcolatrice/tavola pitagorica integrata e modali ARIA con chiusura gerarchica `Esc`.
- **Area Docente & Privacy**: statistiche per ambito, verifiche stampabili e gestione salvataggi `.json` con **Codici Allievo pseudonimi**.

---

## Sviluppo Locale e Test

### Requisiti
- **Node.js**: v20+ o v22+
- **npm**: v10+

### Comandi
```bash
# Installazione dipendenze
npm install

# Avvio dev server locale (porta 3000)
npm run dev

# Esecuzione suite di test automatici (Core + 84 Generatori + 12 Giochi & 10-Level Campaigns)
npm test

# Esecuzione test end-to-end su browser reale (Playwright Chromium, viewport 16:9 e 9:16)
npm run test:e2e

# Verifica tipi TypeScript
npm run lint

# Build di produzione
npm run build
```

---

## Documentazione Tecnica e Registro del Progetto

La documentazione è separata per responsabilità:
- **[Specifica di Architettura (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)**: struttura dei moduli, organizzazione didattica a spirale, PRNG unico Mulberry32, migrazione v3, accessibilità e modello di sicurezza client-side.
- **[Registro delle Fasi, Stato Attuale e Backlog (`docs/PHASES_AND_BACKLOG.md`)](docs/PHASES_AND_BACKLOG.md)**: cronologia delle fasi completate, stato attuale del progetto e registro delle decisioni approvate.

---

## Nota su Sicurezza e Privacy

Terrarkana opera interamente nel browser (**100% client-side**, senza backend né invio di dati a server esterni).
- Passcode dei territori e password docente sono offuscati lato client esclusivamente come filtro d'uso scolastico in classe e **non** costituiscono una protezione di sicurezza reale.
- I file `.json` di salvataggio sono in chiaro: per l'uso didattico si raccomanda di identificare gli studenti tramite **Codici Allievo pseudonimi** anziché nomi e cognomi reali.

## Licenza

Rilasciato sotto licenza [Apache-2.0](LICENSE).
