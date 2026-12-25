import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  FileCode2,
  FileText,
  KeyRound,
  ListChecks,
  Minus,
  Plus,
  Users,
  X,
} from 'lucide-react';
import {
  buildRomanzoSommaterra,
  romanzoToHtmlBook,
  romanzoToMarkdown,
  romanzoToPlainText,
  triggerTextDownload,
} from '../data/romanzoSommaterra.ts';

interface RomanzoModalProps {
  onClose: () => void;
}

type ViewMode = 'completo' | 'romanzo' | 'walkthrough' | 'soluzioni' | 'personaggi';

export const RomanzoModal: React.FC<RomanzoModalProps> = ({ onClose }) => {
  const book = useMemo(() => buildRomanzoSommaterra(), []);
  const [activeChapterId, setActiveChapterId] = useState<string>(book.chapters[0].id);
  const [viewMode, setViewMode] = useState<ViewMode>('completo');
  const [fontScale, setFontScale] = useState<number>(1);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeChapter =
    book.chapters.find((c) => c.id === activeChapterId) ?? book.chapters[0];

  const notifyDownload = (label: string) => {
    setDownloadFeedback(`Scaricato: ${label}`);
    window.setTimeout(() => {
      setDownloadFeedback((cur) => (cur === `Scaricato: ${label}` ? null : cur));
    }, 3000);
  };

  const handleDownloadHtml = () => {
    triggerTextDownload(romanzoToHtmlBook(book), 'romanzo_di_sommaterra.html', 'text/html');
    notifyDownload('romanzo_di_sommaterra.html (apribile e stampabile in PDF)');
  };

  const handleDownloadMarkdown = () => {
    triggerTextDownload(romanzoToMarkdown(book), 'romanzo_di_sommaterra.md', 'text/markdown');
    notifyDownload('romanzo_di_sommaterra.md');
  };

  const handleDownloadTxt = () => {
    triggerTextDownload(romanzoToPlainText(book), 'romanzo_di_sommaterra.txt', 'text/plain');
    notifyDownload('romanzo_di_sommaterra.txt');
  };

  const showStory = viewMode === 'completo' || viewMode === 'romanzo';
  const showWalkthrough = viewMode === 'completo' || viewMode === 'walkthrough';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="romanzo-modal-title"
      data-testid="romanzo-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-3 sm:p-5"
    >
      <div className="flex h-full max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-amber-400/50 bg-[#12161f] text-slate-100 shadow-2xl">
        {/* Intestazione */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0d1118] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BookOpen className="h-6 w-6 text-amber-300 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="romanzo-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-slate-50 truncate"
              >
                {book.title}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Storia completa &amp; walkthrough ufficiale ({book.totals.places} luoghi · {book.totals.exercisesAndPuzzles} prove · {book.totals.choraStages} tappe Chora)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Controllo dimensione testo */}
            <div className="hidden sm:flex items-center rounded-lg border border-white/12 bg-slate-900">
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
                aria-label="Riduci testo"
                className="px-2 py-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 text-[11px] font-mono text-slate-400">
                {Math.round(fontScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(1.4, Number((s + 0.1).toFixed(2))))}
                aria-label="Ingrandisci testo"
                className="px-2 py-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadHtml}
              data-testid="romanzo-download-html"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              title="Scarica il libro illustrato in HTML (stampabile in PDF)"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Libro HTML</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              data-testid="romanzo-download-md"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.MD</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              data-testid="romanzo-download-txt"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>.TXT</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi romanzo"
              data-testid="romanzo-close-btn"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span>Chiudi</span>
            </button>
          </div>
        </header>

        {/* Barra modalità di lettura */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#10151f] px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'completo', label: 'Romanzo + Guida', icon: BookOpen },
                { id: 'romanzo', label: 'Solo Storia', icon: Compass },
                { id: 'walkthrough', label: 'Solo Walkthrough', icon: ListChecks },
                { id: 'soluzioni', label: 'Soluzioni Rapide', icon: KeyRound },
                { id: 'personaggi', label: 'I 13 Personaggi', icon: Users },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/60'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          {downloadFeedback && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {downloadFeedback}
            </span>
          )}
        </div>

        {/* Corpo */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Indice capitoli */}
          {(viewMode === 'completo' || viewMode === 'romanzo' || viewMode === 'walkthrough') && (
            <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-white/10 bg-[#0e131b] p-3 overflow-y-auto">
              <div className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-amber-300/90">
                Indice dei capitoli
              </div>
              <nav className="space-y-1.5">
                {book.chapters.map((ch) => {
                  const isActive = ch.id === activeChapter.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChapterId(ch.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left cursor-pointer transition-colors ${
                        isActive
                          ? 'border-amber-400/70 bg-amber-500/12 text-slate-50'
                          : 'border-white/5 bg-slate-900/40 text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <div
                        className="text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: ch.accentHex }}
                      >
                        {ch.numberLabel}
                      </div>
                      <div className="text-xs font-semibold leading-snug mt-0.5">
                        {ch.title}
                      </div>
                    </button>
                  );
                })}
              </nav>
            </aside>
          )}

          {/* Area lettura */}
          <main className="flex-1 overflow-y-auto px-5 py-6 sm:px-10 sm:py-8">
            {viewMode === 'soluzioni' ? (
              <div className="mx-auto max-w-4xl space-y-4">
                <h3 className="font-display text-2xl font-bold text-amber-200">
                  Tabella Rapida delle Soluzioni Principali
                </h3>
                <p className="text-sm text-slate-300">
                  Tutti gli enigmi obbligatori e di trama per completare Lumenia, Numeralia, Arithmos, Enigmora e riaccendere la Torre del Primo Legame.
                </p>
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-900 text-amber-300">
                      <tr>
                        <th className="px-3 py-2.5">Regione</th>
                        <th className="px-3 py-2.5">Prova</th>
                        <th className="px-3 py-2.5">Soluzione</th>
                        <th className="px-3 py-2.5">Ricompensa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8 bg-slate-950/60">
                      {book.quickSolutions.map((row, idx) => (
                        <tr key={`${row.area}-${idx}`} className="hover:bg-white/4">
                          <td className="px-3 py-2.5 font-semibold text-sky-300 whitespace-nowrap">
                            {row.area}
                          </td>
                          <td className="px-3 py-2.5 text-slate-200">{row.challenge}</td>
                          <td className="px-3 py-2.5">
                            <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 font-mono font-bold text-amber-200">
                              {row.answer}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-300">{row.reward}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : viewMode === 'personaggi' ? (
              <div className="mx-auto max-w-4xl space-y-4">
                <h3 className="font-display text-2xl font-bold text-amber-200">
                  I Tredici Personaggi di Sommaterra
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {book.cast.map((c) => (
                    <article
                      key={c.name}
                      className="rounded-xl border border-white/10 bg-slate-900/75 p-4 space-y-1"
                    >
                      <h4 className="font-display text-base font-bold text-slate-50">{c.name}</h4>
                      <div className="text-xs font-semibold text-amber-300">{c.role}</div>
                      <div className="text-[11px] text-sky-300">{c.location}</div>
                      <p className="text-xs text-slate-300 leading-relaxed pt-1">{c.note}</p>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              <article
                className="mx-auto max-w-3xl space-y-6"
                style={{ fontSize: `${fontScale}rem` }}
              >
                {/* Selettore capitoli mobile */}
                <div className="flex md:hidden gap-1.5 overflow-x-auto pb-2">
                  {book.chapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChapterId(ch.id)}
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        ch.id === activeChapter.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/10 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {ch.numberLabel}
                    </button>
                  ))}
                </div>

                <header className="border-b border-white/10 pb-4 space-y-1.5">
                  <div
                    className="text-xs font-bold uppercase tracking-[0.14em]"
                    style={{ color: activeChapter.accentHex }}
                  >
                    {activeChapter.numberLabel}
                  </div>
                  <h3 className="font-display text-[1.7em] font-bold leading-tight text-slate-50">
                    {activeChapter.title}
                  </h3>
                  <p className="text-[0.95em] italic text-slate-400">{activeChapter.subtitle}</p>
                </header>

                {showStory && (
                  <>
                    <blockquote className="rounded-r-xl border-l-4 border-amber-400/80 bg-amber-500/8 px-4 py-3 text-[0.95em] italic text-amber-100/90">
                      {activeChapter.epigraph}
                    </blockquote>

                    <div className="space-y-4 font-serif text-[1.02em] leading-relaxed text-slate-200">
                      {activeChapter.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                  </>
                )}

                {showWalkthrough && (
                  <div className="space-y-5 pt-2">
                    <section className="rounded-xl border border-amber-400/40 bg-slate-900/90 p-5 space-y-3">
                      <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wider">
                        <ListChecks className="h-4 w-4" />
                        <span>Passi essenziali per completare {activeChapter.numberLabel}</span>
                      </div>
                      <ol className="list-decimal space-y-2 pl-5 text-[0.88em] leading-relaxed text-slate-200">
                        {activeChapter.keySteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </section>

                    {activeChapter.walkthroughSections.map((sec) => (
                      <section
                        key={sec.id}
                        className="rounded-xl border border-white/10 bg-[#161c28] p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/8 pb-2">
                          <div>
                            <h4 className="font-display text-[1.08em] font-bold text-slate-50">
                              {sec.sectionNumber}. {sec.title}
                            </h4>
                            <p className="text-[0.82em] text-slate-400">{sec.subtitle}</p>
                          </div>
                          {sec.roleBadge && (
                            <span className="rounded bg-teal-500/20 px-2 py-0.5 text-[11px] font-semibold text-teal-200">
                              {sec.roleBadge}
                            </span>
                          )}
                        </div>

                        {sec.extraNotes.map((note, idx) => (
                          <p
                            key={idx}
                            className="rounded-lg bg-sky-500/10 border border-sky-400/25 px-3 py-1.5 text-[0.82em] text-sky-200"
                          >
                            {note}
                          </p>
                        ))}

                        {sec.exercises.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                              Prove, enigmi e soluzioni esatte
                            </div>
                            {sec.exercises.map((ex) => (
                              <div
                                key={ex.code}
                                className="rounded-lg border border-white/8 bg-slate-950/65 px-3 py-2 text-[0.82em] space-y-1"
                              >
                                <div className="font-semibold text-slate-100">{ex.title}</div>
                                <div className="text-slate-300">{ex.prompt}</div>
                                {ex.expression && (
                                  <div className="font-mono text-sky-300">{ex.expression}</div>
                                )}
                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                  <span className="rounded bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 font-mono font-bold text-emerald-200">
                                    Soluzione: {ex.solution}
                                  </span>
                                  {ex.rewardLabel && (
                                    <span className="text-amber-300 text-[0.95em]">
                                      Ricompensa: {ex.rewardLabel}
                                    </span>
                                  )}
                                </div>
                                {ex.hint && (
                                  <div className="text-[0.92em] italic text-slate-400">
                                    Suggerimento: {ex.hint}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {sec.exits.length > 0 && (
                          <div className="text-[0.8em] text-slate-400 pt-1">
                            <strong className="text-slate-200">Uscite:</strong>{' '}
                            {sec.exits
                              .map(
                                (e) =>
                                  `${e.label} → ${e.destination}${
                                    e.requirement ? ` (${e.requirement})` : ''
                                  }`
                              )
                              .join(' · ')}
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                )}

                {/* Navigazione tra capitoli */}
                <footer className="flex items-center justify-between border-t border-white/10 pt-5 text-sm">
                  {(() => {
                    const idx = book.chapters.findIndex((c) => c.id === activeChapter.id);
                    const prev = idx > 0 ? book.chapters[idx - 1] : null;
                    const next = idx < book.chapters.length - 1 ? book.chapters[idx + 1] : null;
                    return (
                      <>
                        {prev ? (
                          <button
                            type="button"
                            onClick={() => setActiveChapterId(prev.id)}
                            className="rounded-lg border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400 cursor-pointer"
                          >
                            ← {prev.numberLabel}
                          </button>
                        ) : (
                          <span />
                        )}
                        {next ? (
                          <button
                            type="button"
                            onClick={() => setActiveChapterId(next.id)}
                            className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                          >
                            {next.numberLabel} →
                          </button>
                        ) : (
                          <span />
                        )}
                      </>
                    );
                  })()}
                </footer>
              </article>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
