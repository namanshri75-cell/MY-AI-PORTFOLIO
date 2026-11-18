import React, { useState } from "react";
import { Download, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Install Portfolio App for Offline Access"
        className="px-2.5 py-1.5 rounded-none bg-[#09090c] hover:bg-amber-400 text-amber-300 hover:text-black border border-amber-500/35 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden lg:inline text-[10px] font-mono font-bold tracking-wider">
          INSTALL
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install on iPhone or iPad"
          className="px-2.5 py-1.5 rounded-none bg-[#09090c] hover:bg-amber-400 text-amber-300 hover:text-black border border-amber-500/35 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden lg:inline text-[10px] font-mono font-bold tracking-wider">
            INSTALL
          </span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-none bg-[#08080c] border border-amber-400/60 p-6 shadow-2xl relative">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="absolute top-3 right-3 p-1.5 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h3 className="font-display text-lg font-bold text-white mb-2">
                Install on iPhone / iPad
              </h3>
              <p className="text-xs text-neutral-300 leading-relaxed font-sans mb-4">
                1. Tap the <strong className="text-amber-300">Share</strong> button in the Safari toolbar.
                <br />
                2. Scroll down and tap{" "}
                <strong className="text-amber-300">Add to Home Screen</strong> for instant offline access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-none bg-amber-400 text-black font-mono text-xs font-bold hover:bg-amber-300 cursor-pointer"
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
