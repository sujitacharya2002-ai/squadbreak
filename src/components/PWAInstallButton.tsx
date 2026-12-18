import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        title="Install SquadBreak App"
        className="sb-hub-nav-btn inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border border-blue-400/55 bg-blue-500/20 text-xs font-bold text-blue-100 hover:bg-blue-500/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-blue-300 shrink-0" />
        <span className="sb-hub-nav-label">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install SquadBreak on iPhone or iPad"
          className="sb-hub-nav-btn inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border border-blue-400/55 bg-blue-500/20 text-xs font-bold text-blue-100 hover:bg-blue-500/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-blue-300 shrink-0" />
          <span className="sb-hub-nav-label">Install iOS</span>
        </button>

        {showIOSGuide && (
          <div className="sb-modal-backdrop z-[90] bg-black/75 backdrop-blur-sm">
            <div className="sb-modal-panel max-w-sm rounded-2xl border border-blue-400/45 bg-[#051438] p-4 sm:p-5 text-slate-100 shadow-2xl space-y-3 overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-blue-300" />
                  <h3 className="font-display text-base font-extrabold text-white">
                    Install SquadBreak on iPhone
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="w-8 h-8 rounded-lg border border-white/15 bg-black/35 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-xs text-blue-100/90 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-amber-300">1.</span>
                  <span>
                    Tap the <Share className="inline w-3.5 h-3.5 text-sky-300 mx-0.5" /> <strong>Share</strong> button in Safari’s bottom toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-amber-300">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-amber-300">3.</span>
                  <span>
                    Tap <strong>Add</strong> to launch SquadBreak fullscreen from your home screen.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-10 rounded-xl bg-blue-600 text-white font-display text-xs font-extrabold hover:bg-blue-500 cursor-pointer shrink-0 shadow-md"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
