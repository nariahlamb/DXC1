import React, { useState } from 'react';
import { Clock, MapPin, Grid, CloudRain, Layers, Sun, Calendar, Maximize2, Minimize2, Swords, RefreshCw } from 'lucide-react';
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
    onOpenMap?: () => void;
    onManualMapUpdate?: () => void;
    isMapUpdating?: boolean;
}

export const MobileTopNav: React.FC<MobileTopNavProps> = ({ time, location, locationHierarchy, weather, floor, coords, isHellMode, enableCombatUI = true, onToggleCombatUI, onOpenMap, onManualMapUpdate, isMapUpdating }) => {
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

    // Compact Time parsing
    // Format: "D1 07:20"
    let timeDisplay = "D1 00:00";
    const match = time.match(/第(\d+)日\s+(\d{2}:\d{2})/);
    if (match) {
        timeDisplay = `D${match[1]} ${match[2]}`;
    } else {
        // Fallback for non-standard time strings
        if(time.includes(' ')) {
             const parts = time.split(' ');
             // Try to keep it short
             timeDisplay = `${parts[0].replace('第','D').replace('日','')} ${parts[1]}`;
        } else {
            timeDisplay = time;
        }
    }

    const mainLocation = locationHierarchy?.small || locationHierarchy?.mid || locationHierarchy?.macro || location;

    // Theme Constants
    const textColor = isHellMode ? 'text-red-300' : 'text-hestia-blue-200';
    const combatGlowClass = enableCombatUI
        ? 'text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.45)]'
        : 'text-white/60';
    const combatHoverClass = enableCombatUI
        ? 'hover:text-red-200 hover:shadow-[0_0_16px_rgba(239,68,68,0.7)]'
        : 'hover:text-white/80';

    return (
        <div className="h-[calc(3rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] panel-metal bg-noise shadow-[0_2px_8px_rgba(0,0,0,0.3)] flex items-center justify-between px-safe-4 shrink-0 z-50 overflow-hidden relative border-b border-white/5">
            {/* Top gold line */}
            <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-guild-gold to-transparent opacity-40" />

            {/* Left: Time & Info */}
            <div className="flex flex-col justify-center min-w-[60px]">
                <div className="flex items-center gap-1.5">
                     <Clock size={12} className="text-guild-gold shrink-0" />
                     <span className="text-xs font-display font-bold tracking-wider text-hestia-blue-100">{timeDisplay}</span>
                </div>
            </div>

            {/* Center: Location (Flexible) */}
            <div className="flex-1 flex justify-center px-4 overflow-hidden">
                <div className="flex items-center gap-1.5 max-w-full">
                    <MapPin size={12} className="text-guild-gold shrink-0 opacity-80" />
                    <span className="text-sm font-display font-bold text-slate-200 truncate leading-none pt-0.5">
                        {mainLocation}
                    </span>
                    {floor > 0 && (
                        <span className="text-[10px] font-mono text-dungeon-400 shrink-0 ml-1 pt-0.5 border-l border-white/10 pl-2">
                           B{floor}F
                        </span>
                    )}
                </div>
            </div>

            {/* Right: Controls */}
            <div className="flex items-center gap-3 min-w-[60px] justify-end">
                <button
                    type="button"
                    onClick={onOpenMap}
                    disabled={!onOpenMap}
                    title="打开地图"
                    className={`bg-transparent transition-all flex items-center justify-center h-8 w-8 ${!onOpenMap ? 'opacity-30' : 'text-guild-gold hover:text-white'}`}
                >
                    <MapPin size={14} />
                </button>

                <button
                    type="button"
                    onClick={onManualMapUpdate}
                    disabled={!onManualMapUpdate || isMapUpdating}
                    title={isMapUpdating ? "地图更新中..." : "手动更新地图"}
                    className={`bg-transparent transition-all flex items-center justify-center h-8 w-8 text-dungeon-400 ${!onManualMapUpdate || isMapUpdating ? 'opacity-30' : 'hover:text-white'}`}
                >
                    <RefreshCw size={14} className={isMapUpdating ? "animate-spin" : ""} />
                </button>

                {/* Combat Toggle */}
                <button
                    type="button"
                    onClick={onToggleCombatUI}
                    disabled={!onToggleCombatUI}
                    className={`bg-transparent transition-all flex items-center justify-center h-8 w-8 ${combatGlowClass} ${!onToggleCombatUI ? 'opacity-30' : combatHoverClass}`}
                >
                    <Swords size={14} />
                </button>

                {/* Weather Icon Only */}
                <div className="text-guild-gold opacity-80" title={weather}>
                     {weather.includes('雨') ? <CloudRain size={14} className="text-verdigris-300" /> : <Sun size={14} />}
                </div>

                {/* Fullscreen */}
                <button
                    onClick={toggleFullscreen}
                    className="h-8 w-8 flex items-center justify-center text-dungeon-400 hover:text-white transition-colors"
                >
                    {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
            </div>
        </div>
    );
};
