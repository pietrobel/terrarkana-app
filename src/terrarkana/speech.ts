import {
  CHARACTER_VOICE_LIST,
  CHARACTER_VOICE_PROFILES,
  PRINCIPAL_VOICE_CHARACTERS,
  clampVoicePitch,
  clampVoiceRate,
  resolveEffectiveVoiceProfile,
} from './data/voices.ts';
import { CharacterVoiceOverride, VoiceGenderHint, VoiceProfile } from './types.ts';

let userActivatedSpeech = false;

export const DEFAULT_VOICE_PROFILE: VoiceProfile = {
  pitch: 1.0,
  rate: 1.0,
};

export const FEW_VOICES_WARNING_MESSAGE =
  'Poche voci disponibili: alcuni personaggi condividono una voce';

const KNOWN_ITALIAN_NAMES_REGEX =
  /elsa|diego|isabella|fabiola|benigno|alice|federica|luca|paola|silvia|giulia|matteo|cosimo|federico|gianni|paolo|caterina|sergio|vittoria/i;

const FEMALE_ITALIAN_VOICE_REGEX =
  /elsa|isabella|fabiola|alice|federica|paola|silvia|giulia|bianca|carla|chiara|elena|caterina|vittoria|femmin|female|woman/i;

const MALE_ITALIAN_VOICE_REGEX =
  /diego|benigno|luca|matteo|cosimo|federico|gianni|paolo|marco|vittorio|sergio|masch|male|man/i;

export function scoreItalianVoice(
  voice: Pick<SpeechSynthesisVoice, 'lang' | 'name' | 'localService' | 'default'>
): number {
  const lang = (voice.lang || '').toLowerCase();
  if (!lang.startsWith('it')) return -1;

  let score = lang === 'it-it' || lang === 'it_it' ? 20 : 10;
  const name = voice.name || '';

  if (/natural|neural|wavenet|online|premium|enhanced|studio/i.test(name)) {
    score += 100;
  }
  if (/google/i.test(name)) {
    score += 160;
  }
  if (KNOWN_ITALIAN_NAMES_REGEX.test(name)) {
    score += 35;
  }
  if (!voice.localService) {
    score += 15;
  }
  if (voice.default) {
    score += 5;
  }
  return score;
}

function pickPreferredGoogleItalianVoice(
  italianVoices: SpeechSynthesisVoice[],
  preferredPattern?: string,
  gender?: VoiceGenderHint
): SpeechSynthesisVoice | null {
  const googleVoices = italianVoices.filter((v) => /google/i.test(v.name || ''));
  if (googleVoices.length === 0) return null;

  const naturalGoogle = googleVoices.filter((v) =>
    /natural|neural|wavenet|online|premium|enhanced|studio/i.test(v.name || '')
  );
  const pool = naturalGoogle.length > 0 ? naturalGoogle : googleVoices;

  if (preferredPattern && preferredPattern.includes('google')) {
    const exactMatch = pool.find((v) => (v.name || '').toLowerCase().includes(preferredPattern));
    if (exactMatch) return exactMatch;
  }

  if (gender && gender !== 'neutral') {
    const genderMatch = pool.find((v) => inferItalianVoiceGender(v) === gender);
    if (genderMatch) return genderMatch;
  }

  return pool[0] ?? null;
}
export function isHighQualityItalianVoice(
  voice: Pick<SpeechSynthesisVoice, 'name' | 'localService'>
): boolean {
  return (
    !voice.localService ||
    /natural|neural|wavenet|online|premium|enhanced|studio|google/i.test(voice.name || '')
  );
}

/** Restituisce tutte le voci italiane installate, ordinate con le più naturali / online in testa. */
export function getSortedItalianVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  if (!Array.isArray(voices) || voices.length === 0) return [];
  return voices
    .filter((v) => scoreItalianVoice(v) >= 0)
    .sort((a, b) => {
      const scoreDiff = scoreItalianVoice(b) - scoreItalianVoice(a);
      if (scoreDiff !== 0) return scoreDiff;
      return (a.name || '').localeCompare(b.name || '');
    });
}

export function inferItalianVoiceGender(
  voice: Pick<SpeechSynthesisVoice, 'name'>
): VoiceGenderHint {
  const name = voice.name || '';
  if (FEMALE_ITALIAN_VOICE_REGEX.test(name)) return 'female';
  if (MALE_ITALIAN_VOICE_REGEX.test(name)) return 'male';
  return 'neutral';
}

export function selectBestItalianVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  return getSortedItalianVoices(voices)[0] ?? null;
}

export function getVoiceKey(voice: Pick<SpeechSynthesisVoice, 'voiceURI' | 'name'>): string {
  return voice.voiceURI || voice.name;
}

function findVoiceByKey(
  italianVoices: SpeechSynthesisVoice[],
  targetKey: string | undefined
): SpeechSynthesisVoice | null {
  if (!targetKey) return null;
  return (
    italianVoices.find((v) => getVoiceKey(v) === targetKey || v.name === targetKey) ?? null
  );
}

function pickBestVoiceFromPool(
  profile: VoiceProfile,
  pool: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (pool.length === 0) return null;

  if (Array.isArray(profile.preferredVoices)) {
    for (const pattern of profile.preferredVoices) {
      const needle = pattern.trim().toLowerCase();
      if (!needle) continue;
      const matching = pool.find((v) => (v.name || '').toLowerCase().includes(needle));
      if (matching) return matching;
    }
  }

  if (profile.gender && profile.gender !== 'neutral') {
    const genderMatch = pool.find((v) => inferItalianVoiceGender(v) === profile.gender);
    if (genderMatch) return genderMatch;
  }

  return pool[0] ?? null;
}

/**
 * Assegna a ogni personaggio del cast una voce italiana distinta tra quelle installate sul dispositivo,
 * rispettando prima eventuali scelte manuali salvate dall'utente e poi l'ordine di preferenza e priorità.
 * Se sul dispositivo ci sono meno voci italiane dei personaggi, solo i secondari (o eccedenti)
 * condividono una voce già usata, restando comunque distinti per tono e velocità.
 */
export function assignVoicesToCharacters(
  voices: SpeechSynthesisVoice[],
  castProfiles: VoiceProfile[] = CHARACTER_VOICE_LIST,
  userAssignments?: Record<string, string>
): Map<string, SpeechSynthesisVoice> {
  const assignments = new Map<string, SpeechSynthesisVoice>();
  const italianVoices = getSortedItalianVoices(voices);
  if (italianVoices.length === 0) {
    return assignments;
  }

  const deduped = new Map<string, VoiceProfile>();
  for (const prof of castProfiles) {
    if (!prof.voiceId) continue;
    if (!deduped.has(prof.voiceId)) {
      deduped.set(prof.voiceId, prof);
    }
  }

  const orderedCast = Array.from(deduped.values()).sort(
    (a, b) => (a.priority ?? 50) - (b.priority ?? 50)
  );

  const usageCount = new Map<string, number>();
  for (const v of italianVoices) {
    usageCount.set(getVoiceKey(v), 0);
  }

  const unassigned: VoiceProfile[] = [];

  // Pass 0: onora le scelte esplicite dell'utente (salvate nel progresso)
  for (const profile of orderedCast) {
    const chosenKey = profile.voiceId ? userAssignments?.[profile.voiceId] : undefined;
    const explicitVoice = findVoiceByKey(italianVoices, chosenKey);
    if (explicitVoice && profile.voiceId) {
      assignments.set(profile.voiceId, explicitVoice);
      usageCount.set(
        getVoiceKey(explicitVoice),
        (usageCount.get(getVoiceKey(explicitVoice)) ?? 0) + 1
      );
    } else {
      unassigned.push(profile);
    }
  }

  const remaining: VoiceProfile[] = [];

  // Pass 1: una voce unica per ciascun personaggio principale non ancora assegnato
  for (const profile of unassigned) {
    const unusedPool = italianVoices.filter((v) => (usageCount.get(getVoiceKey(v)) ?? 0) === 0);
    const firstPref = profile.preferredVoices?.[0]?.trim().toLowerCase() ?? '';
    const googlePreferred = firstPref.includes('google')
      ? pickPreferredGoogleItalianVoice(italianVoices, firstPref, profile.gender)
      : null;
    if (googlePreferred && profile.voiceId) {
      assignments.set(profile.voiceId, googlePreferred);
      usageCount.set(
        getVoiceKey(googlePreferred),
        (usageCount.get(getVoiceKey(googlePreferred)) ?? 0) + 1
      );
      continue;
    }
    if (unusedPool.length === 0) {
      remaining.push(profile);
      continue;
    }
    const matchingGenderUnused =
      profile.gender && profile.gender !== 'neutral'
        ? unusedPool.filter((v) => inferItalianVoiceGender(v) === profile.gender)
        : [];
    const sameGenderAny =
      profile.gender && profile.gender !== 'neutral'
        ? italianVoices.filter((v) => inferItalianVoiceGender(v) === profile.gender)
        : [];
    const chosen =
      matchingGenderUnused.length > 0
        ? pickBestVoiceFromPool(profile, matchingGenderUnused)
        : sameGenderAny.length > 0
        ? pickBestVoiceFromPool(profile, sameGenderAny)
        : pickBestVoiceFromPool(profile, unusedPool);
    if (chosen && profile.voiceId) {
      assignments.set(profile.voiceId, chosen);
      usageCount.set(getVoiceKey(chosen), (usageCount.get(getVoiceKey(chosen)) ?? 0) + 1);
    }
  }

  // Pass 2: solo quando le voci installate sono meno dei personaggi, distribuisce sulle meno usate rispettando il genere se possibile
  for (const profile of remaining) {
    const genderPool =
      profile.gender && profile.gender !== 'neutral'
        ? italianVoices.filter((v) => inferItalianVoiceGender(v) === profile.gender)
        : [];
    const candidateBase = genderPool.length > 0 ? genderPool : italianVoices;
    const minCount = Math.min(...candidateBase.map((v) => usageCount.get(getVoiceKey(v)) ?? 0));
    const leastUsedPool = candidateBase.filter(
      (v) => (usageCount.get(getVoiceKey(v)) ?? 0) === minCount
    );
    const chosen = pickBestVoiceFromPool(profile, leastUsedPool);
    if (chosen && profile.voiceId) {
      assignments.set(profile.voiceId, chosen);
      usageCount.set(getVoiceKey(chosen), (usageCount.get(getVoiceKey(chosen)) ?? 0) + 1);
    }
  }

  return assignments;
}

export interface PrincipalVoiceStatus {
  availableCount: number;
  requiredCount: number;
  hasSharedVoices: boolean;
  warningMessage: string | null;
}

export function getPrincipalVoiceStatus(
  voices: SpeechSynthesisVoice[],
  userAssignments?: Record<string, string>
): PrincipalVoiceStatus {
  const italianVoices = getSortedItalianVoices(voices);
  const principalIds = PRINCIPAL_VOICE_CHARACTERS.map((c) => c.voiceId);
  const requiredCount = principalIds.length;
  const availableCount = italianVoices.length;

  const assignments = assignVoicesToCharacters(voices, CHARACTER_VOICE_LIST, userAssignments);
  const used = new Set<string>();
  let hasDuplicate = false;
  for (const id of principalIds) {
    const v = assignments.get(id);
    if (!v) continue;
    const key = getVoiceKey(v);
    if (used.has(key)) {
      hasDuplicate = true;
      break;
    }
    used.add(key);
  }

  const allUsingGoogleDefault =
    principalIds.length > 0 &&
    principalIds.every((id) => {
      const v = assignments.get(id);
      return Boolean(v && /google/i.test(v.name || ''));
    });

  const hasSharedVoices =
    availableCount > 0 &&
    !allUsingGoogleDefault &&
    (availableCount < requiredCount || hasDuplicate);
  return {
    availableCount,
    requiredCount,
    hasSharedVoices,
    warningMessage: hasSharedVoices ? FEW_VOICES_WARNING_MESSAGE : null,
  };
}

export function resolveVoiceForCharacter(
  voices: SpeechSynthesisVoice[],
  profile: VoiceProfile = DEFAULT_VOICE_PROFILE,
  castProfiles: VoiceProfile[] = CHARACTER_VOICE_LIST,
  userAssignments?: Record<string, string>
): SpeechSynthesisVoice | null {
  const italianVoices = getSortedItalianVoices(voices);
  if (italianVoices.length === 0) return null;

  if (profile.voiceId) {
    const explicitVoice = findVoiceByKey(italianVoices, userAssignments?.[profile.voiceId]);
    if (explicitVoice) return explicitVoice;
    const map = assignVoicesToCharacters(voices, castProfiles, userAssignments);
    const mapped = map.get(profile.voiceId);
    if (mapped) return mapped;
  }

  return pickBestVoiceFromPool(profile, italianVoices) ?? selectBestItalianVoice(voices);
}

/**
 * Risolve e blocca la voce per un personaggio dentro una sessione di dialogo aperta,
 * garantendo che la voce non cambi mai a metà dialogo anche se arrivano nuove voci di sistema.
 */
export function resolveLockedVoiceForDialogue(
  sessionLocks: Map<string, SpeechSynthesisVoice>,
  voices: SpeechSynthesisVoice[],
  profile: VoiceProfile = DEFAULT_VOICE_PROFILE,
  castProfiles: VoiceProfile[] = CHARACTER_VOICE_LIST,
  userAssignments?: Record<string, string>
): SpeechSynthesisVoice | null {
  const lockKey = profile.voiceId ?? `${profile.pitch}:${profile.rate}`;
  const existing = sessionLocks.get(lockKey);
  if (existing) {
    return existing;
  }
  const resolved = resolveVoiceForCharacter(voices, profile, castProfiles, userAssignments);
  if (resolved) {
    sessionLocks.set(lockKey, resolved);
  }
  return resolved;
}

export function unlockSpeechFromUserGesture(): void {
  userActivatedSpeech = true;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // Ignora errori dei dispositivi senza sintesi vocale
  }
}

export function isSpeechUnlocked(): boolean {
  return userActivatedSpeech;
}

export function resetSpeechUnlockForTests(): void {
  userActivatedSpeech = false;
}

let entryNarrationSeq = 0;
let entryNarrationTimer: number | null = null;

export function stopSpeech(): void {
  entryNarrationSeq += 1;
  if (entryNarrationTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(entryNarrationTimer);
    entryNarrationTimer = null;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Fallback silenzioso senza errori
  }
}

/**
 * Rimuove le virgolette angolari (`«...»` e `<<...>>`) dal testo inviato al sintetizzatore vocale
 * così le parole evidenziate vengono pronunciate di seguito senza pause prima e dopo.
 */
export function prepareTextForSpeech(text: string): string {
  return text
    .replace(/<<\s*([^<>]*?)\s*>>/g, '$1')
    .replace(/«\s*([^«»]*?)\s*»/g, '$1')
    .replace(/<<|>>|[«»]/g, '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function previewItalianVoice(
  voice: SpeechSynthesisVoice | null,
  sampleText: string,
  profile: VoiceProfile = DEFAULT_VOICE_PROFILE
): boolean {
  unlockSpeechFromUserGesture();
  if (!voice || !sampleText.trim()) return false;
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(prepareTextForSpeech(sampleText));
    utterance.voice = voice;
    utterance.lang = voice.lang || 'it-IT';
    utterance.pitch = clampVoicePitch(profile.pitch, DEFAULT_VOICE_PROFILE.pitch);
    utterance.rate = clampVoiceRate(profile.rate, DEFAULT_VOICE_PROFILE.rate);
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function speakDialogueLine(
  text: string,
  profile: VoiceProfile = DEFAULT_VOICE_PROFILE,
  enabled = true,
  lockedVoiceOverride?: SpeechSynthesisVoice | null,
  userAssignments?: Record<string, string>
): boolean {
  if (!enabled || !userActivatedSpeech || !text.trim()) return false;
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const voices = synth.getVoices();
    const italianVoice =
      lockedVoiceOverride && scoreItalianVoice(lockedVoiceOverride) >= 0
        ? lockedVoiceOverride
        : resolveVoiceForCharacter(voices, profile, CHARACTER_VOICE_LIST, userAssignments);

    if (!italianVoice) {
      // Nessuna voce italiana disponibile: mostra solo il testo senza errori
      return false;
    }

    const spokenText = prepareTextForSpeech(text);
    if (!spokenText) return false;
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.voice = italianVoice;
    utterance.lang = italianVoice.lang || 'it-IT';
    utterance.pitch = clampVoicePitch(profile.pitch, DEFAULT_VOICE_PROFILE.pitch);
    utterance.rate = clampVoiceRate(profile.rate, DEFAULT_VOICE_PROFILE.rate);
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function speakEntryNarration(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    userAssignments?: Record<string, string>;
    tuningOverrides?: Record<string, CharacterVoiceOverride>;
    onEnd?: () => void;
  }
): boolean {
  if (!text.trim()) return false;
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    const effectiveProfile = resolveEffectiveVoiceProfile(
      CHARACTER_VOICE_PROFILES.narratore,
      options?.tuningOverrides
    );
    const italianVoices = getSortedItalianVoices(voices);
    const explicitKey = options?.userAssignments?.narratore;
    const explicitVoice = findVoiceByKey(italianVoices, explicitKey);
    const googleNaturalVoice =
      pickPreferredGoogleItalianVoice(italianVoices, 'google', 'female') ??
      italianVoices.find((v) => inferItalianVoiceGender(v) === 'female') ??
      italianVoices[0] ??
      null;
    const chosenVoice = explicitVoice ?? googleNaturalVoice;

    const spokenText = prepareTextForSpeech(text);
    if (!spokenText) return false;

    const seq = ++entryNarrationSeq;
    if (entryNarrationTimer !== null) {
      window.clearTimeout(entryNarrationTimer);
      entryNarrationTimer = null;
    }

    const wasBusy = Boolean(synth.speaking || synth.pending);
    if (wasBusy) {
      synth.cancel();
    }

    const dispatchSpeak = () => {
      if (seq !== entryNarrationSeq) return;
      const utterance = new SpeechSynthesisUtterance(spokenText);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang || 'it-IT';
      } else {
        utterance.lang = 'it-IT';
      }
      utterance.rate = clampVoiceRate(options?.rate ?? effectiveProfile.rate, effectiveProfile.rate);
      utterance.pitch = clampVoicePitch(options?.pitch ?? effectiveProfile.pitch, effectiveProfile.pitch);
      if (options?.onEnd) {
        const done = () => {
          if (seq === entryNarrationSeq) {
            options.onEnd?.();
          }
        };
        utterance.onend = done;
        utterance.onerror = done;
      }
      synth.speak(utterance);
    };

    if (wasBusy) {
      // Breve attesa per evitare la doppia riproduzione dopo cancel() con voci Google remote
      entryNarrationTimer = window.setTimeout(() => {
        entryNarrationTimer = null;
        dispatchSpeak();
      }, 60);
    } else {
      dispatchSpeak();
    }
    return true;
  } catch {
    return false;
  }
}
