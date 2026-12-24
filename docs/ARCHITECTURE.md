# Specifica di Architettura — TERRARKANA

Questo documento descrive l'architettura tecnica corrente dell'applicazione educativa **TERRARKANA – Il Regno di Sommaterra**, articolata nella schermata iniziale a doppia regione (**Ars Mathematica — Regnum Summaterrae** e **Ludus Aenigmatum — Chora ton Ainigmaton**).

---

## 1. Stack Tecnologico

| Livello | Tecnologia | Ruolo |
|---|---|---|
| **UI & Rendering** | React 19 + TypeScript | Componenti funzionali, hook, tipizzazione rigorosa |
| **Build & Dev Server** | Vite | Bundling ESM, asset statici e server locale su porta `3000` |
| **Stile** | Tailwind CSS v4 (`src/index.css`) | Layout full-viewport responsivo `16:9` (desktop/tablet) e `9:16` (mobile) |
| **Iconografia & Formule** | `lucide-react`, `MathView`, `FantasySvgArt` | Icone vettoriali, stemmi araldici SVG, ritratti NPC e rendering matematico |
| **Audio** | Web Audio API (`src/core/sound.ts`) | Effetti sonori procedurali locali e musica ambientale fantasy |
| **Test Runner** | `tsx` + `@playwright/test` | Suite Node (`core`, `generators`, `logicGames`) e verifica browser E2E (`16:9` / `9:16`) |

---

## 2. Architettura di Navigazione (7 Passi)

1. **Schermata Iniziale (`START` · `RegionSelectionScreen.tsx`)**: presentazione illustrata delle due grandi regioni **Ars Mathematica (Summaterra)** e **Ludus Aenigmatum (Chora ton Ainigmaton)** con accesso rapido a ripresa viaggio, profilo eroe, trofei e area docente.
2. **Mappa Illustrata della Regione (`MAP`)**:
   - **Summaterra (`CanvasMap.tsx`)**: mappa generale + mappe dedicate per le 3 grandi tappe narrative (**I · Numeralia**, **II · Arithmos**, **III · Enigmora**), con zoom, trascinamento touch/mouse e alternativa testuale da tastiera.
   - **Chora ton Ainigmaton (`LogicCanvasMap.tsx`)**: mappa dell'arcipelago con i **12 santuari logici** attorno alla capitale *Polis ton Ainigmaton*.
3. **Selezione della Tappa o Territorio (`TerritoryModal.tsx`)**: cronaca, custode interattivo, avversario/guardiano, ricompensa, difficoltà e stato avanzamento.
4. **Selezione della Missione / Livello**:
   - In *Summaterra*: percorso sequenziale multi-prova (4–8 generatori per territorio tra calcolo, frazioni, proporzioni, algebra, geometria e problemi a tappe).
   - In *Chora ton Ainigmaton*: **Campagna Logica a 10 Livelli × 8 Prove** (fino al **Livello 10 · Guardiano Finale**).
5. **Schermata di Gioco (`PuzzleSolver.tsx`)**: widget matematici interattivi autentici o motori reali dei 12 giochi logici.
6. **Cerimonia di Vittoria & Ricompense (`VictoryCeremonyModal.tsx`)**: XP Sapienza, stelle, parola segreta, imprese sbloccate.
7. **Passaggio al Territorio Successivo**: pulsante diretto *"Prossimo Territorio"* nella modale di vittoria.

---

## 3. Struttura dei Moduli

```text
src/
├── core/                    # Motore di dominio disaccoppiato dalla UI
│   ├── prng.ts              # Unico PRNG di progetto (algoritmo Mulberry32)
│   ├── types.ts             # Tipi di stato v3, tappe spiraliformi, campagne 10×8 e widget
│   ├── persistence.ts       # Persistenza localStorage, migrazione lossless v2 -> v3 e JSON
│   ├── progression.ts       # XP Sapienza, stelle, ranghi e recordLogicLevelProgress (10 livelli)
│   ├── achievements.ts      # Sblocco imprese reali
│   ├── sound.ts             # Sintetizzatore Web Audio API (usa PRNG Mulberry32)
│   └── __tests__/core.test.ts
├── config/                  # Configurazioni dichiarative
│   ├── chapters.config.ts          # 3 grandi tappe: Numeralia, Arithmos, Enigmora
│   ├── territories.config.ts       # 12 territori di Summaterra (4 per tappa, geometria ovunque)
│   ├── logic_territories.config.ts # 12 santuari logici di Chora ton Ainigmaton
│   ├── curriculum.config.ts        # Ambiti matematici e competenze
│   ├── characters.config.ts        # Mentor storici (es. Fibonacci "Calcolatore")
│   ├── avatars.config.ts           # 10 avatar giocabili e abilità
│   ├── achievements.config.ts      # 10 imprese sbloccabili
│   ├── passwords.config.ts         # Passcode didattici (offuscati client-side)
│   └── saveKeys.config.ts          # Generatore chiavi "Aggettivo + Animale" (Mulberry32)
├── generators/              # 84 generatori matematici procedurali & interattivi (Summaterra)
│   ├── grade6/ | grade7/ | grade8/
│   ├── spiralInteractiveGenerators.ts # Operazioni in colonna, caselle, frazioni, geometria, espressioni, problemi a tappe
│   ├── extraTerritoryGenerators.ts
│   ├── minigames.ts
│   ├── registry.ts
│   └── __tests__/generators.test.ts
├── games/                   # Motori logici condivisi + suite automatizzata
│   ├── balance/ | magicSquare/ | matchsticks/ | numberSequences/ | visualEquations/
│   └── __tests__/logicGames.test.ts
└── components/              # Interfaccia React, widget matematici, mappe e 12 giochi logici
    ├── RegionSelectionScreen.tsx    # Schermata iniziale a doppia regione
    ├── CanvasMap.tsx                # Mappa Summaterra + selettore 3 tappe + elenco tastiera
    ├── LogicCanvasMap.tsx           # Mappa Chora ton Ainigmaton + elenco tastiera
    ├── VictoryCeremonyModal.tsx     # Riepilogo conquista e "Prossimo Territorio"
    ├── TeacherDashboard.tsx         # Pannello docente, verifiche stampabili e privacy JSON
    ├── widgets/                     # 6 widget interattivi (Colonna/Caselle, Frazioni, Geometria, Espressioni, Abbinamento/Ordine, Problemi a Tappe)
    └── games/                       # 12 giochi logici completi con campagna deterministica 10×8 (incl. Labirinto 2D BFS)
```

---

## 4. Organizzazione Didattica a Spirale (Ars Mathematica)

I contenuti di **Ars Mathematica** sono distribuiti in progressione a spirale tra le tre grandi tappe del viaggio (evitando blocchi rigidi di una sola disciplina o diciture scolastiche):
- **Livello I – Numeralia: Il Regno dei Numeri** (`Burgus Calculi`, `Vallis Fractionum`, `Silva Geometriae`, `Arx Mensurarum`)
- **Livello II – Arithmos: Le Terre della Conoscenza** (`Forum Proportionum`, `Portus Percentuum`, `Pons Pytagorae`, `Campus Rationum`)
- **Livello III – Enigmora: Il Segreto delle Antiche Rune** (`Crypta Aequationum`, `Turris Polyedrorum`, `Observatorium Astrorum`, `Culmen Arcani`)

La **Geometria** e i **Problemi a Tappe** sono presenti in tutte e tre le tappe tramite manipolatori grafici dedicati (angoli/triangoli in *Numeralia*, Teorema di Pitagora in *Arithmos*, volumi e solidi in *Enigmora*).

---

## 5. Generazione Casuale Unificata (PRNG Mulberry32) e Migrazione v3

- Tutto il progetto adotta esclusivamente l'implementazione **Mulberry32** incapsulata nella classe `PRNG` (`src/core/prng.ts`). Nessun modulo applicativo utilizza `Math.random()`.
- **Migrazione compatibile `v2 -> v3`** (`src/core/persistence.ts`): i vecchi salvataggi `t1_*..t12_*` e `LOGIC_TERRITORIES` vengono mappati senza perdita di dati sui nuovi ID spiraliformi `num_*` / `ari_*` / `eni_*` preservando XP, stelle, chiave di recupero, strumenti compensativi e progressi nei 12 santuari logici.

---

## 6. Layout Adattivo ed Accessibilità

- **Full-Viewport (`h-dvh`) senza scroll esterno**: layout verificato in `16:9` (`1280×720`, `1440×900`) e `9:16` (`390×844`, target touch `>= 44px`).
- **Mappe esplorabili e accessibili**: supporto pan/zoom/pinch su SVG + `<nav>` testuale navigabile con `Tab`, `Frecce Su/Giù`, `Invio` ed `Esc`.
- **Modali e controlli**: link *"Salta al contenuto principale"*, landmark semantici, `role="dialog"`, `aria-modal="true"`, `aria-pressed`, chiusura gerarchica con `Esc` e controllo completo da tastiera su tutti i widget e sul Tangram.

---

## 7. Modello di Sicurezza Client-Side e Privacy

1. **Client-side puro**: passcode rapidi e password docente sono offuscati lato client come semplice filtro d'aula, esplicitato sia nei commenti del codice sia nella schermata di accesso di `TeacherDashboard`.
2. **Privacy nei salvataggi `.json`**: avviso dedicato nel Pannello Docente con supporto ai **Codici Allievo** pseudonimi in import, export JSON/CSV e stampe.

---

## 8. Verifica Automatica (`npm test` & `npm run test:e2e`)

1. `src/core/__tests__/core.test.ts` (9/9 test): stato iniziale v3, ranghi, sblocco progressivo, password, campagne logiche `10×8` fino al Guardiano L10, migrazione lossless `v2 -> v3`, import/export JSON.
2. `src/generators/__tests__/generators.test.ts`: tutti gli **84 generatori** registrati, distribuzione spirale di Geometria e Numeri in tutte e 3 le tappe, determinismo con seed e payload dei widget interattivi.
3. `src/games/__tests__/logicGames.test.ts`: livelli handcrafted, generatori procedurali, 5 motori condivisi e **tutti i 12 builder di campagna (`Levels 1..10 × 8 stages`)**, inclusa verificabilità BFS del Labirinto 2D.
4. `e2e/app.spec.ts` (`npm run test:e2e`): test end-to-end su Chromium headless per Schermata Regioni, mappe `Numeralia`/`Arithmos`/`Enigmora`, widget interattivi, campagna 10 livelli di *Chora ton Ainigmaton*, Tangram manuale, tutti i 12 minigiochi, Area Docente e assenza di testi vietati o overflow.
