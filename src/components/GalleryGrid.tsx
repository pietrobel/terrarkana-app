import { useState } from 'react';
import { Download, Eye, Image as ImageIcon, Layers, Pencil, RefreshCw } from 'lucide-react';
import { isHoodWorn } from '../data/characters';
import { FANTASY_PORTRAITS_JPG } from '../data/fantasyPortraits';
import type { PortraitResolution } from '../three/portraitRenderer';
import type { CharacterCustomization, CharacterProfile } from '../types/character';

interface GalleryGridProps {
  characters: CharacterProfile[];
  customizations?: Record<string, CharacterCustomization>;
  thumbnails: Record<string, string>;
  selectedId: string;
  savedCounts: Record<string, number>;
  exportingId: string | null;
  regeneratingId: string | null;
  portraitSize: PortraitResolution;
  onChangePortraitSize: (size: PortraitResolution) => void;
  onView: (id: string) => void;
  onEdit: (id: string) => void;
  onRegeneratePortrait: (id: string) => void;
  onExportPortraitPNG: (id: string) => void;
  onExportPortraitJPG: (id: string) => void;
  onExportGLB: (id: string) => void;
  onOpenLineup: () => void;
}

export function GalleryGrid({
  characters,
  customizations,
  thumbnails,
  selectedId,
  savedCounts,
  exportingId,
  regeneratingId,
  portraitSize,
  onChangePortraitSize,
  onView,
  onEdit,
  onRegeneratePortrait,
  onExportPortraitPNG,
  onExportPortraitJPG,
  onExportGLB,
  onOpenLineup,
}: GalleryGridProps) {
  const [filter, setFilter] = useState<'all' | 'protagonisti' | 'principale' | 'preludio'>('all');
  const [portraitMode, setPortraitMode] = useState<'fantasy2d' | 'render3d'>('fantasy2d');

  const filtered = characters.filter((c) => {
    if (filter === 'all') return true;
    return c.category === filter;
  });

  return (
    <section className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#11151c] px-3 pb-20 pt-16 sm:px-6 sm:pb-28 sm:pt-20 studio-scroll">
      <div className="mx-auto max-w-7xl">
        {/* Header Row */}
        <div className="mb-4 sm:mb-6 flex flex-col gap-3 sm:gap-4 border-b border-white/10 pb-4 sm:pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-[#d4a259]">
              Ritratti 2D fantasy (JPEG) e da 3D (PNG α) · 3 protagonisti · 7 gioco principale · 3 Preludio
            </p>
            <h1
              className="mt-1 text-xl sm:text-3xl font-semibold text-[#f2efe9]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Galleria Personaggi di Terrarkana
            </h1>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Filter Tabs */}
            <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-[#191f2a] p-1 studio-scroll sm:flex-wrap">
              {(
                [
                  { id: 'all', label: 'Tutti (13)' },
                  { id: 'protagonisti', label: 'Protagonisti (3)' },
                  { id: 'principale', label: 'Gioco principale (7)' },
                  { id: 'preludio', label: 'Preludio (3)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-[#2a3344] text-[#f2efe9]'
                      : 'text-[#9aa3b2] hover:text-[#f2efe9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Portrait Style Toggle */}
            <div
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#191f2a] p-1"
              title="Scegli tra ritratti 2D fantasy illustrati (JPEG) o rendering dal modello 3D (PNG α)"
            >
              <button
                type="button"
                onClick={() => setPortraitMode('fantasy2d')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  portraitMode === 'fantasy2d'
                    ? 'bg-[#d4a259]/20 text-[#f0cf91]'
                    : 'text-[#9aa3b2] hover:text-[#f2efe9]'
                }`}
              >
                2D Fantasy (JPG)
              </button>
              <button
                type="button"
                onClick={() => setPortraitMode('render3d')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  portraitMode === 'render3d'
                    ? 'bg-[#2a3344] text-[#f2efe9]'
                    : 'text-[#9aa3b2] hover:text-[#f2efe9]'
                }`}
              >
                Da 3D (PNG α)
              </button>
            </div>

            {/* Portrait PNG Resolution Selector */}
            <div
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#191f2a] p-1"
              title="Risoluzione di esportazione dei ritratti PNG trasparenti"
            >
              {([512, 1024] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangePortraitSize(sz)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium tabular-nums cursor-pointer whitespace-nowrap ${
                    portraitSize === sz
                      ? 'bg-[#d4a259]/20 text-[#f0cf91]'
                      : 'text-[#9aa3b2] hover:text-[#f2efe9]'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {sz}px
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenLineup}
              className="inline-flex items-center gap-2 rounded-lg border border-white/14 bg-[#191f2a] px-3.5 py-2 text-xs font-medium text-[#f2efe9] transition-colors hover:border-[#d4a259]/70 cursor-pointer whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-[#d4a259]" />
              <span>Schieramento 3D</span>
            </button>
          </div>
        </div>

        {/* 13 Character Cards Grid */}
        <div className="grid grid-cols-1 gap-3.5 sm:gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {filtered.map((char) => {
            const portrait3D = thumbnails[char.id];
            const fantasyJPG = FANTASY_PORTRAITS_JPG[char.id];
            const showFantasy = portraitMode === 'fantasy2d' && Boolean(fantasyJPG);
            const activeSrc = showFantasy ? fantasyJPG : portrait3D;
            const isSelected = char.id === selectedId;
            const savedCount = savedCounts[char.id] ?? 0;
            const isRegenerating = regeneratingId === char.id;
            const customName = customizations?.[char.id]?.customName?.trim();
            const charCust = customizations?.[char.id];
            const isViandante = char.id === 'viandante_grigio';
            const hooded = charCust ? isHoodWorn(charCust) : true;
            const displayName =
              customName || (isViandante && !hooded ? 'Aurel' : char.name);

            return (
              <article
                key={char.id}
                className={`flex flex-col overflow-hidden rounded-xl border transition-colors ${
                  isSelected
                    ? 'border-[#d4a259] bg-[#1a202c]'
                    : 'border-white/10 bg-[#171c26] hover:border-white/24'
                }`}
              >
                {/* 2D Illustrated Fantasy Portrait (JPEG) OR 3D-derived Transparent Portrait (PNG α) */}
                <button
                  type="button"
                  onClick={() => onView(char.id)}
                  className="relative aspect-[3/4] w-full overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#2a3345_0%,#181e29_65%,#12161f_100%)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a259]"
                  title={`Apri ${displayName} nel visualizzatore 3D`}
                >
                  {activeSrc ? (
                    <img
                      src={activeSrc}
                      alt={
                        showFantasy
                          ? `Ritratto illustrato 2D fantasy di ${displayName}, ${char.role}`
                          : `Ritratto 2D generato dal modello 3D di ${displayName}, ${char.role}`
                      }
                      referrerPolicy="no-referrer"
                      className={`h-full w-full ${
                        showFantasy ? 'object-cover object-top' : 'object-contain'
                      } transition-opacity ${isRegenerating && !showFantasy ? 'opacity-40' : 'opacity-100'}`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-[#8f98a8]">
                      Rendering ritratto 3D…
                    </div>
                  )}
                  <span
                    className={`pointer-events-none absolute right-2 top-2 rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                      showFantasy
                        ? 'bg-[#d4a259]/90 text-[#11151c]'
                        : 'bg-[#0f131b]/75 text-[#aeb7c6]'
                    }`}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {showFantasy ? '2D JPG' : 'PNG α'}
                  </span>
                </button>

                {/* Metadata & Description */}
                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#9aa3b2]">
                    <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                      {String(char.index).padStart(2, '0')} ·{' '}
                      {char.category === 'protagonisti'
                        ? 'Protagonista'
                        : char.category === 'preludio'
                          ? 'Preludio'
                          : 'Principale'}{' '}
                      · h {char.defaultProportions.height.toFixed(2)}
                    </span>
                    {savedCount > 0 && <span>{savedCount} salv.</span>}
                  </div>

                  <h2
                    className="mt-1 text-base font-semibold text-[#f2efe9]"
                    style={{ fontFamily: 'var(--font-display)' }}
                    title={customName ? `Nome originale: ${char.name}` : undefined}
                  >
                    {displayName}
                  </h2>
                  <p className="text-xs font-medium text-[#d4a259]">
                    {isViandante
                      ? hooded
                        ? 'Viandante Grigio · cappuccio attivo (Aurel)'
                        : 'Aurel · senza cappuccio (Viandante Grigio)'
                      : char.role}
                  </p>

                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[#a8b0be] line-clamp-2">
                    {char.description}
                  </p>

                  {/* Technical Specs (Fase 10) */}
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[#9aa3b2] tabular-nums">
                    <span className="text-[#8fd99c]">● CQ OK</span>
                    <span>·</span>
                    <span>{(customizations?.[char.id]?.qualityLevel ?? 'high').toUpperCase()}</span>
                    <span>·</span>
                    <span>6 clip</span>
                    {(char.satchel || char.backpack || char.scrollTube || char.prop !== 'none') && (
                      <>
                        <span>·</span>
                        <span className="truncate max-w-[110px]">
                          {char.satchel
                            ? 'Sacca'
                            : char.backpack
                              ? 'Zaino'
                              : char.scrollTube
                                ? 'Pergamena'
                                : char.prop === 'orb_staff'
                                  ? 'Bastone'
                                  : char.prop === 'oar'
                                    ? 'Remo'
                                    : char.prop === 'net_basket'
                                      ? 'Cesto reti'
                                      : char.prop === 'open_ledger'
                                        ? 'Registro'
                                        : char.prop === 'unlit_lantern' || char.prop === 'hand_lantern'
                                          ? 'Lanterna'
                                          : char.prop === 'light_orb'
                                            ? 'Sfera luce'
                                            : char.prop === 'gear_wrench'
                                              ? 'Attrezzo'
                                              : 'Accessorio'}
                        </span>
                      </>
                    )}
                  </div>

                  {/* 5 Required Card Actions */}
                  <div className="mt-3 space-y-1.5 border-t border-white/8 pt-3">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onView(char.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-md bg-[#d4a259] px-2 py-1.5 text-[11px] font-semibold text-[#11151c] transition-colors hover:bg-[#e0b26d] cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Modello 3D</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(char.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-white/12 bg-[#202735] px-2 py-1.5 text-[11px] font-medium text-[#e7e2d8] transition-colors hover:border-white/28 cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Modifica</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isRegenerating}
                      onClick={() => onRegeneratePortrait(char.id)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#1c222e] px-2 py-1.5 text-[11px] font-medium text-[#d4dae4] transition-colors hover:border-[#d4a259]/55 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`h-3 w-3 ${isRegenerating ? 'animate-spin' : ''}`} />
                      <span>{isRegenerating ? 'Rendering…' : 'Rigenera ritratto'}</span>
                    </button>

                    {fantasyJPG && (
                      <button
                        type="button"
                        onClick={() => onExportPortraitJPG(char.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#d4a259]/50 bg-[#d4a259]/12 px-2 py-1.5 text-[11px] font-medium text-[#f0cf91] transition-colors hover:bg-[#d4a259]/22 cursor-pointer whitespace-nowrap"
                        title={`Scarica ritratto illustrato 2D fantasy JPEG di ${displayName}`}
                      >
                        <ImageIcon className="h-3 w-3" />
                        <span>Scarica JPEG 2D Fantasy</span>
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onExportPortraitPNG(char.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-white/12 bg-[#1c222e] px-2 py-1.5 text-[11px] font-medium text-[#c7cdd8] transition-colors hover:border-white/28 cursor-pointer whitespace-nowrap"
                        title={`Esporta ritratto trasparente ${portraitSize}×${portraitSize} PNG`}
                      >
                        <ImageIcon className="h-3 w-3" />
                        <span>PNG {portraitSize}</span>
                      </button>
                      <button
                        type="button"
                        disabled={exportingId === char.id}
                        onClick={() => onExportGLB(char.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-white/12 bg-[#1c222e] px-2 py-1.5 text-[11px] font-medium text-[#c7cdd8] transition-colors hover:border-white/28 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="h-3 w-3" />
                        <span>{exportingId === char.id ? '...' : 'GLB'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
