import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 font-medium text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#99F6E4] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3 py-2 text-sm'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>ऐप इंस्टॉल करें</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 font-medium text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#99F6E4] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 py-1.5 text-xs' : 'px-3 py-2 text-sm'
          }`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>ऐप जोड़ें</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4">
            <div className="w-full max-w-sm rounded-lg bg-white border border-[#E2E8EE] p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  iPhone / iPad पर ऐप इंस्टॉल करें
                </h3>
                <button
                  type="button"
                  aria-label="बंद करें"
                  onClick={() => setShowIOSGuide(false)}
                  className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#334155] list-decimal list-inside">
                <li>
                  Safari में नीचे दिए गए{' '}
                  <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                    <Share className="h-3.5 w-3.5" /> Share
                  </span>{' '}
                  बटन पर टैप करें।
                </li>
                <li>
                  नीचे स्क्रॉल करके <strong className="text-[#0F172A]">Add to Home Screen</strong> चुनें।
                </li>
                <li>
                  ऊपर दाईं ओर <strong className="text-[#0F172A]">Add</strong> पर टैप करें।
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-md bg-[#0F766E] hover:bg-[#115E59] py-2 text-sm font-medium text-white transition-colors cursor-pointer"
              >
                समझ गया
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
