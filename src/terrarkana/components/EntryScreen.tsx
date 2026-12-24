import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { EntrySceneBackdrop } from '../three/EntrySceneBackdrop.tsx';
import { speakEntryNarration, stopSpeech, unlockSpeechFromUserGesture } from '../speech.ts';

import { CharacterVoiceOverride } from '../types.ts';

interface EntryScreenProps {
  onEnterTerrarkana: () => void;
  characterVoiceAssignments?: Record<string, string>;
  characterVoiceTuning?: Record<string, CharacterVoiceOverride>;
}

const INTRO_LINES = [
  'La Torre del Primo Legame si è spenta.',
  'Esplora le terre di Sommaterra insieme a Nira e Aren.',
  'Risolvi enigmi, ascolta le guide e ristabilisci i fili della Trama.',
];
const INTRO_FULL_TEXT = INTRO_LINES.join('\n');
const INTRO_SPOKEN_TEXT = INTRO_LINES.join(' ');
const TYPEWRITER_INTERVAL_MS = 38;

export const EntryScreen: React.FC<EntryScreenProps> = ({
  onEnterTerrarkana,
  characterVoiceAssignments,
  characterVoiceTuning,
}) => {
  const [visibleCount, setVisibleCount] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const startedNarrationRef = useRef(false);
  const isComplete = visibleCount >= INTRO_FULL_TEXT.length;

  const startNarration = useCallback(() => {
    startedNarrationRef.current = true;
    const ok = speakEntryNarration(INTRO_SPOKEN_TEXT, {
      userAssignments: characterVoiceAssignments,
      tuningOverrides: characterVoiceTuning,
      onEnd: () => setIsSpeaking(false),
    });
    setIsSpeaking(ok);
  }, [characterVoiceAssignments, characterVoiceTuning]);

  useEffect(() => {
    if (visibleCount >= INTRO_FULL_TEXT.length) return;
    const timer = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(INTRO_FULL_TEXT.length, prev + 1));
    }, TYPEWRITER_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [visibleCount]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const attemptSpeak = () => {
      if (startedNarrationRef.current) return;
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        startNarration();
      }
    };
    attemptSpeak();
    const synth = window.speechSynthesis;
    synth.addEventListener?.('voiceschanged', attemptSpeak);
    const fallbackTimer = window.setTimeout(() => {
      if (!startedNarrationRef.current) {
        startNarration();
      }
    }, 350);
    return () => {
      synth.removeEventListener?.('voiceschanged', attemptSpeak);
      window.clearTimeout(fallbackTimer);
      stopSpeech();
    };
  }, [startNarration]);

  const handleToggleVoice = (e: React.MouseEvent) => {
    e.stopPropagation();
    unlockSpeechFromUserGesture();
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
    } else {
      startNarration();
    }
  };

  const renderedText = INTRO_FULL_TEXT.slice(0, visibleCount);
  const renderedLines = renderedText.split('\n');

  return (
    <div
      data-testid="entry-screen"
      onClick={() => {
        unlockSpeechFromUserGesture();
        if (!startedNarrationRef.current || !isSpeaking) {
          if (!isComplete && !startedNarrationRef.current) {
            startNarration();
          }
        }
        if (!isComplete) {
          setVisibleCount(INTRO_FULL_TEXT.length);
        }
      }}
      className="relative w-full h-full overflow-hidden flex flex-col items-start justify-start px-[5.5cqw] pt-[7cqh] pb-[5cqh] text-left text-slate-100 bg-radial from-slate-900 via-slate-950 to-black"
    >
      {/* Sfondo 3D animato della schermata iniziale */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <EntrySceneBackdrop />
      </div>

      {/* Strato semitrasparente intermedio a sinistra per leggibilità e atmosfera bilanciata */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] pointer-events-none bg-[linear-gradient(100deg,rgba(12,26,48,0.74)_0%,rgba(18,36,64,0.48)_36%,rgba(20,38,68,0.12)_64%,rgba(20,38,68,0.0)_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] pointer-events-none bg-[linear-gradient(180deg,rgba(12,26,48,0.32)_0%,rgba(12,26,48,0.04)_45%,rgba(12,26,48,0.30)_100%)]"
      />

      <div className="relative z-10 max-w-[44cqw] flex flex-col items-start gap-[2.6cqh]">
        <div className="inline-flex items-center gap-[0.8cqw] px-[1.6cqw] py-[0.8cqh] rounded-[1.1cqh] bg-amber-400/25 border border-amber-200/75 text-amber-50 text-[2.2cqh] font-semibold shadow-md">
          <Compass className="w-[2.4cqh] h-[2.4cqh] text-amber-200" aria-hidden="true" />
          <span>Il Regno di Sommaterra</span>
        </div>

        <h1 className="font-display text-[10.5cqh] font-black tracking-[0.08em] text-white leading-none drop-shadow-[0_4px_16px_rgba(12,28,54,0.55)]">
          Terrarkana
        </h1>

        <div
          aria-live="polite"
          data-testid="entry-typewriter-text"
          className="text-[2.65cqh] text-slate-50 leading-relaxed max-w-[42cqw] min-h-[16cqh] space-y-[0.7cqh] drop-shadow-[0_2px_10px_rgba(12,28,54,0.6)]"
        >
          {renderedLines.map((line, idx) => (
            <p key={idx} className="min-h-[1.2em]">
              {line}
              {idx === renderedLines.length - 1 && !isComplete && (
                <span
                  aria-hidden="true"
                  className="inline-block w-[0.18cqw] h-[2.6cqh] ml-[0.18cqw] bg-amber-300 align-middle animate-pulse"
                />
              )}
            </p>
          ))}
        </div>

        <div className="mt-[0.6cqh] flex flex-wrap items-center gap-[1.0cqw]">
          {isComplete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stopSpeech();
                onEnterTerrarkana();
              }}
              data-testid="enter-terrarkana-btn"
              className="min-h-[8.8cqh] px-[3.8cqw] py-[1.6cqh] rounded-[1.6cqh] bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[3.1cqh] flex items-center justify-center gap-[1.0cqw] cursor-pointer shadow-2xl focus-visible:outline-2 focus-visible:outline-white transition-all active:scale-[0.98]"
            >
              <Sparkles className="w-[3.0cqh] h-[3.0cqh] shrink-0" aria-hidden="true" />
              <span>Entra in Terrarkana</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleVoice}
            data-testid="entry-narration-btn"
            className="min-h-[6.2cqh] px-[1.5cqw] py-[1.0cqh] rounded-[1.2cqh] bg-slate-900/75 hover:bg-slate-800/85 border border-amber-200/45 text-amber-50 text-[2.0cqh] font-semibold flex items-center gap-[0.6cqw] cursor-pointer shadow-lg"
            aria-label={isSpeaking ? 'Ferma la voce narrante' : 'Ascolta la presentazione'}
          >
            {isSpeaking ? (
              <VolumeX className="w-[2.2cqh] h-[2.2cqh] text-amber-300" aria-hidden="true" />
            ) : (
              <Volume2 className="w-[2.2cqh] h-[2.2cqh] text-amber-300" aria-hidden="true" />
            )}
            <span>{isSpeaking ? 'Ferma voce' : 'Ascolta'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

