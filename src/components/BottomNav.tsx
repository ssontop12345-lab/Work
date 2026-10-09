import React from 'react';
import { Home, Search, Users, Briefcase } from 'lucide-react';

interface BottomNavProps {
  currentTab: string;
  onNavigate: (tab: 'home' | 'jobs' | 'seekers' | 'publish') => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onNavigate }) => {
  const navItems = [
    {
      id: 'home' as const,
      label: 'الرئيسية',
      icon: Home
    },
    {
      id: 'jobs' as const,
      label: 'أبحث عن عمل',
      icon: Search
    },
    {
      id: 'seekers' as const,
      label: 'لدي وظيفة',
      icon: Users
    },
    {
      id: 'publish' as const,
      label: 'انشر',
      icon: Briefcase
    }
  ];

  return (
    <nav 
      aria-label="شريط التنقل الرئيسي للموبايل"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200/90 md:hidden shadow-[0_-2px_10px_rgba(0,0,0,0.04)] pb-[max(env(safe-area-inset-bottom),4px)]"
    >
      <div className="grid grid-cols-4 h-16 max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = 
            item.id === 'home' 
              ? currentTab === 'home' 
              : item.id === 'jobs' 
                ? currentTab === 'jobs' || currentTab === 'job-details'
                : item.id === 'seekers' 
                  ? currentTab === 'seekers' || currentTab === 'seeker-details'
                  : currentTab === 'publish';

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-1 transition-colors relative cursor-pointer ${
                isActive 
                  ? 'text-[#137A50]' 
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Icon 
                className={`w-5 h-5 transition-transform ${
                  isActive ? 'scale-105 stroke-[2.4]' : 'stroke-[1.8]'
                }`} 
              />
              <span className={`text-[11px] leading-none ${
                isActive ? 'font-bold' : 'font-medium'
              }`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
