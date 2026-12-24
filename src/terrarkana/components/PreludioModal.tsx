import React, { useState } from 'react';
import {
  Anchor,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  HelpCircle,
  KeyRound,
  Ship,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PRELUDIO_DIARY_FRAGMENT,
  PRELUDIO_ENTRY_TEST,
  PRELUDIO_STAGES,
  checkPreludioAnswer,
} from '../data/preludio.ts';
import { DataTableConsole } from './consoles/DataTableConsole.tsx';
import { FractionPieConsole } from './consoles/FractionPieConsole.tsx';
import { MeasureRulerConsole } from './consoles/MeasureRulerConsole.tsx';
import { NumberLineConsole } from './consoles/NumberLineConsole.tsx';

interface PreludioModalProps {
  alreadyCompleted: boolean;
  onComplete: (skippedByTest: boolean) => void;
  onEnterNumeralia: () => void;
  onClose: () => void;
}

type PreludioView = 'story' | 'entry_test' | 'complete';

export const PreludioModal: React.FC<PreludioModalProps> = ({
  alreadyCompleted,
  onComplete,
  onEnterNumeralia,
  onClose,
}) => {
  const [view, setView] = useState<PreludioView>('story');
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [consoleValue, setConsoleValue] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [hintLevel, setHintLevel] = useState<1 | 2 | 3>(1);
  const [stageCleared, setStageCleared] = useState<boolean>(false);
  const [skippedByTest, setSkippedByTest] = useState<boolean>(false);

  // Stato test d'ingresso opzionale (3 domande, nessuna scelta multipla)
  const [testAnswers, setTestAnswers] = useState<Record<string, string>>({
    test_decimale: '',
    test_perimetro: '',
    test_frazione: '',
  });
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  const stage = PRELUDIO_STAGES[stageIdx];

  const handleVerifyStage = () => {
    if (!consoleValue.trim()) {
      setErrorMsg('Usa lo strumento dell’oggetto per impostare una risposta.');
      return;
    }
    if (checkPreludioAnswer(stage.expectedAnswer, consoleValue)) {
      setErrorMsg(null);
      setStageCleared(true);
    } else {
      setErrorMsg('Non ancora: ecco una spinta per riprovare!');
      if (!showHint) {
        setShowHint(true);
        setHintLevel(1);
      }
    }
  };

  const handleRequestHint = () => {
    if (!showHint) {
      setShowHint(true);
      setHintLevel(1);
    } else if (hintLevel < 3) {
      setHintLevel((prev) => (prev === 1 ? 2 : 3));
    } else {
      setShowHint(false);
    }
  };

  const handleAdvanceStage = () => {
    if (stageIdx < PRELUDIO_STAGES.length - 1) {
      setStageIdx((prev) => prev + 1);
      setConsoleValue('');
      setErrorMsg(null);
      setShowHint(false);
      setHintLevel(1);
      setStageCleared(false);
    } else {
      setSkippedByTest(false);
      onComplete(false);
      setView('complete');
    }
  };

  const handleVerifyEntryTest = () => {
    const wrong = PRELUDIO_ENTRY_TEST.filter(
      (q) => !checkPreludioAnswer(q.expectedAnswer, testAnswers[q.id] ?? '')
    );
    if (wrong.length === 0) {
      setTestFeedback(null);
      setSkippedByTest(true);
      onComplete(true);
      setView('complete');
    } else {
      setTestFeedback(
        `Alcune risposte vanno riviste (${wrong.length} su ${PRELUDIO_ENTRY_TEST.length}): controlla e riprova, oppure gioca Lumenia passo dopo passo.`
      );
    }
  };

  const renderStageIcon = () => {
    if (stage.id === 'pontile') return <Anchor className="w-[2.2cqh] h-[2.2cqh] text-sky-300" aria-hidden="true" />;
    if (stage.id === 'barca') return <Ship className="w-[2.2cqh] h-[2.2cqh] text-teal-300" aria-hidden="true" />;
    if (stage.id === 'lanterna') return <Compass className="w-[2.2cqh] h-[2.2cqh] text-amber-300" aria-hidden="true" />;
    return <KeyRound className="w-[2.2cqh] h-[2.2cqh] text-amber-300" aria-hidden="true" />;
  };

  const renderInteractiveConsole = () => {
    if (stageCleared) {
      return (
        <div
          data-testid="preludio-stage-success"
          className="rounded-[1.1cqh] bg-emerald-950/90 border border-emerald-400/70 px-[1.2cqw] py-[1.0cqh] flex flex-wrap items-center justify-between gap-[0.8cqw]"
        >
          <div className="flex items-center gap-[0.7cqw]">
            <CheckCircle2 className="w-[2.4cqh] h-[2.4cqh] text-emerald-300 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[1.75cqh] font-bold text-emerald-200">
                Oggetto recuperato: {stage.rewardItemName}
              </div>
              <div className="text-[1.48cqh] text-emerald-100/95">
                {stage.rewardLine}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="preludio-next-btn"
            onClick={handleAdvanceStage}
            className="min-h-[4.4cqh] px-[1.3cqw] rounded-[0.85cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[1.65cqh] flex items-center gap-[0.4cqw] cursor-pointer shadow"
          >
            <span>{stageIdx < PRELUDIO_STAGES.length - 1 ? 'Prossima tappa' : 'Completa Lumenia'}</span>
            <ArrowRight className="w-[1.7cqh] h-[1.7cqh]" aria-hidden="true" />
          </button>
        </div>
      );
    }

    switch (stage.consoleType) {
      case 'number_line':
        return (
          <NumberLineConsole
            value={consoleValue}
            config={stage.consoleConfig}
            errorMsg={errorMsg}
            onChange={setConsoleValue}
            onSubmit={handleVerifyStage}
            onClearError={() => setErrorMsg(null)}
          />
        );
      case 'measure_ruler':
        return (
          <MeasureRulerConsole
            value={consoleValue}
            config={stage.consoleConfig}
            errorMsg={errorMsg}
            onChange={setConsoleValue}
            onSubmit={handleVerifyStage}
            onClearError={() => setErrorMsg(null)}
          />
        );
      case 'data_table':
        return (
          <DataTableConsole
            value={consoleValue}
            config={stage.consoleConfig}
            errorMsg={errorMsg}
            onChange={setConsoleValue}
            onSubmit={handleVerifyStage}
            onClearError={() => setErrorMsg(null)}
          />
        );
      case 'fraction_pie':
      default:
        return (
          <FractionPieConsole
            value={consoleValue}
            config={stage.consoleConfig}
            errorMsg={errorMsg}
            onChange={setConsoleValue}
            onSubmit={handleVerifyStage}
            onClearError={() => setErrorMsg(null)}
          />
        );
    }
  };

  return (
    <div
      data-testid="preludio-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preludio-title"
      className="fixed inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-[2.2cqw]"
    >
      <div
        className={`w-full max-w-[78cqw] max-h-[92cqh] overflow-y-auto rounded-[1.8cqh] border-2 border-teal-400/65 bg-gradient-to-b ${stage.backdropClass} shadow-2xl px-[1.9cqw] py-[1.4cqh] flex flex-col gap-[1.0cqh] text-slate-100`}
      >
        {/* Intestazione */}
        <header className="flex items-start justify-between gap-[1.0cqw] border-b border-teal-500/35 pb-[0.8cqh]">
          <div className="space-y-[0.3cqh]">
            <div className="inline-flex items-center gap-[0.45cqw] px-[0.75cqw] py-[0.2cqh] rounded-[0.65cqh] bg-teal-500/20 border border-teal-400/50 text-teal-200 text-[1.4cqh] font-bold uppercase tracking-wider">
              <Anchor className="w-[1.55cqh] h-[1.55cqh]" aria-hidden="true" />
              <span>Lumenia · Porto e Scogliera (facoltativa)</span>
            </div>
            <h2
              id="preludio-title"
              className="font-display text-[2.85cqh] font-bold text-slate-50 leading-tight"
            >
              {view === 'complete'
                ? 'Lumenia completata'
                : view === 'entry_test'
                ? 'Test rapido di ingresso (3 domande)'
                : `${stage.locationLabel} — ${stage.title}`}
            </h2>
          </div>

          <div className="flex items-center gap-[0.6cqw] shrink-0">
            {view === 'story' && stageIdx === 0 && !stageCleared && (
              <button
                type="button"
                data-testid="preludio-skip-test-btn"
                onClick={() => {
                  setTestFeedback(null);
                  setView('entry_test');
                }}
                className="min-h-[4.2cqh] px-[0.95cqw] rounded-[0.8cqh] bg-slate-800 hover:bg-slate-700 border border-amber-400/55 text-amber-200 text-[1.45cqh] font-bold cursor-pointer"
              >
                Salta con test (3 domande)
              </button>
            )}
            <button
              type="button"
              data-testid="close-preludio-btn"
              onClick={onClose}
              aria-label="Chiudi Lumenia"
              className="min-h-[4.2cqh] min-w-[4.2cqh] rounded-[0.8cqh] bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Contenuto */}
        {view === 'story' && (
          <>
            {/* Percorso del porto */}
            <div className="grid grid-cols-4 gap-[0.55cqw]">
              {PRELUDIO_STAGES.map((st, idx) => {
                const isDone = idx < stageIdx || (idx === stageIdx && stageCleared);
                const isCurrent = idx === stageIdx;
                return (
                  <div
                    key={st.id}
                    className={`rounded-[0.75cqh] border px-[0.7cqw] py-[0.4cqh] text-[1.35cqh] font-bold flex items-center justify-between gap-[0.3cqw] ${
                      isDone
                        ? 'bg-emerald-950/70 border-emerald-400/65 text-emerald-200'
                        : isCurrent
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950/60 border-slate-700 text-slate-400'
                    }`}
                  >
                    <span className="truncate">{idx + 1}. {st.locationLabel}</span>
                    {isDone && <CheckCircle2 className="w-[1.5cqh] h-[1.5cqh] shrink-0" aria-hidden="true" />}
                  </div>
                );
              })}
            </div>

            {/* Scena narrativa Nira & Timo */}
            <section className="rounded-[1.1cqh] bg-slate-950/80 border border-teal-500/40 px-[1.1cqw] py-[0.85cqh] flex items-center gap-[1.1cqw]">
              <img
                src={`/${stage.narrativePortrait}`}
                alt={`Ritratto di ${stage.narrativeSpeaker}`}
                className="w-[8.8cqh] h-[8.8cqh] rounded-[0.9cqh] border border-amber-400/60 bg-slate-900 object-contain object-bottom shrink-0"
              />
              <div className="space-y-[0.35cqh] min-w-0">
                <div className="flex items-center gap-[0.45cqw] text-[1.5cqh] font-bold text-amber-300">
                  {renderStageIcon()}
                  <span>{stage.narrativeSpeaker}</span>
                </div>
                <p className="text-[1.68cqh] leading-snug text-slate-100">
                  {stage.narrativeText}
                </p>
              </div>
            </section>

            {/* Consegna esercizio */}
            <section className="space-y-[0.55cqh]">
              <div className="flex flex-wrap items-center justify-between gap-[0.6cqw]">
                <p
                  data-testid="preludio-prompt"
                  className="text-[1.72cqh] font-semibold text-amber-100 leading-snug"
                >
                  {stage.exercisePrompt}
                </p>
                <button
                  type="button"
                  data-testid="preludio-hint-btn"
                  onClick={handleRequestHint}
                  className="min-h-[3.6cqh] px-[0.8cqw] rounded-[0.7cqh] bg-slate-800 hover:bg-slate-700 border border-sky-400/50 text-sky-200 text-[1.42cqh] font-semibold flex items-center gap-[0.35cqw] cursor-pointer shrink-0"
                >
                  <HelpCircle className="w-[1.55cqh] h-[1.55cqh]" aria-hidden="true" />
                  <span>
                    {!showHint
                      ? 'Chiedi un aiuto'
                      : hintLevel === 1
                      ? 'Chiedi un aiuto (Indizio)'
                      : hintLevel === 2
                      ? 'Chiedi un aiuto (Soluzione guidata)'
                      : 'Nascondi aiuto'}
                  </span>
                </button>
              </div>

              {showHint && (() => {
                const activeHint = stage.hints[hintLevel];
                return (
                  <div
                    data-testid="preludio-hint-box"
                    className="rounded-[0.8cqh] bg-sky-950/85 border border-sky-400/60 px-[0.95cqw] py-[0.6cqh] text-[1.5cqh] text-sky-100 space-y-[0.4cqh]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-[0.4cqw]">
                      <span className="font-bold text-sky-200">
                        {activeHint.characterName} · {activeHint.tierLabel ?? 'Spinta'}
                      </span>
                      <div className="flex items-center gap-[0.28cqw]">
                        {([1, 2, 3] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setHintLevel(lvl)}
                            className={`min-h-[3.0cqh] px-[0.55cqw] rounded-[0.5cqh] border text-[1.28cqh] font-bold cursor-pointer ${
                              hintLevel === lvl
                                ? 'bg-sky-400 border-sky-200 text-slate-950'
                                : 'bg-slate-900 border-sky-500/40 text-sky-200'
                            }`}
                          >
                            {lvl === 1 ? 'Spinta' : lvl === 2 ? 'Indizio' : 'Soluzione guidata'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p>{activeHint.text}</p>
                  </div>
                );
              })()}

              {renderInteractiveConsole()}
            </section>
          </>
        )}

        {view === 'entry_test' && (
          <section data-testid="preludio-entry-test" className="space-y-[0.9cqh]">
            <p className="text-[1.62cqh] text-slate-200">
              Rispondi correttamente a tutte e tre le domande per saltare Lumenia e ricevere subito il frammento di diario.
            </p>

            {testFeedback && (
              <div
                data-testid="preludio-test-feedback"
                role="status"
                className="rounded-[0.8cqh] bg-rose-950/90 border border-rose-400/70 px-[0.95cqw] py-[0.55cqh] text-[1.52cqh] text-rose-100 font-medium"
              >
                {testFeedback}
              </div>
            )}

            <div className="space-y-[0.75cqh]">
              {PRELUDIO_ENTRY_TEST.map((q) => (
                <div
                  key={q.id}
                  className="rounded-[1.0cqh] bg-slate-950/85 border border-slate-700 px-[1.0cqw] py-[0.75cqh] space-y-[0.5cqh]"
                >
                  <div className="text-[1.42cqh] font-bold uppercase tracking-wider text-teal-300">
                    {q.label}
                  </div>
                  <p className="text-[1.62cqh] font-semibold text-slate-100">{q.prompt}</p>
                  {q.kind === 'fraction_pie' ? (
                    <FractionPieConsole
                      value={testAnswers[q.id] ?? ''}
                      config={q.consoleConfig}
                      errorMsg={null}
                      onChange={(nextVal) =>
                        setTestAnswers((prev) => ({ ...prev, [q.id]: nextVal }))
                      }
                      onSubmit={handleVerifyEntryTest}
                      onClearError={() => setTestFeedback(null)}
                    />
                  ) : q.kind === 'measure_ruler' ? (
                    <MeasureRulerConsole
                      value={testAnswers[q.id] ?? ''}
                      config={q.consoleConfig}
                      errorMsg={null}
                      onChange={(nextVal) =>
                        setTestAnswers((prev) => ({ ...prev, [q.id]: nextVal }))
                      }
                      onSubmit={handleVerifyEntryTest}
                      onClearError={() => setTestFeedback(null)}
                    />
                  ) : (
                    <NumberLineConsole
                      value={testAnswers[q.id] ?? ''}
                      config={q.consoleConfig}
                      errorMsg={null}
                      onChange={(nextVal) =>
                        setTestAnswers((prev) => ({ ...prev, [q.id]: nextVal }))
                      }
                      onSubmit={handleVerifyEntryTest}
                      onClearError={() => setTestFeedback(null)}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-[0.8cqw]">
              <button
                type="button"
                onClick={() => setView('story')}
                className="min-h-[4.4cqh] px-[1.1cqw] rounded-[0.85cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-[1.58cqh] cursor-pointer"
              >
                Torna a Lumenia guidata
              </button>
              <button
                type="button"
                data-testid="preludio-verify-test-btn"
                onClick={handleVerifyEntryTest}
                className="min-h-[4.4cqh] px-[1.4cqw] rounded-[0.85cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[1.68cqh] flex items-center gap-[0.4cqw] cursor-pointer shadow"
              >
                <CheckCircle2 className="w-[1.75cqh] h-[1.75cqh]" aria-hidden="true" />
                <span>Verifica test</span>
              </button>
            </div>
          </section>
        )}

        {view === 'complete' && (
          <section data-testid="preludio-complete-panel" className="space-y-[1.1cqh] py-[0.8cqh]">
            <div className="rounded-[1.2cqh] bg-emerald-950/90 border-2 border-emerald-400/75 px-[1.4cqw] py-[1.1cqh] space-y-[0.55cqh]">
              <div className="flex items-center gap-[0.6cqw] text-emerald-200 text-[2.1cqh] font-bold">
                <BookOpen className="w-[2.4cqh] h-[2.4cqh]" aria-hidden="true" />
                <span>
                  {skippedByTest
                    ? 'Test superato! Frammento di diario aggiunto.'
                    : 'Lumenia compiuta! Frammento di diario aggiunto.'}
                </span>
              </div>
              <p className="text-[1.65cqh] text-emerald-50/95 leading-snug">
                {PRELUDIO_DIARY_FRAGMENT}
              </p>
              <p className="text-[1.48cqh] text-emerald-200/90">
                Oggetti pronti per il viaggio: Bussola delle Maree Antiche, Chiave di Ferro Antica e Cristallo della Trama.
                {alreadyCompleted ? ' (Il frammento era già registrato nel tuo diario.)' : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-[0.8cqw]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[4.6cqh] px-[1.2cqw] rounded-[0.9cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-[1.65cqh] cursor-pointer"
              >
                Torna al menù
              </button>
              <button
                type="button"
                data-testid="preludio-enter-numeralia-btn"
                onClick={onEnterNumeralia}
                className="min-h-[4.6cqh] px-[1.5cqw] rounded-[0.9cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[1.72cqh] flex items-center gap-[0.45cqw] cursor-pointer shadow-lg"
              >
                <Sparkles className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
                <span>Entra in Numeralia</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
