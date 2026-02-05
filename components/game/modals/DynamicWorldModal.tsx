import React, { useMemo, useState } from 'react';
import { Globe, Crown, Mic2, AlertTriangle, Scroll, Clock, Radar, ListChecks, Swords, Flag, Settings, Activity, RefreshCw } from 'lucide-react';
import { NewsItem, RumorItem, WorldState, SystemSettings } from '../../../types';
import { normalizeWorldState } from '../../../utils/normalizers';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

interface DynamicWorldModalProps {
  isOpen: boolean;
  onClose: () => void;
  worldState?: WorldState;
  npcStates?: any[];
  gameTime?: string;
  onSilentWorldUpdate?: () => void;
  systemSettings?: SystemSettings;
  onUpdateSettings?: (settings: any) => void;
}

type WorldTab = 'GUILD' | 'DENATUS' | 'RUMORS' | 'TRACKING' | 'FACTIONS' | 'WAR_GAME';

const parseGameTime = (input?: string) => {
    if (!input) return null;
    const dayMatch = input.match(/第(\d+)日/);
    const timeMatch = input.match(/(\d{1,2}):(\d{2})/);
    if (!dayMatch || !timeMatch) return null;
    const day = parseInt(dayMatch[1], 10);
    const hour = parseInt(timeMatch[1], 10);
    const minute = parseInt(timeMatch[2], 10);
    if ([day, hour, minute].some(n => Number.isNaN(n))) return null;
    return day * 24 * 60 + hour * 60 + minute;
};

export const DynamicWorldModal: React.FC<DynamicWorldModalProps> = ({ 
    isOpen, 
    onClose,
    worldState,
    gameTime,
    onSilentWorldUpdate,
    systemSettings,
    onUpdateSettings
}) => {
  const [activeTab, setActiveTab] = useState<WorldTab>('GUILD');
  const [showSettings, setShowSettings] = useState(false);

  const safeWorldState = worldState || {
      异常指数: 0,
      头条新闻: [],
      街头传闻: [],
      诸神神会: {
          下次神会开启时间: "未知",
          神会主题: "待定",
          讨论内容: [],
          最终结果: "待议"
      },
      NPC后台跟踪: [],
      派阀格局: { S级: [], A级: [], B级至I级: [], 备注: "未设定" },
      战争游戏: { 状态: "未开始", 参战眷族: [], 形式: "", 赌注: "", 举办时间: "", 结束时间: "", 结果: "", 备注: "" },
      下次更新: "未知"
  };

  const normalizedWorld = normalizeWorldState(safeWorldState, gameTime) || safeWorldState;
  const rumorIndex = useMemo<Map<string, RumorItem>>(() => {
      const list: RumorItem[] = Array.isArray(normalizedWorld.街头传闻) ? normalizedWorld.街头传闻 : [];
      return new Map<string, RumorItem>(list.map(item => [String(item.id), item]));
  }, [normalizedWorld.街头传闻]);

  const nowValue = parseGameTime(gameTime);
  const nextValue = parseGameTime(normalizedWorld.下次更新);
  const isUpdateDue = nowValue !== null && nextValue !== null ? nowValue >= nextValue : false;

  const TAB_CONFIG: { id: WorldTab; label: string; icon: React.ReactNode }[] = [
      { id: 'GUILD', label: '公会公告', icon: <Scroll size={18}/> },
      { id: 'DENATUS', label: '诸神神会', icon: <Crown size={18}/> },
      { id: 'RUMORS', label: '街头传闻', icon: <Mic2 size={18}/> },
      { id: 'FACTIONS', label: '派阀格局', icon: <Flag size={18}/> },
      { id: 'WAR_GAME', label: '战争游戏', icon: <Swords size={18}/> },
      { id: 'TRACKING', label: '后台跟踪', icon: <Radar size={18}/> },
  ];

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="世界情报监测"
        icon={<Globe size={20} />}
        size="xl"
        theme="monitor"
        className="flex flex-col h-full overflow-hidden bg-surface-base border-none"
        headerActions={
            <div className="flex items-center gap-2">
                <div className="hidden md:flex flex-col items-end mr-4 leading-tight">
                    <div className="flex items-center gap-2 text-[10px] text-content-muted font-mono">
                         <span className={clsx("w-1.5 h-1.5 rounded-full animate-pulse", isUpdateDue ? "bg-accent-green shadow-[0_0_5px_lime]" : "bg-accent-blue")}/>
                         NEXT UPDATE: {normalizedWorld.下次更新 || "CALCULATING..."}
                    </div>
                </div>
                 {/* Update Trigger */}
                {isUpdateDue && onSilentWorldUpdate && (
                     <button
                        onClick={onSilentWorldUpdate}
                        className="p-1.5 rounded-full bg-accent-blue/10 text-accent-blue hover:bg-accent-blue hover:text-white transition-colors"
                        title="立即更新情报"
                     >
                        <RefreshCw size={16} />
                     </button>
                )}
                <button
                    onClick={() => setShowSettings(!showSettings)}
                    className={clsx(
                        "p-1.5 rounded-full transition-colors",
                        showSettings ? "bg-white/10 text-content-primary" : "text-content-muted hover:text-content-primary hover:bg-white/5"
                    )}
                >
                    <Settings size={18} />
                </button>
            </div>
        }
    >
        <div className="flex flex-1 overflow-hidden relative">
            
            {/* Sidebar */}
            <div className="hidden md:flex flex-col w-48 bg-surface-base border-r border-white/5 shrink-0 overflow-y-auto custom-scrollbar p-3">
                <div className="text-[10px] text-content-muted font-bold tracking-widest uppercase mb-4 px-2">监测模块</div>
                <div className="space-y-2">
                    {TAB_CONFIG.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => { setActiveTab(tab.id); setShowSettings(false); }}
                            className={clsx(
                                "w-full text-left px-4 py-2.5 text-[11px] font-bold tracking-wider rounded-full transition-all duration-300 relative overflow-hidden group font-ui",
                                activeTab === tab.id
                                    ? "bg-accent-blue/10 text-accent-blue shadow-[0_0_10px_rgba(34,211,238,0.2)]"
                                    : "text-content-muted hover:text-content-secondary hover:bg-white/5"
                            )}
                        >
                            <span className="relative z-10 flex items-center gap-3">
                                {tab.icon} {tab.label}
                            </span>
                        </button>
                    ))}
                </div>
                
                 {/* Mini Stats in Sidebar */}
                 <div className="mt-auto pt-6 border-t border-white/5 px-2">
                    <div className="mb-2 text-[10px] text-content-muted font-mono uppercase">System Status</div>
                    <div className="flex items-center gap-2 mb-1">
                        <Activity size={12} className="text-accent-green" />
                        <span className="text-xs text-content-secondary font-mono">ONLINE</span>
                    </div>
                    <div className="text-[10px] text-content-muted font-mono">
                        FREQ: {systemSettings?.更新频率?.toUpperCase() || "NORMAL"}
                    </div>
                </div>
            </div>

            {/* Mobile Tabs */}
            <div className="md:hidden flex overflow-x-auto border-b border-white/5 bg-surface-base shrink-0 p-2 gap-2 absolute top-0 left-0 right-0 z-20">
                {TAB_CONFIG.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => { setActiveTab(tab.id); setShowSettings(false); }}
                        className={clsx(
                            "px-3 py-2 text-xs font-bold whitespace-nowrap rounded-full transition-colors flex items-center gap-2",
                            activeTab === tab.id
                                ? "bg-accent-blue/10 text-accent-blue border border-accent-blue/30"
                                : "text-content-muted bg-white/5"
                        )}
                    >
                       {tab.icon} {tab.label}
                    </button>
                ))}
            </div>

            {/* Main Content Area */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-8 bg-surface-overlay relative md:mt-0 mt-14">
                {/* Background Grid Pattern */}
                <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
                
                <div className="relative z-10 max-w-4xl mx-auto">
                    {showSettings ? (
                        <SettingsPanelContent systemSettings={systemSettings} onUpdateSettings={onUpdateSettings} />
                    ) : (
                        <>
                            {activeTab === 'GUILD' && <GuildPanel world={normalizedWorld} rumorIndex={rumorIndex} />}
                            {activeTab === 'DENATUS' && <DenatusPanel world={normalizedWorld} />}
                            {activeTab === 'RUMORS' && <RumorsPanel world={normalizedWorld} />}
                            {activeTab === 'FACTIONS' && <FactionsPanel world={normalizedWorld} />}
                            {activeTab === 'WAR_GAME' && <WarGamePanel world={normalizedWorld} />}
                            {activeTab === 'TRACKING' && <TrackingPanel world={normalizedWorld} />}
                        </>
                    )}
                </div>
            </div>
        </div>
    </ModalWrapper>
  );
};

// --- Sub Panels ---

const SettingsPanelContent = ({ systemSettings, onUpdateSettings }: { systemSettings?: SystemSettings, onUpdateSettings?: (s: any) => void }) => (
    <div className="animate-in slide-in-from-right-4 duration-300 space-y-6">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-white/10">
            <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400"><Settings size={24}/></div>
            <div>
                <h3 className="text-xl font-display text-content-primary tracking-widest">监测配置 (CONFIG)</h3>
                <p className="text-xs text-content-muted font-mono">SYSTEM LEVEL ACCESS</p>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <div className="bg-surface-base/50 border border-white/5 p-5 rounded-lg space-y-4">
                <h4 className="text-sm font-bold text-content-primary uppercase tracking-wider flex items-center gap-2">
                    <Clock size={16} className="text-accent-blue"/> 同步频率
                </h4>
                <div className="flex flex-wrap gap-2">
                    {['realtime', 'fast', 'normal', 'manual'].map(mode => (
                        <button
                            key={mode}
                            onClick={() => onUpdateSettings?.({ 更新频率: mode })}
                            className={clsx(
                                "flex-1 py-2 px-3 text-xs font-bold uppercase rounded-sm border transition-all",
                                systemSettings?.更新频率 === mode
                                    ? "bg-accent-blue/20 border-accent-blue/50 text-accent-blue shadow-[0_0_10px_rgba(34,211,238,0.1)]"
                                    : "bg-black/20 border-white/5 text-content-muted hover:bg-white/5"
                            )}
                        >
                            {mode === 'realtime' ? '实时' : mode === 'fast' ? '急速' : mode === 'normal' ? '常规' : '手动'}
                        </button>
                    ))}
                </div>
                <p className="text-[10px] text-content-muted leading-relaxed">
                    * 实时模式会增加 Token 消耗，但能即时捕获世界变更。
                </p>
             </div>

             <div className="bg-surface-base/50 border border-white/5 p-5 rounded-lg space-y-4">
                <h4 className="text-sm font-bold text-content-primary uppercase tracking-wider flex items-center gap-2">
                    <Radar size={16} className="text-emerald-500"/> 通知过滤
                </h4>
                <div className="space-y-2">
                    <div className="flex items-center justify-between p-3 bg-black/20 rounded border border-white/5">
                        <span className="text-content-secondary text-xs">公会通告推送</span>
                        <div className={clsx("w-2 h-2 rounded-full", systemSettings?.通知设置?.新闻推送 ? "bg-accent-green shadow-[0_0_5px_lime]" : "bg-zinc-700")} />
                    </div>
                     <button 
                        onClick={() => onUpdateSettings?.({ 通知设置: { ...systemSettings?.通知设置, 传闻更新: !systemSettings?.通知设置?.传闻更新 } })}
                        className="w-full flex items-center justify-between p-3 bg-black/20 rounded border border-white/5 hover:bg-white/5 transition-colors group"
                    >
                        <span className="text-content-secondary text-xs group-hover:text-content-primary">街头传闻录入</span>
                        <div className={clsx("px-2 py-0.5 text-[10px] font-bold rounded uppercase transition-colors", systemSettings?.通知设置?.传闻更新 ? "bg-emerald-500/20 text-emerald-400" : "bg-zinc-800 text-content-muted")}>
                             {systemSettings?.通知设置?.传闻更新 ? "ON" : "OFF"}
                        </div>
                    </button>
                </div>
             </div>
        </div>
    </div>
);

const NewsCard = ({ item, linkedRumor }: { item: NewsItem; linkedRumor?: RumorItem }) => {
    const level = item.重要度 || 'normal';
    const config = level === 'urgent' 
        ? { border: 'border-red-500/40', bg: 'bg-red-950/10', badge: 'text-red-400 bg-red-500/10 border-red-500/20', glow: 'hover:shadow-[0_0_15px_rgba(239,68,68,0.1)]' }
        : level === 'minor' 
        ? { border: 'border-white/5', bg: 'bg-zinc-900/40', badge: 'text-content-muted bg-white/5 border-white/10', glow: '' } 
        : { border: 'border-cyan-500/30', bg: 'bg-cyan-950/10', badge: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20', glow: 'hover:shadow-[0_0_15px_rgba(6,182,212,0.1)]' };
    
    return (
        <div className={clsx("relative p-4 border rounded-sm transition-all duration-300 group", config.border, config.bg, config.glow)}>
            <div className="flex items-start justify-between gap-4 mb-2">
                <div className="flex items-center gap-2">
                    <span className={clsx("text-[10px] px-1.5 py-0.5 rounded border uppercase tracking-wider font-bold", config.badge)}>
                        {level === 'urgent' ? 'URGENT' : level === 'minor' ? 'INFO' : 'NOTICE'}
                    </span>
                    <span className="text-[10px] text-content-muted font-mono">{item.时间戳}</span>
                </div>
                <span className="text-[9px] text-content-secondary uppercase tracking-widest font-bold">{item.来源 || 'UNKNOWN'}</span>
            </div>
            <h4 className="text-sm font-bold text-content-primary group-hover:text-white transition-colors mb-2">{item.标题}</h4>
            {item.内容 && <p className="text-xs text-content-secondary leading-relaxed font-sans">{item.内容}</p>}
            
            {linkedRumor && (
                 <div className="mt-3 pt-3 border-t border-white/5 flex items-center gap-2">
                    <Mic2 size={12} className="text-emerald-500/70" />
                    <span className="text-[10px] text-content-muted uppercase tracking-wider">Linked Rumor:</span>
                    <span className="text-[10px] text-emerald-400/80 truncate">{linkedRumor.主题}</span>
                 </div>
            )}
        </div>
    );
};

const GuildPanel = ({ world, rumorIndex }: { world: WorldState; rumorIndex: Map<string, RumorItem> }) => {
    const [filter, setFilter] = useState<'all' | 'urgent' | 'normal' | 'minor'>('all');
    
    const newsItems = Array.isArray(world.头条新闻) ? world.头条新闻 : [];
    const filteredNews = useMemo(() => {
        const sorted = [...newsItems].sort((a, b) => (parseGameTime(b.时间戳) || 0) - (parseGameTime(a.时间戳) || 0));
        if (filter === 'all') return sorted;
        return sorted.filter(item => (item.重要度 || 'normal') === filter);
    }, [newsItems, filter]);

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-white/5">
                <div>
                   <h3 className="text-2xl font-display uppercase tracking-widest text-accent-blue drop-shadow-sm">公会公告</h3>
                   <div className="text-[10px] text-content-muted font-mono mt-1">GUILD OFFICIAL CHANNEL // PUBLIC BROADCAST</div>
                </div>
                
                 {/* Filters */}
                 <div className="flex bg-black/20 p-1 rounded-lg border border-white/5">
                    {['all', 'urgent', 'normal', 'minor'].map(f => (
                        <button
                            key={f}
                            onClick={() => setFilter(f as any)}
                            className={clsx(
                                "px-3 py-1 text-[10px] uppercase font-bold rounded-md transition-all",
                                filter === f ? "bg-surface-glass text-white shadow-sm" : "text-content-muted hover:text-content-secondary"
                            )}
                        >
                            {f}
                        </button>
                    ))}
                 </div>
            </div>

            {/* Threat Meter */}
            <div className="relative bg-surface-base/50 border border-red-900/30 p-5 rounded-lg overflow-hidden group">
                 <div className="absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-red-900/10 to-transparent pointer-events-none"/>
                 
                 <div className="flex items-center justify-between mb-3 relative z-10">
                     <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-accent-red animate-pulse"/> 
                        <span className="text-xs font-bold text-red-400 uppercase tracking-widest">Dungeon Irregularity Index</span>
                     </div>
                     <span className="text-2xl font-display font-bold text-accent-red">{world.异常指数}%</span>
                 </div>
                 
                 <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden mb-3">
                     <div 
                        className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-red-600 transition-all duration-1000 ease-out"
                        style={{ width: `${world.异常指数}%` }}
                     />
                 </div>
                 
                 <p className="text-[11px] text-content-muted font-mono relative z-10">
                     STATUS: {world.异常指数 < 30 ? "STABLE - GREEN ZONE" : world.异常指数 < 70 ? "CAUTION - YELLOW ZONE" : "DANGER - RED ZONE ALERT"}
                 </p>
            </div>

            {/* News Grid */}
            <div className="grid grid-cols-1 gap-3">
                {filteredNews.length > 0 ? (
                    filteredNews.map((item) => (
                        <NewsCard key={item.id} item={item} linkedRumor={item.关联传闻 ? rumorIndex.get(item.关联传闻) : undefined} />
                    ))
                ) : (
                     <div className="py-12 flex flex-col items-center justify-center text-content-muted border border-dashed border-zinc-800 rounded-lg">
                        <Scroll size={24} className="mb-2 opacity-50"/>
                        <span className="text-xs uppercase tracking-widest">No Bulletins</span>
                     </div>
                )}
            </div>
        </div>
    );
};

const DenatusPanel = ({ world }: { world: WorldState }) => (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="pb-4 border-b border-purple-500/20">
            <h3 className="text-2xl font-display uppercase tracking-widest text-purple-400 drop-shadow-sm">诸神神会</h3>
            <div className="text-[10px] text-purple-400/50 font-mono mt-1">DENATUS PROTOCOL // DIVINE ASSEMBLY</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Main Info Card */}
            <div className="bg-[#0f0a18] border border-purple-500/20 p-6 rounded-lg relative overflow-hidden">
                <div className="absolute -right-6 -top-6 text-purple-900/10 transform rotate-12">
                    <Crown size={140} strokeWidth={1}/>
                </div>
                
                <h4 className="text-xs font-bold text-purple-500 uppercase tracking-widest mb-4">Assembly Status</h4>
                
                <div className="space-y-4 relative z-10">
                     <div>
                         <div className="text-[10px] text-content-muted uppercase mb-1">Theme</div>
                         <div className="text-lg text-purple-100 font-display">{world.诸神神会?.神会主题 || "UNDECIDED"}</div>
                     </div>
                     <div className="grid grid-cols-2 gap-4">
                         <div>
                            <div className="text-[10px] text-content-muted uppercase mb-1">Next Session</div>
                            <div className="text-sm text-purple-300 font-mono">{world.诸神神会?.下次神会开启时间 || "Unknown"}</div>
                         </div>
                         <div>
                            <div className="text-[10px] text-content-muted uppercase mb-1">Verdict</div>
                            <div className="text-sm text-emerald-400 font-mono">{world.诸神神会?.最终结果 || "Pending"}</div>
                         </div>
                     </div>
                </div>
            </div>

            {/* Chat/Log Layout */}
            <div className="bg-surface-base/50 border border-white/5 rounded-lg flex flex-col h-64 md:h-auto">
                 <div className="px-4 py-2 border-b border-white/5 bg-white/5">
                     <span className="text-[10px] font-bold text-content-muted uppercase tracking-widest">Transcription Log</span>
                 </div>
                 <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
                    {world.诸神神会?.讨论内容?.length > 0 ? (
                        world.诸神神会.讨论内容.map((line, idx) => (
                            <div key={idx} className="flex gap-3 text-xs">
                                <span className={clsx("font-bold shrink-0 w-16 text-right truncate", idx % 2 === 0 ? "text-purple-400" : "text-blue-400")}>
                                    {line.角色}
                                </span>
                                <span className="text-content-secondary font-serif italic border-l border-white/10 pl-3">
                                    "{line.对话}"
                                </span>
                            </div>
                        ))
                    ) : (
                        <div className="h-full flex items-center justify-center text-content-muted text-xs italic">
                            [Recording Unavailable]
                        </div>
                    )}
                 </div>
            </div>
        </div>
    </div>
);

const RumorCard = ({ rumor }: { rumor: RumorItem }) => {
    const cred = rumor.可信度 || 'unknown';
    const config = cred === 'verified' 
        ? { text: 'text-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-900/10' }
        : cred === 'fake' 
        ? { text: 'text-red-400', border: 'border-red-500/30', bg: 'bg-red-900/10' }
        : { text: 'text-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-900/10' };

    return (
        <div className="bg-surface-base/50 border border-white/5 hover:border-white/20 transition-all rounded-sm p-4 group">
            <div className="flex gap-4">
                 <div className={clsx("w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-black/40 border", config.border)}>
                     <Mic2 size={16} className={config.text} />
                 </div>
                 <div className="flex-1 min-w-0">
                     <div className="flex items-center justify-between mb-1">
                         <h4 className="text-sm font-bold text-content-primary truncate pr-2 group-hover:text-white transition-colors">"{rumor.主题}"</h4>
                         <span className={clsx("text-[9px] px-1.5 py-0.5 rounded border uppercase tracking-wider font-bold shrink-0", config.text, config.border, config.bg)}>
                             {cred}
                         </span>
                     </div>
                     {rumor.内容 && <p className="text-xs text-content-muted leading-relaxed mb-3 line-clamp-2">{rumor.内容}</p>}
                     
                     <div className="flex items-center gap-4">
                         <div className="flex-1 h-1 bg-zinc-900 rounded-full overflow-hidden">
                             <div className={clsx("h-full opacity-70", config.bg.replace('/10', ''))} style={{ width: `${rumor.传播度}%` }} />
                         </div>
                         <div className="flex gap-2 shrink-0">
                            {(rumor.话题标签 || []).map(tag => (
                                <span key={tag} className="text-[9px] text-content-secondary font-mono">#{tag}</span>
                            ))}
                         </div>
                     </div>
                 </div>
            </div>
        </div>
    );
};

const RumorsPanel = ({ world }: { world: WorldState }) => {
    const rumors = Array.isArray(world.街头传闻) ? world.街头传闻 : [];
    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="pb-4 border-b border-amber-500/20">
                <h3 className="text-2xl font-display uppercase tracking-widest text-accent-gold drop-shadow-sm">街头传闻</h3>
                <div className="text-[10px] text-amber-500/50 font-mono mt-1">STREET LEVEL INTEL // UNVERIFIED</div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {rumors.length > 0 ? rumors.map(r => (
                    <RumorCard key={r.id} rumor={r} />
                )) : (
                     <div className="col-span-full py-12 flex flex-col items-center justify-center text-content-muted border border-dashed border-zinc-800 rounded-lg">
                        <span className="text-xs uppercase tracking-widest">No Rumors Detected</span>
                     </div>
                )}
            </div>
        </div>
    );
};

const FactionsPanel = ({ world }: { world: WorldState }) => {
    const tiers = world.派阀格局 || { S级: [], A级: [], B级至I级: [], 备注: "" };
    
    // Helper to render faction pills
    const FactionList = ({ items }: { items: string[] }) => (
        <div className="flex flex-wrap gap-2">
            {items.length > 0 ? items.map(f => (
                <span key={f} className="text-xs px-2 py-1 bg-black/40 border border-white/5 text-content-secondary rounded-sm hover:border-white/20 hover:text-content-primary transition-colors cursor-default">
                    {f}
                </span>
            )) : <span className="text-content-muted text-xs italic">None</span>}
        </div>
    );

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="pb-4 border-b border-indigo-500/20">
                <h3 className="text-2xl font-display uppercase tracking-widest text-indigo-400 drop-shadow-sm">派阀格局</h3>
                <div className="text-[10px] text-indigo-400/50 font-mono mt-1">FAMILIA HIERARCHY // POWER BALANCE</div>
            </div>

            <div className="space-y-4">
                <div className="bg-surface-base/50 border-l-2 border-l-yellow-500 border-y border-r border-white/5 p-5 relative overflow-hidden">
                    <div className="absolute right-0 top-0 p-4 opacity-5"><Flag size={64}/></div>
                    <h4 className="text-sm font-bold text-yellow-500 uppercase tracking-widest mb-3">Class S (Ruling Families)</h4>
                    <FactionList items={tiers.S级 || []}/>
                </div>

                <div className="bg-surface-base/50 border-l-2 border-l-indigo-400 border-y border-r border-white/5 p-5 relative overflow-hidden">
                    <h4 className="text-sm font-bold text-indigo-400 uppercase tracking-widest mb-3">Class A (Elite Families)</h4>
                    <FactionList items={tiers.A级 || []}/>
                </div>

                <div className="bg-surface-base/50 border-l-2 border-l-zinc-500 border-y border-r border-white/5 p-5 relative overflow-hidden">
                    <h4 className="text-sm font-bold text-content-muted uppercase tracking-widest mb-3">Class B - I (Common Families)</h4>
                    <FactionList items={tiers.B级至I级 || []}/>
                </div>

                {tiers.备注 && (
                    <div className="text-xs text-content-muted font-serif italic border-l border-white/10 pl-3 py-1">
                        Note: {tiers.备注}
                    </div>
                )}
            </div>
        </div>
    );
};

const WarGamePanel = ({ world }: { world: WorldState }) => {
    const war = world.战争游戏 || { 状态: "未开始", 参战眷族: [], 形式: "", 赌注: "", 举办时间: "", 结束时间: "", 结果: "", 备注: "" };
    const isActive = war.状态 === '进行中';
    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col">
             <div className="pb-4 border-b border-red-500/20">
                <h3 className="text-2xl font-display uppercase tracking-widest text-accent-red drop-shadow-sm">战争游戏</h3>
                <div className="text-[10px] text-red-500/50 font-mono mt-1">WAR GAME PROTOCOL // PvP EVENT</div>
            </div>

            <div className={clsx(
                "flex-1 border rounded-lg p-8 relative overflow-hidden flex flex-col items-center justify-center text-center",
                isActive ? "bg-red-950/20 border-red-500/30" : "bg-surface-base/50 border-zinc-800"
            )}>
                 {isActive && (
                      <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_20px,rgba(220,38,38,0.05)_20px,rgba(220,38,38,0.05)_40px)] pointer-events-none"/>
                 )}
                 
                 <Swords size={isActive ? 64 : 48} className={clsx("mb-6", isActive ? "text-accent-red animate-pulse" : "text-content-muted")} />
                 
                 <h2 className={clsx("text-3xl font-display uppercase mb-2", isActive ? "text-accent-red" : "text-content-secondary")}>
                     {war.状态 || "NO ACTIVE WAR GAME"}
                 </h2>
                 
                 {isActive ? (
                     <div className="space-y-6 max-w-md w-full relative z-10 mt-6">
                         <div className="flex justify-between items-center border-b border-red-500/30 pb-2">
                             <span className="text-xs text-red-400 uppercase tracking-wider">Type</span>
                             <span className="text-content-primary font-bold">{war.形式}</span>
                         </div>
                         <div className="flex justify-between items-center border-b border-red-500/30 pb-2">
                             <span className="text-xs text-red-400 uppercase tracking-wider">Stake</span>
                             <span className="text-content-primary font-bold">{war.赌注}</span>
                         </div>
                         <div className="text-center pt-2">
                             <div className="text-[10px] text-red-500/70 uppercase tracking-widest mb-2">Combatants</div>
                             <div className="text-lg text-content-primary font-display">
                                 {(war.参战眷族 || []).join(' VS ')}
                             </div>
                         </div>
                     </div>
                 ) : (
                     <p className="text-content-muted text-sm max-w-xs mt-2">
                         There are currently no scheduled War Games registered with the Guild.
                     </p>
                 )}
            </div>
        </div>
    );
};

const TrackingPanel = ({ world }: { world: WorldState }) => (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
         <div className="pb-4 border-b border-cyan-500/20">
            <h3 className="text-2xl font-display uppercase tracking-widest text-accent-blue drop-shadow-sm">后台跟踪</h3>
            <div className="text-[10px] text-cyan-400/50 font-mono mt-1">BACKGROUND PROCESSES // NPC TRACKING</div>
        </div>
        
        <div className="space-y-2">
             {(world.NPC后台跟踪 || []).length > 0 ? world.NPC后台跟踪.map((track, i) => (
                 <div key={i} className="bg-surface-base/50 border border-white/5 p-4 flex items-center justify-between hover:border-cyan-500/30 transition-colors group">
                     <div className="flex items-center gap-4">
                         <div className="w-2 h-2 rounded-full bg-accent-blue animate-pulse" />
                         <div>
                             <div className="text-sm font-bold text-content-primary group-hover:text-cyan-300 transition-colors">{track.NPC}</div>
                             <div className="text-xs text-content-muted">{track.当前行动}</div>
                         </div>
                     </div>
                     <div className="text-right">
                         <div className="text-[10px] text-content-muted font-mono uppercase">Status</div>
                         <div className="text-xs text-emerald-400 font-mono">{track.进度 || 'Running'}</div>
                     </div>
                 </div>
             )) : (
                 <div className="py-12 flex flex-col items-center justify-center text-content-muted border border-dashed border-zinc-800 rounded-lg">
                    <ListChecks size={24} className="mb-2 opacity-50"/>
                    <span className="text-xs uppercase tracking-widest">No Active Tracks</span>
                 </div>
             )}
        </div>
    </div>
);