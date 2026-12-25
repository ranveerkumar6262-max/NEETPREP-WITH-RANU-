import { useState, useRef, useEffect } from 'react';
import { LogOut, Menu, Settings2, X } from 'lucide-react';
import { BRAND_LOGO } from '../data/curriculum';
import type { NavTab } from '../types';
import { useAuth } from './AuthContext';
import { MediaImage } from './MediaImage';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'overview', label: 'मुख्य पृष्ठ' },
  { id: 'study', label: 'अध्ययन' },
  { id: 'tests', label: 'मॉक टेस्ट' },
  { id: 'planner', label: 'प्लानर' },
  { id: 'doubts', label: 'डाउट फ़ोरम' },
];

export function Header({ activeTab, onSelectTab, onOpenSettings }: HeaderProps) {
  const { user, profile, signInWithGoogle, signOutUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const displayLabel = profile?.displayName?.split(' ')[0] || user?.displayName?.split(' ')[0] || 'खाता';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E8EE]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => {
            onSelectTab('overview');
            setMenuOpen(false);
          }}
          className="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight text-[#0F172A] hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MediaImage
            src={BRAND_LOGO}
            alt="NEETPREP WITH RANU लोगो"
            className="h-9 w-9 rounded-full object-cover border border-[#E2E8EE] bg-white shrink-0"
          />
          <span>NEETPREP WITH RANU</span>
        </button>

        <nav aria-label="मुख्य नेविगेशन" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
                {isActive && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0F766E]" />}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex">
            <PWAInstallButton compact />
          </div>
          {user ? (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8EE] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {displayLabel}
              </button>
              {accountOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E2E8EE] rounded-lg shadow-lg py-1.5 z-50">
                  <div className="px-4 py-2.5 border-b border-[#E2E8EE]">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {profile?.displayName || user.displayName}
                    </p>
                    <p className="text-xs text-[#64748B] truncate mt-0.5">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#334155] hover:bg-[#F6F8F9] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings2 className="h-4 w-4 text-[#64748B]" />
                    परीक्षा लक्ष्य
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      void signOutUser();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#B91C1C] hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    साइन आउट
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              साइन इन
            </button>
          )}

          <button
            type="button"
            aria-label={menuOpen ? 'मेनू बंद करें' : 'मेनू खोलें'}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#334155] hover:text-[#0F172A] cursor-pointer"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label="मोबाइल नेविगेशन" className="md:hidden border-t border-[#E2E8EE] bg-white px-5 py-3 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMenuOpen(false);
                }}
                className={`text-left px-3 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#F0FDFA] text-[#0F766E]'
                    : 'text-[#475569] hover:bg-[#F6F8F9] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#E2E8EE] mt-1 sm:hidden">
            <PWAInstallButton />
          </div>
        </nav>
      )}
    </header>
  );
}
