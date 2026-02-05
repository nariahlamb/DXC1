import React from 'react';
import { Radio } from 'lucide-react';
import { normalizeNewsItems } from '../../utils/normalizers';
import type { NewsItem } from '../../types';

interface BottomBannerProps {
  isHellMode?: boolean;
  announcements?: NewsItem[] | string[];
}

export const BottomBanner: React.FC<BottomBannerProps> = ({ isHellMode, announcements }) => {
  const normalized = normalizeNewsItems(announcements);
  const baseAnnouncements = normalized
    .map((item) => item.标题)
    .filter((item) => typeof item === 'string' && item.trim().length > 0);
    
  const displayItems = baseAnnouncements.length > 0
    ? baseAnnouncements
    : ['暂无最新公告'];
    
  // Duplicate for smooth loop
  const loopItems = displayItems.length > 0 ? [...displayItems, ...displayItems, ...displayItems] : ['System Normal'];

  return (
    <div className="w-full h-8 relative z-40 shrink-0">
        <div className="absolute inset-0 bg-surface-glass backdrop-blur-md border-t border-white/5 flex items-center overflow-hidden">
            
            {/* Left Label */}
            <div className="hidden md:flex items-center gap-2 px-4 h-full bg-surface-base/50 border-r border-white/5 text-[10px] font-bold uppercase tracking-widest text-accent-gold z-10">
                <Radio size={12} className="animate-pulse" />
                <span>System Broadcast</span>
            </div>

            {/* Scrolling Ticker */}
            <div className="flex-1 relative h-full overflow-hidden mask-fade-sides">
                <div className="absolute top-0 h-full flex items-center whitespace-nowrap animate-marquee gap-8 pl-4">
                    {loopItems.map((item, idx) => (
                        <div key={`${item}-${idx}`} className="flex items-center gap-2 text-xs font-mono text-content-secondary">
                            <span className="w-1.5 h-1.5 bg-content-muted rounded-full opacity-50" />
                            <span>{item}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Decorative Right Edge */}
            <div className="w-12 h-full bg-gradient-to-l from-surface-base to-transparent pointer-events-none z-10" />
        </div>
        
        <style>{`
          @keyframes marquee {
            0% { transform: translateX(0); }
            100% { transform: translateX(-33.33%); }
          }
          .animate-marquee {
            animation: marquee 40s linear infinite;
          }
          .mask-fade-sides {
            mask-image: linear-gradient(to right, transparent, black 20px, black calc(100% - 20px), transparent);
            -webkit-mask-image: linear-gradient(to right, transparent, black 20px, black calc(100% - 20px), transparent);
          }
        `}</style>
    </div>
  );
};