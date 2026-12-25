import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';

const SHARE_APP_URL = 'https://ais-pre-tqsnvvhltzxftbtomn5js4-49199749498.asia-southeast1.run.app';
const QR_JPG_PATH = '/neetprep-with-ranu-link.jpg';

interface ShareQrModalProps {
  onClose: () => void;
}

export function ShareQrModal({ onClose }: ShareQrModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_APP_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-qr-title"
    >
      <div className="w-full max-w-md rounded-lg bg-white border border-[#E2E8EE] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8EE] flex items-center justify-between gap-4">
          <h2 id="share-qr-title" className="font-display text-lg font-semibold text-[#0F172A]">
            ऐप लिंक QR (JPG)
          </h2>
          <button
            type="button"
            aria-label="बंद करें"
            onClick={onClose}
            className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4 bg-[#F6F8F9]">
          <img
            src={QR_JPG_PATH}
            alt="NEETPREP WITH RANU ऐप लिंक QR कोड"
            className="w-full max-w-[300px] rounded-md border border-[#E2E8EE] bg-white shadow-sm"
          />

          <div className="w-full flex items-center gap-2 bg-white border border-[#E2E8EE] rounded-md px-3 py-2">
            <span className="text-xs font-mono text-[#475569] truncate flex-1">{SHARE_APP_URL}</span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'कॉपी हुआ' : 'कॉपी'}</span>
            </button>
          </div>

          <a
            href={QR_JPG_PATH}
            download="neetprep-with-ranu-link.jpg"
            className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium px-4 py-2.5 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>JPG डाउनलोड करें</span>
          </a>
        </div>
      </div>
    </div>
  );
}
