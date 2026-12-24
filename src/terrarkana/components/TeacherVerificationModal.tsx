import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { TerrarkanaSaveData } from '../types.ts';
import {
  VerificationCategory,
  VerificationStatus,
  buildVerificationEntries,
} from '../data/verificationCatalog.ts';
import { WalkthroughView } from './WalkthroughView.tsx';

interface TeacherVerificationModalProps {
  saveData: TerrarkanaSaveData;
  initialTab?: 'verifica' | 'walkthrough';
  onCompleteEntry: (entryId: string) => void;
  onResetEntry: (entryId: string) => void;
  onClose: () => void;
}

export const TeacherVerificationModal: React.FC<TeacherVerificationModalProps> = ({
  saveData,
  initialTab = 'verifica',
  onCompleteEntry,
  onResetEntry,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'verifica' | 'walkthrough'>(initialTab);
  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VerificationCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [lastActionMsg, setLastActionMsg] = useState<string | null>(null);

  const allEntries = useMemo(() => buildVerificationEntries(saveData), [saveData]);

  const counts = useMemo(() => {
    const working = allEntries.filter((e) => e.status === 'funzionante').length;
    const blocked = allEntries.filter((e) => e.status === 'bloccato').length;
    const unimplemented = allEntries.filter((e) => e.status === 'non_implementato').length;
    const completed = allEntries.filter((e) => e.isCompleted).length;
    return { total: allEntries.length, working, blocked, unimplemented, completed };
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (q) {
        const hay = `${e.title} ${e.areaLabel} ${e.consoleType} ${e.interactionLabel} ${e.correctAnswer}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, categoryFilter, statusFilter, search]);

  return (
    <div
      data-testid="teacher-verification-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-verification-title"
      className="fixed inset-0 z-[80] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-[2.0cqw]"
    >
      <div className="w-full max-w-[92cqw] max-h-[92cqh] rounded-[1.5cqh] bg-slate-900 border-2 border-amber-400/75 shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Intestazione */}
        <header className="px-[1.5cqw] py-[1.0cqh] bg-slate-950 border-b border-slate-700 flex flex-wrap items-center justify-between gap-[0.8cqw]">
          <div className="flex items-center gap-[0.65cqw]">
            <ClipboardCheck className="w-[2.5cqh] h-[2.5cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="teacher-verification-title"
                className="font-display text-[2.4cqh] font-bold text-amber-200 leading-tight"
              >
                Modalità Verifica — Terrarkana
              </h2>
              <p className="text-[1.35cqh] text-slate-400">
                Pannello docente (apribile da Impostazioni → Area Docente). Le risposte sono visibili solo qui.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-[0.6cqw]">
            <div className="flex items-center gap-[0.35cqw] p-[0.25cqh] rounded-[0.75cqh] bg-slate-900 border border-slate-700">
              <button
                type="button"
                data-testid="verification-tab-giochi"
                onClick={() => setActiveTab('verifica')}
                className={`min-h-[3.6cqh] px-[0.8cqw] rounded-[0.55cqh] font-semibold text-[1.38cqh] flex items-center gap-[0.35cqw] cursor-pointer ${
                  activeTab === 'verifica'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <ClipboardCheck className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                <span>Verifica Giochi</span>
              </button>
              <button
                type="button"
                data-testid="verification-tab-walkthrough"
                onClick={() => setActiveTab('walkthrough')}
                className={`min-h-[3.6cqh] px-[0.8cqw] rounded-[0.55cqh] font-semibold text-[1.38cqh] flex items-center gap-[0.35cqw] cursor-pointer ${
                  activeTab === 'walkthrough'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <BookOpen className="w-[1.6cqh] h-[1.6cqh]" aria-hidden="true" />
                <span>Walkthrough (PDF)</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="close-verification-btn"
              onClick={onClose}
              aria-label="Chiudi modalità verifica"
              className="min-h-[4.0cqh] px-[0.9cqw] rounded-[0.75cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-[1.45cqh] flex items-center gap-[0.35cqw] cursor-pointer"
            >
              <X className="w-[1.8cqh] h-[1.8cqh]" aria-hidden="true" />
              <span>Chiudi</span>
            </button>
          </div>
        </header>

        {activeTab === 'walkthrough' ? (
          <WalkthroughView />
        ) : (
          <>
        {/* Riepilogo e filtri */}
        <section className="px-[1.5cqw] py-[0.85cqh] bg-slate-900/95 border-b border-slate-800 space-y-[0.7cqh]">
          <div className="flex flex-wrap items-center justify-between gap-[0.7cqw] text-[1.4cqh]">
            <div className="flex flex-wrap items-center gap-[0.55cqw]">
              <span className="px-[0.65cqw] py-[0.2cqh] rounded-[0.5cqh] bg-slate-800 border border-slate-600 font-bold">
                Totale: {counts.total}
              </span>
              <span className="px-[0.65cqw] py-[0.2cqh] rounded-[0.5cqh] bg-emerald-950 border border-emerald-500/60 text-emerald-200 font-bold">
                Funzionanti: {counts.working}
              </span>
              <span className="px-[0.65cqw] py-[0.2cqh] rounded-[0.5cqh] bg-amber-950 border border-amber-500/60 text-amber-200 font-bold">
                Bloccati: {counts.blocked}
              </span>
              <span className="px-[0.65cqw] py-[0.2cqh] rounded-[0.5cqh] bg-rose-950 border border-rose-500/60 text-rose-200 font-bold">
                Non implementati: {counts.unimplemented}
              </span>
              <span className="px-[0.65cqw] py-[0.2cqh] rounded-[0.5cqh] bg-sky-950 border border-sky-500/60 text-sky-200 font-bold">
                Completati ora: {counts.completed}/{counts.total}
              </span>
            </div>

            {lastActionMsg && (
              <span
                role="status"
                data-testid="verification-action-msg"
                className="text-emerald-300 font-semibold"
              >
                {lastActionMsg}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-[0.65cqw]">
            <label className="relative flex-1 min-w-[20cqw]">
              <Search
                className="w-[1.6cqh] h-[1.6cqh] text-slate-400 absolute left-[0.7cqw] top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca gioco, luogo, console o risposta..."
                className="w-full min-h-[3.9cqh] pl-[2.3cqw] pr-[0.8cqw] rounded-[0.65cqh] bg-slate-950 border border-slate-700 text-[1.45cqh] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </label>

            <select
              aria-label="Filtra per categoria"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | VerificationCategory)}
              className="min-h-[3.9cqh] px-[0.75cqw] rounded-[0.65cqh] bg-slate-950 border border-slate-700 text-[1.42cqh] text-slate-100"
            >
              <option value="all">Tutte le categorie</option>
              <option value="preludio">Lumenia</option>
              <option value="enigma">Enigmi di storia</option>
              <option value="esercizio">Esercizi dei luoghi</option>
              <option value="chora">Santuari Chora</option>
            </select>

            <select
              aria-label="Filtra per stato"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | VerificationStatus)}
              className="min-h-[3.9cqh] px-[0.75cqw] rounded-[0.65cqh] bg-slate-950 border border-slate-700 text-[1.42cqh] text-slate-100"
            >
              <option value="all">Tutti gli stati</option>
              <option value="funzionante">Funzionante</option>
              <option value="bloccato">Bloccato</option>
              <option value="non_implementato">Non implementato</option>
            </select>
          </div>
        </section>

        {/* Elenco giochi */}
        <div className="flex-1 overflow-y-auto px-[1.2cqw] py-[0.7cqh]">
          <table className="w-full text-left border-collapse text-[1.38cqh]">
            <thead className="sticky top-0 bg-slate-950 text-slate-300 border-b border-slate-700">
              <tr>
                <th className="py-[0.55cqh] px-[0.55cqw]">Gioco / Prova</th>
                <th className="py-[0.55cqh] px-[0.55cqw]">Stato</th>
                <th className="py-[0.55cqh] px-[0.55cqw]">Console e interazione</th>
                <th className="py-[0.55cqh] px-[0.55cqw]">Risposta corretta</th>
                <th className="py-[0.55cqh] px-[0.55cqw] text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredEntries.map((entry) => (
                <tr
                  key={entry.id}
                  data-testid={`verification-row-${entry.id}`}
                  className={entry.isCompleted ? 'bg-emerald-950/25' : 'hover:bg-slate-800/45'}
                >
                  <td className="py-[0.55cqh] px-[0.55cqw] align-middle">
                    <div className="font-bold text-slate-100">{entry.title}</div>
                    <div className="text-[1.22cqh] text-slate-400">
                      {entry.categoryLabel} · {entry.areaLabel}
                      {entry.isCompleted ? ' · Completato' : entry.hasDraft ? ' · Bozza presente' : ''}
                    </div>
                  </td>

                  <td className="py-[0.55cqh] px-[0.55cqw] align-middle">
                    <span
                      className={`inline-block px-[0.5cqw] py-[0.15cqh] rounded-[0.45cqh] border text-[1.22cqh] font-bold ${
                        entry.status === 'funzionante'
                          ? 'bg-emerald-950 border-emerald-500/60 text-emerald-200'
                          : entry.status === 'bloccato'
                          ? 'bg-amber-950 border-amber-500/60 text-amber-200'
                          : 'bg-rose-950 border-rose-500/60 text-rose-200'
                      }`}
                    >
                      {entry.statusLabel}
                    </span>
                  </td>

                  <td className="py-[0.55cqh] px-[0.55cqw] align-middle">
                    <div className="font-medium text-sky-200">{entry.interactionLabel}</div>
                    <div className="text-[1.18cqh] font-mono text-slate-400">{entry.consoleType}</div>
                  </td>

                  <td className="py-[0.55cqh] px-[0.55cqw] align-middle">
                    <span className="inline-block px-[0.55cqw] py-[0.18cqh] rounded-[0.45cqh] bg-amber-950/90 border border-amber-500/60 font-mono font-bold text-amber-200">
                      {entry.correctAnswer}
                    </span>
                  </td>

                  <td className="py-[0.55cqh] px-[0.55cqw] align-middle">
                    <div className="flex items-center justify-end gap-[0.4cqw]">
                      <button
                        type="button"
                        data-testid={`verification-complete-${entry.id}`}
                        disabled={entry.isCompleted}
                        onClick={() => {
                          onCompleteEntry(entry.id);
                          setLastActionMsg(`Completato: ${entry.title}`);
                        }}
                        className="min-h-[3.4cqh] px-[0.65cqw] rounded-[0.55cqh] bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-slate-950 font-bold text-[1.24cqh] flex items-center gap-[0.25cqw] cursor-pointer"
                      >
                        <CheckCircle2 className="w-[1.4cqh] h-[1.4cqh]" aria-hidden="true" />
                        <span>Completa</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`verification-reset-${entry.id}`}
                        onClick={() => {
                          onResetEntry(entry.id);
                          setLastActionMsg(`Ripristinato allo stato iniziale: ${entry.title}`);
                        }}
                        className="min-h-[3.4cqh] px-[0.65cqw] rounded-[0.55cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-semibold text-[1.24cqh] flex items-center gap-[0.25cqw] cursor-pointer"
                      >
                        <RotateCcw className="w-[1.35cqh] h-[1.35cqh]" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredEntries.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-[2.5cqh] text-center text-slate-400">
                    Nessun gioco corrisponde ai filtri selezionati.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
