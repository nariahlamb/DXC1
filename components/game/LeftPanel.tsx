
import React, { useState } from 'react';
import { CharacterStats, InventoryItem, BodyPartStats, Difficulty, StatusEffect } from '../../types';
import { Sword, Shield, Shirt, Footprints, Battery, Activity, Star, AlertTriangle, Sparkles, Skull, Coins, Zap, Heart, Droplets, Utensils, Hand, User, Scan, ChevronDown, ChevronRight, Feather } from 'lucide-react';
import { VitalBar, HexStat } from './left/LeftPanelComponents';

interface LeftPanelProps {
  stats: CharacterStats;
  className?: string;
  inventory?: InventoryItem[];
  isHellMode?: boolean;
  difficulty?: Difficulty;
}

const CollapsibleSection = ({ title, children, defaultOpen = true, icon }: { title: string, children: React.ReactNode, defaultOpen?: boolean, icon?: React.ReactNode }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="mb-3 overflow-hidden rounded-md transition-all duration-300" style={{
          background: isOpen ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
          border: isOpen ? '1px solid rgba(180, 135, 61, 0.1)' : '1px solid transparent',
        }}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-3 md:p-3 hover:bg-white/5 transition-all"
            >
                <div className="flex items-center gap-2 text-xs md:text-[11px] font-display font-bold text-bronze-300 tracking-widest">
                    {icon}
                    {title}
                </div>
                {isOpen ? <ChevronDown size={14} className="text-guild-gold" /> : <ChevronRight size={14} className="text-bronze-400" />}
            </button>
            {isOpen && <div className="p-3 pt-0 animate-in slide-in-from-top-2 duration-200">{children}</div>}
        </div>
    );
};

const BodyPartRow = ({ label, data }: { label: string, data: BodyPartStats }) => {
    // Determine color based on remaining % of THIS PART using its own max
    if (!data) return null;
    const { 当前, 最大 } = data;
    const percent = 最大 > 0 ? Math.min(100, Math.max(0, (当前 / 最大) * 100)) : 0;

    let colorClass = 'bg-blue-600';
    if (percent < 30) colorClass = 'bg-red-600';
    else if (percent < 60) colorClass = 'bg-yellow-500';
    else if (percent < 90) colorClass = 'bg-blue-500';
    else colorClass = 'bg-green-500';

    return (
        <div className="flex items-center gap-2 text-xs md:text-[10px] font-bold text-zinc-400 leading-relaxed">
            <span className="w-10 text-right shrink-0">{label}</span>
            <div className="flex-1 h-3 md:h-2 bg-black/40 border border-white/5 relative overflow-hidden rounded-sm">
                <div
                    className={`h-full ${colorClass} transition-all duration-500`}
                    style={{ width: `${percent}%` }}
                />
            </div>
            <div className="w-14 text-right font-mono leading-tight">
                <div className="text-[10px] md:text-[9px] text-zinc-200">{Math.max(0, 当前)}/{Math.max(0, 最大)}</div>
        <div className="text-[10px] md:text-[9px] text-zinc-400">{Math.round(percent)}%</div>
            </div>
        </div>
    );
};

const SimpleEquipSlot = ({ label, slotKey, stats, icon }: { label: string, slotKey: string, stats: CharacterStats, icon: React.ReactNode }) => {
    const itemName = stats.装备 ? stats.装备[slotKey] : null;

    return (
        <div className="flex items-center gap-3 p-3 md:p-2 border-b border-white/5 hover:bg-white/5 transition-colors">
            <div className="text-zinc-400">{icon}</div>
            <div className="flex-1 min-w-0 overflow-hidden">
                <div className="flex justify-between items-center">
                    <span className="text-xs md:text-[9px] text-zinc-400 font-bold tracking-wider">{label}</span>
                </div>
                <div className={`text-sm md:text-xs truncate ${itemName ? 'text-zinc-200' : 'text-zinc-600 italic'}`}>
                    {itemName || "未装备"}
                </div>
            </div>
        </div>
    );
};

const normalizeStatus = (entry: StatusEffect | string): StatusEffect => {
    if (typeof entry === 'string') {
        return { 名称: entry, 类型: 'Buff', 效果: '', 结束时间: '' };
    }
    return entry;
};

const StatusBadge = ({ entry, variant }: { entry: StatusEffect | string; variant: 'buff' | 'curse' }) => {
    const status = normalizeStatus(entry);
    const isBuff = status.类型 === 'Buff';
    const badgeColor = variant === 'curse'
        ? 'bg-red-900/30 text-red-300 border-red-800'
        : isBuff
            ? 'bg-emerald-900/30 text-emerald-300 border-emerald-800'
            : 'bg-amber-900/30 text-amber-300 border-amber-800';
    const tooltipBorder = variant === 'curse' ? 'border-red-800' : isBuff ? 'border-emerald-700' : 'border-amber-700';
    const icon = variant === 'curse' ? <Skull size={10} /> : <Sparkles size={10} />;

    return (
        <div className="relative group">
            <div className={`text-[10px] px-2 py-0.5 rounded flex items-center gap-1 border ${badgeColor}`}>
                {icon} {status.名称}
            </div>
            <div className={`absolute left-0 top-full mt-2 w-56 bg-zinc-900 border ${tooltipBorder} p-2 text-[10px] text-zinc-300 shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50`}>
                <div className="text-white font-bold text-[11px] mb-1">{status.名称}</div>
                <div className="flex justify-between text-[9px] text-zinc-400 mb-1">
                    <span>类型</span>
                    <span className={isBuff ? 'text-emerald-300' : 'text-amber-300'}>{status.类型}</span>
                </div>
                {status.效果 && (
                    <div className="text-[10px] text-zinc-200 mb-1">
                        <span className="text-zinc-400">效果: </span>{status.效果}
                    </div>
                )}
                {status.结束时间 && (
                    <div className="text-[10px] text-zinc-200">
                        <span className="text-zinc-400">结束: </span>{status.结束时间}
                    </div>
                )}
            </div>
        </div>
    );
};

export const LeftPanel: React.FC<LeftPanelProps> = ({ stats, className = '', isHellMode, difficulty }) => {
  const isNormalPlus = difficulty ? difficulty !== Difficulty.EASY : false;
  const showPhysiology = isNormalPlus && !!stats.身体部位;

  return (
    <div className={`w-full lg:w-[22%] lg:min-w-[260px] lg:max-w-[320px] h-full relative flex flex-col p-0 overflow-hidden bg-[#0a0c10]/90 backdrop-blur-sm border-r border-white/5 ${className}`}>
      {/* Background Decor - Tech Grid */
      /* Optimized for Hestia Blue theme consistency */}
      <div className="absolute inset-0 opacity-5 pointer-events-none"
           style={{ backgroundImage: 'linear-gradient(rgba(37, 99, 235, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(37, 99, 235, 0.05) 1px, transparent 1px)', backgroundSize: '100px 100px' }} />


      {/* --- Top Card: Avatar & Familia --- */}
      <div className="relative p-4 pb-5 bg-[#0e1217] border-b border-white/5">
         <div className="flex gap-4">
             {/* Portrait Frame - Tech Diamond */}
              <div className="w-16 h-16 md:w-20 md:h-20 shrink-0 relative group z-10">
                  {/* Guild Rank Badge - Minimal */}
                  <div className="absolute -top-2 -left-2 w-6 h-6 text-[10px] font-display font-bold text-slate-100 flex items-center justify-center z-30 bg-blue-600 tech-clip-l shadow-lg shadow-blue-900/50">
                      {stats.公会评级 || 'I'}
                  </div>

                  <div className="w-full h-full relative overflow-hidden tech-clip-r border-2 border-slate-700 group-hover:border-cyan-500 transition-colors">
                      <img
                        src={stats.头像 || "https://picsum.photos/200/200"}
                        alt="Avatar"
                        className="w-full h-full object-cover grayscale-[30%] group-hover:grayscale-0 transition-all duration-500"
                      />
                  </div>

                  {/* Race Badge - Minimal */}
                  <div className="absolute -bottom-2 -right-2 text-slate-300 text-[9px] font-bold px-2 py-0.5 z-30 bg-slate-800 border border-slate-600">
                      {stats.种族}
                  </div>
              </div>

             {/* Name & Title */}
             <div className="flex-1 min-w-0 flex flex-col justify-end">
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-[9px] text-slate-500 uppercase tracking-widest">眷族</span>
                    <span className="text-xs text-blue-400 font-bold truncate">{stats.所属眷族}</span>
                </div>
                <h2 className="text-lg md:text-xl font-display text-slate-100 tracking-wide truncate mt-0">
                    {stats.姓名}
                </h2>
                <div className="text-[10px] md:text-xs font-mono text-slate-500 truncate">
                    称号: {stats.称号 || 'UNKNOWN'}
                </div>
             </div>
         </div>

         {/* Level Badge - Vertical on Right */}
         <div className="absolute top-0 right-0 h-full w-8 flex flex-col items-center justify-center bg-slate-900/50 border-l border-white/5 hover:bg-slate-900/80 transition-colors">
             <div className="text-[9px] font-mono text-slate-500 mb-2 flex flex-col items-center gap-0 leading-tight">
                 <span>等</span>
                 <span>级</span>
             </div>
             <div className="text-xl md:text-2xl font-display text-slate-300 group-hover:text-white transition-colors">{stats.等级}</div>
         </div>
      </div>

      {/* --- Scrollable Content - Book Pages --- */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-5 pt-8 space-y-5">

          {/* Vitals - Localized */}
          <div className="space-y-3 px-1">
              {!showPhysiology && (
                  <VitalBar label="HP 生命" current={stats.生命值} max={stats.最大生命值} color="bg-red-800" icon={<Heart size={10} />} />
              )}
              <VitalBar label="MP 精神" current={stats.精神力} max={stats.最大精神力} color="bg-blue-800" icon={<Zap size={10} />} />
              <VitalBar label="SP 体力" current={stats.体力} max={stats.最大体力} color="bg-emerald-800" icon={<Battery size={10} />} />

              {/* Survival Stats */}
              {stats.生存状态 && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="flex items-center gap-2 bg-black/30 p-1.5 rounded border border-white/5">
                          <Utensils size={10} className="text-amber-700" />
                          <div className="flex-1 h-1 bg-zinc-900 rounded-full border border-zinc-800">
                              <div className="h-full bg-amber-700/80 rounded-full" style={{ width: `${(stats.生存状态.饱腹度 / stats.生存状态.最大饱腹度) * 100}%` }} />
                          </div>
                      </div>
                      <div className="flex items-center gap-2 bg-black/30 p-1.5 rounded border border-white/5">
                          <Droplets size={10} className="text-cyan-800" />
                          <div className="flex-1 h-1 bg-zinc-900 rounded-full border border-zinc-800">
                              <div className="h-full bg-cyan-800/80 rounded-full" style={{ width: `${(stats.生存状态.水分 / stats.生存状态.最大水分) * 100}%` }} />
                          </div>
                      </div>
                  </div>
              )}

              {/* Fatigue Bar */}
              <div className="relative pt-1">
                  <div className="flex justify-between text-[9px] font-bold text-zinc-400 mb-0.5 tracking-wider">
                      <span className="flex items-center gap-1"><AlertTriangle size={10} /> 疲劳度</span>
                      <span className="font-mono text-zinc-300">{stats.疲劳度 || 0}%</span>
                  </div>
                  <div className="h-1 w-full bg-zinc-900 border border-zinc-800 rounded-full overflow-hidden">
                      <div
                          className={`h-full transition-all duration-500 ${stats.疲劳度 > 50 ? 'bg-amber-800' : 'bg-zinc-700'}`}
                          style={{ width: `${Math.min(100, stats.疲劳度 || 0)}%` }}
                      />
                  </div>
              </div>
          </div>

          {/* Valis & Excelia */}
          <div className="grid grid-cols-2 gap-3 px-1">
              <div className="stone-button p-3 flex flex-col items-center justify-center relative overflow-hidden group rounded-md hover:border-guild-gold/60 transition-colors">
                  <div className="absolute inset-0 bg-yellow-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                  <span className="text-[10px] text-bronze-300 mb-1 flex items-center gap-1 z-10 font-display"><Coins size={10} className="text-guild-gold"/> 法利</span>
                  <span className="text-guild-gold font-mono font-bold text-lg z-10">{stats.法利?.toLocaleString() || 0}</span>
              </div>
              <div className="stone-button p-3 flex flex-col items-center justify-center relative overflow-hidden group rounded-md hover:border-purple-500/60 transition-colors">
                  <div className="absolute inset-0 bg-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                  <span className="text-[10px] text-bronze-300 mb-1 flex items-center gap-1 z-10 font-display"><Star size={10} className="text-hestia-blue-400"/> 经验值</span>
                  <span className="text-parchment-100 font-mono font-bold text-lg z-10">{stats.经验值?.toLocaleString() || 0}</span>
              </div>
          </div>

          {/* Status (Falna) */}
          <CollapsibleSection title="能力值 (STATUS)" icon={<Activity size={12}/>} defaultOpen={true}>
              {stats.能力值 && (
                  <div className="flex flex-col items-center pt-2 pb-4">
                       {/* Top Row: STR, END, DEX */}
                       <div className="flex justify-center gap-1.5 relative z-10 w-full text-center">
                           <HexStat label="STR" val={stats.能力值.力量} icon={<Sword />} />
                           <HexStat label="END" val={stats.能力值.耐久} icon={<Shield />} />
                           <HexStat label="DEX" val={stats.能力值.灵巧} icon={<Feather />} />
                       </div>
                       
                       {/* Bottom Row: AGI, MAG (Nested) */}
                       <div className="flex justify-center gap-1.5 -mt-6 relative z-0 w-full text-center">
                           <HexStat label="AGI" val={stats.能力值.敏捷} icon={<Zap />} />
                           <HexStat label="MAG" val={stats.能力值.魔力} icon={<Sparkles />} />
                       </div>
                  </div>
              )}
          </CollapsibleSection>

          {/* Physiology (Normal+) */}
          {showPhysiology && (
              <CollapsibleSection title="生理监测" icon={<Scan size={12}/>} defaultOpen={false}>
                  <div className="space-y-1.5">
                      <BodyPartRow label="头部" data={stats.身体部位.头部} />
                      <BodyPartRow label="胸部" data={stats.身体部位.胸部} />
                      <BodyPartRow label="腹部" data={stats.身体部位.腹部} />
                      <div className="flex gap-2">
                          <div className="flex-1 space-y-1">
                              <BodyPartRow label="左臂" data={stats.身体部位.左臂} />
                              <BodyPartRow label="左腿" data={stats.身体部位.左腿} />
                          </div>
                          <div className="flex-1 space-y-1">
                              <BodyPartRow label="右臂" data={stats.身体部位.右臂} />
                              <BodyPartRow label="右腿" data={stats.身体部位.右腿} />
                          </div>
                      </div>
                  </div>
              </CollapsibleSection>
          )}

          {/* Feats - Tech Card */}
          <div className="mx-1 relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-sm" />
                <div className="bg-slate-900/80 border border-slate-700/50 p-3 flex justify-between items-center rounded-sm relative overflow-hidden">
                    {/* Decor Line */}
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500/50" />

                    <div className="flex items-center gap-2 pl-2">
                        <span className="text-[10px] text-amber-500/80 font-mono tracking-wider uppercase">伟业</span>
                        <span className="text-xs text-slate-300 font-display font-bold">EXP</span>
                    </div>
                    <div className="flex items-center gap-2">
                         <span className="text-amber-400 font-mono font-bold text-sm">{stats.伟业}</span>
                         <span className="text-slate-600 font-mono text-xs">/ {stats.升级所需伟业}</span>
                    </div>
                </div>
          </div>

          {/* Magic Slots - Tech Card */}
          <div className="mx-1 mt-2 relative group">
               <div className="bg-slate-900/80 border border-slate-700/50 p-3 rounded-sm relative overflow-hidden">
                    {/* Decor Line */}
                    <div className="absolute right-0 top-0 bottom-0 w-1 bg-cyan-500/30" />

                  <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2">
                            <span className="text-[10px] text-cyan-500/80 font-mono tracking-wider uppercase">魔法</span>
                            <span className="text-xs text-slate-300 font-display font-bold">SLOTS</span>
                      </div>
                      <div className="flex items-center gap-1">
                           {/* Visual Slots representation could go here, keeping text for now */}
                           <span className="text-cyan-400 font-mono font-bold">{stats.魔法栏位?.已使用 ?? 0}</span>
                           <span className="text-slate-500">/</span>
                           <span className="text-slate-400 font-mono">{stats.魔法栏位?.上限 ?? 0}</span>
                      </div>
                  </div>
                  
                  {/* Progress Bar Visual */}
                  <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden flex gap-0.5">
                        {Array.from({ length: stats.魔法栏位?.上限 ?? 3 }).map((_, i) => (
                            <div 
                                key={i}
                                className={`flex-1 h-full transition-all ${i < (stats.魔法栏位?.已使用 ?? 0) ? 'bg-cyan-500 shadow-[0_0_2px_rgba(6,182,212,0.8)]' : 'bg-slate-700/30'}`}
                            />
                        ))}
                  </div>

                  {(stats.魔法栏位?.扩展来源 && stats.魔法栏位.扩展来源.length > 0) && (
                      <div className="text-[9px] text-slate-500 mt-2 font-mono truncate">
                          来源: <span className="text-slate-400">{stats.魔法栏位.扩展来源.join(', ')}</span>
                      </div>
                  )}
               </div>
          </div>

          {/* Development Abilities */}
          <CollapsibleSection title="发展能力" icon={<Zap size={12}/>} defaultOpen={false}>
              {stats.发展能力 && stats.发展能力.length > 0 ? (
                  <div className="space-y-2">
                      {stats.发展能力.map((da, i) => (
                          <div key={i} className="bg-white/5 border border-white/5 px-3 py-2 text-zinc-300 rounded-sm hover:border-white/20 transition-colors">
                              <div className="flex items-center justify-between">
                                  <span className="text-sm font-bold truncate">{da.名称 || "Unknown"}</span>
                                  <span className="font-mono text-amber-500 font-bold">{da.等级 || 'I'}</span>
                              </div>
                              <div className="text-[10px] text-zinc-400 mt-1">
                                  类型: {da.类型 || '未分类'}
                              </div>
                              {da.效果 && (
                                  <div className="text-[10px] text-purple-200 mt-1">
                                      效果: {da.效果}
                                  </div>
                              )}
                              {da.解锁条件 && (
                                  <div className="text-[9px] text-zinc-400 mt-1">
                                      解锁条件: {da.解锁条件}
                                  </div>
                              )}
                          </div>
                      ))}
                  </div>
              ) : (
                  <div className="text-[10px] text-zinc-600 italic px-2 py-1 bg-white/5 border border-white/5 border-dashed text-center">
                      暂无发展能力
                  </div>
              )}
          </CollapsibleSection>

          {/* Buffs & Curses */}
          {(stats.状态?.length > 0 || stats.诅咒?.length > 0) && (
              <div className="flex gap-2 flex-wrap px-1">
                  {stats.状态?.map((b, i) => (
                      <StatusBadge key={`b-${i}`} entry={b} variant="buff" />
                  ))}
                  {stats.诅咒?.map((c, i) => (
                      <StatusBadge key={`c-${i}`} entry={c} variant="curse" />
                  ))}
              </div>
          )}

          {/* Equipment */}
          <CollapsibleSection title="装备" icon={<Shield size={12}/>} defaultOpen={false}>
              {stats.装备 && (
                  <div className="flex flex-col">
                      <SimpleEquipSlot label="主手" slotKey="主手" stats={stats} icon={<Sword size={12}/>} />
                      <SimpleEquipSlot label="副手" slotKey="副手" stats={stats} icon={<Shield size={12}/>} />
                      <SimpleEquipSlot label="头部" slotKey="头部" stats={stats} icon={<User size={12}/>} />
                      <SimpleEquipSlot label="身体" slotKey="身体" stats={stats} icon={<Shirt size={12}/>} />
                      <SimpleEquipSlot label="手部" slotKey="手部" stats={stats} icon={<Hand size={12}/>} />
                      <SimpleEquipSlot label="腿部" slotKey="腿部" stats={stats} icon={<User size={12}/>} />
                      <SimpleEquipSlot label="足部" slotKey="足部" stats={stats} icon={<Footprints size={12}/>} />
                      <SimpleEquipSlot label="饰品1" slotKey="饰品1" stats={stats} icon={<Star size={12}/>} />
                      <SimpleEquipSlot label="饰品2" slotKey="饰品2" stats={stats} icon={<Star size={12}/>} />
                      <SimpleEquipSlot label="饰品3" slotKey="饰品3" stats={stats} icon={<Star size={12}/>} />
                  </div>
              )}
          </CollapsibleSection>

      </div>
    </div>
  );
};
