import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Eye,
  KeyRound,
  MessageSquare,
  Package,
  Sparkles,
} from 'lucide-react';
import { buildWalkthroughDocument, WalkthroughSection } from '../data/walkthroughGenerator.ts';
import { downloadWalkthroughPdf } from '../utils/walkthroughPdf.ts';

export const WalkthroughView: React.FC = () => {
  const doc = useMemo(() => buildWalkthroughDocument(), []);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(
    doc.sections[0]?.id ?? null
  );

  const groupedToc = useMemo(() => {
    const groups: Array<{ adventureName: string; items: WalkthroughSection[] }> = [];
    for (const sec of doc.sections) {
      const existing = groups.find((g) => g.adventureName === sec.adventureName);
      if (existing) {
        existing.items.push(sec);
      } else {
        groups.push({ adventureName: sec.adventureName, items: [sec] });
      }
    }
    return groups;
  }, [doc]);

  const handleDownloadPdf = () => {
    try {
      const { pageCount } = downloadWalkthroughPdf(doc);
      setDownloadStatus(`PDF scaricato: ${pageCount} pagine`);
    } catch {
      setDownloadStatus('Errore durante la creazione del PDF.');
    }
  };

  const scrollToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    const el = document.getElementById(`walkthrough-section-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      data-testid="walkthrough-view"
      className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-900 text-slate-100"
    >
      {/* Barra superiore con riepilogo e pulsante Scarica PDF */}
      <div className="px-[1.5cqw] py-[0.85cqh] bg-slate-950/90 border-b border-slate-700 flex flex-wrap items-center justify-between gap-[0.8cqw]">
        <div className="space-y-[0.2cqh]">
          <div className="flex flex-wrap items-center gap-[0.55cqw]">
            <BookOpen className="w-[2.0cqh] h-[2.0cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-[1.95cqh] font-bold text-amber-200 leading-tight">
              {doc.title}
            </h3>
          </div>
          <p className="text-[1.28cqh] text-slate-400">
            Generato automaticamente dai dati attivi ({doc.totals.places} luoghi ·{' '}
            {doc.totals.exercisesAndPuzzles} esercizi/enigmi · {doc.totals.choraStages} tappe Chora
            · aggiornato {doc.generatedAt}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[0.65cqw]">
          {downloadStatus && (
            <span
              role="status"
              data-testid="walkthrough-pdf-status"
              className="text-[1.32cqh] font-semibold text-emerald-300"
            >
              {downloadStatus}
            </span>
          )}
          <button
            type="button"
            data-testid="download-walkthrough-pdf-btn"
            onClick={handleDownloadPdf}
            className="min-h-[4.0cqh] px-[1.0cqw] rounded-[0.75cqh] bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[1.42cqh] flex items-center gap-[0.4cqw] shadow-md cursor-pointer"
          >
            <Download className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
            <span>Scarica PDF</span>
          </button>
        </div>
      </div>

      {/* Contenuto a due colonne: Indice fisso + Sezioni complete */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Indice */}
        <aside
          aria-label="Indice del walkthrough"
          className="w-[24cqw] min-w-[200px] max-w-[320px] shrink-0 overflow-y-auto border-r border-slate-700 bg-slate-950/75 px-[0.9cqw] py-[0.8cqh] space-y-[0.8cqh]"
        >
          <div className="text-[1.35cqh] font-bold uppercase tracking-wider text-amber-300">
            Indice ({doc.totals.sections})
          </div>
          {groupedToc.map((group) => (
            <div key={group.adventureName} className="space-y-[0.25cqh]">
              <div className="text-[1.18cqh] font-bold uppercase tracking-wide text-slate-400 pt-[0.3cqh]">
                {group.adventureName}
              </div>
              {group.items.map((sec) => {
                const isActive = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`w-full text-left px-[0.55cqw] py-[0.35cqh] rounded-[0.5cqh] text-[1.28cqh] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold'
                        : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
                    }`}
                  >
                    {sec.sectionNumber}. {sec.title}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Corpo principale del walkthrough */}
        <div className="flex-1 overflow-y-auto px-[1.5cqw] py-[1.1cqh] space-y-[1.4cqh]">
          {/* Sintesi trama aggiornata */}
          <section className="rounded-[1.0cqh] bg-slate-950/70 border border-amber-400/40 px-[1.2cqw] py-[0.9cqh] space-y-[0.45cqh]">
            <div className="flex items-center gap-[0.45cqw] text-amber-200 font-bold text-[1.5cqh]">
              <Sparkles className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
              <span>Trama aggiornata</span>
            </div>
            <ul className="space-y-[0.28cqh] text-[1.32cqh] text-slate-200 list-disc pl-[1.6cqw]">
              {doc.storyHighlights.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>

          {/* Sezioni per luogo e finale */}
          {doc.sections.map((sec) => (
            <article
              key={sec.id}
              id={`walkthrough-section-${sec.id}`}
              data-testid={`walkthrough-section-${sec.id}`}
              className="rounded-[1.0cqh] bg-slate-950/60 border border-slate-700 overflow-hidden scroll-mt-[1.0cqh]"
            >
              <header className="px-[1.2cqw] py-[0.8cqh] bg-slate-950 border-b border-slate-700 flex flex-wrap items-center justify-between gap-[0.6cqw]">
                <div>
                  <div className="text-[1.18cqh] font-bold uppercase tracking-wider text-amber-300">
                    Sezione {sec.sectionNumber} · {sec.adventureName}
                    {sec.roleBadge ? ` · ${sec.roleBadge}` : ''}
                  </div>
                  <h4 className="font-display text-[2.0cqh] font-bold text-white leading-tight">
                    {sec.title}
                  </h4>
                  <p className="text-[1.28cqh] text-slate-400">{sec.subtitle}</p>
                </div>
                {sec.buildingKind && (
                  <span className="px-[0.6cqw] py-[0.25cqh] rounded-[0.45cqh] bg-slate-800 border border-slate-600 text-[1.2cqh] text-slate-200 font-semibold">
                    {sec.buildingKind}
                  </span>
                )}
              </header>

              <div className="px-[1.2cqw] py-[0.9cqh] space-y-[1.0cqh] text-[1.32cqh]">
                {sec.extraNotes.length > 0 && (
                  <div className="rounded-[0.65cqh] bg-sky-950/45 border border-sky-500/40 px-[0.85cqw] py-[0.55cqh] space-y-[0.25cqh] text-sky-100 text-[1.26cqh]">
                    {sec.extraNotes.map((note, idx) => (
                      <p key={idx}>• {note}</p>
                    ))}
                  </div>
                )}

                {/* Punti di vista */}
                {sec.viewpoints.length > 0 && (
                  <div className="space-y-[0.35cqh]">
                    <div className="flex items-center gap-[0.4cqw] font-bold text-sky-200 text-[1.42cqh]">
                      <Eye className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                      <span>Punti di vista ({sec.viewpoints.length})</span>
                    </div>
                    <ul className="space-y-[0.25cqh] pl-[1.4cqw] list-disc text-slate-200">
                      {sec.viewpoints.map((vp) => (
                        <li key={vp.id}>
                          <strong className="text-white">{vp.name}:</strong> {vp.description}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Oggetti e personaggi */}
                {sec.objects.length > 0 && (
                  <div className="space-y-[0.35cqh]">
                    <div className="flex items-center gap-[0.4cqw] font-bold text-emerald-200 text-[1.42cqh]">
                      <Package className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                      <span>Oggetti e personaggi ({sec.objects.length})</span>
                    </div>
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-[0.55cqw]">
                      {sec.objects.map((obj) => (
                        <div
                          key={obj.id}
                          className="rounded-[0.6cqh] bg-slate-900/90 border border-slate-700/80 px-[0.75cqw] py-[0.5cqh] space-y-[0.2cqh]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-[0.35cqw]">
                            <span className="font-bold text-white">{obj.name}</span>
                            <span className="text-[1.15cqh] font-semibold px-[0.45cqw] py-[0.1cqh] rounded-[0.35cqh] bg-emerald-950 border border-emerald-500/50 text-emerald-200">
                              {obj.functionLabel}
                            </span>
                          </div>
                          <p className="text-[1.22cqh] text-slate-300">{obj.description}</p>
                          {obj.details.map((d, i) => (
                            <p key={i} className="text-[1.18cqh] text-slate-400">
                              – {d}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Esercizi e soluzioni */}
                {sec.exercises.length > 0 && (
                  <div className="space-y-[0.45cqh]">
                    <div className="flex items-center gap-[0.4cqw] font-bold text-amber-200 text-[1.42cqh]">
                      <KeyRound className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                      <span>Esercizi, enigmi e soluzioni ({sec.exercises.length})</span>
                    </div>
                    <div className="space-y-[0.55cqh]">
                      {sec.exercises.map((ex) => (
                        <div
                          key={ex.code}
                          className="rounded-[0.65cqh] bg-slate-900 border border-slate-700 px-[0.8cqw] py-[0.55cqh] space-y-[0.28cqh]"
                        >
                          <div className="font-bold text-slate-100">{ex.title}</div>
                          <p className="text-[1.26cqh] text-slate-300">{ex.prompt}</p>
                          {ex.expression && (
                            <div className="font-mono text-[1.28cqh] text-sky-200 bg-slate-950 border border-slate-700 rounded-[0.4cqh] px-[0.55cqw] py-[0.2cqh]">
                              {ex.expression}
                            </div>
                          )}
                          <div className="rounded-[0.45cqh] bg-amber-950/75 border border-amber-500/60 px-[0.6cqw] py-[0.25cqh] text-amber-200 font-bold text-[1.28cqh]">
                            Soluzione: {ex.solution}
                          </div>
                          {ex.hint && (
                            <p className="text-[1.2cqh] text-slate-400">
                              Suggerimento: {ex.hint}
                            </p>
                          )}
                          {ex.steps && ex.steps.length > 0 && (
                            <ul className="pl-[1.2cqw] list-disc text-[1.18cqh] text-slate-400 space-y-[0.12cqh]">
                              {ex.steps.map((st, idx) => (
                                <li key={idx}>{st}</li>
                              ))}
                            </ul>
                          )}
                          {ex.rewardLabel && (
                            <p className="text-[1.2cqh] text-emerald-300 font-semibold">
                              Ricompensa: {ex.rewardLabel}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dialoghi principali */}
                {sec.dialogues.length > 0 && (
                  <div className="space-y-[0.35cqh]">
                    <div className="flex items-center gap-[0.4cqw] font-bold text-violet-200 text-[1.42cqh]">
                      <MessageSquare className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                      <span>Dialoghi principali ({sec.dialogues.length})</span>
                    </div>
                    <div className="space-y-[0.45cqh]">
                      {sec.dialogues.map((dlg) => (
                        <div
                          key={dlg.characterId}
                          className="rounded-[0.6cqh] bg-slate-900/90 border border-slate-700/80 px-[0.75cqw] py-[0.5cqh] space-y-[0.2cqh]"
                        >
                          <div className="font-bold text-white">
                            {dlg.characterName}{' '}
                            <span className="font-normal text-slate-400">({dlg.role})</span>
                          </div>
                          {dlg.openingLine && (
                            <p className="text-[1.24cqh] text-slate-300">
                              <strong className="text-slate-200">Apertura:</strong> {dlg.openingLine}
                            </p>
                          )}
                          {dlg.keyChoices.length > 0 && (
                            <p className="text-[1.2cqh] text-slate-400">
                              <strong className="text-slate-300">Domande principali:</strong>{' '}
                              {dlg.keyChoices.join(' · ')}
                            </p>
                          )}
                          {dlg.note && (
                            <p className="text-[1.2cqh] text-amber-300 font-semibold">
                              {dlg.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Uscite */}
                {sec.exits.length > 0 && (
                  <div className="space-y-[0.35cqh]">
                    <div className="flex items-center gap-[0.4cqw] font-bold text-cyan-200 text-[1.42cqh]">
                      <Compass className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                      <span>Uscite e collegamenti ({sec.exits.length})</span>
                    </div>
                    <ul className="space-y-[0.2cqh] pl-[1.4cqw] list-disc text-slate-200 text-[1.26cqh]">
                      {sec.exits.map((ex) => (
                        <li key={`${sec.id}-${ex.id}`}>
                          <strong className="text-white">{ex.label}</strong> ({ex.styleLabel}) →{' '}
                          {ex.destination}
                          {ex.requirement && (
                            <span className="text-amber-300">
                              {' '}
                              [Bloccata: {ex.requirement}]
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
