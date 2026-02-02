import React, { useState } from 'react';
import { Clock, MapPin, Grid, CloudRain, Layers, Sun, Calendar, Maximize2, Minimize2, Swords } from 'lucide-react';
import { GeoPoint } from '../../types';
import { getCombatModeMeta } from '../../utils/combatUi';

interface MobileTopNavProps {
    time: string;
    location: string;
    locationHierarchy?: { macro?: string; mid?: string; small?: string };
    weather: string;
    floor: number;
    coords?: GeoPoint;
    isHellMode?: boolean;
    enableCombatUI?: boolean;
    onToggleCombatUI?: () => void;
}

export const MobileTopNav: React.FC<MobileTopNavProps> = ({ time, location, locationHierarchy, weather, floor, coords, isHellMode, enableCombatUI = true, onToggleCombatUI }) => {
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
    let dayStr = "DAY 1";
    let timeStr = "00:00";
    let fullDateStr = "1000-01-01";
    
    const match = time.match(/第(\d+)日\s+(\d{2}:\d{2})/);
    if (match) {
        dayStr = `DAY ${match[1]}`;
        timeStr = match[2];
        const start = new Date("1000-01-01");
        start.setDate(start.getDate() + (parseInt(match[1]) - 1));
        fullDateStr = start.toISOString().split('T')[0];
    } else {
        if(time.includes(' ')) {
            const p = time.split(' ');
            dayStr = p[0];
            timeStr = p[1];
        }
    }

    const coordsString = coords ? `X:${Math.round(coords.x)} Y:${Math.round(coords.y)}` : "X:0 Y:0";
    const locationPath = [locationHierarchy?.macro, locationHierarchy?.mid, locationHierarchy?.small].filter(Boolean).join(' > ');
    const mainLocation = locationHierarchy?.small || locationHierarchy?.mid || locationHierarchy?.macro || location;

    // Theme Constants
    const borderColor = isHellMode ? 'border-red-600/60' : 'border-bronze-400/60';
    const textColor = isHellMode ? 'text-red-300' : 'text-hestia-blue-200';
    const iconColor = isHellMode ? 'text-red-400' : 'text-bronze-300';
    const accentBg = isHellMode ? 'bg-red-600/60' : 'bg-hestia-blue-500/50';
    const combatMeta = getCombatModeMeta(enableCombatUI);
    const combatGlowClass = enableCombatUI
        ? 'text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.45)]'
        : 'text-white/60';
    const combatHoverClass = enableCombatUI
        ? 'hover:text-red-200 hover:shadow-[0_0_16px_rgba(239,68,68,0.7)]'
        : 'hover:text-white/80';

    return (
        <div className="h-14 panel-metal bg-noise shadow-[0_4px_12px_rgba(0,0,0,0.3)] flex items-center justify-between px-3 shrink-0 z-50 overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-guild-gold to-transparent animate-glow-gold opacity-60" />

            <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                     <span className={`text-xs font-display font-bold ${textColor}`}>{dayStr}</span>
                     <span className="text-[10px] font-mono text-dungeon-400">{fullDateStr}</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <Clock size={10} className="text-guild-gold" />
                    <span className="text-sm font-display tracking-widest text-hestia-blue-100 leading-none text-glow-white">{timeStr}</span>
                </div>
            </div>

            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                <div className="flex items-center gap-1">
                    <MapPin size={10} className="text-guild-gold" />
                    <span className="text-sm font-display font-bold uppercase tracking-wide text-hestia-blue-100 truncate max-w-[120px] text-glow-white">
                        {mainLocation}
                    </span>
                </div>
                <div className="flex items-center gap-2 text-[9px] font-mono text-dungeon-400">
                    <span>{coordsString}</span>
                    <span className="text-bronze-400">|</span>
                    <span className="text-dungeon-300">{floor > 0 ? `B${floor}F` : 'SURFACE'}</span>
                </div>
                {locationPath && (
                    <div className="text-[8px] font-mono text-dungeon-500 max-w-[160px] truncate">
                        {locationPath}
                    </div>
                )}
            </div>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={onToggleCombatUI}
                    disabled={!onToggleCombatUI}
                    className={`bg-transparent transition-all flex items-center justify-center ${combatGlowClass} ${!onToggleCombatUI ? 'opacity-60' : combatHoverClass}`}
                    title={combatMeta.actionLabel}
                >
                    <Swords size={14} />
                </button>
                <div className="flex items-center justify-center w-8 h-8 rounded panel-metal glow-gold-subtle">
                    {weather.includes('雨') ? <CloudRain size={16} className="text-verdigris-300" /> : <Sun size={16} className="text-guild-gold" />}
                </div>
                <button
                    onClick={toggleFullscreen}
                    className="p-1.5 text-dungeon-300 hover:text-guild-gold transition-colors btn-press"
                >
                    {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
            </div>
        </div>
    );
};
