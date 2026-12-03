import { Compass, Crown, Home, MessageCircle, Mic, User } from 'lucide-react';
import { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  unreadCount: number;
  onSelectTab: (tab: AppTab) => void;
  onCreateRoom?: () => void;
}

export function BottomNav({
  activeTab,
  unreadCount,
  onSelectTab,
}: BottomNavProps) {
  const tabs: Array<{
    id: AppTab;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'party', label: 'Party', icon: Mic },
    { id: 'messages', label: 'Chat', icon: MessageCircle, badge: unreadCount },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="relative z-40 shrink-0 border-t border-amber-400/20 bg-[#09090C]/96 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_34px_rgba(0,0,0,0.75)] backdrop-blur-2xl"
    >
      <div className="mx-auto grid h-16 max-w-3xl grid-cols-5 items-center px-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isParty = tab.id === 'party';

          if (isParty) {
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab('party')}
                aria-label="Party Rooms"
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5CF74]"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-2xl shadow-md transition-all ${
                    isActive
                      ? 'aurevo-gold-btn ring-2 ring-amber-200/70'
                      : 'border border-amber-400/45 bg-gradient-to-br from-[#231B0E] to-[#120F0A] text-[#F5CF74]'
                  }`}
                >
                  {isActive ? <Crown className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </span>
                <span
                  className={`text-[10px] font-bold whitespace-nowrap ${
                    isActive ? 'text-[#F5CF74]' : 'text-amber-100/70'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5CF74] ${
                isActive ? 'text-[#F5CF74]' : 'text-[#8C8798] hover:text-amber-100'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="aurevo-gold-btn absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-extrabold tabular-nums">
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-semibold whitespace-nowrap">{tab.label}</span>
              {isActive && (
                <span className="mt-0.5 h-0.5 w-4 rounded-full bg-[#F5CF74]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
