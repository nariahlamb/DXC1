
import React from 'react';
import { Briefcase, Users, ClipboardList, Settings, Navigation, Smartphone, LayoutGrid, FileText, User, Archive, ScrollText, Library, ChevronRight } from 'lucide-react';

interface RightPanelProps {
    viewMode?: 'ADVENTURE' | 'INVENTORY' | 'CHARACTER' | 'WORLD';
    onOpenSettings: () => void;
    onOpenInventory: () => void;
    onOpenEquipment: () => void;
    onOpenSocial: () => void;
    onOpenTasks: () => void;
    onOpenSkills: () => void;
    onOpenMap: () => void;
    onOpenCharacter?: () => void;
    onOpenPhone?: (tab?: 'COMM' | 'CHAT' | 'CONTACTS' | 'MOMENTS' | 'FORUM') => void;
    onOpenWorld?: () => void;
    onOpenFamilia: () => void;
    onOpenStory: () => void;
    onOpenContract: () => void;
    onOpenLoot: () => void;
    onOpenLootVault: () => void;
    onOpenSaveManager: () => void;
    onOpenMemory: () => void;
    onOpenNotes: () => void;
    onOpenLibrary: () => void;
    onOpenPresent?: () => void;
    onOpenParty?: () => void;
    isHellMode?: boolean;
    hasPhone?: boolean;
    phoneProcessing?: boolean;
    phoneProcessingScope?: 'chat' | 'moment' | 'forum' | 'sync' | null;
    summary?: {
        activeTasks: number;
        unreadMessages: number;
        unreadNews?: number;
        partySize: number;
        presentCount: number;
        inventoryWeight?: number;
        maxCarry?: number;
        lootCount?: number;
    };
}

export const RightPanel: React.FC<RightPanelProps> = ({
    viewMode = 'ADVENTURE',
    onOpenSettings,
    onOpenInventory,
    onOpenSocial,
    onOpenTasks,
    onOpenSkills,
    onOpenMap,
    onOpenCharacter,
    onOpenPhone,
    onOpenContract,
    onOpenLoot,
    onOpenSaveManager,
    onOpenMemory,
    onOpenNotes,
    onOpenLibrary,
    onOpenWorld,
    isHellMode,
    hasPhone,
    phoneProcessing,
    summary
}) => {
  const accentColor = isHellMode ? 'text-red-400' : 'text-amber-400';
  const activeBorder = isHellMode ? 'border-red-500' : 'border-amber-400';
  const activeBg = isHellMode ? 'from-red-900/40' : 'from-amber-900/40';

  const [isExpanded, setIsExpanded] = React.useState(true); // Default to Expanded (Text visible)

  const NavItem = ({ label, icon, active, onClick, badge, disabled, processing, dataTab }: any) => (
      <button
          onClick={disabled ? undefined : onClick}
          disabled={disabled}
          data-initial-tab={dataTab}
          title={!isExpanded ? label : undefined}
          className={`w-full flex items-center ${isExpanded ? 'gap-3 px-5' : 'justify-center px-2'} py-3 transition-all group relative overflow-hidden mx-0 mb-1 rounded-sm
              ${active
                  ? `${activeBorder} text-slate-100 bg-slate-800 border-l-2 custom-clip-r`
                  : 'border-transparent text-slate-600 hover:text-cyan-300 hover:bg-slate-900/50'
              }
              ${disabled ? 'opacity-30 cursor-not-allowed grayscale' : ''}
          `}
          style={active && isExpanded ? { clipPath: 'polygon(0 0, 100% 0, 100% 85%, 95% 100%, 0 100%)' } : {}}
      >
          {active && (
               <div className={`absolute left-0 top-0 bottom-0 w-1 bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.6)]`} />
          )}
          
          <div className="relative flex items-center justify-center shrink-0 w-8 h-8">
               <span className="opacity-80 group-hover:opacity-100 transition-opacity z-10 relative">{icon}</span>
               {badge > 0 && (
                   <span className="absolute -top-1 -right-1 z-20 flex h-3 w-3 items-center justify-center rounded-full bg-red-600 ring-2 ring-[#0a0c10]">
                       <span className="text-[8px] font-bold text-white">{badge > 9 ? '!' : badge}</span>
                       <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                   </span>
               )}
          </div>
          {isExpanded && <span className={`ml-3 text-xs tracking-widest font-display font-semibold transition-colors uppercase ${active ? 'text-slate-100' : 'text-slate-600 group-hover:text-cyan-200'}`}>{label}</span>}
          
          {active && <div className="absolute inset-0 bg-gradient-to-r from-cyan-900/20 to-transparent z-0" />}
      </button>
  );

  const SubNavItem = ({ label, icon, onClick }: any) => (
      <button
        onClick={onClick}
        title={!isExpanded ? label : undefined}
        className={`w-full text-left ${isExpanded ? 'px-6' : 'justify-center px-2'} py-2 text-[10px] text-slate-600 hover:text-cyan-200 transition-all tracking-widest font-display font-bold flex items-center gap-3 hover:bg-hestia-blue-500/10 rounded-r-lg mx-1`}
      >
          <span className="opacity-60 group-hover:opacity-100 transition-opacity z-10 relative">{icon}</span> {isExpanded && label}
      </button>
  );

  return (
    <div className={`h-full relative z-20 m-0 border-l border-white/5 flex flex-col overflow-hidden transition-all duration-300 ease-in-out bg-[#0a0c10] ${isExpanded ? 'w-full lg:w-64' : 'w-16 lg:w-20'}`}
         style={{
         }}
    >

        {/* Header Summary Widget */}
        <div className={`bg-[#0e1217] relative overflow-hidden transition-all ${isExpanded ? 'p-5' : 'p-2 py-4'}`}>
            <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
                backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px)',
                backgroundSize: '20px 20px'
            }} />
            <div className={`flex items-center mb-4 relative z-10 px-1 ${isExpanded ? 'justify-between' : 'justify-center'}`}>
                {isExpanded && <span className="text-[11px] text-slate-400 font-mono font-bold tracking-widest">SYSTEM.MENU</span>}
                <button 
                    onClick={() => setIsExpanded(!isExpanded)}
                    className={`text-slate-500 hover:text-cyan-400 transition-colors p-1 rounded-sm hover:bg-white/5 ${isExpanded ? 'ml-auto' : ''}`}
                >
                    {isExpanded ? <ChevronRight size={14}/> : <LayoutGrid size={16}/>}
                </button>
            </div>

            {isExpanded ? (
                <div className="grid grid-cols-2 gap-3 relative z-10">
                    <div className="bg-slate-800/20 p-3 relative group overflow-hidden border-l-2 border-slate-600 hover:border-emerald-500 transition-colors">
                        <div className="absolute inset-0 bg-emerald-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="text-[9px] text-slate-500 mb-1 font-mono uppercase tracking-wider flex justify-between">
                            PARTY <span>队友</span>
                        </div>
                        <div className="text-slate-200 font-mono text-xl font-bold">{summary?.partySize || 1}<span className="text-slate-500 text-sm ml-1">/4</span></div>
                    </div>
                    <div className="bg-slate-800/20 p-3 relative group overflow-hidden border-l-2 border-slate-600 hover:border-amber-500 transition-colors">
                        <div className="absolute inset-0 bg-amber-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                         <div className="text-[9px] text-slate-500 mb-1 font-mono uppercase tracking-wider flex justify-between">
                            TASK <span>任务</span>
                        </div>
                        <div className={`${accentColor} font-mono text-xl font-bold`}>{summary?.activeTasks || 0}</div>
                    </div>
                </div>
            ) : (
                // Compact Status
                <div className="flex flex-col gap-2 items-center">
                    <div className="text-[9px] font-mono text-zinc-400 flex items-center gap-1" title="队友">
                         <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span> {summary?.partySize || 1}
                    </div>
                    <div className="text-[9px] font-mono text-zinc-400 flex items-center gap-1" title="任务">
                         <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> {summary?.activeTasks || 0}
                    </div>
                </div>
            )}

            {isExpanded && (
                <div className="mt-3 bg-slate-800/20 p-3 border-l-2 border-slate-600 relative z-10 group hover:border-blue-500 transition-colors">
                     <div className="flex justify-between items-end mb-2">
                        <span className="text-[9px] text-slate-500 font-mono uppercase tracking-wider">LOAD <span className="ml-1">负重</span></span>
                        <span className="text-[10px] text-slate-300 font-mono"><span className="text-slate-100 font-bold">{summary?.inventoryWeight}</span> / {summary?.maxCarry} <span className="text-slate-600">kg</span></span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-900 relative overflow-hidden">
                        {/* Background Grid Pattern for Bar */}
                        <div className="absolute inset-0 w-full h-full opacity-20" style={{backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 2px, #000 2px, #000 4px)'}} />
                        
                        <div
                            className={`h-full transition-all duration-500 relative ${summary && (summary.inventoryWeight || 0) > (summary.maxCarry || 1) ? 'bg-red-500' : 'bg-blue-500'}`}
                            style={{ width: `${Math.min(100, ((summary?.inventoryWeight||0)/(summary?.maxCarry||1))*100)}%` }}
                        >
                             <div className="absolute inset-0 w-full h-full bg-white/20 animate-pulse" />
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto custom-scrollbar py-2">
            <div className="space-y-0.5">
                {isExpanded && (
                    <div className="px-4 py-2 text-[10px] font-display font-bold text-bronze-500/60 tracking-[0.2em] mt-2 uppercase flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-bronze-500/40"></span>
                        主菜单
                        <span className="flex-1 h-px bg-bronze-500/10 ml-2"></span>
                    </div>
                )}
                
                <NavItem 
                    label="冒险" 
                    icon={<LayoutGrid size={18}/>} 
                    active={viewMode === 'ADVENTURE'} 
                    onClick={() => onOpenWorld && onOpenWorld()} 
                    badge={summary?.unreadNews}
                />
                <NavItem 
                    label="状态" 
                    icon={<User size={18}/>} 
                    active={viewMode === 'CHARACTER'} 
                    onClick={onOpenCharacter} 
                />
                <NavItem 
                    label="背包" 
                    icon={<Briefcase size={18}/>} 
                    active={viewMode === 'INVENTORY'} 
                    onClick={onOpenInventory} 
                />
                <NavItem 
                    label="地图" 
                    icon={<Navigation size={18}/>} 
                    active={viewMode === 'WORLD'} 
                    onClick={onOpenMap} 
                />
                
                <div className="my-3 mx-4 h-px bg-gradient-to-r from-transparent via-estia-blue-500/30 to-transparent self-stretch" />
                {/* Visual Separator for Collapsed Mode too */}
                {!isExpanded && <div className="my-2 mx-auto w-4 h-px bg-slate-800" />}

                {isExpanded && (
                    <div className="px-4 py-2 text-[10px] font-display font-bold text-bronze-500/60 tracking-[0.2em] uppercase flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-bronze-500/40"></span>
                        社交与任务
                        <span className="flex-1 h-px bg-bronze-500/10 ml-2"></span>
                    </div>
                )}

                <NavItem 
                    label="智能终端" 
                    icon={<Smartphone size={18}/>} 
                    active={false} 
                    onClick={() => onOpenPhone && onOpenPhone('COMM')}
                    badge={summary?.unreadMessages}
                    disabled={!hasPhone}
                    processing={phoneProcessing}
                    dataTab="COMM"
                />

                <NavItem 
                    label="委托任务" 
                    icon={<ClipboardList size={18}/>} 
                    active={false} 
                    onClick={onOpenTasks}
                    badge={summary?.activeTasks}
                />

                <div className="my-3 mx-4 h-px bg-gradient-to-r from-transparent via-estia-blue-500/30 to-transparent self-stretch" />
                {!isExpanded && <div className="my-2 mx-auto w-4 h-px bg-slate-800" />}
                {isExpanded && (
                    <div className="px-4 py-2 text-[10px] font-display font-bold text-bronze-500/60 tracking-[0.2em] uppercase flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-bronze-500/40"></span>
                        档案库
                        <span className="flex-1 h-px bg-bronze-500/10 ml-2"></span>
                    </div>
                )}

                <SubNavItem label="战利品" icon={<Archive size={14}/>} onClick={onOpenLoot} />
                <SubNavItem label="契约书" icon={<FileText size={14}/>} onClick={onOpenContract} />
                <SubNavItem label="记忆日志" icon={<ScrollText size={14}/>} onClick={onOpenMemory} />
                <SubNavItem label="笔记" icon={<FileText size={14}/>} onClick={onOpenNotes} />
                <SubNavItem label="API设置" icon={<Library size={14}/>} onClick={onOpenLibrary} />
            </div>
        </div>

        {/* System Footer */}
        {/* System Footer */}
        <div className="p-4 bg-gradient-to-t from-black/40 to-transparent">
            <button
                onClick={onOpenSettings}
                className={`w-full py-3 stone-button text-slate-400 hover:text-cyan-300 font-display font-bold tracking-widest text-xs flex items-center justify-center gap-2 transition-all rounded-sm bg-white/5 hover:bg-white/10 ${isExpanded ? '' : 'px-0'}`}
                title={!isExpanded ? "系统设置" : undefined}
            >
                <Settings size={14} className="animate-spin-slow text-bronze-400 group-hover:text-guild-gold" /> {isExpanded && "系统设置"}
            </button>
            <div className="flex gap-2 mt-3">
                <button onClick={onOpenSaveManager} className={`flex-1 py-2 text-slate-500 hover:text-cyan-200 text-[10px] font-display transition-all rounded-sm bg-black/30 hover:bg-black/50 uppercase tracking-wider flex items-center justify-center`} title={!isExpanded ? "存档/读取" : undefined}>
                    {isExpanded ? "存档 / 读取" : <ScrollText size={14} />}
                </button>
            </div>
        </div>
    </div>
  );
};
