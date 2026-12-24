import { Download, Maximize2, Minimize2, Monitor } from 'lucide-react';
import type { AppSection } from '../types/character';

interface TopBarProps {
  activeSection: AppSection;
  exporting: boolean;
  aspect16x9: boolean;
  isFullscreen: boolean;
  onNavigate: (section: AppSection) => void;
  onToggleAspect16x9: () => void;
  onToggleFullscreen: () => void;
  onQuickExportGLB: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'gallery', label: 'Galleria' },
  { id: 'generate', label: 'Genera' },
  { id: 'customize', label: 'Personalizza' },
  { id: 'animate', label: 'Animazioni' },
  { id: 'export', label: 'Esporta' },
];

export function TopBar({
  activeSection,
  exporting,
  aspect16x9,
  isFullscreen,
  onNavigate,
  onToggleAspect16x9,
  onToggleFullscreen,
  onQuickExportGLB,
}: TopBarProps) {
  const linkClass = (active: boolean) =>
    `relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a259] rounded ${
      active
        ? 'text-[#f2efe9] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[1.5px] after:bg-[#d4a259]'
        : 'text-[#a6aebc] hover:text-[#f2efe9]'
    }`;

  return (
    <header className="absolute top-0 left-0 right-0 z-20 flex h-12 sm:h-14 min-w-0 items-center justify-between gap-1.5 sm:gap-4 border-b border-white/10 bg-[#11151c] px-2.5 sm:px-5 overflow-hidden">
      <button
        type="button"
        onClick={() => onNavigate('gallery')}
        className="text-xs sm:text-lg font-semibold tracking-wide text-[#f2efe9] whitespace-nowrap shrink-0 cursor-pointer"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <span className="sm:hidden">Terrarkana</span>
        <span className="hidden sm:inline">Terrarkana Studio</span>
      </button>

      <nav className="hidden lg:flex min-w-0 items-center gap-4 xl:gap-6 overflow-x-auto">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={linkClass(activeSection === item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleAspect16x9}
          title="Adatta interfaccia al formato 16:9"
          className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            aspect16x9
              ? 'border-[#d4a259]/70 bg-[#d4a259]/15 text-[#f0cf91]'
              : 'border-white/12 bg-[#171c25] text-[#c7cdd8] hover:border-white/25'
          }`}
        >
          <Monitor className="h-3.5 w-3.5" />
          <span>16:9</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
          aria-label={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#171c25] px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[#c7cdd8] transition-colors hover:border-white/25 hover:text-[#f2efe9] cursor-pointer whitespace-nowrap shrink-0"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">{isFullscreen ? 'Riduci' : 'Schermo intero'}</span>
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={onQuickExportGLB}
          className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg bg-[#d4a259] px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-[#11151c] transition-colors hover:bg-[#e0b26d] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="sm:hidden">{exporting ? '…' : 'GLB'}</span>
          <span className="hidden sm:inline">{exporting ? 'Esporto…' : 'Esporta GLB'}</span>
        </button>
      </div>
    </header>
  );
}
