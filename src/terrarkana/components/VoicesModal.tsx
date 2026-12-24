import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  AudioLines,
  Play,
  RotateCcw,
  Save,
  Volume2,
  X,
} from 'lucide-react';
import {
  CHARACTER_VOICE_LIST,
  CHARACTER_VOICE_PROFILES,
  EDITABLE_VOICE_CHARACTERS,
  VOICE_PITCH_MAX,
  VOICE_PITCH_MIN,
  VOICE_PITCH_STEP,
  VOICE_RATE_MAX,
  VOICE_RATE_MIN,
  VOICE_RATE_STEP,
  clampVoicePitch,
  clampVoiceRate,
  findDuplicateVoiceCombinations,
  isLowVoiceSetting,
  resolveEffectiveVoiceProfile,
} from '../data/voices.ts';
import {
  assignVoicesToCharacters,
  getPrincipalVoiceStatus,
  getSortedItalianVoices,
  getVoiceKey,
  isHighQualityItalianVoice,
  previewItalianVoice,
  stopSpeech,
} from '../speech.ts';
import { CharacterVoiceOverride, TerrarkanaSettings } from '../types.ts';

interface VoicesModalProps {
  settings: TerrarkanaSettings;
  onUpdateSettings: (patch: Partial<TerrarkanaSettings>) => void;
  onClose: () => void;
}

const GENERAL_SAMPLE_TEXT =
  'Benvenuto in Terrarkana. Ogni luogo di Sommaterra custodisce un filo antico da risvegliare.';

function readAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    return window.speechSynthesis.getVoices() ?? [];
  } catch {
    return [];
  }
}

function normalizeDraftAssignments(
  raw?: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const char of EDITABLE_VOICE_CHARACTERS) {
    const val = raw[char.voiceId];
    if (typeof val === 'string' && val.trim().length > 0) {
      out[char.voiceId] = val.trim();
    }
  }
  return out;
}

function normalizeDraftTuning(
  raw?: Record<string, CharacterVoiceOverride>
): Record<string, CharacterVoiceOverride> {
  const out: Record<string, CharacterVoiceOverride> = {};
  if (!raw) return out;
  for (const char of EDITABLE_VOICE_CHARACTERS) {
    const entry = raw[char.voiceId];
    if (!entry) continue;
    const base = CHARACTER_VOICE_PROFILES[char.voiceId];
    out[char.voiceId] = {
      pitch: clampVoicePitch(entry.pitch, base.pitch),
      rate: clampVoiceRate(entry.rate, base.rate),
    };
  }
  return out;
}

function findMatchingItalianVoiceKey(
  italianVoices: SpeechSynthesisVoice[],
  targetKey: string | undefined
): string | null {
  if (!targetKey) return null;
  const match = italianVoices.find(
    (v) => getVoiceKey(v) === targetKey || v.name === targetKey
  );
  return match ? getVoiceKey(match) : null;
}

export const VoicesModal: React.FC<VoicesModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [rawVoices, setRawVoices] = useState<SpeechSynthesisVoice[]>(() =>
    readAvailableVoices()
  );
  const [previewFeedback, setPreviewFeedback] = useState<string | null>(null);

  // Stato bozza: nessuna modifica viene applicata ai dialoghi finché non si preme "Salva"
  const [savedBaseline, setSavedBaseline] = useState<{
    assignments: Record<string, string>;
    tuning: Record<string, CharacterVoiceOverride>;
  }>(() => ({
    assignments: normalizeDraftAssignments(settings.characterVoiceAssignments),
    tuning: normalizeDraftTuning(settings.characterVoiceTuning),
  }));

  const [draftAssignments, setDraftAssignments] = useState<Record<string, string>>(
    () => normalizeDraftAssignments(settings.characterVoiceAssignments)
  );
  const [draftTuning, setDraftTuning] = useState<
    Record<string, CharacterVoiceOverride>
  >(() => normalizeDraftTuning(settings.characterVoiceTuning));

  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const [showResetAllConfirm, setShowResetAllConfirm] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setRawVoices(readAvailableVoices());
    };
    refresh();

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refresh);
      return () => {
        synth.removeEventListener('voiceschanged', refresh);
        stopSpeech();
      };
    }
    const prevHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = refresh;
    return () => {
      synth.onvoiceschanged = prevHandler;
      stopSpeech();
    };
  }, []);

  const italianVoices = useMemo(
    () => getSortedItalianVoices(rawVoices),
    [rawVoices]
  );
  const hasItalianVoices = italianVoices.length > 0;

  const effectiveAssignments = useMemo(
    () =>
      assignVoicesToCharacters(
        rawVoices,
        CHARACTER_VOICE_LIST,
        draftAssignments
      ),
    [rawVoices, draftAssignments]
  );

  const voiceStatus = useMemo(
    () => getPrincipalVoiceStatus(rawVoices, draftAssignments),
    [rawVoices, draftAssignments]
  );

  const duplicateGroups = useMemo(
    () => findDuplicateVoiceCombinations(draftTuning),
    [draftTuning]
  );

  const duplicateCharIds = useMemo(() => {
    const ids = new Set<string>();
    for (const group of duplicateGroups) {
      for (const id of group) ids.add(id);
    }
    return ids;
  }, [duplicateGroups]);

  const duplicateMessage = useMemo(() => {
    if (duplicateGroups.length === 0) return null;
    const labels = duplicateGroups.map((group) =>
      group
        .map(
          (id) =>
            EDITABLE_VOICE_CHARACTERS.find((c) => c.voiceId === id)?.name ?? id
        )
        .join(', ')
    );
    return `Combinazione di tono e velocità duplicata (${labels.join(
      ' · '
    )}). Ogni personaggio deve avere una combinazione diversa per salvare.`;
  }, [duplicateGroups]);

  const isDirty = useMemo(() => {
    for (const char of EDITABLE_VOICE_CHARACTERS) {
      const id = char.voiceId;
      const base = CHARACTER_VOICE_PROFILES[id];

      const savedVoice = savedBaseline.assignments[id] ?? '';
      const draftVoice = draftAssignments[id] ?? '';
      if (savedVoice !== draftVoice) return true;

      const savedEff = resolveEffectiveVoiceProfile(base, savedBaseline.tuning);
      const draftEff = resolveEffectiveVoiceProfile(base, draftTuning);
      if (savedEff.pitch !== draftEff.pitch || savedEff.rate !== draftEff.rate) {
        return true;
      }
    }
    return false;
  }, [savedBaseline, draftAssignments, draftTuning]);

  const commitSave = useCallback((): boolean => {
    if (duplicateGroups.length > 0) {
      setPreviewFeedback(
        'Impossibile salvare: modifica le combinazioni duplicate di tono e velocità.'
      );
      return false;
    }
    const nextAssignments = normalizeDraftAssignments(draftAssignments);
    const nextTuning = normalizeDraftTuning(draftTuning);
    onUpdateSettings({
      characterVoiceAssignments: nextAssignments,
      characterVoiceTuning: nextTuning,
    });
    setSavedBaseline({
      assignments: nextAssignments,
      tuning: nextTuning,
    });
    setPreviewFeedback('Impostazioni vocali salvate.');
    return true;
  }, [duplicateGroups.length, draftAssignments, draftTuning, onUpdateSettings]);

  const handleRequestClose = useCallback(() => {
    if (hasItalianVoices && isDirty) {
      setShowResetAllConfirm(false);
      setShowUnsavedDialog(true);
      return;
    }
    stopSpeech();
    onClose();
  }, [hasItalianVoices, isDirty, onClose]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (showUnsavedDialog) {
        setShowUnsavedDialog(false);
        return;
      }
      if (showResetAllConfirm) {
        setShowResetAllConfirm(false);
        return;
      }
      handleRequestClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showUnsavedDialog, showResetAllConfirm, handleRequestClose]);

  const handleSelectCharacterVoice = (
    voiceId: string,
    selectedVoiceKey: string
  ) => {
    if (!hasItalianVoices) return;
    // Ogni personaggio ha una sola voce scelta; due personaggi condividono la stessa voce solo se scelto dall'utente
    setDraftAssignments((prev) => ({
      ...prev,
      [voiceId]: selectedVoiceKey,
    }));
  };

  const handlePitchChange = (voiceId: string, rawValue: number) => {
    if (!hasItalianVoices) return;
    const base = CHARACTER_VOICE_PROFILES[voiceId as keyof typeof CHARACTER_VOICE_PROFILES];
    if (!base) return;
    const clampedPitch = clampVoicePitch(rawValue, base.pitch);
    setDraftTuning((prev) => {
      const current = prev[voiceId];
      return {
        ...prev,
        [voiceId]: {
          pitch: clampedPitch,
          rate: clampVoiceRate(current?.rate ?? base.rate, base.rate),
        },
      };
    });
  };

  const handleRateChange = (voiceId: string, rawValue: number) => {
    if (!hasItalianVoices) return;
    const base = CHARACTER_VOICE_PROFILES[voiceId as keyof typeof CHARACTER_VOICE_PROFILES];
    if (!base) return;
    const clampedRate = clampVoiceRate(rawValue, base.rate);
    setDraftTuning((prev) => {
      const current = prev[voiceId];
      return {
        ...prev,
        [voiceId]: {
          pitch: clampVoicePitch(current?.pitch ?? base.pitch, base.pitch),
          rate: clampedRate,
        },
      };
    });
  };

  const handleResetCharacter = (voiceId: string, name: string) => {
    if (!hasItalianVoices) return;
    stopSpeech();
    setDraftAssignments((prev) => {
      const next = { ...prev };
      delete next[voiceId];
      return next;
    });
    setDraftTuning((prev) => {
      const next = { ...prev };
      delete next[voiceId];
      return next;
    });
    setPreviewFeedback(
      `${name} riportato ai valori predefiniti. Premi Salva per confermare.`
    );
  };

  const handleConfirmResetAll = () => {
    if (!hasItalianVoices) return;
    stopSpeech();
    setDraftAssignments({});
    setDraftTuning({});
    setShowResetAllConfirm(false);
    setPreviewFeedback(
      'Tutti i personaggi riportati ai valori predefiniti. Premi Salva per confermare.'
    );
  };

  const handlePreviewDeviceVoice = (voice: SpeechSynthesisVoice) => {
    if (!hasItalianVoices) return;
    const ok = previewItalianVoice(voice, GENERAL_SAMPLE_TEXT, {
      pitch: 1.0,
      rate: 1.0,
    });
    setPreviewFeedback(
      ok
        ? `Riproduzione di prova: ${voice.name}`
        : 'Riproduzione non disponibile su questo dispositivo.'
    );
  };

  const handlePreviewCharacterVoice = (
    voiceId: keyof typeof CHARACTER_VOICE_PROFILES,
    name: string,
    sampleLine: string
  ) => {
    if (!hasItalianVoices) return;
    const baseProfile = CHARACTER_VOICE_PROFILES[voiceId];
    const draftProfile = resolveEffectiveVoiceProfile(baseProfile, draftTuning);
    const assigned = effectiveAssignments.get(voiceId) ?? italianVoices[0] ?? null;
    if (!assigned) {
      setPreviewFeedback(
        'Nessuna voce italiana disponibile sul dispositivo: il gioco usa solo il testo.'
      );
      return;
    }
    const ok = previewItalianVoice(assigned, sampleLine, draftProfile);
    setPreviewFeedback(
      ok
        ? `Prova voce di ${name}: ${assigned.name} (tono ${draftProfile.pitch.toFixed(
            2
          )}, velocità ${draftProfile.rate.toFixed(2)})`
        : 'Riproduzione non disponibile su questo dispositivo.'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voices-modal-title"
      data-testid="voices-modal"
      className="absolute inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-[2cqw]"
    >
      <div className="relative w-[90cqw] max-h-[90cqh] rounded-[2cqh] bg-slate-900 border-2 border-sky-400/70 p-[2cqw] shadow-2xl flex flex-col gap-[1.2cqh]">
        <header className="flex items-center justify-between gap-[1.4cqw] border-b border-slate-800 pb-[1cqh]">
          <div className="flex items-center gap-[0.9cqw]">
            <AudioLines
              className="w-[3.2cqh] h-[3.2cqh] text-sky-300 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2
                id="voices-modal-title"
                className="font-display text-[3.4cqh] font-bold text-slate-50 leading-tight"
              >
                Voci
              </h2>
              <p className="text-[1.8cqh] text-slate-300">
                Scegli voce, tono e velocità per ogni personaggio. Premi Salva per
                applicare ai dialoghi.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Chiudi schermata voci"
            data-testid="voices-close-btn"
            className="min-h-[5.8cqh] px-[1.3cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[1.95cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shrink-0"
          >
            <X className="w-[2.1cqh] h-[2.1cqh]" aria-hidden="true" />
            <span>Chiudi</span>
          </button>
        </header>

        {!hasItalianVoices ? (
          /* Controllo di sicurezza: senza voci italiane mostra solo l'avviso e disabilita i pulsanti */
          <div className="flex-1 flex flex-col items-center justify-center py-[6cqh] gap-[2cqh]">
            <div
              role="alert"
              data-testid="voices-none-notice"
              className="max-w-[58cqw] rounded-[1.5cqh] bg-slate-950/95 border border-amber-400/70 px-[2.2cqw] py-[2.2cqh] flex flex-col items-center text-center gap-[1.1cqh] text-slate-100"
            >
              <AlertTriangle
                className="w-[4.4cqh] h-[4.4cqh] text-amber-300"
                aria-hidden="true"
              />
              <p className="text-[2.2cqh] font-semibold leading-snug">
                Nessuna voce italiana trovata su questo dispositivo. I dialoghi
                resteranno leggibili solo come testo, senza errori.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Avviso se le voci installate non bastano o se due personaggi principali condividono la stessa voce */}
            {voiceStatus.warningMessage && (
              <div
                role="alert"
                data-testid="voices-few-warning"
                className="rounded-[1.1cqh] bg-amber-500/18 border border-amber-400/80 px-[1.2cqw] py-[0.7cqh] flex items-center gap-[0.7cqw] text-amber-100 text-[1.75cqh] font-semibold"
              >
                <AlertTriangle
                  className="w-[2.1cqh] h-[2.1cqh] text-amber-300 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {voiceStatus.warningMessage} ({voiceStatus.availableCount} voci
                  italiane su {voiceStatus.requiredCount} personaggi principali).
                </span>
              </div>
            )}

            {/* Avviso se due o più personaggi hanno la stessa combinazione di tono e velocità */}
            {duplicateMessage && (
              <div
                role="alert"
                data-testid="voices-duplicate-warning"
                className="rounded-[1.1cqh] bg-rose-500/20 border border-rose-400/90 px-[1.2cqw] py-[0.7cqh] flex items-center gap-[0.7cqw] text-rose-100 text-[1.75cqh] font-semibold"
              >
                <AlertTriangle
                  className="w-[2.1cqh] h-[2.1cqh] text-rose-300 shrink-0"
                  aria-hidden="true"
                />
                <span>{duplicateMessage}</span>
              </div>
            )}

            {previewFeedback && (
              <div
                data-testid="voices-preview-feedback"
                className="text-[1.65cqh] text-sky-200 px-[0.3cqw]"
              >
                {previewFeedback}
              </div>
            )}

            <div className="grid grid-cols-12 gap-[1.2cqw] flex-1 min-h-0 overflow-hidden">
              {/* Colonna sinistra: voci italiane installate (le più naturali / online in testa) */}
              <section
                aria-label="Voci italiane installate"
                data-testid="installed-italian-voices-list"
                className="col-span-4 rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.1cqw] flex flex-col gap-[0.75cqh] min-h-0 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-[0.6cqw] border-b border-slate-800 pb-[0.55cqh]">
                  <h3 className="text-[1.95cqh] font-bold text-sky-300 flex items-center gap-[0.45cqw]">
                    <Volume2 className="w-[1.9cqh] h-[1.9cqh]" aria-hidden="true" />
                    <span>Voci italiane ({italianVoices.length})</span>
                  </h3>
                  <span className="text-[1.45cqh] text-slate-400">
                    Naturali in testa
                  </span>
                </div>

                <div className="space-y-[0.65cqh] overflow-y-auto pr-[0.3cqw]">
                  {italianVoices.map((voice, idx) => {
                    const key = getVoiceKey(voice);
                    const natural = isHighQualityItalianVoice(voice);
                    return (
                      <div
                        key={`${key}-${idx}`}
                        data-testid={`italian-voice-row-${idx}`}
                        className="rounded-[1.0cqh] bg-slate-900 border border-slate-700/80 px-[0.8cqw] py-[0.6cqh] flex items-center justify-between gap-[0.6cqw]"
                      >
                        <div className="min-w-0">
                          <div className="text-[1.65cqh] font-semibold text-slate-100 truncate">
                            {voice.name}
                          </div>
                          <div className="flex items-center gap-[0.45cqw] text-[1.4cqh] text-slate-400">
                            <span>{voice.lang}</span>
                            {natural && (
                              <span className="px-[0.4cqw] py-[0.1cqh] rounded-[0.4cqh] bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold">
                                Naturale
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handlePreviewDeviceVoice(voice)}
                          data-testid={`listen-device-voice-${idx}`}
                          className="min-h-[4.3cqh] px-[0.8cqw] rounded-[0.75cqh] bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[1.55cqh] flex items-center gap-[0.3cqw] cursor-pointer shrink-0"
                        >
                          <Play
                            className="w-[1.5cqh] h-[1.5cqh]"
                            aria-hidden="true"
                          />
                          <span>Ascolta</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Colonna destra: modifica voce, tono e velocità per ciascuno dei 9 personaggi */}
              <section
                aria-label="Assegnazione voci ai personaggi"
                data-testid="character-voices-list"
                className="col-span-8 rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.1cqw] flex flex-col gap-[0.75cqh] min-h-0 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-[0.6cqw] border-b border-slate-800 pb-[0.55cqh]">
                  <h3 className="text-[1.95cqh] font-bold text-amber-300">
                    Modifica per personaggio
                  </h3>
                  <span
                    className={`text-[1.45cqh] font-semibold ${
                      isDirty ? 'text-amber-300' : 'text-slate-400'
                    }`}
                    data-testid="voices-dirty-status"
                  >
                    {isDirty ? 'Modifiche non salvate' : 'Salvate'}
                  </span>
                </div>

                <div className="space-y-[0.75cqh] overflow-y-auto pr-[0.35cqw]">
                  {EDITABLE_VOICE_CHARACTERS.map((char) => {
                    const baseProfile = CHARACTER_VOICE_PROFILES[char.voiceId];
                    const effectiveProfile = resolveEffectiveVoiceProfile(
                      baseProfile,
                      draftTuning
                    );
                    const assignedVoice =
                      effectiveAssignments.get(char.voiceId) ?? null;
                    const explicitMatchKey = findMatchingItalianVoiceKey(
                      italianVoices,
                      draftAssignments[char.voiceId]
                    );
                    const selectValue =
                      explicitMatchKey ??
                      (assignedVoice ? getVoiceKey(assignedVoice) : '');
                    const hasLowValue = isLowVoiceSetting(
                      effectiveProfile.pitch,
                      effectiveProfile.rate
                    );
                    const hasDuplicate = duplicateCharIds.has(char.voiceId);

                    return (
                      <div
                        key={char.voiceId}
                        data-testid={`character-voice-row-${char.voiceId}`}
                        className={`rounded-[1.1cqh] bg-slate-900 border px-[0.9cqw] py-[0.75cqh] flex flex-col gap-[0.65cqh] ${
                          hasDuplicate ? 'border-rose-400/90' : 'border-slate-700/85'
                        }`}
                      >
                        <div className="flex items-center gap-[0.75cqw]">
                          <div className="w-[5.0cqh] h-[5.0cqh] rounded-[0.8cqh] border border-slate-600 bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                            {char.portraitPath ? (
                              <img
                                src={`/${char.portraitPath}`}
                                alt={`Ritratto di ${char.name}`}
                                className="w-full h-full object-contain object-bottom"
                              />
                            ) : (
                              <AudioLines className="w-[2.6cqh] h-[2.6cqh] text-amber-300" aria-hidden="true" />
                            )}
                          </div>

                          <div className="w-[14cqw] min-w-0 shrink-0">
                            <div className="text-[1.8cqh] font-bold text-slate-100 leading-tight truncate">
                              {char.name}
                            </div>
                            <div className="text-[1.35cqh] text-slate-400 leading-tight truncate">
                              {char.ageToneLabel}
                            </div>
                          </div>

                          <select
                            aria-label={`Voce per ${char.name}`}
                            data-testid={`voice-select-${char.voiceId}`}
                            value={selectValue}
                            onChange={(e) =>
                              handleSelectCharacterVoice(
                                char.voiceId,
                                e.target.value
                              )
                            }
                            className="flex-1 min-w-0 min-h-[4.3cqh] rounded-[0.8cqh] bg-slate-950 border border-slate-600 px-[0.55cqw] text-[1.55cqh] text-slate-100 cursor-pointer"
                          >
                            {italianVoices.map((voice, idx) => {
                              const vKey = getVoiceKey(voice);
                              return (
                                <option key={`${vKey}-${idx}`} value={vKey}>
                                  {voice.name}
                                  {isHighQualityItalianVoice(voice) ? ' ★' : ''}
                                </option>
                              );
                            })}
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              handlePreviewCharacterVoice(
                                char.voiceId,
                                char.name,
                                char.sampleLine
                              )
                            }
                            data-testid={`listen-character-voice-${char.voiceId}`}
                            className="min-h-[4.3cqh] px-[0.8cqw] rounded-[0.8cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[1.55cqh] flex items-center gap-[0.3cqw] cursor-pointer shrink-0"
                          >
                            <Play
                              className="w-[1.5cqh] h-[1.5cqh]"
                              aria-hidden="true"
                            />
                            <span>Ascolta</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleResetCharacter(char.voiceId, char.name)
                            }
                            data-testid={`reset-character-voice-${char.voiceId}`}
                            className="min-h-[4.3cqh] px-[0.75cqw] rounded-[0.8cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-[1.5cqh] flex items-center gap-[0.3cqw] cursor-pointer shrink-0"
                          >
                            <RotateCcw
                              className="w-[1.45cqh] h-[1.45cqh] text-amber-300"
                              aria-hidden="true"
                            />
                            <span>Ripristina</span>
                          </button>
                        </div>

                        {/* Slider tono (pitch) e velocità (rate) */}
                        <div className="grid grid-cols-2 gap-[1.1cqw] pl-[5.8cqh]">
                          <label className="flex items-center gap-[0.6cqw] text-[1.45cqh] text-slate-200">
                            <span className="w-[4.5cqw] font-semibold text-sky-200 shrink-0">
                              Tono
                            </span>
                            <input
                              type="range"
                              aria-label={`Tono per ${char.name}`}
                              data-testid={`voice-pitch-${char.voiceId}`}
                              min={VOICE_PITCH_MIN}
                              max={VOICE_PITCH_MAX}
                              step={VOICE_PITCH_STEP}
                              value={effectiveProfile.pitch}
                              onChange={(e) =>
                                handlePitchChange(
                                  char.voiceId,
                                  Number(e.target.value)
                                )
                              }
                              className="flex-1 min-w-0 accent-sky-400 cursor-pointer"
                            />
                            <span
                              data-testid={`voice-pitch-value-${char.voiceId}`}
                              className="w-[3.4cqw] text-right font-mono font-bold text-slate-100 tabular-nums shrink-0"
                            >
                              {effectiveProfile.pitch.toFixed(2)}
                            </span>
                          </label>

                          <label className="flex items-center gap-[0.6cqw] text-[1.45cqh] text-slate-200">
                            <span className="w-[5.2cqw] font-semibold text-amber-200 shrink-0">
                              Velocità
                            </span>
                            <input
                              type="range"
                              aria-label={`Velocità per ${char.name}`}
                              data-testid={`voice-rate-${char.voiceId}`}
                              min={VOICE_RATE_MIN}
                              max={VOICE_RATE_MAX}
                              step={VOICE_RATE_STEP}
                              value={effectiveProfile.rate}
                              onChange={(e) =>
                                handleRateChange(
                                  char.voiceId,
                                  Number(e.target.value)
                                )
                              }
                              className="flex-1 min-w-0 accent-amber-400 cursor-pointer"
                            />
                            <span
                              data-testid={`voice-rate-value-${char.voiceId}`}
                              className="w-[3.4cqw] text-right font-mono font-bold text-slate-100 tabular-nums shrink-0"
                            >
                              {effectiveProfile.rate.toFixed(2)}
                            </span>
                          </label>
                        </div>

                        {hasLowValue && (
                          <div
                            role="status"
                            data-testid={`voice-low-warning-${char.voiceId}`}
                            className="pl-[5.8cqh] flex items-center gap-[0.45cqw] text-[1.4cqh] text-amber-200"
                          >
                            <AlertTriangle
                              className="w-[1.6cqh] h-[1.6cqh] text-amber-300 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Velocità troppo lenta: la voce può risultare
                              distorta su alcuni dispositivi.
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        )}

        {/* Barra inferiore: Ripristina tutti + Salva */}
        <footer className="flex items-center justify-between gap-[1.2cqw] border-t border-slate-800 pt-[1cqh]">
          <button
            type="button"
            disabled={!hasItalianVoices}
            onClick={() => {
              setShowUnsavedDialog(false);
              setShowResetAllConfirm(true);
            }}
            data-testid="voices-reset-all-btn"
            className="min-h-[5.4cqh] px-[1.3cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-600 text-slate-100 text-[1.8cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer"
          >
            <RotateCcw
              className="w-[1.9cqh] h-[1.9cqh] text-amber-300"
              aria-hidden="true"
            />
            <span>Ripristina tutti</span>
          </button>

          <button
            type="button"
            disabled={!hasItalianVoices}
            onClick={commitSave}
            data-testid="voices-save-btn"
            className="min-h-[5.4cqh] px-[1.8cqw] rounded-[1.0cqh] bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-[1.9cqh] font-bold flex items-center gap-[0.5cqw] cursor-pointer shadow-lg"
          >
            <Save className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
            <span>Salva</span>
          </button>
        </footer>

        {/* Avviso modifiche non salvate alla chiusura */}
        {showUnsavedDialog && (
          <div
            role="alertdialog"
            aria-modal="true"
            data-testid="voices-unsaved-dialog"
            className="absolute inset-0 z-10 rounded-[2cqh] bg-slate-950/88 flex items-center justify-center p-[2cqw]"
          >
            <div className="w-[46cqw] rounded-[1.5cqh] bg-slate-900 border-2 border-amber-400 p-[2cqw] shadow-2xl flex flex-col gap-[1.5cqh] text-center">
              <p className="text-[2.2cqh] font-bold text-slate-50 leading-snug">
                Ci sono modifiche non salvate. Vuoi salvarle?
              </p>
              <div className="flex items-center justify-center gap-[1.2cqw]">
                <button
                  type="button"
                  onClick={() => {
                    const saved = commitSave();
                    if (!saved) {
                      setShowUnsavedDialog(false);
                      return;
                    }
                    stopSpeech();
                    setShowUnsavedDialog(false);
                    onClose();
                  }}
                  data-testid="voices-unsaved-save-btn"
                  className="min-h-[5.2cqh] px-[1.8cqw] rounded-[1.0cqh] bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[1.9cqh] font-bold cursor-pointer"
                >
                  Salva
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setShowUnsavedDialog(false);
                    onClose();
                  }}
                  data-testid="voices-unsaved-discard-btn"
                  className="min-h-[5.2cqh] px-[1.8cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[1.9cqh] font-semibold cursor-pointer"
                >
                  Annulla
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Conferma per "Ripristina tutti" */}
        {showResetAllConfirm && (
          <div
            role="alertdialog"
            aria-modal="true"
            data-testid="voices-reset-all-dialog"
            className="absolute inset-0 z-10 rounded-[2cqh] bg-slate-950/88 flex items-center justify-center p-[2cqw]"
          >
            <div className="w-[46cqw] rounded-[1.5cqh] bg-slate-900 border-2 border-amber-400 p-[2cqw] shadow-2xl flex flex-col gap-[1.5cqh] text-center">
              <p className="text-[2.2cqh] font-bold text-slate-50 leading-snug">
                Vuoi ripristinare tutti i personaggi ai valori predefiniti?
              </p>
              <div className="flex items-center justify-center gap-[1.2cqw]">
                <button
                  type="button"
                  onClick={handleConfirmResetAll}
                  data-testid="voices-reset-all-confirm-btn"
                  className="min-h-[5.2cqh] px-[1.8cqw] rounded-[1.0cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 text-[1.9cqh] font-bold cursor-pointer"
                >
                  Conferma
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetAllConfirm(false)}
                  data-testid="voices-reset-all-cancel-btn"
                  className="min-h-[5.2cqh] px-[1.8cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[1.9cqh] font-semibold cursor-pointer"
                >
                  Annulla
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
