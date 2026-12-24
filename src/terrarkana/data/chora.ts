import { getItemDef } from './items.ts';
import {
  CharacterDifficultyHint,
  ChoraGameId,
  ChoraGameProgressEntry,
  GameProgressStatus,
  ObjectConsoleType,
  PuzzleSurfaceKind,
} from '../types.ts';

export const CHORA_BOAT_FARE = 15;
export const CHORA_SANCTUARY_REWARD_COINS = 15;
export const CHORA_COMMISSION_REWARD_COINS = 25;
export const MAIN_PUZZLE_REWARD_COINS = 15;
export const CHORA_LEVELS_PER_GAME = 10;
export const CHORA_STAGES_PER_LEVEL = 8;
export const CHORA_TOTAL_STAGES_PER_GAME = CHORA_LEVELS_PER_GAME * CHORA_STAGES_PER_LEVEL;

export interface ChoraGameMeta {
  id: ChoraGameId;
  puzzleId: string;
  sanctuaryPlaceId: string;
  title: string;
  subtitle: string;
  surfaceKind: PuzzleSurfaceKind;
  surfaceLabel: string;
  consoleType: ObjectConsoleType;
  accentHex: string;
  rewardItemId: string;
  starterHint: string;
  hintsByDifficulty: Record<1 | 2 | 3, CharacterDifficultyHint>;
  isStarterSanctuary?: boolean;
}

export interface ChoraGameProgressSummary {
  gameId: ChoraGameId;
  status: GameProgressStatus;
  statusLabel: string;
  completedStages: number;
  totalStages: number;
  completedLevels: number;
  totalLevels: number;
  percent: number;
  activeLevelNumber: number;
  activeStageNumber: number;
}

export const CHORA_GAMES: Record<ChoraGameId, ChoraGameMeta> = {
  sequenze: {
    id: 'sequenze',
    puzzleId: 'chora_game_sequenze',
    sanctuaryPlaceId: 'santuario_sequenze',
    title: 'Tempio delle Sequenze',
    subtitle: 'Completa la catena numerica lungo le pietre miliari',
    surfaceKind: 'stone_slab',
    surfaceLabel: 'Stele delle Sequenze',
    consoleType: 'stele_digits',
    accentHex: '#10b981',
    rewardItemId: 'frammento_chora_sequenze',
    starterHint:
      'Nel primo santuario della Chora il passo tra una pietra e la successiva è costante: confronta i primi due numeri per trovare l’aumento.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Nei livelli iniziali osserva la differenza costante tra una pietra e quella subito dopo.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Nei livelli intermedi il passo può alternarsi o raddoppiare: confronta due coppie vicine prima di scegliere la pietra.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Nelle prove avanzate e del Guardiano controlla le somme dei termini precedenti o due catene intrecciate sui posti pari e dispari.',
      },
    },
    isStarterSanctuary: true,
  },
  matrici: {
    id: 'matrici',
    puzzleId: 'chora_game_matrici',
    sanctuaryPlaceId: 'santuario_matrici',
    title: 'Tempio delle Matrici',
    subtitle: 'Scopri la tessera che completa la griglia 3×3',
    surfaceKind: 'stone_slab',
    surfaceLabel: 'Tavola delle Matrici',
    consoleType: 'chalkboard_tiles',
    accentHex: '#059669',
    rewardItemId: 'frammento_chora_matrici',
    starterHint:
      'Osserva come cambiano forma, colore e numero lungo ogni riga e ogni colonna.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'All’inizio cambia soprattutto la rotazione o la forma lungo una sola riga alla volta.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Nei livelli intermedi incrocia la regola orizzontale della riga con quella verticale della colonna.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Nei livelli avanzati forma, riempimento e glifo secondario seguono cicli indipendenti su ogni diagonale.',
      },
    },
  },
  equazioni: {
    id: 'equazioni',
    puzzleId: 'chora_game_equazioni',
    sanctuaryPlaceId: 'santuario_equazioni',
    title: 'Tempio dell’Equilibrio Simbolico',
    subtitle: 'Ricava il valore nascosto dietro ciascun simbolo',
    surfaceKind: 'chalkboard',
    surfaceLabel: 'Lavagna dei Simboli',
    consoleType: 'chalkboard_tiles',
    accentHex: '#f59e0b',
    rewardItemId: 'frammento_chora_equazioni',
    starterHint:
      'Parti sempre dalla riga più semplice dove compare un solo simbolo ripetuto.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Cerca la riga con simboli tutti uguali: ti svela subito il primo valore senza tentativi.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Sostituisci il primo simbolo trovato nella riga successiva per scoprire il secondo oggetto.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Attenzione alle righe con differenze o moltiplicazioni tra simboli diversi: verifica tutte le righe prima di confermare.',
      },
    },
  },
  bilancia: {
    id: 'bilancia',
    puzzleId: 'chora_game_bilancia',
    sanctuaryPlaceId: 'santuario_bilancia',
    title: 'Tempio delle Bilance',
    subtitle: 'Metti in equilibrio i piatti scegliendo i pesi esatti',
    surfaceKind: 'chess_table',
    surfaceLabel: 'Banco della Stadera',
    consoleType: 'analog_dial',
    accentHex: '#0ea5e9',
    rewardItemId: 'frammento_chora_bilancia',
    starterHint:
      'Osserva il peso del piatto noto e confronta ciò che manca sull’altro braccio.',
    hintsByDifficulty: {
      1: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Sul piatto destro parti dal peso più grande utile, poi aggiungi i pesetti piccoli per azzerare l’ago.',
      },
      2: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Quando sul piatto destro c’è già un peso fisso, sottrailo mentalmente dal carico di sinistra.',
      },
      3: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Con più oggetti misteriosi combina coppie di pesi della cassa fino a pareggiare il totale senza eccedere.',
      },
    },
  },
  quadrati: {
    id: 'quadrati',
    puzzleId: 'chora_game_quadrati',
    sanctuaryPlaceId: 'santuario_quadrati',
    title: 'Tempio dei Quadrati',
    subtitle: 'Allinea la somma costante di righe, colonne e diagonali',
    surfaceKind: 'stone_slab',
    surfaceLabel: 'Lastra del Quadrato Magico',
    consoleType: 'chalkboard_tiles',
    accentHex: '#3b82f6',
    rewardItemId: 'frammento_chora_quadrati',
    starterHint:
      'Cerca una riga o una diagonale quasi completa per ricavare subito la somma totale.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Completa per prima la riga, colonna o diagonale dove manca una sola casella.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Usa la somma magica indicata in alto per verificare il numero al centro della griglia.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Quando restano più caselle vuote, incrocia il totale di una riga con quello della colonna corrispondente.',
      },
    },
  },
  fiammiferi: {
    id: 'fiammiferi',
    puzzleId: 'chora_game_fiammiferi',
    sanctuaryPlaceId: 'santuario_fiammiferi',
    title: 'Tempio dei Segmenti',
    subtitle: 'Sposta o rimuovi segmenti per formare figure o uguaglianze esatte',
    surfaceKind: 'chess_table',
    surfaceLabel: 'Tavolo dei Segmenti',
    consoleType: 'chalkboard_tiles',
    accentHex: '#ea580c',
    rewardItemId: 'frammento_chora_fiammiferi',
    starterHint:
      'Verifica il numero esatto di mosse concesse e cerca i lati condivisi tra figure vicine.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Con una sola mossa guarda quale cifra diventa valida spostando un segmento verticale al proprio interno.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Prova a trasformare il segno tra i numeri (ad esempio da più a meno) per recuperare un fiammifero libero.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Con due mosse puoi cambiare sia una cifra sia il risultato: controlla sempre tutte le barrette accese.',
      },
    },
  },
  codice: {
    id: 'codice',
    puzzleId: 'chora_game_codice',
    sanctuaryPlaceId: 'santuario_codice',
    title: 'Tempio dei Codici',
    subtitle: 'Decifra la combinazione di cifre e posizioni dagli indizi',
    surfaceKind: 'combination_door',
    surfaceLabel: 'Serratura dei Codici',
    consoleType: 'combination_lock',
    accentHex: '#8b5cf6',
    rewardItemId: 'frammento_chora_codice',
    starterHint:
      'Elimina prima le posizioni impossibili usando gli indizi con zero simboli al posto giusto.',
    hintsByDifficulty: {
      1: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Segna con la croce tutte le cifre che compaiono negli indizi con zero riscontri.',
      },
      2: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Se un tentativo dà solo cifra giusta al posto sbagliato, sposta quella cifra in un altro rullo.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Con codici a quattro cifre confronta due indizi quasi uguali: la differenza rivela subito quale posizione è esatta.',
      },
    },
  },
  sudoku: {
    id: 'sudoku',
    puzzleId: 'chora_game_sudoku',
    sanctuaryPlaceId: 'santuario_sudoku',
    title: 'Tempio dell’Ordine',
    subtitle: 'Inserisci ogni cifra senza ripetizioni in righe, colonne e riquadri',
    surfaceKind: 'stone_slab',
    surfaceLabel: 'Griglia Sacra',
    consoleType: 'chalkboard_tiles',
    accentHex: '#14b8a6',
    rewardItemId: 'frammento_chora_sudoku',
    starterHint:
      'Parti dalle righe o dai quadranti in cui manca una sola cifra.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Sulle griglie iniziali osserva i riquadri 2×2 con tre numeri già scritti: il quarto è immediato.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Sulle griglie 6×6 controlla prima dove un numero già presente esclude due celle dello stesso blocco.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Sulle griglie grandi lavora un numero alla volta incrociando due righe e due colonne di blocco.',
      },
    },
  },
  pixelarium: {
    id: 'pixelarium',
    puzzleId: 'chora_game_pixelarium',
    sanctuaryPlaceId: 'santuario_pixelarium',
    title: 'Tempio del Pixelarium',
    subtitle: 'Ricostruisci l’immagine a mosaico seguendo i numeri ai margini',
    surfaceKind: 'loom',
    surfaceLabel: 'Telaio del Mosaico',
    consoleType: 'chalkboard_tiles',
    accentHex: '#ec4899',
    rewardItemId: 'frammento_chora_pixelarium',
    starterHint:
      'Riempi prima le righe e le colonne con i blocchi più grandi che lasciano meno spazio libero.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Se il numero sul bordo coincide con la larghezza della griglia, riempi subito l’intera riga.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Segna con la croce le celle vuote attorno ai blocchi già completati: ti aiuterà nelle colonne.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Con più numeri separati sullo stesso bordo ricorda che tra un blocco e il successivo serve almeno una casella vuota.',
      },
    },
  },
  tangram: {
    id: 'tangram',
    puzzleId: 'chora_game_tangram',
    sanctuaryPlaceId: 'santuario_tangram',
    title: 'Tempio delle Figure',
    subtitle: 'Ruota e disponi i sette pezzi nella sagoma di pietra',
    surfaceKind: 'chess_table',
    surfaceLabel: 'Tavolo delle Figure',
    consoleType: 'chalkboard_tiles',
    accentHex: '#f43f5e',
    rewardItemId: 'frammento_chora_tangram',
    starterHint:
      'Posiziona per primi i due triangoli grandi per definire gli angoli principali della sagoma.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Attiva la guida delle linee interne se vuoi vedere come i due triangoli grandi dividono lo spazio.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Ricorda che il parallelogramma si può anche capovolgere con il tasto Specchia oltre a ruotarlo di 45°.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Quando l’ombra non mostra più linee guida, sistema prima i triangoli grandi e poi riempi i bordi con quadrato e triangolo medio.',
      },
    },
  },
  cinque_case: {
    id: 'cinque_case',
    puzzleId: 'chora_game_cinque_case',
    sanctuaryPlaceId: 'santuario_cinque_case',
    title: 'Tempio delle Cinque Dimore',
    subtitle: 'Incastrando gli indizi deduci chi abita ciascuna casa',
    surfaceKind: 'parchment',
    surfaceLabel: 'Pergamena delle Cinque Dimore',
    consoleType: 'parchment_keypad',
    accentHex: '#d97706',
    rewardItemId: 'frammento_chora_cinque_case',
    starterHint:
      'Fissa sulla tabella prima le certezze assolute su posizioni e vicinanze.',
    hintsByDifficulty: {
      1: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Inserisci subito gli indizi che nominano un numero di casa preciso come la prima o quella al centro.',
      },
      2: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Usa gli indizi di vicinanza (“subito a sinistra” o “accanto a”) per collegare coppie di case adiacenti.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Quando restano due possibilità, verifica quale delle due rispetta anche i legami tra mestiere, colore e animale.',
      },
    },
  },
  labirinto: {
    id: 'labirinto',
    puzzleId: 'chora_game_labirinto',
    sanctuaryPlaceId: 'santuario_labirinto',
    title: 'Tempio del Labirinto',
    subtitle: 'Trova il percorso che supera ogni porta logica fino all’uscita',
    surfaceKind: 'combination_door',
    surfaceLabel: 'Porta del Labirinto Logico',
    consoleType: 'combination_lock',
    accentHex: '#6366f1',
    rewardItemId: 'frammento_chora_labirinto',
    starterHint:
      'Controlla le regole dei varchi colorati prima di avanzare nei corridoi principali.',
    hintsByDifficulty: {
      1: {
        characterId: 'nereo_chora',
        characterName: 'Nereo',
        text: 'Se un varco richiede A AND B devono essere attive entrambe le leve; con A OR B ne basta una.',
      },
      2: {
        characterId: 'callisto_chora',
        characterName: 'Callisto',
        text: 'Fai attenzione alle porte con NOT: per attraversarle la leva indicata deve rimanere spenta.',
      },
      3: {
        characterId: 'pelagio',
        characterName: 'Pelagio',
        text: 'Raccogli prima la chiave d’oro e poi imposta le leve in ordine prima di affrontare l’ultima doppia porta verso il santuario.',
      },
    },
  },
};

export const CHORA_GAME_LIST: ChoraGameMeta[] = Object.values(CHORA_GAMES);

export function getChoraGameProgressSummary(
  gameId: ChoraGameId,
  entry?: ChoraGameProgressEntry,
  isLegacyDiscovered = false
): ChoraGameProgressSummary {
  const clearedByLevel = entry?.clearedByLevel ?? {};
  let completedStages = 0;
  let completedLevels = 0;

  for (let lvl = 1; lvl <= CHORA_LEVELS_PER_GAME; lvl++) {
    const stages = Array.isArray(clearedByLevel[lvl])
      ? Array.from(new Set(clearedByLevel[lvl].filter((s) => s >= 0 && s < CHORA_STAGES_PER_LEVEL)))
      : [];
    completedStages += stages.length;
    if (stages.length >= CHORA_STAGES_PER_LEVEL) {
      completedLevels += 1;
    }
  }

  const hasDraft = Boolean(entry?.stageDrafts && Object.keys(entry.stageDrafts).length > 0);
  const movedPosition = Boolean(
    entry && (entry.activeLevelIndex > 0 || entry.activeStageIndex > 0)
  );
  const completedAll = completedStages >= CHORA_TOTAL_STAGES_PER_GAME;
  const started = completedStages > 0 || hasDraft || movedPosition || isLegacyDiscovered;

  const status: GameProgressStatus = completedAll
    ? 'completato'
    : started
    ? 'in_corso'
    : 'non_iniziato';

  const statusLabel =
    status === 'completato'
      ? 'Completato'
      : status === 'in_corso'
      ? 'In corso'
      : 'Non iniziato';

  const percent = completedAll
    ? 100
    : completedStages > 0
    ? Math.max(1, Math.round((completedStages / CHORA_TOTAL_STAGES_PER_GAME) * 100))
    : 0;

  return {
    gameId,
    status,
    statusLabel,
    completedStages,
    totalStages: CHORA_TOTAL_STAGES_PER_GAME,
    completedLevels,
    totalLevels: CHORA_LEVELS_PER_GAME,
    percent,
    activeLevelNumber: (entry?.activeLevelIndex ?? 0) + 1,
    activeStageNumber: (entry?.activeStageIndex ?? 0) + 1,
  };
}

export const CHORA_SANCTUARY_ORDER: ChoraGameId[] = [
  'sequenze',
  'matrici',
  'equazioni',
  'bilancia',
  'quadrati',
  'fiammiferi',
  'codice',
  'sudoku',
  'pixelarium',
  'tangram',
  'cinque_case',
  'labirinto',
];

export function getChoraUnlockFlag(gameId: ChoraGameId): string {
  return `chora_unlocked_${gameId}`;
}

export function getChoraCompletedFlag(gameId: ChoraGameId): string {
  return `chora_completed_${gameId}`;
}

export function getNextChoraGameId(gameId: ChoraGameId): ChoraGameId | null {
  const idx = CHORA_SANCTUARY_ORDER.indexOf(gameId);
  if (idx < 0 || idx >= CHORA_SANCTUARY_ORDER.length - 1) return null;
  return CHORA_SANCTUARY_ORDER[idx + 1];
}

export function isChoraSanctuaryCompleted(
  gameId: ChoraGameId,
  entry: ChoraGameProgressEntry | undefined,
  solvedPuzzleIds: string[],
  storyFlags: Record<string, boolean>
): boolean {
  const meta = CHORA_GAMES[gameId];
  if (!meta) return false;
  if (storyFlags[getChoraCompletedFlag(gameId)] || solvedPuzzleIds.includes(meta.puzzleId)) {
    return true;
  }
  const summary = getChoraGameProgressSummary(gameId, entry, false);
  return summary.completedStages > 0;
}

export function isChoraGameFullyCompleted(
  gameId: ChoraGameId,
  entry: ChoraGameProgressEntry | undefined
): boolean {
  const summary = getChoraGameProgressSummary(gameId, entry, false);
  return summary.status === 'completato';
}

export function getChoraCompletionFeedback(gameId: ChoraGameId): {
  characterId: string;
  characterName: string;
  portraitPath: string;
  worldChangeSummary: string;
  quote: string;
  rewardItemId: string;
  rewardItemName: string;
  nextMeta: ChoraGameMeta | null;
} {
  const meta = CHORA_GAMES[gameId];
  const nextId = getNextChoraGameId(gameId);
  const nextMeta = nextId ? CHORA_GAMES[nextId] : null;
  const rewardDef = getItemDef(meta.rewardItemId);
  const rewardItemName = rewardDef?.name ?? meta.rewardItemId;
  const speaker = meta.hintsByDifficulty[1];
  const portraitMap: Record<string, string> = {
    callisto_chora: 'assets/sprites/callisto_ritratto.png',
    nereo_chora: 'assets/sprites/nereo_ritratto.png',
    pelagio: 'assets/sprites/pelagio_ritratto.png',
  };
  return {
    characterId: speaker.characterId,
    characterName: speaker.characterName,
    portraitPath: portraitMap[speaker.characterId] ?? 'assets/sprites/pelagio_ritratto.png',
    worldChangeSummary: nextMeta
      ? `Il ${meta.title} si è illuminato! Hai ricevuto ${rewardItemName} e aperto il sentiero verso il ${nextMeta.title}!`
      : `Il ${meta.title} si è illuminato! Hai ricevuto ${rewardItemName}: tutti i dodici santuari della Chora risplendono sull’isola!`,
    quote: nextMeta
      ? `«I bracieri del tempio brillano! Porta con te ${rewardItemName}: hai aperto il passaggio verso il ${nextMeta.title}.»`
      : `«Hai compiuto anche l’ultima prova della Chora ton Ainigmaton e ricevuto ${rewardItemName}! Ogni santuario dell’isola è ora aperto alla luce!»`,
    rewardItemId: meta.rewardItemId,
    rewardItemName,
    nextMeta,
  };
}


