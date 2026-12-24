import { AdventureId, ChoraGameId, PlaceSheet, SceneObjectData } from '../types.ts';
import {
  buildDefaultCampaignMeta,
  LOGIC_LEVELS_PER_GAME,
  STAGES_PER_LOGIC_LEVEL,
} from '../../games/campaignTypes.ts';
import { ADVENTURES, CHORA_ADVENTURE, PRELUDIO_ADVENTURE, getAdventureById } from './adventures.ts';
import {
  CHORA_GAMES,
  CHORA_LEVELS_PER_GAME,
  CHORA_STAGES_PER_LEVEL,
  getNextChoraGameId,
} from './chora.ts';
import { formatMathText, getPlaceExerciseDeck } from './curriculumRegistry.ts';
import { getCharacterDialogue, getDialogueReminderLine } from './dialogues.ts';
import { getItemDef } from './items.ts';
import { formatExitDestinationLabel, getPlaceById } from './places.ts';
import { PLACE_SHEETS } from './places/index.ts';
import { PRELUDIO_PLACE_SPECS, PRELUDIO_STAGES } from './preludio.ts';
import { MAP_PUZZLES } from './puzzles.ts';
import { FINALE_SEQUENCE_BEATS, TRAMA_NODES, TOWER_RESTORED_CLUE } from './trama.ts';
import { buildChora3DStageChallenge } from '../three/inWorldGameData.ts';

export interface WalkthroughViewpointEntry {
  id: string;
  name: string;
  description: string;
}

export interface WalkthroughExerciseEntry {
  code: string;
  kind: 'esercizio' | 'enigma' | 'santuario' | 'tappa_lumenia';
  title: string;
  prompt: string;
  expression?: string;
  solution: string;
  hint?: string;
  steps?: string[];
  rewardLabel?: string;
}

export interface WalkthroughObjectEntry {
  id: string;
  name: string;
  functionLabel: string;
  description: string;
  details: string[];
}

export interface WalkthroughDialogueEntry {
  characterId: string;
  characterName: string;
  role: string;
  openingLine: string;
  keyChoices: string[];
  reminderLine: string;
  note?: string;
}

export interface WalkthroughExitEntry {
  id: string;
  label: string;
  destination: string;
  styleLabel: string;
  requirement?: string;
}

export interface WalkthroughSection {
  id: string;
  sectionNumber: number;
  kind: 'place' | 'finale';
  adventureId: AdventureId | 'finale';
  adventureName: string;
  title: string;
  subtitle: string;
  buildingKind?: string;
  roleBadge?: string;
  viewpoints: WalkthroughViewpointEntry[];
  exercises: WalkthroughExerciseEntry[];
  objects: WalkthroughObjectEntry[];
  dialogues: WalkthroughDialogueEntry[];
  exits: WalkthroughExitEntry[];
  extraNotes: string[];
}

export interface WalkthroughDocument {
  title: string;
  subtitle: string;
  generatedAt: string;
  storyHighlights: string[];
  sections: WalkthroughSection[];
  totals: {
    places: number;
    sections: number;
    viewpoints: number;
    exercisesAndPuzzles: number;
    choraStages: number;
    objects: number;
    dialogues: number;
    exits: number;
  };
}

const EXIT_STYLE_LABELS: Record<string, string> = {
  arch: 'Arco',
  path: 'Sentiero',
  steps: 'Scalinata',
  boat: 'Barca',
  door: 'Porta',
};

const ADVENTURE_ORDER: AdventureId[] = [
  'preludio',
  'numeralia',
  'arithmos',
  'enigmora',
  'chora',
];

function formatItemLabel(itemId?: string): string | undefined {
  if (!itemId) return undefined;
  const def = getItemDef(itemId);
  return def ? def.name : itemId;
}

function summarizeObjectFunction(obj: SceneObjectData, sheet: PlaceSheet): {
  functionLabel: string;
  details: string[];
} {
  const roles: string[] = [];
  const details: string[] = [];

  if (obj.kind === 'sprite_character') {
    roles.push('Personaggio');
    if (obj.characterId === 'viandante_grigio') {
      details.push('Identità nascosta: non rivela il proprio nome fino al finale della Torre del Primo Legame.');
    }
  }
  if (obj.portable || obj.collectItemId) {
    roles.push('Raccoglibile');
    const itemLabel = formatItemLabel(obj.collectItemId);
    if (itemLabel) details.push(`Aggiunge all’inventario: ${itemLabel}`);
  }
  if (obj.canToggleOpen) {
    roles.push('Apribile/Chiudibile');
  }
  if (obj.acceptsItemId) {
    roles.push('Riceve oggetto');
    const required = formatItemLabel(obj.acceptsItemId);
    if (required) details.push(`Richiede: ${required}`);
    const reward = formatItemLabel(obj.rewardItemId);
    if (reward) details.push(`Ricompensa: ${reward}`);
    if (obj.onUseItemDescription) {
      details.push(`Effetto: ${obj.onUseItemDescription}`);
    }
  }
  if (obj.puzzleId) {
    roles.push('Enigma di storia');
    const puzzle = MAP_PUZZLES[obj.puzzleId];
    if (puzzle) {
      details.push(`Apre la prova "${puzzle.title}" (${puzzle.surfaceLabel}).`);
    }
  }
  if (obj.exercisePlaceId) {
    const isLumenia = sheet.adventureId === 'preludio';
    roles.push(isLumenia ? 'Prove di Lumenia' : 'Esercizi del luogo');
    details.push(`Console integrata su: ${obj.exerciseSurfaceLabel ?? obj.name}`);
  }
  if (obj.choraGameId) {
    roles.push('Santuario della Chora');
    const meta = CHORA_GAMES[obj.choraGameId];
    if (meta) {
      const reward = formatItemLabel(meta.rewardItemId);
      details.push(
        `Avvia ${meta.title} (${CHORA_LEVELS_PER_GAME} livelli × ${CHORA_STAGES_PER_LEVEL} prove).`
      );
      if (reward) details.push(`Frammento ricompensa: ${reward}`);
    }
  }
  if (roles.length === 0) {
    roles.push('Esame');
  }

  return { functionLabel: roles.join(' · '), details };
}

function buildDialogueEntriesForPlace(sheet: PlaceSheet): WalkthroughDialogueEntry[] {
  const seen = new Set<string>();
  const result: WalkthroughDialogueEntry[] = [];

  for (const vp of sheet.viewpoints) {
    for (const obj of vp.objects) {
      if (obj.kind !== 'sprite_character' || !obj.characterId || seen.has(obj.characterId)) {
        continue;
      }
      seen.add(obj.characterId);
      const dialogue = getCharacterDialogue(obj.characterId);
      if (!dialogue) continue;

      const initialNode = dialogue.nodes[dialogue.initialNodeId];
      const openingLine =
        initialNode?.lines.map((l) => l.text).join(' ') ?? '';
      const keyChoices: string[] = [];
      for (const node of Object.values(dialogue.nodes)) {
        if (!node.choices) continue;
        for (const ch of node.choices) {
          const clean = ch.label.trim();
          if (clean && !keyChoices.includes(clean)) {
            keyChoices.push(clean);
          }
        }
      }

      const note =
        obj.characterId === 'viandante_grigio'
          ? 'All’inizio risponde con indizi ambigui senza nome; il nome Aurel viene rivelato solo alla Torre del Primo Legame.'
          : obj.characterId === 'ilde'
          ? 'Inventrice e custode dell’Officina: guida le prove sui rapporti e gli ingranaggi.'
          : undefined;

      result.push({
        characterId: obj.characterId,
        characterName: dialogue.name,
        role: dialogue.role,
        openingLine,
        keyChoices: keyChoices.slice(0, 6),
        reminderLine: getDialogueReminderLine(obj.characterId),
        note,
      });
    }
  }

  return result;
}

function buildExercisesForPlace(sheet: PlaceSheet): WalkthroughExerciseEntry[] {
  const entries: WalkthroughExerciseEntry[] = [];

  // 1. Enigmi di storia (MAP_PUZZLES) collegati al luogo
  const linkedPuzzles = Object.values(MAP_PUZZLES).filter((p) => p.placeId === sheet.id);
  for (const puzzle of linkedPuzzles) {
    entries.push({
      code: puzzle.id,
      kind: 'enigma',
      title: `Enigma: ${puzzle.title}`,
      prompt: formatMathText(puzzle.prompt),
      solution: puzzle.acceptedAnswers.join(' oppure '),
      hint: puzzle.hint ? formatMathText(puzzle.hint) : undefined,
      rewardLabel: formatItemLabel(puzzle.rewardItemId),
    });
  }

  // 2. Esercizi integrati del luogo (Numeralia / Arithmos / Enigmora / Lumenia)
  if (sheet.adventureId !== 'chora') {
    const deck = getPlaceExerciseDeck(sheet.id, sheet.adventureId);
    for (const slot of deck) {
      const puzzle = slot.puzzle;
      const exprRaw = puzzle.mathExpressionLatex?.trim();
      entries.push({
        code: `${sheet.id}#${slot.slotNumber}`,
        kind: 'esercizio',
        title: `Prova ${slot.slotNumber} (Liv. ${slot.difficultyLevel}) — ${slot.topicTag}`,
        prompt: formatMathText(puzzle.questionItalian),
        expression: exprRaw ? formatMathText(exprRaw) : undefined,
        solution: formatMathText(puzzle.correctAnswer),
        hint: puzzle.hintItalian ? formatMathText(puzzle.hintItalian) : undefined,
        steps: (puzzle.explanationStepsItalian ?? []).map((s) => formatMathText(s)),
      });
    }
  }

  // 3. Eventuale santuario della Chora (12 giochi originali con 10 livelli × 8 prove)
  const choraIds = new Set<ChoraGameId>();
  for (const vp of sheet.viewpoints) {
    for (const obj of vp.objects) {
      if (obj.choraGameId) choraIds.add(obj.choraGameId);
    }
  }
  for (const gameId of choraIds) {
    const meta = CHORA_GAMES[gameId];
    if (!meta) continue;
    const levelsMeta = buildDefaultCampaignMeta(meta.title);
    const sampleStage = buildChora3DStageChallenge(gameId, 0, 0);
    const guardianStage = buildChora3DStageChallenge(gameId, LOGIC_LEVELS_PER_GAME - 1, 0);
    const rewardLabel = formatItemLabel(meta.rewardItemId);
    const nextId = getNextChoraGameId(gameId);
    const nextTitle = nextId ? CHORA_GAMES[nextId]?.title : undefined;

    entries.push({
      code: `chora:${gameId}`,
      kind: 'santuario',
      title: `${meta.title} (${LOGIC_LEVELS_PER_GAME} livelli × ${STAGES_PER_LOGIC_LEVEL} prove = ${LOGIC_LEVELS_PER_GAME * STAGES_PER_LOGIC_LEVEL} tappe)`,
      prompt: `${meta.subtitle}. Console: ${meta.surfaceLabel}. Esempio Livello 1, Prova 1: ${sampleStage.prompt}`,
      solution: sampleStage.answer
        ? `Liv.1 P1: ${sampleStage.answer}${guardianStage.answer ? ` · Liv.10 P1 (Guardiano): ${guardianStage.answer}` : ''}`
        : 'Risoluzione interattiva verificata direttamente dalla console del santuario',
      hint: meta.starterHint,
      steps: [
        `Livelli 1–3 (${levelsMeta[0].difficultyLabel}): ${meta.hintsByDifficulty[1].text}`,
        `Livelli 4–6 (${levelsMeta[3].difficultyLabel}): ${meta.hintsByDifficulty[2].text}`,
        `Livelli 7–10 (${levelsMeta[9].difficultyLabel}): ${meta.hintsByDifficulty[3].text}`,
        nextTitle
          ? `Al completamento si accende il tempio e si apre il sentiero verso ${nextTitle}.`
          : 'Al completamento tutti i dodici santuari della Chora risplendono sull’isola.',
      ],
      rewardLabel,
    });
  }

  return entries;
}

function buildExitsForPlace(sheet: PlaceSheet): WalkthroughExitEntry[] {
  const seen = new Set<string>();
  const result: WalkthroughExitEntry[] = [];

  for (const vp of sheet.viewpoints) {
    for (const exit of vp.exits) {
      const destPlace = exit.targetPlaceId ? getPlaceById(exit.targetPlaceId) : undefined;
      const destVp = (destPlace ?? sheet).viewpoints.find((v) => v.id === exit.targetViewpointId);
      const key = `${exit.targetPlaceId ?? sheet.id}:${exit.targetViewpointId}:${exit.label}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const destName = destPlace
        ? `${destPlace.name}${destVp ? ` — ${destVp.name}` : ''}`
        : `${vp.name} -> ${destVp?.name ?? exit.targetViewpointId}`;

      result.push({
        id: exit.id,
        label: formatExitDestinationLabel(exit),
        destination: destName,
        styleLabel: EXIT_STYLE_LABELS[exit.style] ?? exit.style,
        requirement: exit.requiresStoryFlag
          ? exit.lockedHint || `Richiede flag: ${exit.requiresStoryFlag}`
          : undefined,
      });
    }
  }

  return result;
}

function buildExtraNotesForPlace(sheet: PlaceSheet): string[] {
  const notes: string[] = [];

  if (sheet.id === 'ponte_multipli') {
    notes.push(
      'Ponte levatoio: prima della prova di Ismara il ponte è alzato e l’uscita verso l’altra sponda resta bloccata. Completata la prova il ponte si abbassa con animazione.'
    );
  }
  if (sheet.id === 'bosco_pietre_incise') {
    notes.push(
      'Primo incontro con il Viandante Grigio: mantiene l’identità segreta e non rivela il proprio nome fino al finale alla Torre del Primo Legame.'
    );
  }
  if (sheet.id === 'agora_rapporti') {
    notes.push(
      'Ilde è l’inventrice dell’Officina che accoglie Nira e Aren sulle terrazze delle proporzioni.'
    );
  }
  if (sheet.adventureId === 'preludio') {
    const spec = PRELUDIO_PLACE_SPECS[sheet.id];
    if (spec) {
      notes.push(
        spec.role === 'core'
          ? 'Tappa del nucleo di Lumenia — Il porto della Lanterna (necessaria per il finale di Lumenia).'
          : 'Tappa di approfondimento facoltativa di Lumenia — Il porto della Lanterna.'
      );
    }
    if (sheet.id === 'lanterna_faro') {
      const stagesSummary = PRELUDIO_STAGES.map(
        (st) => `${st.title} (${st.locationLabel}) → sol.: ${st.expectedAnswer}`
      ).join(' | ');
      notes.push(`Sequenza classica di Lumenia: ${stagesSummary}`);
    }
  }
  if (sheet.id === 'sanctuarium_numerorum') {
    notes.push(
      'Dal molo è possibile salpare verso l’isola di Chora ton Ainigmaton e i suoi dodici santuari.'
    );
  }

  return notes;
}

export function buildWalkthroughDocument(): WalkthroughDocument {
  const orderedSheets: PlaceSheet[] = [];
  for (const advId of ADVENTURE_ORDER) {
    orderedSheets.push(...PLACE_SHEETS.filter((s) => s.adventureId === advId));
  }

  const sections: WalkthroughSection[] = [];
  let totalViewpoints = 0;
  let totalExercisesAndPuzzles = 0;
  let totalChoraStages = 0;
  let totalObjects = 0;
  let totalDialogues = 0;
  let totalExits = 0;

  orderedSheets.forEach((sheet, idx) => {
    const advMeta = getAdventureById(sheet.adventureId);
    const viewpoints: WalkthroughViewpointEntry[] = sheet.viewpoints.map((vp) => ({
      id: vp.id,
      name: vp.name,
      description: vp.description,
    }));

    const objects: WalkthroughObjectEntry[] = [];
    const seenObj = new Set<string>();
    for (const vp of sheet.viewpoints) {
      for (const obj of vp.objects) {
        if (seenObj.has(obj.id)) continue;
        seenObj.add(obj.id);
        const { functionLabel, details } = summarizeObjectFunction(obj, sheet);
        objects.push({
          id: obj.id,
          name: obj.name,
          functionLabel,
          description: obj.description,
          details,
        });
      }
    }

    const exercises = buildExercisesForPlace(sheet);
    const dialogues = buildDialogueEntriesForPlace(sheet);
    const exits = buildExitsForPlace(sheet);
    const extraNotes = buildExtraNotesForPlace(sheet);

    const spec = sheet.adventureId === 'preludio' ? PRELUDIO_PLACE_SPECS[sheet.id] : undefined;
    const roleBadge = spec
      ? spec.role === 'core'
        ? 'Nucleo Lumenia'
        : 'Approfondimento Lumenia'
      : undefined;

    totalViewpoints += viewpoints.length;
    totalExercisesAndPuzzles += exercises.filter((e) => e.kind !== 'santuario').length;
    totalChoraStages += exercises
      .filter((e) => e.kind === 'santuario')
      .reduce((acc) => acc + LOGIC_LEVELS_PER_GAME * STAGES_PER_LOGIC_LEVEL, 0);
    totalObjects += objects.length;
    totalDialogues += dialogues.length;
    totalExits += exits.length;

    sections.push({
      id: `place-${sheet.id}`,
      sectionNumber: idx + 1,
      kind: 'place',
      adventureId: sheet.adventureId,
      adventureName:
        sheet.adventureId === 'preludio'
          ? `${PRELUDIO_ADVENTURE.name} — ${PRELUDIO_ADVENTURE.subtitle}`
          : advMeta.name,
      title: sheet.name,
      subtitle: sheet.subtitle,
      buildingKind: sheet.buildingKind,
      roleBadge,
      viewpoints,
      exercises,
      objects,
      dialogues,
      exits,
      extraNotes,
    });
  });

  // Sezione conclusiva: Trama, Ilde, rivelazione di Aurel e Torre del Primo Legame
  const finaleDialogues: WalkthroughDialogueEntry[] = FINALE_SEQUENCE_BEATS.map((beat) => ({
    characterId: beat.id,
    characterName: beat.speakerName,
    role: beat.title,
    openingLine: beat.text,
    keyChoices: [],
    reminderLine:
      beat.id === 'finale_aurel'
        ? 'Prima di questa sequenza il Viandante Grigio non viene mai chiamato Aurel.'
        : 'Sequenza conclusiva della Torre del Primo Legame.',
  }));

  const finaleObjects: WalkthroughObjectEntry[] = TRAMA_NODES.map((node) => ({
    id: node.itemId,
    name: `Nodo della Trama — ${node.adventureName}`,
    functionLabel: 'Oggetto chiave della Trama',
    description: `${node.adventureCompletedTitle} (${node.locationHint}).`,
    details: [`Custode: ${node.keeperName}`, node.adventureCompletedQuote],
  }));

  sections.push({
    id: 'trama-finale',
    sectionNumber: sections.length + 1,
    kind: 'finale',
    adventureId: 'finale',
    adventureName: 'Trama e Finale',
    title: 'Torre del Primo Legame e Rivelazione Finale',
    subtitle: 'Congiunzione dei tre fili della Trama e identità del Viandante Grigio',
    buildingKind: 'Torre del Primo Legame',
    roleBadge: 'Sequenza finale',
    viewpoints: [
      {
        id: 'torre_sommita',
        name: 'Sommità della Torre del Primo Legame',
        description: TOWER_RESTORED_CLUE,
      },
    ],
    exercises: [
      {
        code: 'finale_nodi',
        kind: 'enigma',
        title: 'Condizione di riaccensione della Torre',
        prompt:
          'Raccogliere e risvegliare i tre Nodi della Trama completando le tre avventure principali: Numeralia, Arithmos ed Enigmora.',
        solution: TRAMA_NODES.map((n) => `${n.adventureName} (${n.keeperName})`).join(' · '),
        hint: 'Al termine dei tre nodi si apre la sequenza conclusiva in cui il Viandante Grigio si rivela come Aurel.',
      },
    ],
    objects: finaleObjects,
    dialogues: finaleDialogues,
    exits: [],
    extraNotes: [
      `Prologo facoltativo: ${PRELUDIO_ADVENTURE.name} — ${PRELUDIO_ADVENTURE.subtitle}.`,
      'Protagonista principale: Nira (affiancata da Aren).',
      'Ilde è l’inventrice che custodisce le Officine e le proporzioni di Arithmos.',
      'Il Viandante Grigio non rivela il proprio nome all’inizio: si presenta come Aurel soltanto sulla Torre del Primo Legame.',
      `Avventure principali: ${ADVENTURES.map((a) => a.name).join(', ')}. Isola dei giochi di logica: ${CHORA_ADVENTURE.name}.`,
    ],
  });

  return {
    title: 'Terrarkana — Walkthrough Completo',
    subtitle: 'Guida docente generata automaticamente dai dati vivi del gioco',
    generatedAt: new Date().toLocaleString('it-IT'),
    storyHighlights: [
      `Protagonista principale: Nira (con Aren come compagno di viaggio).`,
      `Prologo facoltativo: ${PRELUDIO_ADVENTURE.name} — ${PRELUDIO_ADVENTURE.subtitle}.`,
      `Ilde è l’inventrice di Arithmos, custode di ingranaggi, misure e bilance.`,
      `Il Viandante Grigio resta senza nome per tutta l’avventura e si rivela Aurel solo nel finale alla Torre del Primo Legame.`,
      `Isola di ${CHORA_ADVENTURE.name}: 12 santuari completi con 10 livelli e 8 prove ciascuno (960 tappe totali).`,
    ],
    sections,
    totals: {
      places: orderedSheets.length,
      sections: sections.length,
      viewpoints: totalViewpoints,
      exercisesAndPuzzles: totalExercisesAndPuzzles,
      choraStages: totalChoraStages,
      objects: totalObjects,
      dialogues: totalDialogues,
      exits: totalExits,
    },
  };
}
