import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, ChevronRight, Compass, Mail, Sparkles, X } from 'lucide-react';
import { getCharacterVoiceProfile, resolveEffectiveVoiceProfile } from '../data/voices.ts';
import {
  resolveLockedVoiceForDialogue,
  speakDialogueLine,
  stopSpeech,
} from '../speech.ts';
import { CharacterVoiceOverride, ProtagonistId } from '../types.ts';

interface LumeniaFinaleModalProps {
  protagonistId: ProtagonistId;
  voiceEnabled: boolean;
  characterVoiceAssignments?: Record<string, string>;
  characterVoiceTuning?: Record<string, CharacterVoiceOverride>;
  onCompleteFinale: () => void;
  onContinueExploring: () => void;
  onReturnToMenu: () => void;
}

interface FinaleBeat {
  title: string;
  speakerId: string;
  speakerName: string;
  portraitPath: string;
  text: string;
  showRewards?: boolean;
}

export const LumeniaFinaleModal: React.FC<LumeniaFinaleModalProps> = ({
  protagonistId,
  voiceEnabled,
  characterVoiceAssignments,
  characterVoiceTuning,
  onCompleteFinale,
  onContinueExploring,
  onReturnToMenu,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const voiceLockRef = useRef<Map<string, SpeechSynthesisVoice>>(new Map());
  const protagonistName = protagonistId === 'aren' ? 'Aren' : 'Nira';
  const protagonistPortrait =
    protagonistId === 'aren'
      ? 'assets/sprites/aren_ritratto.png'
      : 'assets/sprites/nira_ritratto.png';

  const beats = useMemo<FinaleBeat[]>(
    () => [
      {
        title: 'La Lanterna torna a brillare',
        speakerId: 'tessa',
        speakerName: 'Tessa',
        portraitPath: 'assets/sprites/tessa_ritratto.png',
        text: `Guarda la baia, ${protagonistName}! Il fascio dorato illumina di nuovo tutto il porto. Il mare non sbaglia, ma i conti sì… e stavolta i tuoi sono stati perfetti!`,
      },
      {
        title: 'Il segreto del guardiano',
        speakerId: 'ermete',
        speakerName: 'Ermete',
        portraitPath: 'assets/sprites/ermete_ritratto.png',
        text: 'Molo, magazzino, galleria e lanterna sono tutti in ordine. Non è la chiave a fare il guardiano, ma chi sa cosa apre. Oggi hai dimostrato di saper custodire questa luce.',
      },
      {
        title: 'Verso Domus Quinque',
        speakerId: 'donna_laodice',
        speakerName: 'Donna Laodice',
        portraitPath: 'assets/sprites/donna_laodice_ritratto.png',
        text: `Ecco i due doni sigillati di Lumenia per te e Timo: la Bussola per Domus Quinque e la Lettera per Domus Quinque. Custodiscili nel tuo inventario di Lumenia: ti attendono quando partirai.`,
        showRewards: true,
      },
    ],
    [protagonistName]
  );

  const beat = beats[stepIndex] ?? beats[0];
  const isLastStep = stepIndex >= beats.length - 1;

  // Assegna immediatamente Bussola e Lettera per Domus Quinque appena si apre il finale
  const grantedRef = useRef(false);
  useEffect(() => {
    if (!grantedRef.current) {
      grantedRef.current = true;
      onCompleteFinale();
    }
  }, [onCompleteFinale]);

  useEffect(() => {
    if (voiceEnabled && beat) {
      const baseProfile = getCharacterVoiceProfile(beat.speakerId);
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
        voiceLockRef.current,
        availableVoices,
        profile,
        undefined,
        characterVoiceAssignments
      );
      speakDialogueLine(beat.text, profile, true, lockedVoice, characterVoiceAssignments);
    }
    return () => {
      stopSpeech();
    };
  }, [stepIndex, voiceEnabled, beat, characterVoiceAssignments, characterVoiceTuning]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lumenia-finale-title"
      data-testid="lumenia-finale-modal"
      className="absolute inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-[3cqw]"
    >
      <div className="w-[78cqw] rounded-[2.2cqh] bg-slate-900 border-2 border-teal-400/80 p-[2.6cqw] shadow-2xl flex flex-col gap-[2.0cqh]">
        <header className="flex items-center justify-between gap-[1.5cqw] border-b border-slate-800 pb-[1.2cqh]">
          <div className="flex items-center gap-[0.9cqw]">
            <Anchor className="w-[3.2cqh] h-[3.2cqh] text-teal-300 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[1.6cqh] uppercase tracking-wider text-teal-300 font-bold">
                Finale di Lumenia · Atto {stepIndex + 1} di {beats.length}
              </div>
              <h2
                id="lumenia-finale-title"
                className="font-display text-[3.3cqh] font-bold text-slate-50 leading-tight"
              >
                {beat.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onContinueExploring();
            }}
            data-testid="lumenia-finale-close-btn"
            className="min-h-[5.4cqh] px-[1.2cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[1.9cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer"
          >
            <X className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
            <span>Chiudi</span>
          </button>
        </header>

        {/* Cast di Lumenia */}
        <div className="flex items-center justify-center gap-[1.0cqw]">
          {[
            { name: protagonistName, path: protagonistPortrait, active: false },
            { name: 'Timo', path: 'assets/sprites/timo_ritratto.png', active: false },
            { name: 'Tessa', path: 'assets/sprites/tessa_ritratto.png', active: beat.speakerId === 'tessa' },
            { name: 'Ermete', path: 'assets/sprites/ermete_ritratto.png', active: beat.speakerId === 'ermete' },
            {
              name: 'Donna Laodice',
              path: 'assets/sprites/donna_laodice_ritratto.png',
              active: beat.speakerId === 'donna_laodice',
            },
          ].map((member) => (
            <div
              key={member.name}
              className={`flex flex-col items-center gap-[0.35cqh] px-[0.75cqw] py-[0.55cqh] rounded-[1.0cqh] border ${
                member.active
                  ? 'bg-teal-950/80 border-amber-400 shadow-lg'
                  : 'bg-slate-950/80 border-slate-700/80 opacity-80'
              }`}
            >
              <div className="w-[6.0cqh] h-[6.8cqh] rounded-[0.8cqh] bg-slate-900 overflow-hidden flex items-end justify-center">
                <img
                  src={`/${member.path}`}
                  alt={member.name}
                  className="w-full h-full object-contain object-bottom"
                />
              </div>
              <span className="text-[1.35cqh] font-bold text-slate-200 whitespace-nowrap">
                {member.name}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-[1.4cqh] bg-slate-950/90 border border-slate-700 px-[1.6cqw] py-[1.4cqh] space-y-[1.0cqh]">
          <div className="flex items-center gap-[0.55cqw] text-amber-300 font-bold text-[1.9cqh]">
            <Sparkles className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
            <span>{beat.speakerName}</span>
          </div>
          <p className="text-[2.3cqh] text-slate-100 leading-relaxed">{beat.text}</p>

          {beat.showRewards && (
            <div
              data-testid="lumenia-finale-rewards"
              className="grid grid-cols-2 gap-[1.1cqw] pt-[0.6cqh]"
            >
              <div className="rounded-[1.1cqh] bg-amber-950/45 border border-amber-400/70 px-[1.1cqw] py-[0.9cqh] flex items-center gap-[0.8cqw]">
                <Compass className="w-[3.4cqh] h-[3.4cqh] text-amber-300 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[1.75cqh] font-bold text-amber-200">
                    Bussola per Domus Quinque
                  </div>
                  <div className="text-[1.45cqh] text-slate-300">
                    Custodita nell’inventario di Lumenia
                  </div>
                </div>
              </div>
              <div className="rounded-[1.1cqh] bg-amber-950/45 border border-amber-400/70 px-[1.1cqw] py-[0.9cqh] flex items-center gap-[0.8cqw]">
                <Mail className="w-[3.4cqh] h-[3.4cqh] text-amber-300 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[1.75cqh] font-bold text-amber-200">
                    Lettera per Domus Quinque
                  </div>
                  <div className="text-[1.45cqh] text-slate-300">
                    Sigillata da Donna Laodice ed Ermete
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-[0.9cqw]">
          {!isLastStep ? (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(beats.length - 1, i + 1))}
              data-testid="lumenia-finale-next-btn"
              className="min-h-[5.8cqh] px-[1.8cqw] rounded-[1.0cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[2.0cqh] flex items-center gap-[0.5cqw] cursor-pointer shadow-lg"
            >
              <span>Continua</span>
              <ChevronRight className="w-[2.2cqh] h-[2.2cqh]" aria-hidden="true" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  onContinueExploring();
                }}
                data-testid="lumenia-finale-explore-btn"
                className="min-h-[5.8cqh] px-[1.5cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-[1.95cqh] cursor-pointer"
              >
                Continua a esplorare Lumenia
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  onReturnToMenu();
                }}
                data-testid="lumenia-finale-menu-btn"
                className="min-h-[5.8cqh] px-[1.8cqw] rounded-[1.0cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[2.0cqh] cursor-pointer shadow-lg"
              >
                Torna a Terrarkana
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
};
