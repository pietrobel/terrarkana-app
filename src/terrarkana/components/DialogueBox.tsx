import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, KeyRound, MessageSquare, Sparkles, User, Volume2, X } from 'lucide-react';
import { getProtagonistDef } from '../data/protagonists.ts';
import { resolveEffectiveVoiceProfile } from '../data/voices.ts';
import {
  DEFAULT_VOICE_PROFILE,
  resolveLockedVoiceForDialogue,
  speakDialogueLine,
  stopSpeech,
  unlockSpeechFromUserGesture,
} from '../speech.ts';
import {
  ensureSpriteManifestLoaded,
  hasAvailableSprite,
  isSpriteManifestSettled,
} from '../spriteRegistry.ts';
import {
  CharacterDialogueData,
  CharacterVoiceOverride,
  DialogueChoice,
  ProtagonistId,
  TextSpeed,
} from '../types.ts';
import {
  STUDIO_UPDATED_EVENT,
  ensure3DPortraitsForIds,
  getAppliedGamePortrait,
  getStoredPortraitStyle,
  resolveStudioCharacterId,
} from '../characterStudioBridge.ts';

interface DialogueBoxProps {
  dialogue: CharacterDialogueData;
  activeProtagonist?: ProtagonistId;
  initialNodeOverride?: string;
  storyFlags: Record<string, boolean>;
  inventoryItems?: string[];
  textSpeed?: TextSpeed;
  voiceEnabled?: boolean;
  characterVoiceAssignments?: Record<string, string>;
  characterVoiceTuning?: Record<string, CharacterVoiceOverride>;
  onUnlockFlag: (flagId: string, clueSummary?: string, grantsItemId?: string) => void;
  onChoiceEffects?: (choice: DialogueChoice) => void;
  onSwapProtagonist?: () => void;
  onOpenLumeniaFinale?: () => void;
  onCompleteDialogue?: (characterId: string) => void;
  reminderOnly?: boolean;
  reminderText?: string;
  reminderAction?: {
    label: string;
    onClick: () => void;
  };
  onClose: () => void;
}

export const DialogueBox: React.FC<DialogueBoxProps> = ({
  dialogue,
  activeProtagonist = 'nira',
  initialNodeOverride,
  storyFlags,
  inventoryItems = [],
  textSpeed = 'normal',
  voiceEnabled = true,
  characterVoiceAssignments,
  characterVoiceTuning,
  onUnlockFlag,
  onChoiceEffects,
  onSwapProtagonist,
  onOpenLumeniaFinale,
  onCompleteDialogue,
  reminderOnly = false,
  reminderText,
  reminderAction,
  onClose,
}) => {
  const [nodeId, setNodeId] = useState<string>(initialNodeOverride ?? dialogue.initialNodeId);
  const [lineIndex, setLineIndex] = useState<number>(0);
  const [charCount, setCharCount] = useState<number>(0);
  const [spokenChoice, setSpokenChoice] = useState<{
    text: string;
    nextNodeId: string;
  } | null>(null);
  const [manifestReady, setManifestReady] = useState<boolean>(() => isSpriteManifestSettled());
  const [brokenPaths, setBrokenPaths] = useState<Record<string, boolean>>({});
  const unlockedThisSessionRef = useRef<Set<string>>(new Set());
  const dialogueVoiceLockRef = useRef<Map<string, SpeechSynthesisVoice>>(new Map());

  useEffect(() => {
    dialogueVoiceLockRef.current.clear();
  }, [dialogue.characterId]);

  const protagonistDef = getProtagonistDef(activeProtagonist);
  const currentNode = dialogue.nodes[nodeId] ?? dialogue.nodes[dialogue.initialNodeId];
  const currentLine = currentNode.lines[lineIndex] ?? currentNode.lines[currentNode.lines.length - 1];
  const fullText = spokenChoice ? spokenChoice.text : currentLine?.text ?? '';
  const isTyping = charCount < fullText.length;
  const isLastLine = !spokenChoice && lineIndex >= currentNode.lines.length - 1;

  const visibleChoices = useMemo(() => {
    if (!currentNode.choices) return [];
    return currentNode.choices.filter((ch) => {
      if (ch.requiresFlag && !storyFlags[ch.requiresFlag]) return false;
      if (ch.hideIfFlag && storyFlags[ch.hideIfFlag]) return false;
      if (ch.requiresItemId && !inventoryItems.includes(ch.requiresItemId)) return false;
      return true;
    });
  }, [currentNode.choices, storyFlags, inventoryItems]);

  // Verifica condivisa dei file ritratto nel manifest senza lampeggi del segnaposto
  useEffect(() => {
    if (isSpriteManifestSettled()) {
      setManifestReady(true);
      return;
    }
    let cancelled = false;
    ensureSpriteManifestLoaded().then(() => {
      if (!cancelled) {
        setManifestReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const [studioRevision, setStudioRevision] = useState(0);
  useEffect(() => {
    const maybeEnsure3D = () => {
      if (getStoredPortraitStyle() !== 'model_3d') return;
      const ids = [
        resolveStudioCharacterId(dialogue.characterId),
        resolveStudioCharacterId(protagonistDef.id),
      ].filter((x): x is string => Boolean(x));
      if (ids.length > 0) ensure3DPortraitsForIds(ids, 512);
    };
    const onStudioUpdate = () => {
      setStudioRevision((v) => v + 1);
      maybeEnsure3D();
    };
    window.addEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
    maybeEnsure3D();
    return () => window.removeEventListener(STUDIO_UPDATED_EVENT, onStudioUpdate);
  }, [dialogue.characterId, protagonistDef.id]);

  const studioNpcPortrait = useMemo(
    () => (studioRevision >= 0 ? getAppliedGamePortrait(dialogue.characterId) : null),
    [dialogue.characterId, studioRevision]
  );
  const studioPlayerPortrait = useMemo(
    () => (studioRevision >= 0 ? getAppliedGamePortrait(protagonistDef.id) : null),
    [protagonistDef.id, studioRevision]
  );

  const portraitSrc =
    studioNpcPortrait ??
    (manifestReady &&
    hasAvailableSprite(dialogue.portraitPath) &&
    !brokenPaths[dialogue.portraitPath]
      ? `/${dialogue.portraitPath}`
      : null);

  const playerPortraitSrc =
    studioPlayerPortrait ??
    (manifestReady &&
    hasAvailableSprite(protagonistDef.portraitPath) &&
    !brokenPaths[protagonistDef.portraitPath]
      ? `/${protagonistDef.portraitPath}`
      : null);

  // Effetto macchina da scrivere lettera per lettera
  const charDelayMs = textSpeed === 'fast' ? 8 : textSpeed === 'slow' ? 35 : 20;
  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setTimeout(() => {
      setCharCount((c) => Math.min(fullText.length, c + 1));
    }, charDelayMs);
    return () => window.clearTimeout(timer);
  }, [charCount, fullText.length, isTyping, charDelayMs]);

  // Lettura vocale della battuta mentre compare il testo (voce bloccata per tutta la durata del dialogo)
  const lineKey = spokenChoice
    ? `${dialogue.characterId}:player_choice:${spokenChoice.nextNodeId}:${spokenChoice.text}`
    : `${dialogue.characterId}:${nodeId}:${lineIndex}:${fullText}`;
  useEffect(() => {
    if (!voiceEnabled) {
      stopSpeech();
      return;
    }
    if (reminderOnly) {
      if (!reminderText) return;
      const baseProfile = dialogue.voiceProfile ?? DEFAULT_VOICE_PROFILE;
      const profile = resolveEffectiveVoiceProfile(baseProfile, characterVoiceTuning);
      speakDialogueLine(reminderText, profile, voiceEnabled, undefined, characterVoiceAssignments);
      return () => {
        stopSpeech();
      };
    }
    if (!fullText) return;
    const isPlayer = Boolean(spokenChoice) || currentLine?.speaker === 'player';
    const baseProfile = isPlayer
      ? protagonistDef.voiceProfile
      : dialogue.voiceProfile ?? DEFAULT_VOICE_PROFILE;
    const profile = resolveEffectiveVoiceProfile(baseProfile, characterVoiceTuning);
    const availableVoices =
      typeof window !== 'undefined' && 'speechSynthesis' in window
        ? (() => {
            try {
              return window.speechSynthesis.getVoices();
            } catch {
              return [];
            }
          })()
        : [];
    const lockedVoice = resolveLockedVoiceForDialogue(
      dialogueVoiceLockRef.current,
      availableVoices,
      profile,
      undefined,
      characterVoiceAssignments
    );

    speakDialogueLine(fullText, profile, voiceEnabled, lockedVoice, characterVoiceAssignments);

    return () => {
      stopSpeech();
    };
  }, [
    lineKey,
    voiceEnabled,
    protagonistDef.voiceProfile,
    currentLine?.speaker,
    dialogue.voiceProfile,
    fullText,
    characterVoiceAssignments,
    characterVoiceTuning,
    reminderOnly,
    reminderText,
    spokenChoice,
  ]);

  // Quando una battuta chiave termina di comparire, sblocca il flag della storia
  useEffect(() => {
    if (spokenChoice || isTyping || !currentLine?.unlocksFlag) return;
    const flag = currentLine.unlocksFlag;
    if (!storyFlags[flag] || !unlockedThisSessionRef.current.has(flag)) {
      unlockedThisSessionRef.current.add(flag);
      onUnlockFlag(flag, currentLine.clueSummary, currentLine.grantsItemId);
    }
  }, [spokenChoice, isTyping, currentLine, storyFlags, onUnlockFlag]);

  const handleAdvanceOrComplete = () => {
    unlockSpeechFromUserGesture();
    if (isTyping) {
      stopSpeech();
      setCharCount(fullText.length);
      return;
    }

    stopSpeech();
    if (spokenChoice) {
      const targetNext = spokenChoice.nextNodeId;
      setSpokenChoice(null);
      setNodeId(targetNext);
      setLineIndex(0);
      setCharCount(0);
      return;
    }
    if (!isLastLine) {
      setLineIndex((idx) => idx + 1);
      setCharCount(0);
      return;
    }

    if (currentNode.endsDialogue || visibleChoices.length === 0) {
      onCompleteDialogue?.(dialogue.characterId);
      onClose();
    }
  };

  const handleChooseTopic = (choice: DialogueChoice) => {
    unlockSpeechFromUserGesture();
    stopSpeech();
    if (choice.action === 'swap_protagonist' && onSwapProtagonist) {
      onSwapProtagonist();
      return;
    }
    if (choice.action === 'open_lumenia_finale' && onOpenLumeniaFinale) {
      onOpenLumeniaFinale();
      return;
    }
    onChoiceEffects?.(choice);
    setSpokenChoice({
      text: choice.label,
      nextNodeId: choice.nextNodeId,
    });
    setCharCount(0);
  };

  const showChoices =
    !spokenChoice &&
    !isTyping &&
    isLastLine &&
    visibleChoices.length > 0 &&
    !currentNode.endsDialogue;
  const visibleText = fullText.slice(0, charCount);
  const isPlayerSpeaking = !reminderOnly && (Boolean(spokenChoice) || currentLine?.speaker === 'player');

  if (reminderOnly) {
    return (
      <section
        role="dialog"
        aria-modal="false"
        aria-label={`Richiamo di ${dialogue.name}`}
        data-testid="dialogue-box"
        data-reminder-mode="true"
        className="pointer-events-auto absolute bottom-[1.8%] left-[3%] right-[3%] max-h-[24%] z-40 rounded-[1.5cqh] bg-slate-950/96 border-2 border-slate-500/75 px-[1.4cqw] py-[1.1cqh] shadow-2xl flex items-stretch gap-[1.3cqw]"
      >
        <div
          className={`w-[9.5cqw] shrink-0 rounded-[1.2cqh] border-2 border-slate-700 overflow-hidden flex flex-col items-center justify-between text-center ${
            portraitSrc
              ? 'bg-radial from-slate-800 to-slate-950 px-[0.3cqw] pt-[0.4cqh]'
              : !manifestReady
              ? 'bg-slate-900 p-[0.8cqh]'
              : 'p-[0.8cqh]'
          }`}
          style={
            !manifestReady || portraitSrc ? undefined : { backgroundColor: dialogue.placeholderColor }
          }
          data-testid="dialogue-portrait"
        >
          {!manifestReady ? null : portraitSrc ? (
            <img
              src={portraitSrc}
              alt={`Ritratto di ${dialogue.name}`}
              onError={() =>
                setBrokenPaths((prev) => ({
                  ...prev,
                  [dialogue.portraitPath]: true,
                }))
              }
              className="w-full h-full object-contain object-bottom"
            />
          ) : (
            <div className="my-auto flex flex-col items-center gap-[0.6cqh]">
              <div className="w-[6.5cqh] h-[6.5cqh] rounded-full bg-slate-950/45 border-2 border-white/60 flex items-center justify-center font-display text-[3.1cqh] font-black text-white">
                {dialogue.name.slice(0, 1)}
              </div>
              <span className="font-display text-[2.1cqh] font-bold text-white leading-tight">
                {dialogue.name}
              </span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-[0.8cqh]">
          <div className="flex items-center justify-between gap-[1cqw]">
            <div className="flex items-center gap-[0.7cqw]">
              <MessageSquare className="w-[2.0cqh] h-[2.0cqh] text-slate-300 shrink-0" aria-hidden="true" />
              <span data-testid="dialogue-speaker-name" className="font-display text-[2.3cqh] font-bold text-amber-200">
                {dialogue.name}
              </span>
              <span className="text-[1.6cqh] font-semibold text-slate-300 bg-slate-800 border border-slate-600 px-[0.65cqw] py-[0.15cqh] rounded-[0.6cqh]">
                Dialogo già svolto
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onClose();
              }}
              aria-label="Chiudi dialogo"
              className="min-h-[4.6cqh] px-[1.0cqw] rounded-[0.9cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[1.85cqh] font-semibold flex items-center gap-[0.4cqw] cursor-pointer shrink-0"
            >
              <X className="w-[1.9cqh] h-[1.9cqh]" aria-hidden="true" />
              <span>Chiudi</span>
            </button>
          </div>

          <div className="w-full text-left rounded-[1.0cqh] bg-slate-900/85 border border-slate-800 px-[1.2cqw] py-[0.95cqh]">
            <p data-testid="dialogue-line-text" className="text-[3.0cqh] leading-snug text-slate-100">
              {reminderText}
            </p>
          </div>

          {reminderAction && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  reminderAction.onClick();
                }}
                data-testid="dialogue-reminder-action-btn"
                className="min-h-[4.6cqh] px-[1.3cqw] rounded-[0.95cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[1.95cqh] flex items-center gap-[0.45cqw] cursor-pointer shrink-0"
              >
                <Sparkles className="w-[1.9cqh] h-[1.9cqh]" aria-hidden="true" />
                <span>{reminderAction.label}</span>
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-label={`Dialogo con ${dialogue.name}`}
      data-testid="dialogue-box"
      className="pointer-events-auto absolute bottom-[1.8%] left-[3%] right-[3%] max-h-[31%] z-40 rounded-[1.5cqh] bg-slate-950/96 border-2 border-amber-400/70 px-[1.4cqw] py-[1.1cqh] shadow-2xl flex items-stretch gap-[1.3cqw]"
    >
      {/* Ritratto personaggio o segnaposto colorato */}
      <div
        className={`w-[10.5cqw] shrink-0 rounded-[1.2cqh] border-2 border-slate-700 overflow-hidden flex flex-col items-center justify-between text-center ${
          (isPlayerSpeaking ? playerPortraitSrc : portraitSrc)
            ? 'bg-radial from-slate-800 to-slate-950 px-[0.3cqw] pt-[0.4cqh]'
            : !manifestReady
            ? 'bg-slate-900 p-[0.8cqh]'
            : 'p-[0.8cqh]'
        }`}
        style={
          !manifestReady || (isPlayerSpeaking ? playerPortraitSrc : portraitSrc)
            ? undefined
            : {
                backgroundColor: isPlayerSpeaking
                  ? protagonistDef.accentHex
                  : dialogue.placeholderColor,
              }
        }
        data-testid="dialogue-portrait"
      >
        {!manifestReady ? null : isPlayerSpeaking ? (
          playerPortraitSrc ? (
            <img
              src={playerPortraitSrc}
              alt={`Ritratto di ${protagonistDef.name}`}
              onError={() =>
                setBrokenPaths((prev) => ({
                  ...prev,
                  [protagonistDef.portraitPath]: true,
                }))
              }
              className="w-full h-full object-contain object-bottom"
            />
          ) : (
            <div className="my-auto flex flex-col items-center gap-[0.8cqh]">
              <div className="w-[7cqh] h-[7cqh] rounded-full bg-slate-950/35 border-2 border-white/70 flex items-center justify-center">
                <User className="w-[4cqh] h-[4cqh] text-white" aria-hidden="true" />
              </div>
              <span className="font-display text-[2.2cqh] font-bold text-white">
                {protagonistDef.name}
              </span>
            </div>
          )
        ) : portraitSrc ? (
          <img
            src={portraitSrc}
            alt={`Ritratto di ${dialogue.name}`}
            onError={() =>
              setBrokenPaths((prev) => ({
                ...prev,
                [dialogue.portraitPath]: true,
              }))
            }
            className="w-full h-full object-contain object-bottom"
          />
        ) : (
          <div className="my-auto flex flex-col items-center gap-[0.6cqh]">
            <div className="w-[7.2cqh] h-[7.2cqh] rounded-full bg-slate-950/45 border-2 border-white/60 flex items-center justify-center font-display text-[3.4cqh] font-black text-white">
              {dialogue.name.slice(0, 1)}
            </div>
            <span className="font-display text-[2.3cqh] font-bold text-white leading-tight">
              {dialogue.name}
            </span>
            <span className="text-[1.75cqh] font-medium text-slate-100/90 leading-tight">
              {dialogue.role}
            </span>
          </div>
        )}
      </div>

      {/* Area testo lettera per lettera e scelte stile Indiana Jones */}
      <div className="flex-1 min-w-0 flex flex-col justify-between gap-[0.8cqh]">
        <div className="flex items-center justify-between gap-[1cqw]">
          <div className="flex items-center gap-[0.7cqw]">
            <MessageSquare className="w-[2.0cqh] h-[2.0cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <span data-testid="dialogue-speaker-name" className="font-display text-[2.3cqh] font-bold text-amber-300">
              {isPlayerSpeaking ? protagonistDef.name : dialogue.name}
            </span>
            {voiceEnabled && (
              <Volume2 className="w-[1.85cqh] h-[1.85cqh] text-sky-300 shrink-0" aria-hidden="true" />
            )}
            {currentLine?.isKeyLine && !isTyping && (
              <span
                data-testid="dialogue-key-badge"
                className="inline-flex items-center gap-[0.4cqw] px-[0.8cqw] py-[0.25cqh] rounded-[0.7cqh] bg-amber-500 text-slate-950 text-[1.75cqh] font-bold"
              >
                <KeyRound className="w-[1.7cqh] h-[1.7cqh]" aria-hidden="true" />
                <span>Passo della storia sbloccato</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            aria-label="Chiudi dialogo"
            className="min-h-[4.6cqh] px-[1.0cqw] rounded-[0.9cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[1.85cqh] font-semibold flex items-center gap-[0.4cqw] cursor-pointer shrink-0"
          >
            <X className="w-[1.9cqh] h-[1.9cqh]" aria-hidden="true" />
            <span>Chiudi</span>
          </button>
        </div>

        {/* Testo battuta cliccabile per completare o avanzare */}
        <button
          type="button"
          onClick={handleAdvanceOrComplete}
          data-testid="dialogue-text-area"
          className="w-full text-left rounded-[1.0cqh] bg-slate-900/85 hover:bg-slate-900 border border-slate-800 px-[1.2cqw] py-[0.95cqh] cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <p
            data-testid="dialogue-line-text"
            className={`text-[3.35cqh] leading-snug ${
              currentLine?.isKeyLine ? 'text-amber-200 font-semibold' : 'text-slate-100'
            }`}
          >
            {visibleText}
            {isTyping && <span className="inline-block w-[0.5cqw] animate-pulse text-amber-400">▌</span>}
          </p>
        </button>

        {/* Azioni: Avanti/Completa oppure 2-4 scelte di argomento */}
        {showChoices ? (
          <div
            data-testid="dialogue-choices"
            className="grid grid-cols-2 gap-[0.7cqw]"
          >
            {visibleChoices.slice(0, 4).map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChooseTopic(choice)}
                className="min-h-[4.8cqh] px-[1.1cqw] py-[0.55cqh] rounded-[0.95cqh] bg-slate-800 hover:bg-amber-500 hover:text-slate-950 border border-amber-400/50 text-slate-100 text-[2.05cqh] font-semibold text-left flex items-center gap-[0.5cqw] cursor-pointer transition-colors"
              >
                <Sparkles className="w-[1.85cqh] h-[1.85cqh] shrink-0 text-amber-300" aria-hidden="true" />
                <span className="leading-tight">{choice.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-[1cqw]">
            <span className="text-[1.75cqh] text-slate-400">
              {isTyping
                ? 'Clicca sul testo per completare la battuta.'
                : 'Clicca sul testo o su Continua per proseguire.'}
            </span>
            <button
              type="button"
              onClick={handleAdvanceOrComplete}
              data-testid="dialogue-advance-btn"
              className="min-h-[4.8cqh] px-[1.4cqw] rounded-[0.95cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[1.95cqh] flex items-center gap-[0.45cqw] cursor-pointer shrink-0"
            >
              <span>
                {isTyping
                  ? 'Completa'
                  : isLastLine && currentNode.endsDialogue
                  ? 'Fine dialogo'
                  : 'Continua'}
              </span>
              <ChevronRight className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
