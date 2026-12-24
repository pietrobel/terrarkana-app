import React, { useState } from 'react';
import { FolderDown, HardDrive, Play, Save, Trash2, X } from 'lucide-react';
import { getAdventureById } from '../data/adventures.ts';
import { getPlaceById } from '../data/places.ts';
import { getProtagonistDef } from '../data/protagonists.ts';
import { getInventoryItemsForAdventure } from '../storage.ts';
import { SaveSlotId, TerrarkanaSaveData } from '../types.ts';

interface SavesModalProps {
  saveData: TerrarkanaSaveData;
  onContinueLastAdventure: () => void;
  onSaveToSlot: (slotId: SaveSlotId) => void;
  onLoadFromSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onResetCurrentProgress: () => void;
  onClose: () => void;
}

const SLOT_IDS: Array<{ id: SaveSlotId; label: string }> = [
  { id: 'slot1', label: 'Slot 1' },
  { id: 'slot2', label: 'Slot 2' },
  { id: 'slot3', label: 'Slot 3' },
];

function formatDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Salvato';
  }
}

export const SavesModal: React.FC<SavesModalProps> = ({
  saveData,
  onContinueLastAdventure,
  onSaveToSlot,
  onLoadFromSlot,
  onDeleteSlot,
  onResetCurrentProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const hasCurrentProgress =
    Boolean(saveData.lastAdventureId) && saveData.visitedPlaces.length > 0;
  const currentAdvName = saveData.lastAdventureId
    ? getAdventureById(saveData.lastAdventureId).name
    : 'Nessuna';
  const currentPlaceName = saveData.lastPlaceId
    ? getPlaceById(saveData.lastPlaceId)?.name ?? ''
    : '';
  const currentAdvItemCount = saveData.lastAdventureId
    ? getInventoryItemsForAdventure(saveData, saveData.lastAdventureId).length
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="saves-modal-title"
      data-testid="saves-modal"
      className="absolute inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-[3cqw]"
    >
      <div className="w-[78cqw] max-h-[86cqh] rounded-[2cqh] bg-slate-900 border-2 border-amber-400/70 p-[2.4cqw] shadow-2xl flex flex-col gap-[1.8cqh]">
        <header className="flex items-center justify-between gap-[1.5cqw] border-b border-slate-800 pb-[1.4cqh]">
          <div className="flex items-center gap-[0.9cqw]">
            <HardDrive className="w-[3.2cqh] h-[3.2cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="saves-modal-title"
                className="font-display text-[3.6cqh] font-bold text-slate-50 leading-tight"
              >
                Salvataggi
              </h2>
              <p className="text-[2.0cqh] text-slate-300">
                Gestisci il salvataggio automatico e gli slot di Terrarkana nel browser.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi salvataggi"
            className="min-h-[6.5cqh] px-[1.4cqw] rounded-[1.1cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[2.1cqh] font-semibold flex items-center gap-[0.5cqw] cursor-pointer"
          >
            <X className="w-[2.2cqh] h-[2.2cqh]" aria-hidden="true" />
            <span>Chiudi</span>
          </button>
        </header>

        <div className="space-y-[1.6cqh] overflow-y-auto pr-[0.4cqw]">
          {feedback && (
            <div
              role="status"
              className="rounded-[1.1cqh] bg-sky-950/80 border border-sky-400/60 px-[1.4cqw] py-[0.9cqh] text-[2.05cqh] text-sky-100 font-semibold"
            >
              {feedback}
            </div>
          )}

          {/* Salvataggio automatico corrente */}
          <section className="rounded-[1.5cqh] bg-slate-950/90 border border-slate-800 p-[1.8cqw] flex items-center justify-between gap-[1.5cqw]">
            <div className="space-y-[0.5cqh]">
              <div className="text-[1.9cqh] font-bold uppercase tracking-wider text-amber-300">
                Salvataggio automatico corrente
              </div>
              <div className="text-[2.35cqh] font-bold text-slate-50">
                {hasCurrentProgress
                  ? `Avventura attiva: ${currentAdvName}${currentPlaceName ? ` · ${currentPlaceName}` : ''}`
                  : 'Nessuna partita avviata finora'}
              </div>
              <div className="text-[2.0cqh] text-slate-300">
                Alla guida: <strong className="text-amber-300">{getProtagonistDef(saveData.activeProtagonist).name}</strong>
                {saveData.lastSavedAt ? ` · Salvato: ${formatDate(saveData.lastSavedAt)}` : ''} · Luoghi visitati:{' '}
                {saveData.visitedPlaces.length} · Oggetti ({currentAdvName}):{' '}
                {currentAdvItemCount} · Enigmi risolti:{' '}
                {saveData.solvedPuzzleIds.length} · Indizi: {saveData.unlockedClues.length}
              </div>
            </div>

            <div className="flex items-center gap-[0.9cqw] shrink-0">
              {hasCurrentProgress && (
                <button
                  type="button"
                  onClick={onContinueLastAdventure}
                  className="min-h-[6.5cqh] px-[1.5cqw] rounded-[1.1cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[2.1cqh] flex items-center gap-[0.5cqw] cursor-pointer"
                >
                  <Play className="w-[2.1cqh] h-[2.1cqh]" aria-hidden="true" />
                  <span>Riprendi</span>
                </button>
              )}

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[6.5cqh] px-[1.3cqw] rounded-[1.1cqh] bg-rose-950/80 hover:bg-rose-900 border border-rose-700/70 text-rose-100 font-semibold text-[2.05cqh] flex items-center gap-[0.5cqw] cursor-pointer"
                >
                  <Trash2 className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
                  <span>Azzera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onResetCurrentProgress();
                    setConfirmReset(false);
                    setFeedback('I progressi della partita corrente sono stati azzerati.');
                  }}
                  className="min-h-[6.5cqh] px-[1.3cqw] rounded-[1.1cqh] bg-rose-600 hover:bg-rose-500 text-white font-bold text-[2.05cqh] cursor-pointer"
                >
                  Conferma azzeramento
                </button>
              )}
            </div>
          </section>

          {/* 3 Slot di salvataggio */}
          <div className="grid grid-cols-3 gap-[1.4cqw]">
            {SLOT_IDS.map(({ id, label }) => {
              const record = saveData.slots[id];
              const advName = record?.snapshot.lastAdventureId
                ? getAdventureById(record.snapshot.lastAdventureId).name
                : 'Inizio';
              return (
                <section
                  key={id}
                  data-testid={`save-${id}`}
                  className="rounded-[1.4cqh] bg-slate-950/85 border border-slate-800 p-[1.5cqw] flex flex-col justify-between gap-[1.3cqh]"
                >
                  <div className="space-y-[0.6cqh]">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-[2.6cqh] font-bold text-slate-100">
                        {label}
                      </h3>
                      {record && (
                        <span className="text-[1.75cqh] text-sky-300 font-semibold">
                          {formatDate(record.savedAt)}
                        </span>
                      )}
                    </div>

                    {record ? (
                      <div className="text-[1.95cqh] text-slate-300 space-y-[0.3cqh]">
                        <div>Avventura: <strong className="text-slate-100">{advName}</strong></div>
                        {record.snapshot.lastPlaceId && (
                          <div>Luogo: <strong className="text-slate-100">{getPlaceById(record.snapshot.lastPlaceId)?.name ?? record.snapshot.lastPlaceId}</strong></div>
                        )}
                        <div>Guida: <strong className="text-amber-300">{getProtagonistDef(record.snapshot.activeProtagonist ?? 'nira').name}</strong></div>
                        <div>
                          Luoghi: {record.snapshot.visitedPlaces.length} · Oggetti:{' '}
                          {record.snapshot.lastAdventureId
                            ? getInventoryItemsForAdventure(record.snapshot, record.snapshot.lastAdventureId).length
                            : record.snapshot.inventoryItems.length}
                        </div>
                        <div>Enigmi risolti: {record.snapshot.solvedPuzzleIds.length}</div>
                      </div>
                    ) : (
                      <p className="text-[1.95cqh] text-slate-500">
                        Slot vuoto. Salva qui i progressi attuali per conservarli.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-[0.8cqh]">
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToSlot(id);
                        setFeedback(`Partita salvata in ${label}.`);
                      }}
                      className="w-full min-h-[6.5cqh] px-[1.2cqw] rounded-[1.0cqh] bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[2.05cqh] flex items-center justify-center gap-[0.5cqw] cursor-pointer"
                    >
                      <Save className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
                      <span>Salva qui</span>
                    </button>

                    {record && (
                      <div className="grid grid-cols-2 gap-[0.7cqw]">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadFromSlot(id);
                            setFeedback(`Caricato ${label}.`);
                          }}
                          className="min-h-[6.5cqh] px-[1cqw] rounded-[1.0cqh] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[2.0cqh] flex items-center justify-center gap-[0.4cqw] cursor-pointer"
                        >
                          <FolderDown className="w-[2.0cqh] h-[2.0cqh]" aria-hidden="true" />
                          <span>Carica</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSlot(id);
                            setFeedback(`${label} svuotato.`);
                          }}
                          className="min-h-[6.5cqh] px-[1cqw] rounded-[1.0cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-semibold text-[2.0cqh] flex items-center justify-center gap-[0.4cqw] cursor-pointer"
                        >
                          <Trash2 className="w-[1.9cqh] h-[1.9cqh]" aria-hidden="true" />
                          <span>Elimina</span>
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
