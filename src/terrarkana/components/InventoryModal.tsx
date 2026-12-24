import React from 'react';
import { Backpack, Check, Compass, Eye, KeyRound, Map as MapIcon, Package, Scale, Sparkles, X } from 'lucide-react';
import { getItemDef } from '../data/items.ts';
import { AdventureId, InventoryItemDef } from '../types.ts';

interface InventoryModalProps {
  adventureName?: string;
  itemIds: string[];
  selectedItemId: string | null;
  onSelectItem: (itemId: string | null) => void;
  onOpenMap: (adventureId: AdventureId) => void;
  onClose: () => void;
}

function renderItemIcon(kind: InventoryItemDef['iconKind']) {
  switch (kind) {
    case 'key':
      return <KeyRound className="w-[2.8cqh] h-[2.8cqh] text-amber-300 shrink-0" aria-hidden="true" />;
    case 'weight':
      return <Scale className="w-[2.8cqh] h-[2.8cqh] text-amber-300 shrink-0" aria-hidden="true" />;
    case 'lens':
      return <Eye className="w-[2.8cqh] h-[2.8cqh] text-violet-300 shrink-0" aria-hidden="true" />;
    case 'map':
      return <MapIcon className="w-[2.8cqh] h-[2.8cqh] text-amber-300 shrink-0" aria-hidden="true" />;
    case 'package':
      return <Package className="w-[2.8cqh] h-[2.8cqh] text-amber-300 shrink-0" aria-hidden="true" />;
    case 'compass':
      return <Compass className="w-[2.8cqh] h-[2.8cqh] text-teal-300 shrink-0" aria-hidden="true" />;
    default:
      return <Sparkles className="w-[2.8cqh] h-[2.8cqh] text-sky-300 shrink-0" aria-hidden="true" />;
  }
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  adventureName,
  itemIds,
  selectedItemId,
  onSelectItem,
  onOpenMap,
  onClose,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-title"
      className="absolute inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-[3cqw]"
    >
      <div className="w-[62cqw] max-h-[82cqh] rounded-[2cqh] bg-slate-900 border border-slate-700 p-[2.4cqw] shadow-2xl flex flex-col gap-[1.8cqh]">
        <header className="flex items-center justify-between gap-[1.5cqw] border-b border-slate-800 pb-[1.4cqh]">
          <div className="flex items-center gap-[0.9cqw]">
            <Backpack className="w-[3.2cqh] h-[3.2cqh] text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="inventory-title" className="font-display text-[3.5cqh] font-bold text-slate-50 leading-tight">
                {adventureName ? `Inventario · ${adventureName}` : 'Inventario'}
              </h2>
              <p className="text-[2.0cqh] text-slate-300">
                {adventureName
                  ? `Oggetti esclusivi di ${adventureName}: seleziona un oggetto per usarlo nella scena 3D.`
                  : 'Seleziona un oggetto per usarlo su un meccanismo o su un forziere nella scena 3D.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi inventario"
            className="min-h-[6.5cqh] px-[1.4cqw] rounded-[1.1cqh] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[2.1cqh] font-semibold flex items-center gap-[0.5cqw] cursor-pointer"
          >
            <X className="w-[2.2cqh] h-[2.2cqh]" aria-hidden="true" />
            <span>Chiudi</span>
          </button>
        </header>

        {itemIds.length === 0 ? (
          <div className="rounded-[1.4cqh] bg-slate-950/80 border border-slate-800 p-[2.5cqw] text-center text-[2.2cqh] text-slate-300">
            {adventureName
              ? `Lo zaino di ${adventureName} è vuoto. Esplora i punti di vista 3D e raccogli gli oggetti di questa avventura.`
              : 'Il tuo zaino è vuoto. Esplora i punti di vista 3D e raccogli gli oggetti lungo i sentieri di Sommaterra.'}
          </div>
        ) : (
          <div className="overflow-y-auto grid grid-cols-2 gap-[1.3cqw]">
            {itemIds.map((id) => {
              const def = getItemDef(id);
              if (!def) return null;
              const isSelected = selectedItemId === id;
              return (
                <div
                  key={id}
                  className={`rounded-[1.4cqh] border p-[1.5cqw] flex flex-col justify-between gap-[1.2cqh] ${
                    isSelected
                      ? 'bg-slate-800 border-amber-400'
                      : 'bg-slate-950/85 border-slate-800'
                  }`}
                >
                  <div className="space-y-[0.7cqh]">
                    <div className="flex items-center gap-[0.7cqw]">
                      {renderItemIcon(def.iconKind)}
                      <h3 className="font-display text-[2.5cqh] font-bold text-slate-50 leading-tight">
                        {def.name}
                      </h3>
                    </div>
                    <p className="text-[2.0cqh] text-slate-300 leading-snug">
                      {def.description}
                    </p>
                  </div>

                  {def.iconKind === 'map' && def.mapAdventureId ? (
                    <button
                      type="button"
                      onClick={() => onOpenMap(def.mapAdventureId!)}
                      className="w-full min-h-[6.5cqh] px-[1.2cqw] rounded-[1cqh] bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[2.1cqh] flex items-center justify-center gap-[0.5cqw] cursor-pointer"
                    >
                      <MapIcon className="w-[2.1cqh] h-[2.1cqh]" aria-hidden="true" />
                      <span>Apri Mappa</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectItem(isSelected ? null : id);
                        onClose();
                      }}
                      className={`w-full min-h-[6.5cqh] px-[1.2cqw] rounded-[1cqh] font-bold text-[2.1cqh] flex items-center justify-center gap-[0.5cqw] cursor-pointer ${
                        isSelected
                          ? 'bg-slate-700 hover:bg-slate-600 text-slate-100'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      <Check className="w-[2.1cqh] h-[2.1cqh]" aria-hidden="true" />
                      <span>{isSelected ? 'Togli dalla mano' : 'Prendi in mano per usare'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
