import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAuth } from './AuthContext';

interface SettingsModalProps {
  onClose: () => void;
}

export function SettingsModal({ onClose }: SettingsModalProps) {
  const { profile, saveProfilePreferences } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [targetYear, setTargetYear] = useState<'2027' | '2028' | '2029'>(profile?.targetYear || '2027');
  const [targetScore, setTargetScore] = useState(profile?.targetScore ?? 660);
  const [dailyGoalHours, setDailyGoalHours] = useState(profile?.dailyGoalHours ?? 6);
  const [examDate, setExamDate] = useState(profile?.examDate || '2027-05-02');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfilePreferences({
        displayName,
        targetYear,
        targetScore,
        dailyGoalHours,
        examDate,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-label="परीक्षा लक्ष्य"
        onSubmit={(e) => void handleSave(e)}
        className="bg-white border border-[#E2E8EE] rounded-lg max-w-md w-full p-6 space-y-4 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-[#0F172A]">परीक्षा लक्ष्य</h2>
          <button
            type="button"
            aria-label="सेटिंग्स बंद करें"
            onClick={onClose}
            className="p-2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div>
          <label htmlFor="pref-name" className="block text-xs font-medium text-[#334155] mb-1">
            आपका नाम (डाउट फ़ोरम में दिखेगा)
          </label>
          <input
            id="pref-name"
            required
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md outline-none focus:border-[#0F766E]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pref-year" className="block text-xs font-medium text-[#334155] mb-1">
              लक्ष्य वर्ष
            </label>
            <select
              id="pref-year"
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value as '2027' | '2028' | '2029')}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md bg-white outline-none focus:border-[#0F766E]"
            >
              <option value="2027">NEET 2027</option>
              <option value="2028">NEET 2028</option>
              <option value="2029">NEET 2029</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-score" className="block text-xs font-medium text-[#334155] mb-1">
              लक्ष्य स्कोर (/720)
            </label>
            <input
              id="pref-score"
              type="number"
              min={360}
              max={720}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md outline-none focus:border-[#0F766E] font-mono-tabular"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pref-hours" className="block text-xs font-medium text-[#334155] mb-1">
              दैनिक अध्ययन (घंटे)
            </label>
            <input
              id="pref-hours"
              type="number"
              min={1}
              max={16}
              value={dailyGoalHours}
              onChange={(e) => setDailyGoalHours(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md outline-none focus:border-[#0F766E] font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="pref-date" className="block text-xs font-medium text-[#334155] mb-1">
              परीक्षा तिथि
            </label>
            <input
              id="pref-date"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EE] rounded-md outline-none focus:border-[#0F766E] font-mono-tabular"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-[#475569] hover:text-[#0F172A] cursor-pointer"
          >
            रद्द करें
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md cursor-pointer"
          >
            {saving ? 'सेव हो रहा है...' : 'लक्ष्य सेव करें'}
          </button>
        </div>
      </form>
    </div>
  );
}
