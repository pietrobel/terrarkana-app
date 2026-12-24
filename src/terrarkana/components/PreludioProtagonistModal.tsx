import React, { useState } from 'react';
import { Anchor, ArrowLeft, Compass, Lock, ShieldCheck, User } from 'lucide-react';
import { PRELUDIO_PROTAGONIST_CHOICES } from '../data/preludio.ts';
import { ProtagonistId } from '../types.ts';

interface PreludioProtagonistModalProps {
  onConfirm: (protagonistId: ProtagonistId) => void;
  onCancel: () => void;
}

export const PreludioProtagonistModal: React.FC<PreludioProtagonistModalProps> = ({
  onConfirm,
  onCancel,
}) => {
  const [selectedId, setSelectedId] = useState<ProtagonistId>('nira');
  const [brokenPortraits, setBrokenPortraits] = useState<Record<string, boolean>>({});
  const selectedDef = PRELUDIO_PROTAGONIST_CHOICES[selectedId];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preludio-choice-title"
      data-testid="preludio-protagonist-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-[2.2cqh]"
    >
      <div className="w-full max-w-[78cqw] max-h-[94cqh] flex flex-col gap-[1.8cqh] rounded-[1.8cqh] border-2 border-teal-500/70 bg-slate-900 px-[2.6cqw] py-[2.4cqh] shadow-2xl overflow-y-auto">
        <div className="flex items-start justify-between gap-[1.5cqw]">
          <div className="space-y-[0.5cqh]">
            <div className="inline-flex items-center gap-[0.45cqw] text-teal-300 text-[1.7cqh] font-bold uppercase tracking-wider">
              <Anchor className="w-[2cqh] h-[2cqh]" aria-hidden="true" />
              <span>Lumenia · Il porto della Lanterna</span>
            </div>
            <h2
              id="preludio-choice-title"
              className="font-display text-[3.4cqh] font-extrabold text-amber-300 leading-tight"
            >
              Scegli chi guiderà questa avventura
            </h2>
            <p className="text-[1.9cqh] text-slate-200 max-w-[60cqw]">
              Timo ti accompagnerà lungo tutto il porto. Il punto di vista e i dialoghi di Lumenia
              seguiranno il personaggio scelto.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            data-testid="preludio-choice-cancel-btn"
            className="min-h-[5.2cqh] px-[1.2cqw] rounded-[1cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[1.8cqh] font-semibold flex items-center gap-[0.45cqw] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-[1.9cqh] h-[1.9cqh]" aria-hidden="true" />
            <span>Indietro</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-[1.8cqw]">
          {(['nira', 'aren'] as ProtagonistId[]).map((id) => {
            const choice = PRELUDIO_PROTAGONIST_CHOICES[id];
            const isSelected = selectedId === id;
            const imgBroken = Boolean(brokenPortraits[choice.portraitPath]);

            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedId(id)}
                aria-pressed={isSelected}
                data-testid={`preludio-choice-${id}`}
                className={`group text-left rounded-[1.5cqh] border-2 p-[1.6cqh] flex items-center gap-[1.4cqw] transition cursor-pointer ${
                  isSelected
                    ? id === 'nira'
                      ? 'bg-orange-950/55 border-orange-400 shadow-lg'
                      : 'bg-sky-950/55 border-sky-400 shadow-lg'
                    : 'bg-slate-950/70 border-slate-700 hover:border-slate-500'
                }`}
              >
                <div
                  className="w-[13cqw] aspect-[4/5] rounded-[1.2cqh] border-2 overflow-hidden shrink-0 flex flex-col items-center justify-center"
                  style={{
                    borderColor: isSelected ? choice.accentHex : '#334155',
                    backgroundColor: imgBroken ? choice.accentHex : '#0f172a',
                  }}
                >
                  {!imgBroken ? (
                    <img
                      src={`/${choice.portraitPath}`}
                      alt={`Ritratto di ${choice.name}`}
                      onError={() =>
                        setBrokenPortraits((prev) => ({
                          ...prev,
                          [choice.portraitPath]: true,
                        }))
                      }
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-[0.6cqh] p-[0.8cqh] text-white">
                      <User className="w-[4.5cqh] h-[4.5cqh]" aria-hidden="true" />
                      <span className="font-display text-[2.2cqh] font-bold">{choice.name}</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-[0.7cqh]">
                  <div className="flex items-center justify-between gap-[0.6cqw]">
                    <span className="font-display text-[3.1cqh] font-extrabold text-slate-50">
                      {choice.name}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-[0.3cqw] px-[0.7cqw] py-[0.3cqh] rounded-[0.7cqh] bg-amber-400 text-slate-950 text-[1.5cqh] font-bold">
                        <ShieldCheck className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                        <span>Scelto</span>
                      </span>
                    )}
                  </div>
                  <div
                    className="text-[1.9cqh] font-bold"
                    style={{ color: id === 'nira' ? '#fdba74' : '#7dd3fc' }}
                  >
                    {choice.traitLabel}
                  </div>
                  <p className="text-[1.75cqh] leading-snug text-slate-200">{choice.description}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-[1.2cqw] pt-[1cqh] border-t border-slate-700/80">
          <div className="flex items-center gap-[0.55cqw] text-[1.75cqh] text-amber-200">
            <Lock className="w-[2cqh] h-[2cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <span>
              La scelta è definitiva fino al completamento di Lumenia e viene salvata nel
              progresso.
            </span>
          </div>

          <button
            type="button"
            onClick={() => onConfirm(selectedId)}
            data-testid="preludio-choice-confirm-btn"
            className="min-h-[6.2cqh] px-[2.2cqw] rounded-[1.1cqh] bg-teal-500 hover:bg-teal-400 text-slate-950 font-display text-[2.2cqh] font-extrabold flex items-center gap-[0.55cqw] cursor-pointer shadow-lg shrink-0"
          >
            <Compass className="w-[2.2cqh] h-[2.2cqh]" aria-hidden="true" />
            <span>Inizia con {selectedDef.name}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
