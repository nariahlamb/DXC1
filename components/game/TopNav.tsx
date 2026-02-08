import React, { useState } from 'react';
import { Clock, MapPin, Grid, CloudRain, Layers, Sun, Maximize2, Minimize2, Swords, RefreshCw, CloudFog, CloudLightning, Snowflake, Moon, Cloud } from 'lucide-react';
import { GeoPoint } from '../../types';
import { getCombatModeMeta } from '../../utils/combatUi';
import { BaseButton } from '../ui/base/BaseButton';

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
  onOpenDashboard?: () => void;
  onOpenTasks?: () => void;
  onOpenPhone?: () => void;
  hasPhone?: boolean;
  unreadMessages?: number;
  activeTasks?: number;
  enableCombatUI?: boolean;
  onToggleCombatUI?: () => void;
  onManualMapUpdate?: () => void;
  isMapUpdating?: boolean;
}

const getWeatherIcon = (weather: string) => {
    if (weather.includes('雨')) return <CloudRain size={16} className="text-accent-blue" />;
    if (weather.includes('雪')) return <Snowflake size={16} className="text-white" />;
    if (weather.includes('雷')) return <CloudLightning size={16} className="text-purple-400" />;
    if (weather.includes('雾')) return <CloudFog size={16} className="text-content-muted" />;
    if (weather.includes('云') || weather.includes('阴')) return <Cloud size={16} className="text-content-secondary" />;
    if (weather.includes('夜')) return <Moon size={16} className="text-accent-gold" />;
    return <Sun size={16} className="text-accent-gold" />;
};

export const TopNav: React.FC<TopNavProps> = ({
    time, location, locationHierarchy, floor, weather, coords,
    enableCombatUI = true, onToggleCombatUI, onManualMapUpdate, isMapUpdating, onOpenMap, onOpenDashboard
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
      if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(console.error);
          setIsFullscreen(true);
      } else {
          if (document.exitFullscreen) {
              document.exitFullscreen();
              setIsFullscreen(false);
          }
      }
  };

  // Parse time string
  let dayStr = "第 1 日";
  let timeStr = "00:00";
  
  const match = time.match(/第(\d+)日\s+(\d{2}:\d{2})/);
  if (match) {
      dayStr = `第 ${match[1]} 日`;
      timeStr = match[2];
  } else if(time.includes(' ')) {
        const p = time.split(' ');
        dayStr = p[0];
        timeStr = p[1];
  }

  const coordsString = `X:${Math.round(coords.x)} Y:${Math.round(coords.y)}`;
  const hasSpecificHierarchy = !!(locationHierarchy?.small || locationHierarchy?.mid);
  const mainLocation = hasSpecificHierarchy
    ? (locationHierarchy?.small || locationHierarchy?.mid || locationHierarchy?.macro || location)
    : (location || locationHierarchy?.macro || '未知地点');
  const subLocation = locationHierarchy?.small ? locationHierarchy?.mid : (locationHierarchy?.mid ? locationHierarchy?.macro : '');

  const combatMeta = getCombatModeMeta(enableCombatUI);

  return (
    <div className="w-full relative z-[60] shrink-0">
        <div className="
            relative w-full h-24
            bg-surface-glass backdrop-blur-xl
            border-b border-white/5
            flex items-center justify-between px-5 md:px-6
            pt-5
            shadow-[0_8px_32px_rgba(0,0,0,0.3)]
        ">
            {/* Left: Time & Environment */}
            <div className="flex items-center gap-6 min-w-[200px]">
                {/* Time Group */}
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-surface-base border border-white/5 flex items-center justify-center text-accent-gold shadow-lg shadow-black/20">
                        <Clock size={18} />
                    </div>
                    <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-content-muted mb-0.5">时间</div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-lg font-display font-bold text-content-primary tracking-wide tabular-nums">{timeStr}</span>
                            <span className="text-xs text-content-secondary font-medium">{dayStr}</span>
                        </div>
                    </div>
                </div>

                {/* Weather Chip */}
                <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-surface-base/50 border border-white/5 rounded-full">
                    {getWeatherIcon(weather)}
                    <span className="text-xs font-medium text-content-secondary">{weather}</span>
                </div>
            </div>

            {/* Center: Location (Floating Island Style) */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 mt-4 flex flex-col items-center group cursor-default max-w-[40%]">
                 {/* Main Location Name with Glow */}
                 <div className="flex items-center gap-2">
                     <MapPin size={16} className="text-accent-blue opacity-80 group-hover:opacity-100 transition-opacity shrink-0" />
                     <h1 
                        title={`Raw: ${location} | Hierarchy: ${locationHierarchy?.small || 'N'}/${locationHierarchy?.mid || 'N'}/${locationHierarchy?.macro || 'N'}`}
                        className="text-xl lg:text-2xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-content-primary via-white to-content-secondary tracking-widest drop-shadow-sm group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] transition-all truncate leading-tight pb-1"
                     >
                        {mainLocation}
                     </h1>
                 </div>
                 
                 {/* Sub Location / Metadata */}
                 <div className="flex items-center gap-3 text-[10px] font-mono text-content-muted tracking-wider mt-0.5">
                    {subLocation && (
                        <>
                            <span className="text-content-secondary truncate max-w-[100px]">{subLocation}</span>
                            <span className="opacity-30">|</span>
                        </>
                    )}
                    <div className="flex items-center gap-1 shrink-0">
                        <Layers size={10} />
                        <span>{floor > 0 ? `地下${floor}层` : '地表'}</span>
                    </div>
                    {/* Hidden coords but kept in DOM slightly for debug if needed? No, user wants it hidden. */}
                    {/* <div className="hidden flex items-center gap-1">
                        <Grid size={10} />
                        <span>{coordsString}</span>
                    </div> */}
                 </div>
            </div>

            {/* Right: System Actions */}
            <div className="flex items-center gap-3 min-w-[200px] justify-end">
                <BaseButton
                    variant="ghost"
                    size="sm"
                    onClick={onOpenDashboard}
                    disabled={!onOpenDashboard}
                    title="打开日常仪表盘"
                    className="rounded-full h-9 px-3"
                >
                    <Grid size={14} />
                    <span className="text-[11px] font-bold tracking-wide">仪表盘</span>
                </BaseButton>

                <BaseButton
                    variant="gold"
                    size="sm"
                    onClick={onOpenMap}
                    disabled={!onOpenMap}
                    title="打开地图面板"
                    className="rounded-full h-9 px-3"
                >
                    <MapPin size={14} />
                    <span className="text-[11px] font-bold tracking-wide">地图</span>
                </BaseButton>

                <BaseButton
                    variant="ghost"
                    size="icon"
                    onClick={onManualMapUpdate}
                    disabled={!onManualMapUpdate || isMapUpdating}
                    title={isMapUpdating ? "地图更新中..." : "手动更新地图"}
                    className="rounded-full w-9 h-9"
                >
                    <RefreshCw size={16} className={isMapUpdating ? "animate-spin" : ""} />
                </BaseButton>

                <BaseButton
                    variant={enableCombatUI ? "danger" : "ghost"}
                    size="icon"
                    onClick={onToggleCombatUI}
                    title={combatMeta.actionLabel}
                    className="rounded-full w-9 h-9"
                >
                    <Swords size={16} className={enableCombatUI ? "animate-pulse" : ""} />
                </BaseButton>

                <div className="w-px h-6 bg-white/5 mx-1" />

                <BaseButton
                    variant="ghost"
                    size="icon"
                    onClick={toggleFullscreen}
                    title="全屏切换"
                    className="rounded-full w-9 h-9"
                >
                    {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </BaseButton>
            </div>
        </div>
    </div>
  );
};
