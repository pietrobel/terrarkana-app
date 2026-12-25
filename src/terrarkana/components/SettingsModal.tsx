import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Download,
  Eye,
  Maximize2,
  MessageSquare,
  Settings,
  Sparkles,
  UserCircle2,
  Volume2,
  X,
} from 'lucide-react';
import { buildWalkthroughDocument } from '../data/walkthroughGenerator.ts';
import { downloadWalkthroughPdf } from '../utils/walkthroughPdf.ts';
import { PortraitStyle, TerrarkanaSettings, TextSpeed } from '../types.ts';
import { setStoredPortraitStyle } from '../characterStudioBridge.ts';

interface SettingsModalProps {
  settings: TerrarkanaSettings;
  isFullscreen: boolean;
  onUpdateSettings: (patch: Partial<TerrarkanaSettings>) => void;
  onToggleFullscreen: () => void;
  onOpenVerification?: (tab: 'verifica' | 'walkthrough') => void;
  onClose: () => void;
}

const SPEED_OPTIONS: Array<{ id: TextSpeed; label: string }> = [
  { id: 'slow', label: 'Lenta' },
  { id: 'normal', label: 'Normale' },
  { id: 'fast', label: 'Veloce' },
];

const PORTRAIT_STYLE_OPTIONS: Array<{
  id: PortraitStyle;
  label: string;
  hint: string;
}> = [
  {
    id: 'auto',
    label: '2D fantasy (3D se personalizzati)',
    hint: 'Usa i ritratti 2D illustrati di Terrarkana e passa al ritratto 3D solo per i personaggi personalizzati nel Character Creator.',
  },
  {
    id: 'fantasy_2d',
    label: 'Solo ritratti 2D fantasy',
    hint: 'Mostra sempre i ritratti 2D illustrati originali di Terrarkana in tutto il gioco.',
  },
  {
    id: 'model_3d',
    label: 'Solo ritratti 3D',
    hint: 'Mostra sempre i ritratti generati direttamente dai modelli 3D.',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  isFullscreen,
  onUpdateSettings,
  onToggleFullscreen,
  onOpenVerification,
  onClose,
}) => {
  const [pdfStatus, setPdfStatus] = useState<string | null>(null);

  const handleDownloadWalkthroughPdf = () => {
    try {
      const doc = buildWalkthroughDocument();
      const { pageCount } = downloadWalkthroughPdf(doc);
      setPdfStatus(`PDF scaricato: ${pageCount} pagine`);
    } catch {
      setPdfStatus('Errore durante la creazione del PDF.');
    }
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      data-testid="settings-modal"
      className="absolute inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-[3cqw]"
    >
      <div className="w-[66cqw] max-h-[86cqh] rounded-[2cqh] bg-slate-900 border-2 border-amber-400/70 p-[2.6cqw] shadow-2xl flex flex-col gap-[1.8cqh]">
        <header className="flex items-center justify-between gap-[1.5cqw] border-b border-slate-800 pb-[1.3cqh]">
          <div className="flex items-center gap-[0.9cqw]">
            <Settings className="w-[3.2cqh] h-[3.2cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="settings-modal-title"
                className="font-display text-[3.6cqh] font-bold text-slate-50 leading-tight"
              >
                Impostazioni
              </h2>
              <p className="text-[2.0cqh] text-slate-300">
                Personalizza dialoghi, lettura vocale, animazioni ambientali e schermo intero.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi impostazioni"
            className="min-h-[6.5cqh] px-[1.4cqw] rounded-[1.1cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[2.1cqh] font-semibold flex items-center gap-[0.5cqw] cursor-pointer"
          >
            <X className="w-[2.2cqh] h-[2.2cqh]" aria-hidden="true" />
            <span>Chiudi</span>
          </button>
        </header>

        <div className="space-y-[1.5cqh] overflow-y-auto pr-[0.4cqw]">
          {/* Velocità testo nei dialoghi */}
          <section className="rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.6cqw] space-y-[1.1cqh]">
            <div className="flex items-center gap-[0.7cqw] text-[2.25cqh] font-bold text-slate-100">
              <MessageSquare className="w-[2.3cqh] h-[2.3cqh] text-amber-300" aria-hidden="true" />
              <span>Velocità del testo nei dialoghi</span>
            </div>
            <div className="grid grid-cols-3 gap-[1.0cqw]">
              {SPEED_OPTIONS.map((opt) => {
                const active = settings.textSpeed === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ textSpeed: opt.id })}
                    className={`min-h-[6.5cqh] rounded-[1.1cqh] border font-bold text-[2.15cqh] cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-500 border-amber-300 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Ritratti dei personaggi (2D fantasy vs 3D) */}
          <section
            data-testid="settings-portrait-style-section"
            className="rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.6cqw] space-y-[1.1cqh]"
          >
            <div className="space-y-[0.35cqh]">
              <div className="flex items-center gap-[0.7cqw] text-[2.25cqh] font-bold text-slate-100">
                <UserCircle2 className="w-[2.3cqh] h-[2.3cqh] text-sky-300" aria-hidden="true" />
                <span>Ritratti dei personaggi</span>
              </div>
              <p className="text-[1.85cqh] text-slate-400">
                {PORTRAIT_STYLE_OPTIONS.find((o) => o.id === (settings.portraitStyle ?? 'auto'))?.hint}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-[0.9cqw]">
              {PORTRAIT_STYLE_OPTIONS.map((opt) => {
                const active = (settings.portraitStyle ?? 'auto') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`settings-portrait-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      setStoredPortraitStyle(opt.id);
                      onUpdateSettings({ portraitStyle: opt.id });
                    }}
                    className={`min-h-[6.4cqh] px-[0.8cqw] py-[0.5cqh] rounded-[1.1cqh] border font-bold text-[1.75cqh] leading-tight cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500 border-sky-300 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Lettura vocale */}
          <section className="rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.6cqw] flex items-center justify-between gap-[1.5cqw]">
            <div className="space-y-[0.35cqh]">
              <div className="flex items-center gap-[0.7cqw] text-[2.25cqh] font-bold text-slate-100">
                <Volume2 className="w-[2.3cqh] h-[2.3cqh] text-sky-300" aria-hidden="true" />
                <span>Lettura vocale dei dialoghi</span>
              </div>
              <p className="text-[1.9cqh] text-slate-400">
                Legge ad alta voce le battute dei personaggi con la migliore voce italiana disponibile.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
              data-testid="settings-toggle-voice"
              className={`min-h-[6.5cqh] min-w-[16cqw] px-[1.4cqw] rounded-[1.1cqh] border font-bold text-[2.05cqh] cursor-pointer shrink-0 ${
                settings.voiceEnabled
                  ? 'bg-sky-500 border-sky-300 text-slate-950'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {settings.voiceEnabled ? 'Voce attiva' : 'Voce disattiva'}
            </button>
          </section>

          {/* Animazioni ambientali */}
          <section className="rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.6cqw] flex items-center justify-between gap-[1.5cqw]">
            <div className="space-y-[0.35cqh]">
              <div className="flex items-center gap-[0.7cqw] text-[2.25cqh] font-bold text-slate-100">
                <Sparkles className="w-[2.3cqh] h-[2.3cqh] text-amber-300" aria-hidden="true" />
                <span>Animazioni ambientali</span>
              </div>
              <p className="text-[1.9cqh] text-slate-400">
                Foglie che cadono, pulviscolo nei raggi di sole, tende e fumo decorativo nelle scene 3D.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ animationsEnabled: !settings.animationsEnabled })}
              data-testid="settings-toggle-animations"
              className={`min-h-[6.5cqh] min-w-[16cqw] px-[1.4cqw] rounded-[1.1cqh] border font-bold text-[2.05cqh] cursor-pointer shrink-0 ${
                settings.animationsEnabled
                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {settings.animationsEnabled ? 'Animazioni attive' : 'Animazioni spente'}
            </button>
          </section>

          {/* Suggerimenti nella barra inferiore */}
          <section className="rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.6cqw] flex items-center justify-between gap-[1.5cqw]">
            <div className="space-y-[0.35cqh]">
              <div className="flex items-center gap-[0.7cqw] text-[2.25cqh] font-bold text-slate-100">
                <Eye className="w-[2.3cqh] h-[2.3cqh] text-sky-300" aria-hidden="true" />
                <span>Suggerimenti di esplorazione</span>
              </div>
              <p className="text-[1.9cqh] text-slate-400">
                Mostra l’invito a cliccare su oggetti, personaggi e uscite quando lo zaino è vuoto.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ showControlHints: !settings.showControlHints })
              }
              className={`min-h-[6.5cqh] min-w-[16cqw] px-[1.4cqw] rounded-[1.1cqh] border font-bold text-[2.05cqh] cursor-pointer shrink-0 ${
                settings.showControlHints
                  ? 'bg-sky-500 border-sky-300 text-slate-950'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {settings.showControlHints ? 'Attivi' : 'Nascosti'}
            </button>
          </section>

          {/* Schermo intero */}
          <section className="rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.6cqw] flex items-center justify-between gap-[1.5cqw]">
            <div className="space-y-[0.35cqh]">
              <div className="flex items-center gap-[0.7cqw] text-[2.25cqh] font-bold text-slate-100">
                <Maximize2 className="w-[2.3cqh] h-[2.3cqh] text-amber-300" aria-hidden="true" />
                <span>Modalità a schermo intero (16:9)</span>
              </div>
              <p className="text-[1.9cqh] text-slate-400">
                {isFullscreen
                  ? 'Lo schermo intero è attivo in questo momento.'
                  : 'Puoi attivare o disattivare lo schermo intero in qualsiasi momento.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="min-h-[6.5cqh] min-w-[16cqw] px-[1.4cqw] rounded-[1.1cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-[2.05cqh] cursor-pointer shrink-0"
            >
              {isFullscreen ? 'Esci' : 'Attiva'}
            </button>
          </section>

          {/* Area Docente: Modalità Verifica e Walkthrough PDF con pulsanti dedicati */}
          <section
            data-testid="settings-teacher-section"
            className="rounded-[1.4cqh] bg-slate-950/90 border border-amber-500/45 p-[1.6cqw] space-y-[1.1cqh]"
          >
            <div className="space-y-[0.35cqh]">
              <div className="flex flex-wrap items-center justify-between gap-[0.7cqw]">
                <div className="flex items-center gap-[0.7cqw] text-[2.25cqh] font-bold text-amber-200">
                  <BookOpen className="w-[2.3cqh] h-[2.3cqh] text-amber-300" aria-hidden="true" />
                  <span>Area Docente — Verifica e Walkthrough</span>
                </div>
                {pdfStatus && (
                  <span
                    role="status"
                    data-testid="settings-walkthrough-pdf-status"
                    className="text-[1.75cqh] font-semibold text-emerald-300"
                  >
                    {pdfStatus}
                  </span>
                )}
              </div>
              <p className="text-[1.9cqh] text-slate-400">
                Apri il pannello di verifica, consulta il walkthrough con le soluzioni oppure scarica subito il PDF. Non visibile durante la partita dello studente.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-[0.9cqw]">
              {onOpenVerification && (
                <>
                  <button
                    type="button"
                    data-testid="settings-open-verification-btn"
                    onClick={() => onOpenVerification('verifica')}
                    className="min-h-[6.2cqh] px-[1.4cqw] rounded-[1.1cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-[1.95cqh] flex items-center gap-[0.5cqw] cursor-pointer"
                  >
                    <ClipboardCheck className="w-[2.1cqh] h-[2.1cqh] text-sky-300" aria-hidden="true" />
                    <span>Modalità Verifica</span>
                  </button>

                  <button
                    type="button"
                    data-testid="settings-open-walkthrough-btn"
                    onClick={() => onOpenVerification('walkthrough')}
                    className="min-h-[6.2cqh] px-[1.4cqw] rounded-[1.1cqh] bg-slate-800 hover:bg-slate-700 border border-amber-400/60 text-amber-100 font-bold text-[1.95cqh] flex items-center gap-[0.5cqw] cursor-pointer"
                  >
                    <BookOpen className="w-[2.1cqh] h-[2.1cqh] text-amber-300" aria-hidden="true" />
                    <span>Apri Walkthrough</span>
                  </button>
                </>
              )}

              <button
                type="button"
                data-testid="settings-download-walkthrough-pdf-btn"
                onClick={handleDownloadWalkthroughPdf}
                className="min-h-[6.2cqh] px-[1.5cqw] rounded-[1.1cqh] bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[1.95cqh] flex items-center gap-[0.5cqw] cursor-pointer shadow"
              >
                <Download className="w-[2.1cqh] h-[2.1cqh]" aria-hidden="true" />
                <span>Scarica PDF</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
