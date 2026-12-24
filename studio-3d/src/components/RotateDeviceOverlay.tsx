import { useEffect, useState } from 'react';
import { Monitor, Smartphone, X } from 'lucide-react';

interface RotateDeviceOverlayProps {
  active: boolean;
  onDisableAspect16x9: () => void;
}

function isMobilePortrait(): boolean {
  if (typeof window === 'undefined') return false;
  const portrait = window.innerHeight > window.innerWidth;
  const narrowOrTouch =
    window.innerWidth <= 900 ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
  return portrait && narrowOrTouch;
}

export function RotateDeviceOverlay({
  active,
  onDisableAspect16x9,
}: RotateDeviceOverlayProps) {
  const [portraitMobile, setPortraitMobile] = useState<boolean>(() => isMobilePortrait());
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const update = () => {
      const next = isMobilePortrait();
      setPortraitMobile(next);
      if (!next) {
        setDismissed(false);
      }
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  useEffect(() => {
    if (active) {
      setDismissed(false);
    }
  }, [active]);

  if (!active || !portraitMobile || dismissed) {
    return null;
  }

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm rounded-2xl border border-[#d4a259]/30 bg-[#141922]/95 px-4 py-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur-md"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d4a259]/35 bg-[#d4a259]/10 text-[#d4a259]">
          <Smartphone className="h-5 w-5 animate-rotate-phone-hint" strokeWidth={1.75} />
        </div>

        <div className="min-w-0 flex-1 text-left">
          <p
            className="text-sm font-semibold tracking-wide text-[#f2efe9]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Ruota il dispositivo
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#b8bfcc]">
            App già in 16:9. Ruota lo smartphone in orizzontale per sfruttare tutto lo schermo.
          </p>
          <button
            type="button"
            onClick={onDisableAspect16x9}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1b2230] px-2.5 py-1 text-[11px] font-medium text-[#d8d3c8] transition-colors hover:border-[#d4a259]/60 hover:text-[#f2efe9] cursor-pointer"
          >
            <Monitor className="h-3 w-3 text-[#d4a259]" />
            <span>Usa schermo verticale</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Chiudi avviso"
          className="rounded-md p-1 text-[#8f98a8] transition-colors hover:bg-white/8 hover:text-[#f2efe9] cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
