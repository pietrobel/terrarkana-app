import { CharacterVoiceOverride, VoiceProfile } from '../types.ts';

export const VOICE_PITCH_MIN = 0.20;
export const VOICE_PITCH_MAX = 1.30;
export const VOICE_PITCH_STEP = 0.01;

export const VOICE_RATE_MIN = 0.70;
export const VOICE_RATE_MAX = 1.20;
export const VOICE_RATE_STEP = 0.01;
export const VOICE_LOW_RATE_WARNING_THRESHOLD = 0.75;

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clampVoicePitch(value: number, fallback = 1.0): number {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return roundTwoDecimals(Math.min(VOICE_PITCH_MAX, Math.max(VOICE_PITCH_MIN, safe)));
}

export function clampVoiceRate(value: number, fallback = 1.0): number {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return roundTwoDecimals(Math.min(VOICE_RATE_MAX, Math.max(VOICE_RATE_MIN, safe)));
}

export function isLowVoiceSetting(_pitch: number, rate: number): boolean {
  return rate < VOICE_LOW_RATE_WARNING_THRESHOLD;
}

export function resolveEffectiveVoiceProfile(
  baseProfile: VoiceProfile,
  tuningOverrides?: Record<string, CharacterVoiceOverride>
): VoiceProfile {
  const override = baseProfile.voiceId ? tuningOverrides?.[baseProfile.voiceId] : undefined;
  return {
    ...baseProfile,
    pitch: clampVoicePitch(override?.pitch ?? baseProfile.pitch, baseProfile.pitch),
    rate: clampVoiceRate(override?.rate ?? baseProfile.rate, baseProfile.rate),
  };
}

export function findDuplicateVoiceCombinations(
  tuningOverrides?: Record<string, CharacterVoiceOverride>
): string[][] {
  const byCombo = new Map<string, string[]>();
  for (const char of EDITABLE_VOICE_CHARACTERS) {
    const base = CHARACTER_VOICE_PROFILES[char.voiceId];
    const effective = resolveEffectiveVoiceProfile(base, tuningOverrides);
    const key = `${effective.pitch.toFixed(2)}:${effective.rate.toFixed(2)}`;
    const list = byCombo.get(key) ?? [];
    list.push(char.voiceId);
    byCombo.set(key, list);
  }
  return Array.from(byCombo.values()).filter((ids) => ids.length > 1);
}

export type CharacterVoiceKey =
  | 'nira'
  | 'eldrin'
  | 'pelagio'
  | 'aurelia'
  | 'viandante_grigio'
  | 'ilde'
  | 'ismara'
  | 'nereo'
  | 'timo'
  | 'aren'
  | 'archita'
  | 'ipparco'
  | 'callisto'
  | 'tessa'
  | 'ermete'
  | 'donna_laodice'
  | 'narratore';

export interface PrincipalVoiceCharacterMeta {
  voiceId: CharacterVoiceKey;
  name: string;
  roleLabel: string;
  ageToneLabel: string;
  portraitPath: string;
  sampleLine: string;
}

export const CHARACTER_VOICE_PROFILES: Record<CharacterVoiceKey, VoiceProfile> = {
  // Toni distribuiti a intervallo costante (0,0625) da Eldrin (0,30) a Timo (1,30), mantenendo lo stesso ordine.
  // Velocità tutte distinte e alternate (veloce / lenta) partendo da Eldrin (medio-alta: 1,02).
  viandante_grigio: {
    voiceId: 'viandante_grigio',
    pitch: 0.55,
    rate: 1.07,
    ageGroup: 'mature',
    gender: 'male',
    priority: 5,
    preferredVoices: ['Google italiano', 'Benigno', 'Cosimo', 'Diego', 'Luca', 'Matteo', 'Paolo', 'Gianni'],
  },
  eldrin: {
    voiceId: 'eldrin',
    pitch: 0.30,
    rate: 1.02,
    ageGroup: 'mature',
    gender: 'male',
    priority: 2,
    preferredVoices: ['Google italiano', 'Diego', 'Benigno', 'Cosimo', 'Luca', 'Paolo', 'Gianni'],
  },
  pelagio: {
    voiceId: 'pelagio',
    pitch: 0.43,
    rate: 1.05,
    ageGroup: 'mature',
    gender: 'male',
    priority: 3,
    preferredVoices: ['Google italiano', 'Luca', 'Gianni', 'Benigno', 'Diego', 'Paolo', 'Cosimo'],
  },
  aurelia: {
    voiceId: 'aurelia',
    pitch: 0.86,
    rate: 0.80,
    ageGroup: 'mature',
    gender: 'female',
    priority: 4,
    preferredVoices: ['Google italiano', 'Isabella', 'Federica', 'Silvia', 'Paola', 'Elsa'],
  },
  nereo: {
    voiceId: 'nereo',
    pitch: 0.49,
    rate: 0.82,
    ageGroup: 'young',
    gender: 'male',
    priority: 6,
    preferredVoices: ['Google italiano', 'Federico', 'Matteo', 'Paolo', 'Cosimo', 'Gianni', 'Luca', 'Diego', 'Benigno'],
  },
  ismara: {
    voiceId: 'ismara',
    pitch: 1.05,
    rate: 1.13,
    ageGroup: 'young',
    gender: 'female',
    priority: 7,
    preferredVoices: ['Google italiano', 'Silvia', 'Federica', 'Giulia', 'Elsa', 'Isabella'],
  },
  ilde: {
    voiceId: 'ilde',
    pitch: 1.18,
    rate: 1.16,
    ageGroup: 'young',
    gender: 'female',
    priority: 8,
    preferredVoices: ['Google italiano', 'Alice', 'Paola', 'Giulia', 'Elsa', 'Federica'],
  },
  nira: {
    voiceId: 'nira',
    pitch: 1.24,
    rate: 0.90,
    ageGroup: 'young',
    gender: 'female',
    priority: 1,
    preferredVoices: ['Google italiano', 'Elsa', 'Alice', 'Giulia', 'Isabella'],
  },
  timo: {
    voiceId: 'timo',
    pitch: 1.30,
    rate: 1.14,
    ageGroup: 'young',
    gender: 'neutral',
    priority: 9,
    preferredVoices: ['Google italiano', 'Giulia', 'Fabiola', 'Paola', 'Alice', 'Elsa'],
  },
  aren: {
    voiceId: 'aren',
    pitch: 0.93,
    rate: 1.04,
    ageGroup: 'young',
    gender: 'male',
    priority: 10,
    preferredVoices: ['Google italiano', 'Matteo', 'Federico', 'Diego', 'Luca', 'Paolo'],
  },

  // Personaggi secondari: condividono una voce solo se le voci del dispositivo non bastano
  archita: {
    voiceId: 'archita',
    pitch: 0.61,
    rate: 0.78,
    ageGroup: 'mature',
    gender: 'male',
    priority: 11,
    preferredVoices: ['Google italiano', 'Paolo', 'Cosimo', 'Gianni', 'Diego', 'Luca'],
  },
  ipparco: {
    voiceId: 'ipparco',
    pitch: 0.68,
    rate: 1.09,
    ageGroup: 'mature',
    gender: 'male',
    priority: 12,
    preferredVoices: ['Google italiano', 'Cosimo', 'Paolo', 'Federico', 'Luca', 'Diego'],
  },
  callisto: {
    voiceId: 'callisto',
    pitch: 0.74,
    rate: 0.84,
    ageGroup: 'mature',
    gender: 'male',
    priority: 13,
    preferredVoices: ['Google italiano', 'Gianni', 'Luca', 'Paolo', 'Diego', 'Benigno'],
  },
  // Personaggi esclusivi di Lumenia "Il porto della Lanterna" (predefinita: voce naturale Google)
  tessa: {
    voiceId: 'tessa',
    pitch: 1.11,
    rate: 0.88,
    ageGroup: 'young',
    gender: 'female',
    priority: 14,
    preferredVoices: ['Google italiano', 'Caterina', 'Giulia', 'Silvia', 'Alice', 'Paola', 'Elsa'],
  },
  ermete: {
    voiceId: 'ermete',
    pitch: 0.36,
    rate: 0.76,
    ageGroup: 'mature',
    gender: 'male',
    priority: 15,
    preferredVoices: ['Google italiano', 'Sergio', 'Cosimo', 'Benigno', 'Diego', 'Paolo', 'Luca'],
  },
  donna_laodice: {
    voiceId: 'donna_laodice',
    pitch: 0.80,
    rate: 1.11,
    ageGroup: 'mature',
    gender: 'female',
    priority: 16,
    preferredVoices: ['Google italiano', 'Vittoria', 'Isabella', 'Federica', 'Silvia', 'Elsa', 'Paola'],
  },
  narratore: {
    voiceId: 'narratore',
    pitch: 0.99,
    rate: 0.86,
    ageGroup: 'mature',
    gender: 'female',
    priority: 17,
    preferredVoices: ['Google italiano', 'Google', 'Elsa', 'Isabella', 'Alice', 'Federica'],
  },
};

export const CHARACTER_VOICE_LIST: VoiceProfile[] = Object.values(CHARACTER_VOICE_PROFILES);

// I 9 personaggi principali mostrati nella schermata "Voci"
export const PRINCIPAL_VOICE_CHARACTERS: PrincipalVoiceCharacterMeta[] = [
  {
    voiceId: 'viandante_grigio',
    name: 'Viandante Grigio',
    roleLabel: 'Esploratore della Radura',
    ageToneLabel: 'Voce grave e scorrevole',
    portraitPath: 'assets/sprites/viandante_grigio_ritratto.png',
    sampleLine: 'L’Oblio non distrugge le pietre: cancella il legame che unisce un luogo all’altro.',
  },
  {
    voiceId: 'eldrin',
    name: 'Eldrin',
    roleLabel: 'Custode del Sanctuarium',
    ageToneLabel: 'Voce più grave, velocità medio-alta',
    portraitPath: 'assets/sprites/eldrin_ritratto.png',
    sampleLine: 'Benvenuti al Sanctuarium. Ogni pietra antica custodisce una parte del legame.',
  },
  {
    voiceId: 'pelagio',
    name: 'Pelagio',
    roleLabel: 'Barcaiolo del molo',
    ageToneLabel: 'Voce bassa e spigliata',
    portraitPath: 'assets/sprites/pelagio_ritratto.png',
    sampleLine: 'Sul pontile non serve fretta: controllo le cime prima di salpare verso la Chora.',
  },
  {
    voiceId: 'aurelia',
    name: 'Aurelia',
    roleLabel: 'Esploratrice della costa',
    ageToneLabel: 'Voce femminile calda e lenta',
    portraitPath: 'assets/sprites/aurelia_ritratto.png',
    sampleLine: 'Le carte della costa parlano chiaro: segui i segnali fino alla cima del faro.',
  },
  {
    voiceId: 'nereo',
    name: 'Nereo',
    roleLabel: 'Nocchiere del molo',
    ageToneLabel: 'Voce maschile bassa e calma',
    portraitPath: 'assets/sprites/nereo_ritratto.png',
    sampleLine: 'Il vento soffia verso la Chora! Quando sei pronto, molliamo gli ormeggi.',
  },
  {
    voiceId: 'ismara',
    name: 'Ismara',
    roleLabel: 'Custode del Ponte',
    ageToneLabel: 'Voce femminile chiara e rapida',
    portraitPath: 'assets/sprites/ismara_ritratto.png',
    sampleLine: 'Ogni pietra del Ponte dei Multipli risponde a chi osserva bene i numeri.',
  },
  {
    voiceId: 'ilde',
    name: 'Ilde',
    roleLabel: "Inventrice dell'Officina",
    ageToneLabel: 'Voce femminile vivace e veloce',
    portraitPath: 'assets/sprites/ilde_ritratto.png',
    sampleLine: 'Vieni a vedere! Gli ingranaggi della fontana girano finalmente al ritmo giusto.',
  },
  {
    voiceId: 'nira',
    name: 'Nira',
    roleLabel: 'Esploratrice',
    ageToneLabel: 'Voce femminile alta e posata',
    portraitPath: 'assets/sprites/nira_ritratto.png',
    sampleLine: 'Sono Nira! La bussola indica che un altro filo della Trama sta per risvegliarsi.',
  },
  {
    voiceId: 'timo',
    name: 'Timo',
    roleLabel: 'Creatura Cercatesori',
    ageToneLabel: 'Voce acuta e agile',
    portraitPath: 'assets/sprites/timo_ritratto.png',
    sampleLine: 'Sniff sniff! Qui tra le rocce scintilla un indizio davvero prezioso!',
  },
];

// Personaggi esclusivi di Lumenia "Il porto della Lanterna" impostabili dal menu "Voci"
export const PRELUDIO_VOICE_CHARACTERS: PrincipalVoiceCharacterMeta[] = [
  {
    voiceId: 'tessa',
    name: 'Tessa',
    roleLabel: 'Pescatrice del porto (Lumenia)',
    ageToneLabel: 'Voce naturale Google, tono vivido e pacato',
    portraitPath: 'assets/sprites/tessa_ritratto.png',
    sampleLine: 'Il mare non sbaglia, ma i conti sì. Controlliamo insieme le cime sul molo!',
  },
  {
    voiceId: 'ermete',
    name: 'Ermete',
    roleLabel: 'Guardiano del faro (Lumenia)',
    ageToneLabel: 'Voce naturale Google, grave e lenta',
    portraitPath: 'assets/sprites/ermete_ritratto.png',
    sampleLine: 'Non è la chiave a fare il guardiano, ma chi sa cosa apre.',
  },
  {
    voiceId: 'donna_laodice',
    name: 'Donna Laodice',
    roleLabel: 'Scriba del porto (Lumenia)',
    ageToneLabel: 'Voce naturale Google, tono medio e veloce',
    portraitPath: 'assets/sprites/donna_laodice_ritratto.png',
    sampleLine: 'Ogni nome passato dal porto della Lanterna merita una riga ordinata nei registri.',
  },
];

// Protagonista/compagno aggiuntivo impostabile dal menu "Voci" (senza alterare i 9 principali)
export const COMPANION_VOICE_CHARACTERS: PrincipalVoiceCharacterMeta[] = [
  {
    voiceId: 'aren',
    name: 'Aren',
    roleLabel: 'Esploratore e cartografo',
    ageToneLabel: 'Voce naturale Google, chiara e spigliata',
    portraitPath: 'assets/sprites/aren_ritratto.png',
    sampleLine: 'Osserviamo bene ogni dettaglio: le misure non mentono mai quando le leggi con calma.',
  },
];

export const NARRATOR_VOICE_CHARACTERS: PrincipalVoiceCharacterMeta[] = [
  {
    voiceId: 'narratore',
    name: 'Narratore',
    roleLabel: 'Descrizione iniziale di Terrarkana',
    ageToneLabel: 'Voce naturale Google femminile, lenta e calma',
    portraitPath: '',
    sampleLine:
      'La Torre del Primo Legame si è spenta. Esplora le terre di Sommaterra insieme a Nira e Aren.',
  },
];

export const CHORA_VOICE_CHARACTERS: PrincipalVoiceCharacterMeta[] = [
  {
    voiceId: 'callisto',
    name: 'Callisto',
    roleLabel: 'Artigiano di Porto Chora',
    ageToneLabel: 'Voce naturale Google, calda e robusta',
    portraitPath: 'assets/sprites/callisto_ritratto.png',
    sampleLine: 'Le lanterne di Porto Chora non si accendono per caso: controlliamo insieme ogni ingranaggio!',
  },
];

export const EDITABLE_VOICE_CHARACTERS: PrincipalVoiceCharacterMeta[] = [
  ...NARRATOR_VOICE_CHARACTERS,
  ...PRINCIPAL_VOICE_CHARACTERS,
  ...COMPANION_VOICE_CHARACTERS,
  ...CHORA_VOICE_CHARACTERS,
  ...PRELUDIO_VOICE_CHARACTERS,
];

const SPEAKER_NAME_TO_VOICE_KEY: Record<string, CharacterVoiceKey> = {
  nira: 'nira',
  eldrin: 'eldrin',
  pelagio: 'pelagio',
  aurelia: 'aurelia',
  'viandante grigio': 'viandante_grigio',
  viandante_grigio: 'viandante_grigio',
  aurel: 'viandante_grigio',
  ilde: 'ilde',
  ismara: 'ismara',
  nereo: 'nereo',
  timo: 'timo',
  aren: 'aren',
  archita: 'archita',
  ipparco: 'ipparco',
  callisto: 'callisto',
  callisto_chora: 'callisto',
  pelagio_sanctuarium: 'pelagio',
  pelagio_chora_porto: 'pelagio',
  nereo_sanctuarium: 'nereo',
  pelagio_chora: 'nereo',
  tessa: 'tessa',
  ermete: 'ermete',
  donna_laodice: 'donna_laodice',
  'donna laodice': 'donna_laodice',
  timo_preludio: 'timo',
  compagno_aren: 'aren',
  compagna_nira: 'nira',
  narratore: 'narratore',
};

export function getCharacterVoiceProfile(nameOrId: string): VoiceProfile {
  const normalized = (nameOrId || '').trim().toLowerCase();
  const key = SPEAKER_NAME_TO_VOICE_KEY[normalized];
  return key ? CHARACTER_VOICE_PROFILES[key] : CHARACTER_VOICE_PROFILES.nira;
}
