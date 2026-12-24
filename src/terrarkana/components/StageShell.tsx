import React, { useCallback, useEffect, useState } from 'react';
import { Maximize2, Minimize2, RotateCw } from 'lucide-react';

interface StageShellProps {
  children: React.ReactNode;
  showFullscreenButton?: boolean;
}

export const LOGICAL_WIDTH = 1920;
export const LOGICAL_HEIGHT = 1080;

export const StageShell: React.FC<StageShellProps> = ({
  children,
  showFullscreenButton = true,
}) => {
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : LOGICAL_WIDTH,
    h: typeof window !== 'undefined' ? window.innerHeight : LOGICAL_HEIGHT,
  }));
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [portraitDismissed, setPortraitDismissed] = useState<boolean>(false);

  useEffect(() => {
    const updateSize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen();
          setIsFullscreen(true);
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
  }, []);

  const scale = Math.max(
    0.1,
    Math.min(viewport.w / LOGICAL_WIDTH, viewport.h / LOGICAL_HEIGHT)
  );

  const isPortraitSmartphone = viewport.w < 768 && viewport.h > viewport.w;
  const showPortraitWarning = isPortraitSmartphone && !portraitDismissed;

  return (
    <div className="terrarkana-viewport" data-testid="terrarkana-viewport">
      <div
        className="terrarkana-stage shadow-2xl"
        data-testid="terrarkana-stage"
        style={{ transform: `scale(${scale})` }}
      >
        {children}

        {showFullscreenButton && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
            data-testid="toggle-fullscreen-btn"
            className="absolute top-[1.8%] right-[1.4%] z-[70] min-h-[6.5cqh] px-[1.3cqw] py-[0.9cqh] rounded-[1.1cqh] bg-slate-900/95 hover:bg-slate-800 border border-slate-600/85 text-slate-100 text-[2.1cqh] font-semibold flex items-center gap-[0.6cqw] whitespace-nowrap cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-[2.2cqh] h-[2.2cqh] text-amber-300 shrink-0" aria-hidden="true" />
                <span>Esci da schermo intero</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-[2.2cqh] h-[2.2cqh] text-amber-300 shrink-0" aria-hidden="true" />
                <span>Schermo intero</span>
              </>
            )}
          </button>
        )}
      </div>

      {showPortraitWarning && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rotate-device-title"
          data-testid="rotate-device-overlay"
          className="fixed inset-0 z-[100] bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center gap-6"
        >
          <div className="w-[18vmin] h-[18vmin] rounded-full border-2 border-amber-400/60 bg-amber-500/15 flex items-center justify-center">
            <RotateCw className="w-[9vmin] h-[9vmin] text-amber-300" aria-hidden="true" />
          </div>

          <div className="space-y-3 max-w-[85vw]">
            <h2
              id="rotate-device-title"
              className="font-display text-[6vw] font-bold text-slate-50 leading-tight"
            >
              Ruota il dispositivo per giocare
            </h2>
            <p className="text-[4vw] text-slate-300 leading-relaxed">
              Terrarkana è progettato in formato orizzontale 16:9 per offrire la migliore visibilità di scene 3D, dialoghi e tastierino.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPortraitDismissed(true)}
            className="min-h-[12vw] px-[6vw] py-[3vw] rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[4.2vw] cursor-pointer"
          >
            Continua comunque
          </button>
        </div>
      )}
    </div>
  );
};
