
import React, { useMemo, useState } from 'react';
import { X, Globe, Crown, Mic2, AlertTriangle, Scroll, Clock, Radar, ListChecks, Swords, Flag, Settings, ArrowLeft } from 'lucide-react';
import { NewsItem, RumorItem, WorldState, SystemSettings } from '../../../types';
import { normalizeWorldState } from '../../../utils/normalizers';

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
    const timeMatch = input.match(/(\d{{1,2}}):(\d{2})/);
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
  const rumorIndex = useMemo(() => {
      const list = Array.isArray(normalizedWorld.街头传闻) ? normalizedWorld.街头传闻 : [];
      return new Map(list.map(item => [item.id, item]));
  }, [normalizedWorld.街头传闻]);

  const nowValue = parseGameTime(gameTime);
  const nextValue = parseGameTime(normalizedWorld.下次更新);
  const isUpdateDue = nowValue !== null && nextValue !== null ? nowValue >= nextValue : false;

  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-0 md:p-4 animate-in zoom-in-95 duration-200">
      <div className="w-full h-full md:h-[85vh] md:max-w-6xl bg-[#0f172a] border-0 md:border-4 border-[#3b82f6] relative flex flex-col shadow-[0_0_50px_rgba(59,130,246,0.3)]">
        
        {/* Header */}
        <div className="bg-[#1e3a8a] p-4 flex justify-between items-center border-b-2 border-[#3b82f6] shrink-0">
             <div className="flex items-center gap-3 text-white">
                <Globe className="animate-spin-slow" />
                <div>
                    <h2 className="text-xl md:text-3xl font-display uppercase tracking-widest text-shadow-sm truncate">世界情报监测</h2>
                    <div className="text-[10px] font-mono opacity-70">WORLD MONITOR SYSTEM // ORARIO</div>
                </div>
             </div>
             <div className="flex items-center gap-3">
                 <button onClick={() => setShowSettings(!showSettings)} className="p-2 hover:bg-white hover:text-[#1e3a8a] text-white transition-colors border border-white rounded-full">
                    <Settings size={24} />
                 </button>
                 <button onClick={onClose} className="p-2 hover:bg-white hover:text-[#1e3a8a] text-white transition-colors border border-white rounded-full">
                    <X size={24} />
                 </button>
             </div>
        </div>

        {/* Sidebar + Content Layout */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden relative">
            {/* Sidebar */}
            <div className="w-full md:w-64 bg-[#020617] border-b md:border-b-0 md:border-r border-[#1e293b] p-0 md:p-4 flex md:flex-col shrink-0 overflow-x-auto">
                <TabButton 
                    label="公会公告" 
                    icon={<Scroll size={18}/>} 
                    active={activeTab === 'GUILD'} 
                    onClick={() => setActiveTab('GUILD')} 
                />
                <TabButton 
                    label="诸神神会" 
                    icon={<Crown size={18}/>} 
                    active={activeTab === 'DENATUS'} 
                    onClick={() => setActiveTab('DENATUS')} 
                />
                <TabButton 
                    label="街头传闻" 
                    icon={<Mic2 size={18}/>} 
                    active={activeTab === 'RUMORS'} 
                    onClick={() => setActiveTab('RUMORS')} 
                />
                <TabButton 
                    label="派阀格局" 
                    icon={<Flag size={18}/>} 
                    active={activeTab === 'FACTIONS'} 
                    onClick={() => setActiveTab('FACTIONS')} 
                />
                <TabButton 
                    label="战争游戏" 
                    icon={<Swords size={18}/>} 
                    active={activeTab === 'WAR_GAME'} 
                    onClick={() => setActiveTab('WAR_GAME')} 
                />
                <TabButton 
                    label="后台跟踪" 
                    icon={<Radar size={18}/>} 
                    active={activeTab === 'TRACKING'} 
                    onClick={() => setActiveTab('TRACKING')} 
                />
            </div>

            {/* Main Content */}
            <div className="flex-1 p-4 md:p-8 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] bg-[#0f172a] relative overflow-y-auto custom-scrollbar pb-32 md:pb-8">
                
                {/* Next Update Indicator */}
                <div className="absolute top-4 right-4 flex items-center gap-3 bg-black/50 px-3 py-2 rounded border border-blue-900/50">
                    <Clock size={12} className="text-blue-400" />
                    <div className="flex flex-col leading-tight">
                        <span className="text-[10px] text-zinc-400 font-mono">当前时间: {gameTime || "未知"}</span>
                        <span className="text-[10px] text-zinc-400 font-mono">下次更新: {normalizedWorld.下次更新 || "计算中..."}</span>
                        <span className={`text-[10px] font-mono ${isUpdateDue ? 'text-green-400' : 'text-zinc-500'}`}>
                            {isUpdateDue ? '已到更新时间' : '监测中'}
                        </span>
                    </div>
                    {isUpdateDue && onSilentWorldUpdate && (
                        <button
                            onClick={onSilentWorldUpdate}
                            className="ml-2 px-2 py-1 text-[10px] uppercase tracking-widest bg-blue-600 text-white hover:bg-blue-500"
                        >
                            静默更新
                        </button>
                    )}
                </div>

                {activeTab === 'GUILD' && <GuildPanel world={normalizedWorld} rumorIndex={rumorIndex} />}
                {activeTab === 'DENATUS' && <DenatusPanel world={normalizedWorld} />}
                {activeTab === 'RUMORS' && <RumorsPanel world={normalizedWorld} />}
                {activeTab === 'FACTIONS' && <FactionsPanel world={normalizedWorld} />}
                {activeTab === 'WAR_GAME' && <WarGamePanel world={normalizedWorld} />}
                {activeTab === 'TRACKING' && <TrackingPanel world={normalizedWorld} />}
            </div>

            {/* Settings Overlay */}
            {showSettings && (
                <div className="absolute inset-0 z-50 bg-[#0f172a] animate-in slide-in-from-right flex flex-col">
                    <div className="bg-[#1e3a8a] p-4 flex items-center gap-4 border-b-2 border-[#3b82f6] shrink-0">
                        <button onClick={() => setShowSettings(false)} className="text-white hover:scale-110 transition-transform"><ArrowLeft size={24}/></button>
                        <div>
                            <h2 className="text-xl font-display uppercase tracking-widest text-white">监测系统设置 (System Config)</h2>
                            <div className="text-[10px] font-mono text-blue-200 opacity-70">CONFIGURATION // ACCESS LEVEL: 2</div>
                        </div>
                    </div>
                    
                    <div className="flex-1 p-8 overflow-y-auto">
                        <div className="max-w-2xl mx-auto space-y-8">
                            
                            <div className="bg-[#020617] border border-[#1e40af] p-6 shadow-[0_0_20px_rgba(30,58,138,0.3)]">
                                <h3 className="text-blue-400 font-bold uppercase tracking-widest mb-6 flex items-center gap-2">
                                    <Globe size={18}/> 数据同步 (Synchronization)
                                </h3>
                                
                                <div className="space-y-6">
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <div className="text-white font-bold">自动更新频率</div>
                                            <div className="text-xs text-zinc-500">决定系统后台拉取世界状态的间隔周期</div>
                                        </div>
                                        <div className="flex gap-1 bg-black p-1 border border-zinc-700 rounded">
                                            {['realtime', 'fast', 'normal', 'manual'].map(mode => (
                                                <button
                                                    key={mode}
                                                    onClick={() => onUpdateSettings?.({ 更新频率: mode })}
                                                    className={`px-3 py-1 text-xs font-bold uppercase transition-all ${systemSettings?.更新频率 === mode ? 'bg-blue-600 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
                                                >
                                                    {mode === 'realtime' ? '实时' : mode === 'fast' ? '急速' : mode === 'normal' ? '常规' : '手动'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-[#020617] border border-[#1e40af] p-6 shadow-[0_0_20px_rgba(30,58,138,0.3)]">
                                <h3 className="text-blue-400 font-bold uppercase tracking-widest mb-6 flex items-center gap-2">
                                    <Radar size={18}/> 监测过滤器 (Filters)
                                </h3>
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between p-3 border border-zinc-800 bg-zinc-900/30">
                                        <span className="text-zinc-300 text-sm">公会特急通告 (Urgent News)</span>
                                        <div className={`w-3 h-3 rounded-full ${systemSettings?.通知设置?.新闻推送 ? 'bg-green-500 shadow-[0_0_5px_lime]' : 'bg-red-900'}`}/>
                                    </div>
                                    <div className="flex items-center justify-between p-3 border border-zinc-800 bg-zinc-900/30">
                                        <span className="text-zinc-300 text-sm">街头传闻录入 (Active Rumors)</span>
                                        <button 
                                            onClick={() => onUpdateSettings?.({ 通知设置: { ...systemSettings?.通知设置, 传闻更新: !systemSettings?.通知设置?.传闻更新 } })}
                                            className={`w-12 h-6 rounded-full relative transition-colors ${systemSettings?.通知设置?.传闻更新 ? 'bg-blue-600' : 'bg-zinc-700'}`}
                                        >
                                            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${systemSettings?.通知设置?.传闻更新 ? 'left-7' : 'left-1'}`} />
                                        </button>
                                    </div>
                                    <div className="flex items-center justify-between p-3 border border-zinc-800 bg-zinc-900/30">
                                        <span className="text-zinc-300 text-sm">神会结果推送 (Denatus Push)</span>
                                        <button className="text-xs text-zinc-500 uppercase border border-zinc-700 px-2 py-1">Auto-Enabled</button>
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

const TabButton = ({ label, icon, active, onClick }: any) => (
    <button 
        onClick={onClick}
        className={`flex-1 md:flex-none md:w-full text-center md:text-left p-3 flex items-center justify-center md:justify-start gap-2 md:gap-3 font-display uppercase tracking-wide transition-all border-b-4 md:border-b-0 md:border-l-4 whitespace-nowrap text-sm md:text-base
            ${active 
                ? 'bg-[#1e293b] border-blue-500 text-blue-400' 
                : 'border-transparent text-zinc-500 hover:text-white hover:bg-[#0f172a]'
            }
        `}
    >
        {icon} <span>{label}</span>
    </button>
);

// --- Panels ---

const formatNewsSource = (source?: string) => {
    if (!source) return '未知来源';
    if (source === 'guild') return '公会总部';
    if (source === 'street') return '街头消息';
    if (source === 'familia') return '眷族情报';
    if (source === 'dungeon') return '迷宫管理';
    return source;
};

const NewsCard = ({ item, linkedRumor }: { item: NewsItem; linkedRumor?: RumorItem }) => {
    const level = item.重要度 || 'normal';
    const borderTone = level === 'urgent' ? 'border-red-500/60' : level === 'minor' ? 'border-zinc-700/60' : 'border-blue-500/60';
    const badgeTone = level === 'urgent' ? 'text-red-400 bg-red-900/40 border-red-500/40' : level === 'minor' ? 'text-zinc-400 bg-zinc-900/40 border-zinc-700/40' : 'text-blue-300 bg-blue-900/30 border-blue-500/40';
    const badgeLabel = level === 'urgent' ? '紧急' : level === 'minor' ? '次要' : '通告';
    return (
        <div className={`bg-[#020617] p-4 border ${borderTone} hover:border-blue-400/80 transition-colors group`}>
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                    <span className={`px-2 py-0.5 rounded-full border ${badgeTone}`}>{badgeLabel}</span>
                    <span className="text-[10px] text-zinc-500 font-mono">{item.时间戳 || '未知时间'}</span>
                </div>
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest">{formatNewsSource(item.来源)}</span>
            </div>
            <div className="mt-2 text-zinc-100 font-bold text-sm">{item.标题}</div>
            {item.内容 && <div className="mt-1 text-xs text-zinc-400 leading-relaxed">{item.内容}</div>}
            {linkedRumor && (
                <div className="mt-2 text-[10px] text-emerald-400 flex items-center gap-1">
                    <span className="uppercase tracking-widest">关联传闻</span>
                    <span className="text-zinc-300">{linkedRumor.主题}</span>
                </div>
            )}
        </div>
    );
};

const GuildPanel = ({ world, rumorIndex }: { world: WorldState; rumorIndex: Map<string, RumorItem> }) => {
    const [filter, setFilter] = useState<'all' | 'urgent' | 'normal' | 'minor'>('all');
    const newsItems = Array.isArray(world.头条新闻) ? world.头条新闻 : [];
    const sortedNews = useMemo(() => {
        const list = [...newsItems];
        return list.sort((a, b) => (parseGameTime(b.时间戳) || 0) - (parseGameTime(a.时间戳) || 0));
    }, [newsItems]);
    const filteredNews = useMemo(() => {
        if (filter === 'all') return sortedNews;
        return sortedNews.filter(item => (item.重要度 || 'normal') === filter);
    }, [sortedNews, filter]);
    return (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
            <div className="border-b border-blue-900 pb-2 mb-6">
                <h3 className="text-blue-400 font-display text-2xl uppercase tracking-widest">公会官方通告</h3>
            </div>

            {/* Threat Level */}
            <div className="bg-[#020617] p-6 border border-blue-900/50 shadow-lg relative overflow-hidden">
                 <div className="flex justify-between items-center mb-2 z-10 relative">
                     <h4 className="text-white font-bold uppercase flex items-center gap-2"><AlertTriangle size={18} className="text-red-500"/> 地下城异常指数 (Irregularity)</h4>
                     <span className="text-red-500 font-mono text-2xl font-bold">{world.异常指数}%</span>
                 </div>
                 <div className="w-full h-4 bg-zinc-900 rounded-full overflow-hidden border border-zinc-700 relative z-10">
                      <div 
                        className="h-full bg-gradient-to-r from-green-600 via-yellow-500 to-red-600 transition-all duration-1000"
                        style={{ width: `${world.异常指数}%` }}
                      />
                 </div>
                 <p className="text-zinc-500 text-xs mt-3 italic relative z-10">
                     {world.异常指数 < 30 ? "目前处于稳定期，建议新人进行探索。" : 
                      world.异常指数 < 70 ? "中层区域观测到不规则怪物刷新，请注意安全。" : 
                      "警报！深层区域出现‘强化种’反应，非第一级冒险者请勿靠近。"}
                 </p>
                 <div className="absolute right-0 top-0 text-red-900/10 transform rotate-12 pointer-events-none">
                     <AlertTriangle size={150} />
                 </div>
            </div>

            {/* News Feed */}
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-blue-300 font-bold uppercase text-sm border-l-4 border-blue-600 pl-2">实时信息流</h4>
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                        <button onClick={() => setFilter('all')} className={`px-2 py-1 border ${filter === 'all' ? 'border-blue-500 text-blue-300' : 'border-transparent hover:text-zinc-300'}`}>全部</button>
                        <button onClick={() => setFilter('urgent')} className={`px-2 py-1 border ${filter === 'urgent' ? 'border-red-500 text-red-300' : 'border-transparent hover:text-zinc-300'}`}>紧急</button>
                        <button onClick={() => setFilter('normal')} className={`px-2 py-1 border ${filter === 'normal' ? 'border-blue-500 text-blue-300' : 'border-transparent hover:text-zinc-300'}`}>常规</button>
                        <button onClick={() => setFilter('minor')} className={`px-2 py-1 border ${filter === 'minor' ? 'border-zinc-600 text-zinc-300' : 'border-transparent hover:text-zinc-300'}`}>次要</button>
                    </div>
                </div>
                <div className="space-y-3">
                    {filteredNews.length > 0 ? (
                        filteredNews.map((item) => (
                            <NewsCard key={item.id} item={item} linkedRumor={item.关联传闻 ? rumorIndex.get(item.关联传闻) : undefined} />
                        ))
                    ) : (
                        <div className="text-zinc-600 italic p-4 text-center border border-dashed border-zinc-800">暂无重大新闻。</div>
                    )}
                </div>
            </div>
        </div>
    );
};

const DenatusPanel = ({ world }: { world: WorldState }) => (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
        <div className="border-b border-purple-900 pb-2 mb-6">
            <h3 className="text-purple-400 font-display text-2xl uppercase tracking-widest">诸神神会 (Denatus)</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-[#020617] p-6 border border-purple-900/50 relative overflow-hidden">
                <div className="absolute -top-6 -right-6 text-purple-900/20">
                    <Crown size={120} />
                </div>
                <h4 className="text-purple-400 font-bold uppercase mb-4 relative z-10">神会概览</h4>
                <div className="space-y-3 text-sm text-zinc-300 relative z-10">
                    <div className="flex justify-between border-b border-purple-900/40 pb-2">
                        <span className="text-zinc-500">下次开启时间</span>
                        <span className="text-purple-300 font-mono">{world.诸神神会?.下次神会开启时间 || "未知"}</span>
                    </div>
                    <div className="flex justify-between border-b border-purple-900/40 pb-2">
                        <span className="text-zinc-500">神会主题</span>
                        <span className="text-purple-200">{world.诸神神会?.神会主题 || "待定"}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-zinc-500">最终结果</span>
                        <span className="text-emerald-300">{world.诸神神会?.最终结果 || "待议"}</span>
                    </div>
                </div>
            </div>

            <div className="bg-[#020617] p-6 border border-zinc-800">
                <h4 className="text-zinc-400 font-bold uppercase mb-4 text-sm">讨论内容</h4>
                <div className="space-y-3 max-h-56 overflow-y-auto custom-scrollbar pr-2">
                    {world.诸神神会?.讨论内容?.length > 0 ? (
                        world.诸神神会.讨论内容.map((line, idx) => (
                            <div key={idx} className="text-xs text-zinc-300 border-b border-zinc-800 pb-2">
                                <span className="text-purple-300 font-bold mr-2">{line.角色}:</span>
                                <span>{line.对话}</span>
                            </div>
                        ))
                    ) : (
                        <div className="text-zinc-600 text-xs italic">暂无讨论记录</div>
                    )}
                </div>
            </div>
        </div>

        <div className="text-zinc-500 text-xs italic">神会声望结论请前往“眷族”面板查看。</div>
    </div>
);

const formatCredibility = (value?: RumorItem['可信度']) => {
    if (value === 'verified') return { label: '可靠', tone: 'text-emerald-400' };
    if (value === 'rumor') return { label: '谣言', tone: 'text-amber-400' };
    if (value === 'fake') return { label: '虚假', tone: 'text-red-400' };
    return { label: '存疑', tone: 'text-blue-300' };
};

const RumorCard = ({ rumor }: { rumor: RumorItem }) => {
    const credibility = formatCredibility(rumor.可信度);
    const tags = Array.isArray(rumor.话题标签) ? rumor.话题标签 : [];
    const spread = Math.max(0, Math.min(100, rumor.传播度 || 0));
    return (
        <div className="bg-[#020617] p-4 border border-zinc-800 hover:border-green-600 transition-colors group">
            <div className="flex items-start gap-4">
                <div className="bg-green-900/20 w-12 h-12 flex items-center justify-center shrink-0 rounded-full group-hover:bg-green-600 group-hover:text-black transition-colors text-green-600">
                    <Mic2 size={20} />
                </div>
                <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-zinc-200 text-sm font-bold">"{rumor.主题}"</span>
                        {rumor.已升级为新闻 && <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-900/30 text-emerald-300 border border-emerald-500/30">已升级</span>}
                        {rumor.关联新闻 && <span className="text-[10px] text-emerald-400">关联新闻</span>}
                    </div>
                    {rumor.内容 && <p className="text-xs text-zinc-400 leading-relaxed">{rumor.内容}</p>}
                    {tags.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {tags.map(tag => (
                                <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-black/40 text-zinc-400 border border-zinc-700/60">#{tag}</span>
                            ))}
                        </div>
                    )}
                    <div className="flex items-center gap-2">
                        <div className="flex-1 h-1 bg-zinc-900 rounded-full overflow-hidden">
                            <div className="h-full bg-green-600" style={{ width: `${spread}%` }} />
                        </div>
                        <span className="text-[10px] text-green-400 font-mono">{spread}%</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-500">
                        <span>来源: {rumor.来源 || '街头消息'}</span>
                        <span>时间: {rumor.发现时间 || '未知'}</span>
                        <span className={credibility.tone}>可信度: {credibility.label}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest">
                        <button className="px-2 py-1 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500">留言</button>
                        <button className="px-2 py-1 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500">标记</button>
                        <button className="px-2 py-1 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500">追踪</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const RumorsPanel = ({ world }: { world: WorldState }) => {
    const [filter, setFilter] = useState<'all' | 'hot' | 'latest' | 'verified'>('all');
    const rumors = Array.isArray(world.街头传闻) ? world.街头传闻 : [];
    const sorted = useMemo(() => {
        const list = [...rumors];
        if (filter === 'hot') return list.sort((a, b) => (b.传播度 || 0) - (a.传播度 || 0));
        if (filter === 'latest') return list.sort((a, b) => (parseGameTime(b.发现时间) || 0) - (parseGameTime(a.发现时间) || 0));
        return list;
    }, [rumors, filter]);
    const filtered = useMemo(() => {
        if (filter === 'verified') return sorted.filter(item => item.可信度 === 'verified');
        return sorted;
    }, [sorted, filter]);
    return (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
            <div className="border-b border-green-900 pb-2 mb-6">
                <h3 className="text-green-400 font-display text-2xl uppercase tracking-widest">街头传闻 (Rumors)</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                <button onClick={() => setFilter('all')} className={`px-2 py-1 border ${filter === 'all' ? 'border-green-500 text-green-300' : 'border-transparent hover:text-zinc-300'}`}>全部</button>
                <button onClick={() => setFilter('hot')} className={`px-2 py-1 border ${filter === 'hot' ? 'border-amber-500 text-amber-300' : 'border-transparent hover:text-zinc-300'}`}>热门</button>
                <button onClick={() => setFilter('latest')} className={`px-2 py-1 border ${filter === 'latest' ? 'border-blue-500 text-blue-300' : 'border-transparent hover:text-zinc-300'}`}>最新</button>
                <button onClick={() => setFilter('verified')} className={`px-2 py-1 border ${filter === 'verified' ? 'border-emerald-500 text-emerald-300' : 'border-transparent hover:text-zinc-300'}`}>已验证</button>
            </div>
            <div className="grid grid-cols-1 gap-4">
                {filtered.length > 0 ? (
                    filtered.map((rumor) => (
                        <RumorCard key={rumor.id} rumor={rumor} />
                    ))
                ) : (
                    <div className="text-center py-10 text-zinc-600 border border-dashed border-zinc-800">
                        <p>最近风平浪静，没有什么特别的流言。</p>
                    </div>
                )}
            </div>
        </div>
    );
};

const FactionsPanel = ({ world }: { world: WorldState }) => {
    const tiers = world.派阀格局 || { S级: [], A级: [], B级至I级: [], 备注: "" };
    const renderList = (items: string[]) => items.length > 0 ? items.join('、') : '暂无记录';
    return (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
            <div className="border-b border-amber-900 pb-2 mb-6">
                <h3 className="text-amber-400 font-display text-2xl uppercase tracking-widest">派阀格局 (Factions)</h3>
            </div>
            <div className="grid grid-cols-1 gap-4">
                <div className="bg-[#020617] p-4 border border-amber-900/40">
                    <div className="text-amber-300 font-bold mb-2">S级派阀</div>
                    <div className="text-zinc-300 text-sm">{renderList(tiers.S级 || [])}</div>
                </div>
                <div className="bg-[#020617] p-4 border border-amber-900/40">
                    <div className="text-amber-200 font-bold mb-2">A级派阀</div>
                    <div className="text-zinc-300 text-sm">{renderList(tiers.A级 || [])}</div>
                </div>
                <div className="bg-[#020617] p-4 border border-amber-900/40">
                    <div className="text-amber-100 font-bold mb-2">B级至I级派阀</div>
                    <div className="text-zinc-300 text-sm">{renderList(tiers.B级至I级 || [])}</div>
                </div>
                {tiers.备注 && (
                    <div className="text-[10px] text-zinc-500 italic px-2">{tiers.备注}</div>
                )}
            </div>
        </div>
    );
};

const WarGamePanel = ({ world }: { world: WorldState }) => {
    const war = world.战争游戏 || { 状态: "未开始", 参战眷族: [], 形式: "", 赌注: "", 举办时间: "", 结束时间: "", 结果: "", 备注: "" };
    return (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
            <div className="border-b border-red-900 pb-2 mb-6">
                <h3 className="text-red-400 font-display text-2xl uppercase tracking-widest">战争游戏 (War Game)</h3>
            </div>
            <div className="bg-[#020617] p-6 border border-red-900/50">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-zinc-300">
                    <div className="flex justify-between border-b border-red-900/30 pb-2">
                        <span className="text-zinc-500">状态</span>
                        <span className="text-red-300 font-mono">{war.状态 || "未开始"}</span>
                    </div>
                    <div className="flex justify-between border-b border-red-900/30 pb-2">
                        <span className="text-zinc-500">形式</span>
                        <span>{war.形式 || "待定"}</span>
                    </div>
                    <div className="flex justify-between border-b border-red-900/30 pb-2">
                        <span className="text-zinc-500">举办时间</span>
                        <span>{war.举办时间 || "未知"}</span>
                    </div>
                    <div className="flex justify-between border-b border-red-900/30 pb-2">
                        <span className="text-zinc-500">结束时间</span>
                        <span>{war.结束时间 || "未知"}</span>
                    </div>
                    <div className="md:col-span-2 flex justify-between border-b border-red-900/30 pb-2">
                        <span className="text-zinc-500">赌注</span>
                        <span className="text-red-200">{war.赌注 || "未公开"}</span>
                    </div>
                    <div className="md:col-span-2 flex justify-between">
                        <span className="text-zinc-500">结果</span>
                        <span className="text-emerald-300">{war.结果 || "待定"}</span>
                    </div>
                </div>
                <div className="mt-4 text-xs text-zinc-400">
                    参战眷族：{(war.参战眷族 || []).length > 0 ? war.参战眷族.join('、') : "暂无记录"}
                </div>
                {war.备注 && <div className="mt-2 text-[10px] text-zinc-500 italic">{war.备注}</div>}
            </div>
        </div>
    );
};

const TrackingPanel = ({ world }: { world: WorldState }) => (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
        <div className="border-b border-cyan-900 pb-2 mb-6">
            <h3 className="text-cyan-400 font-display text-2xl uppercase tracking-widest">NPC 后台跟踪</h3>
        </div>

        <div className="grid grid-cols-1 gap-4">
             {world.NPC后台跟踪 && world.NPC后台跟踪.length > 0 ? (
                 world.NPC后台跟踪.map((track, i) => (
                     <div key={i} className="flex gap-4 items-start bg-[#020617] p-4 border border-zinc-800 hover:border-cyan-600 transition-colors group">
                         <div className="bg-cyan-900/20 w-12 h-12 flex items-center justify-center shrink-0 rounded-full group-hover:bg-cyan-600 group-hover:text-black transition-colors text-cyan-600">
                             <ListChecks size={20} />
                         </div>
                         <div className="flex-1 space-y-1">
                             <div className="text-zinc-200 text-sm font-bold">{track.NPC}</div>
                             <div className="text-zinc-400 text-xs">行动: {track.当前行动}</div>
                             {track.位置 && <div className="text-[10px] text-zinc-500">位置: {track.位置}</div>}
                             {track.进度 && <div className="text-[10px] text-emerald-400">进度: {track.进度}</div>}
                             {track.预计完成 && <div className="text-[10px] text-zinc-500">预计完成: {track.预计完成}</div>}
                         </div>
                     </div>
                 ))
             ) : (
                 <div className="text-center py-10 text-zinc-600 border border-dashed border-zinc-800">
                     <p>暂无后台跟踪事项。</p>
                 </div>
             )}
        </div>
    </div>
);
