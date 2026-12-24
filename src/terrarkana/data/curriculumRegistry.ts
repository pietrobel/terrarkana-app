import argomentiData from '../../../argomenti.json';
import {
  Difficulty,
  GeneratedPuzzle,
  GeneratorAdventureId,
  GeneratorDifficultyLevel,
  IGenerator,
} from '../../core/types.ts';
import { getAllGenerators, getGenerator } from '../../generators/registry.ts';
import {
  AdventureId,
  CharacterDifficultyHint,
  GameProgressStatus,
} from '../types.ts';
import { PLACE_SHEET_BY_ID } from './places/index.ts';
import { getLumeniaPlaceExerciseDeck } from './lumeniaExercises.ts';

export const HINT_TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Spinta',
  2: 'Indizio',
  3: 'Soluzione guidata',
};

export const COMPLETION_THRESHOLD_PERCENT = 70;
export const PLACE_EXERCISE_LEVEL_ORDER: readonly GeneratorDifficultyLevel[] = [
  1, 1, 1, 2, 2, 2, 3, 3,
];
export const MAIN_PLACE_EXERCISE_COUNT = PLACE_EXERCISE_LEVEL_ORDER.length;

export const ARGOMENTI_CATALOG = argomentiData;

export type PlaceExerciseSectionKind = 'nucleo' | 'approfondimento';

export interface PlaceExerciseSlot {
  slotIndex: number;
  slotNumber: number;
  difficultyLevel: GeneratorDifficultyLevel;
  sectionKind: PlaceExerciseSectionKind;
  generatorId: string;
  topicTag: string;
  adventureId: AdventureId;
  generator: IGenerator;
  puzzle: GeneratedPuzzle;
}

export interface PlaceExerciseProgress {
  placeId: string;
  adventureId: AdventureId;
  solvedCount: number;
  totalCount: number;
  nucleoSolved: number;
  nucleoTotal: number;
  approfondimentiSolved: number;
  approfondimentiTotal: number;
  percent: number;
  completed70: boolean;
  status: GameProgressStatus;
  statusLabel: string;
  solvedIndices: number[];
}

export interface AdventureGeneratorBreakdown {
  adventureId: GeneratorAdventureId;
  total: number;
  level1: number;
  level2: number;
  level3: number;
}

function difficultyFromLevel(level: GeneratorDifficultyLevel): Difficulty {
  if (level === 1) return 'EASY';
  if (level === 2) return 'MEDIUM';
  return 'HARD';
}

function computePlaceSlotSeed(placeId: string, slotIndex: number): number {
  let hash = 2166136261;
  const key = `${placeId}::slot_${slotIndex}`;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 100000 + 101;
}

export function formatMathText(raw: string): string {
  if (!raw) return '';
  let text = raw;
  // Gestisce eventuali frazioni annidate fino a 2 livelli
  for (let pass = 0; pass < 2; pass++) {
    text = text.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_m, num: string, den: string) => {
      const cleanNum = num.trim();
      const cleanDen = den.trim();
      const simpleNum = /^[A-Za-z0-9,.-]+$/.test(cleanNum);
      const simpleDen = /^[A-Za-z0-9,.-]+$/.test(cleanDen);
      return `${simpleNum ? cleanNum : `(${cleanNum})`}/${simpleDen ? cleanDen : `(${cleanDen})`}`;
    });
  }
  text = text
    .replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\cdot/g, '·')
    .replace(/\\square/g, '□')
    .replace(/\\Rightarrow/g, '→')
    .replace(/\^\{([^{}]+)\}/g, '^$1')
    .replace(/_\{([^{}]+)\}/g, '_$1');
  return text;
}

export function getPlaceExerciseDeck(
  placeId: string,
  adventureId: AdventureId
): PlaceExerciseSlot[] {
  if (adventureId === 'preludio') {
    return getLumeniaPlaceExerciseDeck(placeId);
  }
  const luogoSpec = ARGOMENTI_CATALOG.luoghi.find((l) => l.luogo === placeId);
  if (!luogoSpec || !Array.isArray(luogoSpec.esercizi) || luogoSpec.esercizi.length === 0) {
    return [];
  }

  if (luogoSpec.avventura !== adventureId) {
    throw new Error(
      `Isolamento avventura violato: il luogo "${placeId}" appartiene ad "${luogoSpec.avventura}", non a "${adventureId}".`
    );
  }

  return luogoSpec.esercizi.map((item, idx) => {
    const expectedLevel = PLACE_EXERCISE_LEVEL_ORDER[idx];
    if (item.livello !== expectedLevel) {
      throw new Error(
        `Ordine livelli non valido in "${placeId}" allo slot ${idx + 1}: atteso livello ${expectedLevel}, trovato ${item.livello}.`
      );
    }

    const generator = getGenerator(item.generatorId);
    if (!generator) {
      throw new Error(`Generatore "${item.generatorId}" non registrato.`);
    }
    if (generator.adventureId !== adventureId) {
      throw new Error(
        `Isolamento avventura violato: il generatore "${generator.id}" ha avventura "${generator.adventureId}", non "${adventureId}".`
      );
    }
    if (generator.difficultyLevel !== expectedLevel) {
      throw new Error(
        `Livello generatore incoerente per "${generator.id}": atteso ${expectedLevel}, trovato ${generator.difficultyLevel}.`
      );
    }

    const difficulty = difficultyFromLevel(expectedLevel);
    const seed = computePlaceSlotSeed(placeId, idx);
    const puzzle = generator.generate(difficulty, seed);
    if (puzzle.adventureId && puzzle.adventureId !== adventureId) {
      throw new Error(
        `Il puzzle generato da "${generator.id}" viola l'isolamento dell'avventura "${adventureId}".`
      );
    }

    return {
      slotIndex: idx,
      slotNumber: item.slot,
      difficultyLevel: expectedLevel,
      sectionKind: expectedLevel <= 2 ? 'nucleo' : 'approfondimento',
      generatorId: generator.id,
      topicTag: item.argomento || generator.topicTag,
      adventureId,
      generator,
      puzzle,
    };
  });
}

export function getPlaceExerciseProgress(
  placeId: string,
  adventureId: AdventureId,
  solvedIndices: number[] | undefined,
  hasPartialDraft = false
): PlaceExerciseProgress {
  const deck = getPlaceExerciseDeck(placeId, adventureId);
  const totalCount = deck.length;
  if (totalCount === 0) {
    return {
      placeId,
      adventureId,
      solvedCount: 0,
      totalCount: 0,
      nucleoSolved: 0,
      nucleoTotal: 0,
      approfondimentiSolved: 0,
      approfondimentiTotal: 0,
      percent: 0,
      completed70: false,
      status: 'non_iniziato',
      statusLabel: 'Non iniziato',
      solvedIndices: [],
    };
  }

  const validSolved = Array.from(
    new Set((solvedIndices ?? []).filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < totalCount))
  ).sort((a, b) => a - b);

  const solvedSet = new Set(validSolved);
  const nucleoSlots = deck.filter((slot) => slot.sectionKind === 'nucleo');
  const approfondimentoSlots = deck.filter((slot) => slot.sectionKind === 'approfondimento');
  const nucleoSolved = nucleoSlots.filter((slot) => solvedSet.has(slot.slotIndex)).length;
  const approfondimentiSolved = approfondimentoSlots.filter((slot) =>
    solvedSet.has(slot.slotIndex)
  ).length;

  const solvedCount = validSolved.length;
  const percent = Math.round((solvedCount / totalCount) * 100);
  const completed70 = percent >= COMPLETION_THRESHOLD_PERCENT;
  const status: GameProgressStatus = completed70
    ? 'completato'
    : solvedCount > 0 || hasPartialDraft
    ? 'in_corso'
    : 'non_iniziato';
  const statusLabel =
    status === 'completato'
      ? 'Completato'
      : status === 'in_corso'
      ? 'In corso'
      : 'Non iniziato';

  return {
    placeId,
    adventureId,
    solvedCount,
    totalCount,
    nucleoSolved,
    nucleoTotal: nucleoSlots.length,
    approfondimentiSolved,
    approfondimentiTotal: approfondimentoSlots.length,
    percent,
    completed70,
    status,
    statusLabel,
    solvedIndices: validSolved,
  };
}

export const PLACE_GUIDE_CHARACTERS: Record<
  string,
  { characterId: string; characterName: string }
> = {
  sanctuarium_numerorum: { characterId: 'eldrin', characterName: 'Eldrin' },
  bosco_pietre_incise: { characterId: 'viandante_grigio', characterName: 'Viandante Grigio' },
  ponte_multipli: { characterId: 'ismara', characterName: 'Ismara' },
  agora_rapporti: { characterId: 'ilde', characterName: 'Ilde' },
  molo_bilance: { characterId: 'pelagio', characterName: 'Pelagio' },
  terrazza_pitagora: { characterId: 'archita', characterName: 'Archita' },
  osservatorio_trama: { characterId: 'timo', characterName: 'Timo' },
  scogliera_segnali: { characterId: 'aurelia', characterName: 'Aurelia' },
  faro_coordinate: { characterId: 'ipparco', characterName: 'Ipparco' },
  molo_porto_lanterna: { characterId: 'tessa', characterName: 'Tessa' },
  magazzino_faro: { characterId: 'ermete', characterName: 'Ermete' },
  galleria_scogliera: { characterId: 'timo_preludio', characterName: 'Timo' },
  lanterna_faro: { characterId: 'donna_laodice', characterName: 'Donna Laodice' },
  banchina_pescatori: { characterId: 'tessa', characterName: 'Tessa' },
  scogliera_gabbiani: { characterId: 'timo_preludio', characterName: 'Timo' },
};

export const PLACE_HINTS_BY_DIFFICULTY: Record<
  string,
  Record<1 | 2 | 3, CharacterDifficultyHint>
> = {
  sanctuarium_numerorum: {
    1: {
      characterId: 'eldrin',
      characterName: 'Eldrin',
      text: 'Nel nucleo iniziale conta con ordine le precedenze tra parentesi, moltiplicazioni e somme sulla meridiana.',
    },
    2: {
      characterId: 'eldrin',
      characterName: 'Eldrin',
      text: 'Per le potenze intermedie raccogli fattori comuni o calcola la base prima di moltiplicare le cifre.',
    },
    3: {
      characterId: 'eldrin',
      characterName: 'Eldrin',
      text: 'Negli approfondimenti della meridiana scomponi ogni parte dell’espressione e annota i passaggi parziali.',
    },
  },
  bosco_pietre_incise: {
    1: {
      characterId: 'viandante_grigio',
      characterName: 'Viandante Grigio',
      text: 'Osserva i criteri di divisibilità per 2, 3, 5 e 10 prima di incidere la stele del bosco.',
    },
    2: {
      characterId: 'viandante_grigio',
      characterName: 'Viandante Grigio',
      text: 'Scomponi i numeri in fattori primi: per il massimo comun divisore prendi i fattori comuni con l’esponente più piccolo.',
    },
    3: {
      characterId: 'viandante_grigio',
      characterName: 'Viandante Grigio',
      text: 'Negli approfondimenti usa il minimo comune multiplo per trovare quando due cicli tornano a coincidere sullo stesso cippo.',
    },
  },
  ponte_multipli: {
    1: {
      characterId: 'ismara',
      characterName: 'Ismara',
      text: 'All’inizio del ponte confronta solo frazioni ridotte o verifica quanti blocchi formano l’intero sul piano.',
    },
    2: {
      characterId: 'ismara',
      characterName: 'Ismara',
      text: 'Per sommare o sottrarre due frazioni sul ponte scegli il denominatore comune più piccolo e poi semplifica.',
    },
    3: {
      characterId: 'ismara',
      characterName: 'Ismara',
      text: 'Negli approfondimenti delle arcate calcola prima la frazione complementare rispetto all’intero, poi applica la quota al totale.',
    },
  },
  agora_rapporti: {
    1: {
      characterId: 'ilde',
      characterName: 'Ilde',
      text: 'Sulla lavagna dell’Officina trasforma frazioni e decimali allo stesso denominatore per confrontarli senza errori.',
    },
    2: {
      characterId: 'ilde',
      characterName: 'Ilde',
      text: 'Nelle proporzioni verifica sempre che il prodotto dei medi sia uguale al prodotto degli estremi.',
    },
    3: {
      characterId: 'ilde',
      characterName: 'Ilde',
      text: 'Negli approfondimenti dell’Agorà usa le proprietà del comporre o dello scomporre quando conosci somma o differenza tra due termini.',
    },
  },
  molo_bilance: {
    1: {
      characterId: 'pelagio',
      characterName: 'Pelagio',
      text: 'Parti dal 10% del carico totale sul molo e moltiplica per ricavare la quota richiesta dal quadrante.',
    },
    2: {
      characterId: 'pelagio',
      characterName: 'Pelagio',
      text: 'Nelle stime medie distingui bene tra grandezze direttamente proporzionali e coppie che raddoppiano mentre l’altra dimezza.',
    },
    3: {
      characterId: 'pelagio',
      characterName: 'Pelagio',
      text: 'Negli approfondimenti marini controlla variazioni percentuali successive e scali di cambio passo dopo passo.',
    },
  },
  terrazza_pitagora: {
    1: {
      characterId: 'archita',
      characterName: 'Archita',
      text: 'Sulle prime terrazze calcola con ordine quadrati perfetti e aree elementari prima di estrarre la radice.',
    },
    2: {
      characterId: 'archita',
      characterName: 'Archita',
      text: 'Per trovare un cateto o l’ipotenusa ricorda le terne pitagoriche classiche (3-4-5, 5-12-13) e i loro multipli.',
    },
    3: {
      characterId: 'archita',
      characterName: 'Archita',
      text: 'Negli approfondimenti dividi le figure composte in triangoli rettangoli e rettangoli più semplici prima di sommare perimetri e aree.',
    },
  },
  osservatorio_trama: {
    1: {
      characterId: 'timo',
      characterName: 'Timo',
      text: 'Sulla lastra stellare guarda prima il segno di ogni termine: due segni uguali nel prodotto danno sempre più.',
    },
    2: {
      characterId: 'timo',
      characterName: 'Timo',
      text: 'Quando semplifichi i monomi somma gli esponenti delle stesse lettere e tieni separati i coefficienti numerici.',
    },
    3: {
      characterId: 'timo',
      characterName: 'Timo',
      text: 'Negli approfondimenti sostituisci con attenzione eventuali valori negativi usando le parentesi attorno a ogni potenza.',
    },
  },
  scogliera_segnali: {
    1: {
      characterId: 'aurelia',
      characterName: 'Aurelia',
      text: 'Lungo la scogliera conta i casi favorevoli e dividili per tutti i casi possibili espressi in frazione ridotta.',
    },
    2: {
      characterId: 'aurelia',
      characterName: 'Aurelia',
      text: 'Nelle equazioni sposta i termini con la lettera da una parte e quelli noti dall’altra ricordando di cambiare segno.',
    },
    3: {
      characterId: 'aurelia',
      characterName: 'Aurelia',
      text: 'Negli approfondimenti sulla costa usa la formula di legge inversa o il minimo comune multiplo dei denominatori per liberare le frazioni.',
    },
  },
  faro_coordinate: {
    1: {
      characterId: 'ipparco',
      characterName: 'Ipparco',
      text: 'Nel quadrante del faro controlla prima la distanza tra due punti o la formula base del coefficiente angolare.',
    },
    2: {
      characterId: 'ipparco',
      characterName: 'Ipparco',
      text: 'Per i solidi intermedi calcola prima l’area di base (cerchio o poligono) e poi moltiplica per l’altezza corretta.',
    },
    3: {
      characterId: 'ipparco',
      characterName: 'Ipparco',
      text: 'Negli approfondimenti del faro unisci coordinate cartesiane e geometria solida verificando ogni unità prima di ruotare i rulli.',
    },
  },
};

export function getPlaceHintsByDifficulty(
  placeId: string
): Record<1 | 2 | 3, CharacterDifficultyHint> {
  const fromPlaceFile = PLACE_SHEET_BY_ID[placeId]?.characterHints;
  if (fromPlaceFile) {
    return fromPlaceFile;
  }
  return (
    PLACE_HINTS_BY_DIFFICULTY[placeId] ?? {
      1: {
        characterId: 'eldrin',
        characterName: 'Eldrin',
        tier: 'spinta',
        tierLabel: 'Spinta',
        text: 'Guarda bene la mappa dell’enigma: qual è il primo dato utile da cui partire?',
      },
      2: {
        characterId: 'ilde',
        characterName: 'Ilde',
        tier: 'indizio',
        tierLabel: 'Indizio',
        text: 'Scomponi il problema in due passaggi chiari mantenendo la stessa unità di misura.',
      },
      3: {
        characterId: 'aurelia',
        characterName: 'Aurelia',
        tier: 'soluzione_guidata',
        tierLabel: 'Soluzione guidata',
        text: 'Scrivi tutti i dati noti, imposta la relazione principale e lascia a te solo l’ultimo passaggio di calcolo.',
      },
    }
  );
}

export function getPlaceHintByDifficulty(
  placeId: string,
  level: 1 | 2 | 3
): CharacterDifficultyHint {
  return getPlaceHintsByDifficulty(placeId)[level];
}

export function normalizeMathAnswerToken(raw: string): string {
  let token = raw.trim();
  token = token.replace(/^x\s*=\s*/i, '');
  token = token.replace(/^m'?\s*=\s*/i, '');
  token = token.replace(/\s+/g, '');
  token = token.replace(/,/g, '.');
  // Rimuove unità di misura finali facoltative (così sul tastierino basta scrivere il valore numerico)
  token = token.replace(/(cm²|m²|cm³|m³|g\/cm³|monete|fiorini|passi|cm|km|kg|g|m|°|%)$/i, '');
  // Rimuove il segno '+' iniziale opzionale su numeri positivi
  if (/^\+\d+(\.\d+)?(\/\d+)?$/.test(token)) {
    token = token.slice(1);
  }
  return token.toLowerCase();
}

export function areEquivalentFractions(a: string, b: string): boolean {
  const ma = /^(-?\d+)\/(\d+)$/.exec(a.trim());
  const mb = /^(-?\d+)\/(\d+)$/.exec(b.trim());
  if (!ma || !mb) return false;
  const na = Number(ma[1]);
  const da = Number(ma[2]);
  const nb = Number(mb[1]);
  const db = Number(mb[2]);
  if (da === 0 || db === 0) return false;
  return na * db === nb * da;
}

export function checkExerciseAnswer(puzzle: GeneratedPuzzle, userInput: string): boolean {
  const cleanUser = normalizeMathAnswerToken(userInput);
  if (!cleanUser) return false;
  const cleanTarget = normalizeMathAnswerToken(puzzle.correctAnswer);
  if (cleanUser === cleanTarget) return true;

  // Frazioni equivalenti (es. 3 fette su 6 sulla pietra circolare equivalgono a 1/2)
  if (areEquivalentFractions(cleanUser, cleanTarget)) {
    return true;
  }

  // Confronto numerico tollerante per eventuali decimali equivalenti (es. 2.5 vs 2.50)
  if (/^-?\d+(\.\d+)?$/.test(cleanUser) && /^-?\d+(\.\d+)?$/.test(cleanTarget)) {
    return Math.abs(Number(cleanUser) - Number(cleanTarget)) < 1e-6;
  }
  return false;
}

export function getAdventureGeneratorSummary(): Record<
  GeneratorAdventureId,
  AdventureGeneratorBreakdown
> {
  const all = getAllGenerators();
  const advs: GeneratorAdventureId[] = ['numeralia', 'arithmos', 'enigmora', 'chora'];
  const result = {} as Record<GeneratorAdventureId, AdventureGeneratorBreakdown>;

  for (const adv of advs) {
    const list = all.filter((g) => g.adventureId === adv);
    result[adv] = {
      adventureId: adv,
      total: list.length,
      level1: list.filter((g) => g.difficultyLevel === 1).length,
      level2: list.filter((g) => g.difficultyLevel === 2).length,
      level3: list.filter((g) => g.difficultyLevel === 3).length,
    };
  }
  return result;
}

export interface PlaceCompletionEffectMeta {
  placeId: string;
  characterId: string;
  characterName: string;
  portraitPath: string;
  worldChangeSummary: string;
  completionQuote: string;
  approfondimentoItemId: string;
  approfondimentoFragments: [string, string];
}

export const ADVENTURE_MAIN_PLACE_IDS: Record<'numeralia' | 'arithmos' | 'enigmora', string[]> = {
  numeralia: ['sanctuarium_numerorum', 'bosco_pietre_incise', 'ponte_multipli'],
  arithmos: ['agora_rapporti', 'molo_bilance', 'terrazza_pitagora'],
  enigmora: ['osservatorio_trama', 'scogliera_segnali', 'faro_coordinate'],
};

export const PLACE_COMPLETION_EFFECTS: Record<string, PlaceCompletionEffectMeta> = {
  sanctuarium_numerorum: {
    placeId: 'sanctuarium_numerorum',
    characterId: 'eldrin',
    characterName: 'Eldrin',
    portraitPath: 'assets/sprites/eldrin_ritratto.png',
    worldChangeSummary:
      'I bracieri del Sanctuarium si sono accesi e il fascio dorato del tempio risplende sopra l’altare.',
    completionQuote:
      '«Eccellente! Le lampade sacre tornano a illuminare la pietra: ora i numeri di Numeralia scorrono senza intralci.»',
    approfondimentoItemId: 'frammento_sanctuarium',
    approfondimentoFragments: [
      'Cronaca del Sanctuarium I: Nelle prime incisioni del tempio, Eldrin annotò che ogni espressione ben ordinata tiene saldo il ritmo delle stagioni.',
      'Cronaca del Sanctuarium II: Sotto il disco solare, gli antichi scribi nascosero la regola d’oro delle potenze e delle divisioni esatte.',
    ],
  },
  bosco_pietre_incise: {
    placeId: 'bosco_pietre_incise',
    characterId: 'viandante_grigio',
    characterName: 'Viandante Grigio',
    portraitPath: 'assets/sprites/viandante_grigio_ritratto.png',
    worldChangeSummary:
      'Le pietre miliari del Bosco si sono illuminate lungo il sentiero tra gli alberi.',
    completionQuote:
      '«Le antiche tacche sulla pietra hanno ripreso a brillare. Anche la memoria della foresta risponde ai tuoi passi.»',
    approfondimentoItemId: 'frammento_bosco',
    approfondimentoFragments: [
      'Diario del Bosco I: Il Viandante Grigio ricorda che le pietre miliari furono posate per guidare i messaggeri quando la nebbia calava sui sentieri.',
      'Diario del Bosco II: Ogni serie di divisori e multipli incisi sul muschio segnava il punto esatto in cui due sentieri tornavano a unirsi.',
    ],
  },
  ponte_multipli: {
    placeId: 'ponte_multipli',
    characterId: 'ismara',
    characterName: 'Ismara',
    portraitPath: 'assets/sprites/ismara_ritratto.png',
    worldChangeSummary:
      'La chiave di volta del Ponte dei Multipli si è allineata al centro dell’arcata e le lanterne del ponte si sono accese.',
    completionQuote:
      '«Hai visto? L’arcata centrale è scattata in asse perfetto! Ora il ponte regge ogni traversata sul fiume.»',
    approfondimentoItemId: 'frammento_ponte',
    approfondimentoFragments: [
      'Memoria del Ponte I: Ismara custodisce i registri dei costruttori che usarono frazioni equivalenti per equilibrare ogni arco sul fiume.',
      'Memoria del Ponte II: Nascosta nell’imposta dell’arcata, una formula segreta lega i multipli comuni al canto della corrente.',
    ],
  },
  agora_rapporti: {
    placeId: 'agora_rapporti',
    characterId: 'ilde',
    characterName: 'Ilde',
    portraitPath: 'assets/sprites/ilde_ritratto.png',
    worldChangeSummary:
      'La Fontana Centrale dell’Agorà ha ripreso a zampillare con getti luminosi al centro della piazza!',
    completionQuote:
      '«Ce l’hai fatta! Senti il getto della fontana? Le condutture dell’Agorà non cantavano così da anni!»',
    approfondimentoItemId: 'frammento_agora',
    approfondimentoFragments: [
      'Quaderno di Ilde I: Nell’Officina delle Meraviglie, ogni condotto dell’Agorà venne calibrato su rapporti esatti tra pressione e sezione.',
      'Quaderno di Ilde II: I mercanti della loggia usavano proporzioni costanti per condividere acqua, spezie e bronzo in tutta Arithmos.',
    ],
  },
  molo_bilance: {
    placeId: 'molo_bilance',
    characterId: 'pelagio',
    characterName: 'Pelagio',
    portraitPath: 'assets/sprites/pelagio_ritratto.png',
    worldChangeSummary:
      'Le grandi bilance mercantili del Molo si sono livellate in perfetto equilibrio e la lanterna di segnalazione brilla.',
    completionQuote:
      '«Guarda il braccio della stadera: dritto come l’orizzonte in bonaccia! Adesso si naviga con il vento giusto.»',
    approfondimentoItemId: 'frammento_molo',
    approfondimentoFragments: [
      'Logbook di Pelagio I: Nei tempi d’oro del Molo, ogni carico diretto alle isole veniva verificato con pesi percentuali precisi.',
      'Logbook di Pelagio II: Quando le bilance restano in pari, anche le maree tra Arithmos e la Chora seguono una cadenza sicura.',
    ],
  },
  terrazza_pitagora: {
    placeId: 'terrazza_pitagora',
    characterId: 'archita',
    characterName: 'Archita',
    portraitPath: 'assets/sprites/archita_ritratto.png',
    worldChangeSummary:
      'I bracieri angolari della Terrazza di Pitagora si sono accesi e il frontone del santuario risplende d’oro.',
    completionQuote:
      '«Magnifico! Le proporzioni del mosaico e dei triangoli hanno riacceso i quattro fuochi della sala!»',
    approfondimentoItemId: 'frammento_terrazza',
    approfondimentoFragments: [
      'Trattato di Archita I: Sul pavimento a scacchi bianchi e blu furono provati per la prima volta i legami fra aree e radici quadrate.',
      'Trattato di Archita II: Ogni colonna del portico riflette una terna geometrica incisa per orientare i costruttori di Sommaterra.',
    ],
  },
  osservatorio_trama: {
    placeId: 'osservatorio_trama',
    characterId: 'timo',
    characterName: 'Timo',
    portraitPath: 'assets/sprites/timo_ritratto.png',
    worldChangeSummary:
      'La sfera armillare, la lente del telescopio e le lanterne dello scriptorium si sono illuminate di luce stellare.',
    completionQuote:
      '«Guarda lassù! Gli anelli dell’armilla brillano e la mia coda scintilla insieme alle stelle!»',
    approfondimentoItemId: 'frammento_osservatorio',
    approfondimentoFragments: [
      'Pergamene di Timo I: Tra gli scaffali dello scriptorium, antiche formule letterali descrivevano il moto delle costellazioni costiere.',
      'Pergamene di Timo II: Gli astronomi di Enigmora usavano i polinomi per prevedere l’allineamento dei segnali tra le torri.',
    ],
  },
  scogliera_segnali: {
    placeId: 'scogliera_segnali',
    characterId: 'aurelia',
    characterName: 'Aurelia',
    portraitPath: 'assets/sprites/aurelia_ritratto.png',
    worldChangeSummary:
      'La torre di vedetta sulla Scogliera dei Segnali e la lanterna della barca nell’insenatura si sono accese.',
    completionQuote:
      '«Segnale ricevuto forte e chiaro! Dalla scogliera la luce risponde finalmente alle nostre equazioni.»',
    approfondimentoItemId: 'frammento_scogliera',
    approfondimentoFragments: [
      'Carta di Aurelia I: L’esploratrice annotò sui monoliti della costa le equazioni necessarie a sincronizzare i segnali luminosi.',
      'Carta di Aurelia II: Anche contro la nebbia più fitta, una proporzione inversa ben risolta mantiene viva la rotta verso il faro.',
    ],
  },
  faro_coordinate: {
    placeId: 'faro_coordinate',
    characterId: 'ipparco',
    characterName: 'Ipparco',
    portraitPath: 'assets/sprites/ipparco_ritratto.png',
    worldChangeSummary:
      'Il grande Faro delle Coordinate ha acceso il proprio fascio luminoso sopra il mare e gli anelli astrolabi brillano.',
    completionQuote:
      '«Il fascio del Faro solca di nuovo l’orizzonte! Ogni coordinata e volume di Enigmora torna al suo posto.»',
    approfondimentoItemId: 'frammento_faro',
    approfondimentoFragments: [
      'Atlante di Ipparco I: Dalla galleria del Faro si calcolano le rotte cartesiane che collegano i promontori al porto lontano.',
      'Atlante di Ipparco II: I volumi dei cristalli d’ottone in cima alla torre amplificano la luce della Trama su tutto il mare.',
    ],
  },
  // --- Luoghi di Lumenia (4 nucleo + 2 approfondimenti opzionali) ---
  molo_porto_lanterna: {
    placeId: 'molo_porto_lanterna',
    characterId: 'tessa',
    characterName: 'Tessa',
    portraitPath: 'assets/sprites/tessa_ritratto.png',
    worldChangeSummary:
      'I conti del Molo del porto tornano al millimetro: Tessa ti consegna la Bussola di Tessa!',
    completionQuote:
      '«Il mare non sbaglia, ma i conti sì.»',
    approfondimentoItemId: 'bussola_porto_lumenia',
    approfondimentoFragments: [
      'Diario di Lumenia — Molo del porto: Tessa ha affidato la bussola marinara dopo aver verificato pesi decimali e spartizioni sul molo.',
      'Diario di Lumenia — Molo del porto: lungo la testata le barche salpano sicure grazie ai conti precisi annotati sulla lastra.',
    ],
  },
  magazzino_faro: {
    placeId: 'magazzino_faro',
    characterId: 'ermete',
    characterName: 'Ermete',
    portraitPath: 'assets/sprites/ermete_ritratto.png',
    worldChangeSummary:
      'La ruota dei cinque settori si è accesa e le misure delle vele sono esatte: Ermete ti consegna la Chiave di ferro antica!',
    completionQuote:
      '«Non è la chiave a fare il guardiano, ma chi sa cosa apre.»',
    approfondimentoItemId: 'chiave_ferro_lumenia',
    approfondimentoFragments: [
      'Diario di Lumenia — Magazzino del faro: Ermete ha custodito la pietra a cinque settori (3/5) e le misure delle vele triangolari e rettangolari.',
      'Diario di Lumenia — Magazzino del faro: la chiave di ferro antica apre la salita ordinata verso la galleria e la cima.',
    ],
  },
  galleria_scogliera: {
    placeId: 'galleria_scogliera',
    characterId: 'timo_preludio',
    characterName: 'Timo',
    portraitPath: 'assets/sprites/timo_ritratto.png',
    worldChangeSummary:
      'I bracieri lungo gli archi della Galleria e scogliera illuminano il cammino verso la Lanterna del faro!',
    completionQuote:
      '«Ce l’abbiamo fatta! Tutti gli archi della scogliera brillano fino alla cima della Lanterna!»',
    approfondimentoItemId: 'bussola_porto_lumenia',
    approfondimentoFragments: [
      'Diario di Lumenia — Galleria e scogliera: Timo ha guidato il cammino tra gradini, distanze e sequenze incise sotto gli archi.',
      'Diario di Lumenia — Galleria e scogliera: dal belvedere sulla roccia si scorge sia la cima del faro sia la scogliera dei gabbiani.',
    ],
  },
  lanterna_faro: {
    placeId: 'lanterna_faro',
    characterId: 'donna_laodice',
    characterName: 'Donna Laodice',
    portraitPath: 'assets/sprites/donna_laodice_ritratto.png',
    worldChangeSummary:
      'I registri della Lanterna sono completi e la grande lente risplende sopra il porto di Lumenia!',
    completionQuote:
      '«Ogni riga torna alla perfezione. Quando i quattro luoghi del nucleo sono pronti, il finale di Lumenia ti attende qui in cima!»',
    approfondimentoItemId: 'chiave_ferro_lumenia',
    approfondimentoFragments: [
      'Diario di Lumenia — Lanterna del faro: Donna Laodice ed Ermete hanno chiuso i registri delle fiale d’olio e dei rintocchi di guardia.',
      'Diario di Lumenia — Lanterna del faro: dalla camera della lente la luce ocra guida ogni nave verso il porto sicuro.',
    ],
  },
  banchina_pescatori: {
    placeId: 'banchina_pescatori',
    characterId: 'tessa',
    characterName: 'Tessa',
    portraitPath: 'assets/sprites/tessa_ritratto.png',
    worldChangeSummary:
      'Hai completato l’approfondimento della Banchina dei pescatori e guadagnato una nuova pagina per il Diario!',
    completionQuote:
      '«Che bella mano con le reti e le pesate! Ecco un ricordo della nostra banchina per il tuo Diario.»',
    approfondimentoItemId: 'rete_fortunata_lumenia',
    approfondimentoFragments: [
      'Lumenia — Banchina dei pescatori: Tessa ha raccontato come il porto legga le maree dall’altezza delle bitte e dalle reti asciugate al vento.',
      'Lumenia — Banchina dei pescatori: tra le ceste del mattino, i pescatori conservano le stesse misure tramandate da generazioni.',
    ],
  },
  scogliera_gabbiani: {
    placeId: 'scogliera_gabbiani',
    characterId: 'timo_preludio',
    characterName: 'Timo',
    portraitPath: 'assets/sprites/timo_ritratto.png',
    worldChangeSummary:
      'Hai completato l’approfondimento della Scogliera dei gabbiani e guadagnato una nuova pagina per il Diario!',
    completionQuote:
      '«Che vista quassù! Guarda che piuma bianca ho trovato tra i nidi per il tuo Diario!»',
    approfondimentoItemId: 'piuma_gabbiano_lumenia',
    approfondimentoFragments: [
      'Lumenia — Scogliera dei gabbiani: lassù tra i nidi bianchi, Timo ha fiutato il vecchio sentiero dei segnali che scruta il mare aperto.',
      'Lumenia — Scogliera dei gabbiani: i segnaventi della punta aiutano le barche a leggere il vento ancora prima di entrare in baia.',
    ],
  },
};

export function getPlaceCompletionEffect(placeId: string): PlaceCompletionEffectMeta | undefined {
  return PLACE_COMPLETION_EFFECTS[placeId];
}

export function isPlaceNucleoCompleted(
  placeId: string,
  adventureId: AdventureId,
  solvedIndices: number[] | undefined,
  storyFlags: Record<string, boolean>
): boolean {
  if (storyFlags[`nucleo_completato_${placeId}`] || storyFlags[`exercise_mastery_${placeId}`]) {
    return true;
  }
  const progress = getPlaceExerciseProgress(placeId, adventureId, solvedIndices);
  return progress.nucleoTotal > 0 && progress.nucleoSolved >= progress.nucleoTotal;
}

export function isAdventureNucleoCompleted(
  adventureId: AdventureId,
  exerciseProgressByPlace: Record<string, number[]>,
  storyFlags: Record<string, boolean>
): boolean {
  if (adventureId === 'chora' || adventureId === 'preludio') return false;
  if (storyFlags[`adventure_nucleo_completed_${adventureId}`]) return true;
  const placeIds = ADVENTURE_MAIN_PLACE_IDS[adventureId];
  return placeIds.every((pid) =>
    isPlaceNucleoCompleted(pid, adventureId, exerciseProgressByPlace[pid], storyFlags)
  );
}

