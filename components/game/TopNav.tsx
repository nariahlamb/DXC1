
import React, { useState } from 'react';
import { Clock, MapPin, Grid, CloudRain, Layers, Sun, Calendar, Maximize2, Minimize2, Swords } from 'lucide-react';
import { GeoPoint } from '../../types';
import { getCombatModeMeta } from '../../utils/combatUi';

interface TopNavProps {
  time: string;
  location: string;
  locationHierarchy?: { macro?: string; mid?: string; small?: string };
  floor: number;
  weather: string;
  coords: GeoPoint;
  isHellMode?: boolean;
  onOpenInventory?: () => void;
  onOpenMap?: () => void;
  onOpenTasks?: () => void;
  onOpenPhone?: () => void;
  hasPhone?: boolean;
  unreadMessages?: number;
  activeTasks?: number;
  enableCombatUI?: boolean;
  onToggleCombatUI?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ time, location, locationHierarchy, floor, weather, coords, isHellMode, enableCombatUI = true, onToggleCombatUI }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
      if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch((e) => {
              console.log(`Error attempting to enable fullscreen: ${e.message}`);
          });
          setIsFullscreen(true);
      } else {
          if (document.exitFullscreen) {
              document.exitFullscreen();
              setIsFullscreen(false);
          }
      }
  };

  // Parse time string "第X日 HH:MM"
  let dayStr = "第 1 日";
  let timeStr = "00:00";
  let fullDateStr = "1000-01-01"; // Fallback
  
  // Regex to extract Day number and Time
  const match = time.match(/第(\d+)日\s+(\d{2}:\d{2})/);
  if (match) {
      dayStr = `第 ${match[1]} 日`;
      timeStr = match[2];
      
      // Fake Date Calculation: Start 1000-01-01 + (Day-1)
      const start = new Date("1000-01-01");
      start.setDate(start.getDate() + (parseInt(match[1]) - 1));
      fullDateStr = start.toISOString().split('T')[0];
  } else {
      // Handle legacy format if any
      if(time.includes(' ')) {
        const p = time.split(' ');
        dayStr = p[0];
        timeStr = p[1];
      }
  }

  const coordsString = `X:${Math.round(coords.x)} Y:${Math.round(coords.y)}`;
  const locationPath = [locationHierarchy?.macro, locationHierarchy?.mid, locationHierarchy?.small].filter(Boolean).join(' > ');
  const mainLocation = locationHierarchy?.small || locationHierarchy?.mid || locationHierarchy?.macro || location;

  // Theme Constants
  const accentBorder = isHellMode ? 'border-red-600/60' : 'border-bronze-400/60';
  const accentText = isHellMode ? 'text-red-200' : 'text-hestia-blue-100';
  const accentTextSoft = isHellMode ? 'text-red-300' : 'text-dungeon-200';
  const accentIcon = isHellMode ? 'text-red-400' : 'text-bronze-300';
  const accentChip = isHellMode ? 'bg-red-900/40' : 'bg-iron-900/70';
  const accentDivider = isHellMode ? 'text-red-400' : 'text-bronze-400';
  const quickHover = isHellMode ? 'hover:border-red-400/70 hover:text-red-100' : 'hover:border-bronze-300/70 hover:text-hestia-blue-100';
  const combatMeta = getCombatModeMeta(enableCombatUI);
  const combatGlowClass = enableCombatUI
      ? 'text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.45)]'
      : 'text-white/60';
  const combatHoverClass = enableCombatUI
      ? 'hover:text-red-200 hover:shadow-[0_0_16px_rgba(239,68,68,0.7)]'
      : 'hover:text-white/80';

  return (
    <div className="w-full h-20 lg:h-24 relative z-50 shrink-0 px-4 lg:px-8 py-3">
        <div className="location-header relative w-full h-full flex items-center gap-6 px-4 lg:px-8 text-dungeon-100 pointer-events-auto rounded-lg glass-elite metal-border-gold">
            {/* Left: Date/Time - Enhanced with glow */}
            <div className="flex items-center gap-4 min-w-[160px]">
                <div className="flex flex-col">
                    <div className="text-[9px] uppercase tracking-[0.2em] text-bronze-trim-300 font-bold mb-0.5">当前日期</div>
                    <div className={`text-xl font-display font-bold ${accentText} leading-none value-glow`} style={{ color: '#fbbf24' }}>{dayStr}</div>
                </div>
                <div className="h-8 w-px bg-gradient-to-b from-transparent via-bronze-400/50 to-transparent mx-2" />
                <div className="flex flex-col justify-center">
                    <div className={`text-sm font-display tracking-widest ${accentTextSoft} flex items-center gap-2`}>
                        <div className="time-icon">
                            <Clock size={14} className={accentIcon} />
                        </div>
                        {timeStr}
                    </div>
                    <div className="text-[9px] font-mono tracking-widest text-bronze-400/60 hidden lg:block mt-0.5">
                        {fullDateStr}
                    </div>
                </div>
            </div>

            {/* Center: Location - Enhanced with title breathe animation */}
            <div className="flex-1 min-w-0 flex flex-col items-center justify-center group cursor-default">
                 <div className="flex items-center gap-3 min-w-0 transition-all duration-300 hover:scale-105">
                     <MapPin size={18} className={`${accentIcon} group-hover:text-guild-gold transition-colors`} />
                     <span
                        className="location-title truncate max-w-[40vw]"
                        title={mainLocation}
                     >
                        {mainLocation}
                     </span>
                 </div>
                 <div className="flex items-center gap-4 text-[10px] font-mono text-bronze-300/70 mt-2 opacity-80 group-hover:opacity-100 transition-opacity">
                    <span className="flex items-center gap-1.5 rune-text"><Grid size={12}/> {coordsString}</span>
                    <span className="text-guild-gold/30">◆</span>
                    <span className="flex items-center gap-1.5 text-hestia-blue-300 rune-text"><Layers size={12}/> {floor > 0 ? `地下 ${floor} 层` : '地表'}</span>
                 </div>
            </div>

            {/* Right: Weather & Controls - Enhanced with stone button style */}
            <div className="flex items-center gap-4 min-w-[200px] justify-end">
                <button
                    type="button"
                    onClick={onToggleCombatUI}
                    disabled={!onToggleCombatUI}
                    className={`group stone-button px-3 py-2 rounded-md transition-all flex items-center justify-center ${combatGlowClass} ${!onToggleCombatUI ? 'opacity-60 cursor-default' : combatHoverClass}`}
                    title={combatMeta.actionLabel}
                >
                    <Swords size={18} className="transition-transform group-hover:scale-110 group-hover:rotate-12" />
                </button>

                <div className="flex items-center gap-2 px-4 py-2 rounded-lg glass-button-gold hover-float transition-all">
                    {weather.includes('雨') ? <CloudRain size={16} className="text-hestia-blue-400" /> : <Sun size={16} className="text-guild-gold" />}
                    <span className="text-xs font-display font-bold tracking-wide text-parchment-100">{weather}</span>
                </div>

                <button
                    onClick={toggleFullscreen}
                    className={`stone-button p-2.5 rounded-md transition-all ${accentTextSoft} hover:text-guild-gold`}
                    title="切换全屏"
                >
                    {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
            </div>
        </div>
    </div>
  );
};
