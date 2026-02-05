import React, { useState, useMemo, useEffect } from 'react';
import { Shield, Sword, User, Gem, Zap, Sparkles, ChevronRight, AlertCircle, Star, LogOut, Beaker, Hammer, Cross } from 'lucide-react';
import { InventoryItem, Skill, MagicSpell, CharacterStats } from '../../../types';
import { getQualityLabel, getTypeLabel, isWeaponItem, isArmorItem, normalizeQuality } from '../../../utils/itemUtils';
import clsx from 'clsx';

interface CharacterViewProps {
  player: CharacterStats;
  inventory: InventoryItem[];
  onUnequipItem: (slotKey: string, itemName?: string, itemId?: string) => void;
  onClose?: () => void;
}

type CharTab = 'STATUS' | 'EQUIPMENT' | 'SKILLS' | 'MAGIC';

// Helper to format values
const formatValue = (value: any) => {
  if (Array.isArray(value)) return value.map(String).join(' / ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const normalizeTags = (tags?: string[] | string) => {
  if (!tags) return [];
  return Array.isArray(tags) ? tags.map(String) : [String(tags)];
};

const formatCost = (cost: any) => {
  if (cost === undefined || cost === null || cost === '') return undefined;
  if (typeof cost === 'object') {
    const parts: string[] = [];
    if (cost.精神 !== undefined && cost.精神 !== null && cost.精神 !== '') parts.push(`MP ${cost.精神}`);
    if (cost.体力 !== undefined && cost.体力 !== null && cost.体力 !== '') parts.push(`体力 ${cost.体力}`);
    if (cost.代价) parts.push(`代价 ${cost.代价}`);
    return parts.join(' / ');
  }
  return String(cost);
};

const getRarityConfig = (quality: string = 'Common') => {
    switch(normalizeQuality(quality)) {
        case 'Legendary': return { 
            border: 'border-yellow-500', 
            text: 'text-yellow-400', 
            bg: 'bg-yellow-500/10',
            glow: 'shadow-[0_0_8px_rgba(234,179,8,0.3)]',
            badge: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
        };
        case 'Epic': return { 
            border: 'border-amber-500', 
            text: 'text-amber-400', 
            bg: 'bg-amber-500/10',
            glow: 'shadow-[0_0_8px_rgba(245,158,11,0.3)]',
            badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30'
        };
        case 'Rare': return { 
            border: 'border-blue-500', 
            text: 'text-cyan-400', 
            bg: 'bg-blue-500/10',
            glow: 'shadow-[0_0_8px_rgba(59,130,246,0.3)]',
            badge: 'bg-blue-500/20 text-cyan-300 border-blue-500/30'
        };
        case 'Broken': return { 
            border: 'border-red-600', 
            text: 'text-red-400', 
            bg: 'bg-red-900/10',
            glow: 'shadow-[0_0_8px_rgba(220,38,38,0.3)]',
            badge: 'bg-red-500/20 text-red-300 border-red-500/30'
        };
        case 'Pristine': return { 
            border: 'border-white', 
            text: 'text-white', 
            bg: 'bg-white/5',
            glow: 'shadow-[0_0_6px_rgba(255,255,255,0.1)]',
            badge: 'bg-white/10 text-zinc-200 border-white/20'
        };
        default: return { 
            border: 'border-zinc-600', 
            text: 'text-zinc-300', 
            bg: 'bg-white/5',
            glow: 'shadow-none',
            badge: 'bg-zinc-800 text-zinc-400 border-zinc-700'
        };
    }
};

export const CharacterView: React.FC<CharacterViewProps> = ({ 
    player, 
    inventory, 
    onUnequipItem,
    onClose 
}) => {
  const [activeTab, setActiveTab] = useState<CharTab>('EQUIPMENT');
  
  // Equipment State
  const equipSlots = [
    { key: '主手', label: '主手武器', icon: <Sword size={16}/> },
    { key: '副手', label: '副手武器', icon: <Shield size={16}/> },
    { key: '头部', label: '头部', icon: <User size={16}/> },
    { key: '身体', label: '身体', icon: <Shield size={16}/> },
    { key: '手部', label: '手部', icon: <Shield size={16}/> },
    { key: '腿部', label: '腿部', icon: <User size={16}/> },
    { key: '足部', label: '足部', icon: <User size={16}/> },
    { key: '饰品1', label: '饰品 1', icon: <Gem size={16}/> },
    { key: '饰品2', label: '饰品 2', icon: <Gem size={16}/> },
    { key: '饰品3', label: '饰品 3', icon: <Gem size={16}/> }
  ];
  const [activeEquipSlot, setActiveEquipSlot] = useState<string>(equipSlots[0].key);
  
  // Resolve active item for Equipment Tab
  const slotItem = useMemo(() => {
      const itemName = player.装备?.[activeEquipSlot];
      if (itemName) {
          const byName = inventory.find(i => i.名称 === itemName);
          if (byName) return { item: byName, label: itemName };
      }
      const bySlot = inventory.find(i => i.已装备 && i.装备槽位 === activeEquipSlot);
      if (bySlot) return { item: bySlot, label: bySlot.名称 };
      if (itemName) return { item: null, label: itemName };
      return { item: null, label: '' };
  }, [activeEquipSlot, player.装备, inventory]);

  // --- Render Functions ---

  const renderEquipmentTab = () => {
      const rarityStyle = slotItem.item ? getRarityConfig(slotItem.item.品质 || slotItem.item.稀有度) : getRarityConfig('Common');

      return (
      <div className="flex flex-col md:flex-row h-full">
            {/* Slot List */}
            <div className="w-full md:w-56 bg-zinc-950/50 border-r border-white/10 p-3 overflow-y-auto custom-scrollbar space-y-2">
                <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-2 px-2">装备槽位</div>
                {equipSlots.map((slot) => {
                    const itemName = player.装备?.[slot.key];
                    const isActive = activeEquipSlot === slot.key;
                    const isEquipped = !!itemName;
                    
                    return (
                        <button
                            key={slot.key}
                            type="button"
                            onClick={() => setActiveEquipSlot(slot.key)}
                            className={clsx(
                                "w-full flex items-center gap-3 p-3 text-left transition-all rounded-sm relative overflow-hidden group",
                                // Socket Metaphor: concave look
                                "shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)] bg-[#0a0a0f] border border-zinc-800",
                                isActive 
                                    ? "border-blue-500/50" 
                                    : "hover:border-zinc-600"
                            )}
                        >
                            {/* Active Highlight */}
                            {isActive && <div className="absolute inset-0 bg-gradient-to-r from-blue-900/40 to-transparent pointer-events-none" />}
                            {isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500" />}

                            <div className={clsx(
                                "w-8 h-8 flex items-center justify-center rounded-sm transition-colors relative z-10",
                                isEquipped ? "text-blue-300 drop-shadow-[0_0_5px_rgba(59,130,246,0.5)]" : "text-zinc-700"
                            )}>
                                {slot.icon}
                            </div>
                            
                            <div className="flex-1 min-w-0 relative z-10">
                                <div className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider mb-0.5">{slot.label}</div>
                                <div className={clsx("text-xs truncate font-medium", isEquipped ? "text-white" : "text-zinc-700 italic")}>
                                    {itemName || 'Empty'}
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* Detail Panel */}
            <div className="flex-1 bg-[#0a0a0f] p-0 relative overflow-hidden flex flex-col items-center justify-center">
                 {/* Background Fx */}
                 <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-transparent to-black/80 pointer-events-none" />
                 
                 {slotItem.item ? (
                     <div className="w-full h-full flex flex-col relative z-10">
                         {/* Dynamic Backdrop */}
                         <div className={clsx("absolute top-0 right-0 w-96 h-96 blur-[100px] opacity-10 pointer-events-none", rarityStyle.bg)} />

                         {/* Header */}
                         <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-6">
                             {/* Hero Icon */}
                             <div className="relative w-40 h-40 flex items-center justify-center group cursor-pointer">
                                 {/* Magic Circle */}
                                 <div className="absolute inset-0 border border-white/10 rounded-full animate-[spin_20s_linear_infinite] opacity-30" />
                                 <div className="absolute inset-4 border border-dashed border-white/10 rounded-full animate-[spin_25s_linear_infinite_reverse] opacity-20" />
                                 
                                 <div className={clsx("relative z-10 scale-[2.0] drop-shadow-[0_0_20px_rgba(0,0,0,0.8)] transition-transform hover:scale-[2.2]", rarityStyle.text)}>
                                    {isWeaponItem(slotItem.item) ? <Sword size={32} /> : 
                                     isArmorItem(slotItem.item) ? <Shield size={32} /> : 
                                     <Gem size={32} />}
                                 </div>
                             </div>

                             <div className="text-center space-y-2">
                                 <h2 className="text-3xl font-serif font-bold text-white tracking-wide">{slotItem.label}</h2>
                                 <div className="flex items-center justify-center gap-2">
                                     <span className={clsx("text-[10px] uppercase px-2 py-0.5 rounded-full border", rarityStyle.badge)}>
                                         {getQualityLabel(slotItem.item.品质 || 'Common')}
                                     </span>
                                     <span className="text-[10px] uppercase px-2 py-0.5 rounded-full border border-white/10 bg-white/5 text-zinc-400">
                                         {getTypeLabel(slotItem.item.类型)}
                                     </span>
                                     {slotItem.item.等级需求 && <span className="text-[10px] uppercase px-2 py-0.5 text-zinc-500">Lv.{slotItem.item.等级需求}</span>}
                                 </div>
                             </div>

                             {/* Lore */}
                             <div className="max-w-md text-center text-zinc-500 italic font-serif text-sm leading-relaxed relative">
                                 <span className="opacity-30 absolute -left-4 -top-2 text-2xl">"</span>
                                 {slotItem.item.描述 || 'No legends are told about this item.'}
                                 <span className="opacity-30 absolute -right-4 -bottom-4 text-2xl">"</span>
                             </div>
                         </div>

                         {/* Footer Stats & Actions */}
                         <div className="bg-[#0f111a] border-t border-white/10 p-6 flex flex-col md:flex-row gap-6 items-end shrink-0">
                             {/* Stats */}
                             <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                                {slotItem.item.攻击力 !== undefined && (
                                    <div className="bg-black/40 border border-white/5 p-3 rounded-sm flex flex-col gap-1">
                                        <div className="text-[10px] text-zinc-500 uppercase flex items-center gap-1"><Sword size={10}/> Attack</div>
                                        <div className="text-xl font-mono text-red-400 font-bold">{slotItem.item.攻击力}</div>
                                    </div>
                                )}
                                {slotItem.item.防御力 !== undefined && (
                                    <div className="bg-black/40 border border-white/5 p-3 rounded-sm flex flex-col gap-1">
                                        <div className="text-[10px] text-zinc-500 uppercase flex items-center gap-1"><Shield size={10}/> Defense</div>
                                        <div className="text-xl font-mono text-blue-400 font-bold">{slotItem.item.防御力}</div>
                                    </div>
                                )}
                                {/* Durability */}
                               {slotItem.item.耐久 !== undefined && (
                                    <div className="bg-black/40 border border-white/5 p-3 rounded-sm flex flex-col gap-1 col-span-2">
                                        <div className="flex justify-between text-[10px] text-zinc-500 uppercase">
                                            <span className="flex items-center gap-1"><Hammer size={10}/> Durability</span>
                                            <span className={slotItem.item.耐久 < 20 ? 'text-red-500' : 'text-zinc-400'}>{slotItem.item.耐久}/{slotItem.item.最大耐久 ?? 100}</span>
                                        </div>
                                        <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-1">
                                            <div 
                                                className={clsx("h-full", slotItem.item.耐久 < 20 ? "bg-red-500" : "bg-blue-500")} 
                                                style={{ width: `${Math.min(100, (slotItem.item.耐久 / (slotItem.item.最大耐久 || 100)) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                )}
                             </div>

                             {/* Action Button */}
                             <button
                                 onClick={() => onUnequipItem(activeEquipSlot, slotItem.label, slotItem.item?.id)}
                                 className="shrink-0 bg-amber-700 hover:bg-amber-600 text-white px-8 py-4 text-xs font-bold uppercase tracking-widest shadow-[0_0_5px_rgba(245,158,11,0.2)] hover:shadow-[0_0_10px_rgba(245,158,11,0.3)] hover:border-amber-400 transition-all flex items-center gap-2 border border-amber-500"
                             >
                                 <LogOut size={16} /> 卸下装备
                             </button>
                         </div>
                     </div>
                 ) : (
                     <div className="flex flex-col items-center justify-center opacity-30 text-zinc-500">
                         <div className="w-32 h-32 border-2 border-dashed border-zinc-700 rounded-full flex items-center justify-center mb-4">
                            <Shield size={48} />
                         </div>
                         <div className="text-2xl font-display uppercase tracking-widest text-[#1a1a20]">Slot Empty</div>
                     </div>
                 )}
            </div>
      </div>);
  };

  const renderSkillCard = (skill: Skill, index: number) => {
    const cost = formatCost(skill.消耗);
    const tags = [...normalizeTags(skill.标签), skill.稀有 ? '稀有' : null].filter(Boolean) as string[];

    return (
      <div key={skill.id || `${skill.名称}_${index}`} className="group relative bg-zinc-900/40 p-4 border border-zinc-800/60 hover:border-blue-600/60 hover:bg-zinc-900/80 transition-all overflow-hidden">
        <div className="absolute -right-3 -bottom-3 text-zinc-800/50 group-hover:text-blue-900/20 transition-colors transform rotate-12">
          <Zap size={60} />
        </div>

        <div className="relative z-10 flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-white font-display group-hover:text-blue-300 transition-colors">{skill.名称}</h3>
                {skill.稀有 && <Star className="text-yellow-500" size={10} fill="currentColor" />}
              </div>
              <div className="text-[9px] text-zinc-500 uppercase tracking-widest">
                  {skill.类别} {skill.等级 ? `Lv.${skill.等级}` : ''}
              </div>
            </div>
            {cost && (
              <span className="text-[9px] font-mono text-cyan-300/80 border border-cyan-900/50 px-1 py-0.5">
                {cost}
              </span>
            )}
          </div>

          {(skill.描述 || skill.效果) && (
            <div className="text-zinc-400 text-[10px] leading-relaxed mt-1 line-clamp-3">
              {skill.描述 || skill.效果}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderMagicCard = (spell: MagicSpell, index: number) => {
    const cost = formatCost(spell.消耗);
    
    return (
      <div key={spell.id || `${spell.名称}_${index}`} className="group relative bg-zinc-900/40 p-4 border border-zinc-800/60 hover:border-cyan-500/60 hover:bg-zinc-900/80 transition-all overflow-hidden">
        <div className="absolute -right-3 -bottom-3 text-zinc-800/50 group-hover:text-cyan-900/20 transition-colors transform rotate-12">
          <Sparkles size={60} />
        </div>

        <div className="relative z-10 flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-white font-display group-hover:text-cyan-300 transition-colors">{spell.名称}</h3>
                {spell.稀有 && <Star className="text-yellow-500" size={10} fill="currentColor" />}
              </div>
              <div className="text-[9px] text-zinc-500 uppercase tracking-widest">
                  {[spell.类别, spell.属性].filter(Boolean).join(' / ')}
              </div>
            </div>
            {cost && (
              <span className="text-[9px] font-mono text-cyan-300/80 border border-cyan-900/50 px-1 py-0.5">
                {cost}
              </span>
            )}
          </div>

          {spell.咏唱 && (
             <div className="my-1 border-l-2 border-cyan-800 pl-2 text-[9px] text-cyan-100/60 italic font-serif truncate">
                "{spell.咏唱}"
             </div>
          )}

          {(spell.描述 || spell.效果) && (
            <div className="text-zinc-400 text-[10px] leading-relaxed line-clamp-3">
              {spell.描述 || spell.效果}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderListTab = (type: 'SKILL' | 'MAGIC') => {
      const list = type === 'SKILL' ? (player.技能 || []) : (player.魔法 || []);
      const emptyText = type === 'SKILL' ? '暂无技能' : '暂无魔法';
      
      return (
          <div className="p-4 h-full overflow-y-auto custom-scrollbar bg-black/20">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
                  {list.length > 0 ? (
                      type === 'SKILL' 
                        ? list.map((s, i) => renderSkillCard(s as Skill, i))
                        : list.map((m, i) => renderMagicCard(m as MagicSpell, i))
                  ) : (
                      <div className="col-span-full text-center text-zinc-600 font-display text-lg py-20 border-2 border-dashed border-zinc-900">
                          {emptyText}
                      </div>
                  )}
              </div>
          </div>
      );
  };

  const renderStatusTab = () => (
      <div className="p-4 md:p-8 h-full overflow-y-auto custom-scrollbar bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] flex flex-col items-center">
           <div className="max-w-4xl w-full space-y-6">
               {/* Header Section */}
               <div className="flex flex-col md:flex-row items-center gap-6 border-b border-white/10 pb-6">
                   <div className="w-20 h-20 md:w-32 md:h-32 bg-zinc-900 border-2 border-amber-500/50 overflow-hidden shadow-[0_0_30px_rgba(180,135,61,0.2)] shrink-0 rounded-full">
                       {player.头像 ? (
                           <img src={player.头像} alt="Avatar" className="w-full h-full object-cover" />
                       ) : (
                           <div className="w-full h-full flex items-center justify-center text-zinc-700">
                               <User size={40} />
                           </div>
                       )}
                   </div>
                   <div className="text-center md:text-left space-y-2">
                       <h1 className="text-4xl md:text-5xl font-display text-white tracking-tight">{player.姓名}</h1>
                       <div className="flex flex-wrap justify-center md:justify-start gap-4 text-xs md:text-sm text-zinc-400 font-mono">
                           <span className="text-amber-400 border border-amber-900/50 bg-amber-900/10 px-2 py-0.5 rounded-sm">LV.{player.等级}</span>
                           <span className="text-zinc-300">{player.种族 || '人类'}</span>
                           <span className="italic opacity-50">{player.称号 || '新手冒险者'}</span>
                       </div>
                   </div>
                   <div className="md:ml-auto text-center md:text-right w-full md:w-auto p-4 bg-zinc-900/30 border border-white/5 rounded-lg">
                       <div className="text-[10px] uppercase text-zinc-500 tracking-widest mb-2 font-bold">Vitals</div>
                       <div className="flex justify-center md:justify-end gap-6 md:block md:space-y-1">
                            <div className="text-lg text-green-400 font-mono font-bold flex items-center gap-2 md:justify-end">
                                <span className="text-[10px] text-zinc-600">HP</span> {player.生命值}/{player.最大生命值}
                            </div>
                            <div className="text-lg text-blue-400 font-mono font-bold flex items-center gap-2 md:justify-end">
                                <span className="text-[10px] text-zinc-600">MP</span> {player.精神力}/{player.最大精神力}
                            </div>
                       </div>
                   </div>
               </div>

               {/* Stats Grid */}
               <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                   {[
                       { label: '力量', val: player.能力值?.力量 ?? player.力量, grade: 'I' },
                       { label: '耐久', val: player.能力值?.耐久 ?? player.耐久, grade: 'I' },
                       { label: '灵巧', val: player.能力值?.灵巧 ?? player.灵巧, grade: 'I' },
                       { label: '敏捷', val: player.能力值?.敏捷 ?? player.敏捷, grade: 'I' },
                       { label: '魔力', val: player.能力值?.魔力 ?? player.魔力, grade: 'I' },
                       { label: '幸运', val: player.幸运 || 'E', grade: '-' } // Luck is special
                   ].map(stat => (
                       <div key={stat.label} className="bg-zinc-900/40 p-3 border border-zinc-800 flex flex-col items-center justify-center gap-1 hover:border-amber-600/50 hover:bg-amber-900/10 transition-colors group">
                           <span className="text-[9px] uppercase text-zinc-500 tracking-widest group-hover:text-amber-400 transition-colors">{stat.label}</span>
                           <span className="text-3xl font-display text-white group-hover:scale-110 transition-transform">{typeof stat.val === 'number' ? stat.val : stat.val}</span>
                       </div>
                   ))}
               </div>
               
               {/* Detailed Info */}
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-zinc-900/30 p-4 border border-zinc-800">
                        <h3 className="text-[10px] uppercase text-amber-500 tracking-widest mb-3 border-b border-zinc-800 pb-1 font-bold">状态效果</h3>
                        <div className="space-y-1">
                            {player.状态 && player.状态.length > 0 ? (
                                player.状态.map((s, i) => (
                                    <div key={i} className="flex justify-between text-xs items-center p-1 bg-zinc-900/50 mb-1">
                                        <span className="text-zinc-300">{typeof s === 'string' ? s : s.名称}</span>
                                        <AlertCircle size={10} className="text-amber-500"/>
                                    </div>
                                ))
                            ) : (
                                <span className="text-zinc-600 italic text-xs">无异常状态。</span>
                            )}
                        </div>
                    </div>
                    <div className="bg-zinc-900/30 p-4 border border-zinc-800">
                        <h3 className="text-[10px] uppercase text-amber-500 tracking-widest mb-3 border-b border-zinc-800 pb-1 font-bold">恩惠情报</h3>
                        <div className="space-y-2 text-xs">
                             <div className="flex justify-between items-center">
                                <span className="text-zinc-500">所属眷族</span>
                                <span className="text-white font-bold text-sm">{player.眷族 || '无'}</span>
                             </div>
                             <div className="flex justify-between items-center">
                                <span className="text-zinc-500">状态更新</span>
                                <span className="text-zinc-400 italic">需主神协助</span>
                             </div>
                        </div>
                    </div>
               </div>
           </div>
      </div>
  );

  return (
    <div className="w-full h-full flex flex-col md:flex-row overflow-hidden bg-[#050508] animate-in fade-in duration-300">
        
        {/* Sidebar Nav - Compact */}
        <div className="md:w-40 bg-zinc-950 border-r border-white/5 flex flex-col z-20 shadow-xl shrink-0">
             <div className="p-4 bg-gradient-to-r from-blue-900/10 to-transparent border-b border-white/5">
                 <div className="flex items-center gap-2 text-zinc-100">
                     <User size={18} />
                     <h2 className="font-display uppercase tracking-widest text-sm font-bold">角色情报</h2>
                 </div>
             </div>
             
             <nav className="flex-1 p-2 space-y-1">
                 <button onClick={() => setActiveTab('STATUS')} className={clsx("w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-widest border-l-2 transition-all rounded-r-sm", activeTab === 'STATUS' ? 'bg-amber-900/20 border-amber-500 text-amber-200' : 'border-transparent text-zinc-500 hover:text-white hover:bg-zinc-900')}>
                     基本状态
                 </button>
                 <button onClick={() => setActiveTab('EQUIPMENT')} className={clsx("w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-widest border-l-2 transition-all rounded-r-sm", activeTab === 'EQUIPMENT' ? 'bg-blue-900/20 border-blue-500 text-blue-200' : 'border-transparent text-zinc-500 hover:text-white hover:bg-zinc-900')}>
                     装备配置
                 </button>
                 <button onClick={() => setActiveTab('SKILLS')} className={clsx("w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-widest border-l-2 transition-all rounded-r-sm", activeTab === 'SKILLS' ? 'bg-purple-900/20 border-purple-500 text-purple-200' : 'border-transparent text-zinc-500 hover:text-white hover:bg-zinc-900')}>
                     技能列表
                 </button>
                 <button onClick={() => setActiveTab('MAGIC')} className={clsx("w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-widest border-l-2 transition-all rounded-r-sm", activeTab === 'MAGIC' ? 'bg-cyan-900/20 border-cyan-500 text-cyan-200' : 'border-transparent text-zinc-500 hover:text-white hover:bg-zinc-900')}>
                     魔法咏唱
                 </button>
             </nav>

             {onClose && (
                <div className="p-2 border-t border-white/5">
                    <button onClick={onClose} className="w-full flex items-center justify-center gap-2 p-2 text-zinc-500 hover:text-white hover:bg-red-900/20 transition-colors uppercase text-[10px] font-bold border border-transparent hover:border-red-900/30 rounded-sm">
                        <LogOut size={12} /> 关闭面板
                    </button>
                </div>
             )}
        </div>

        {/* Content Area */}
        <div className="flex-1 relative overflow-hidden bg-[#050508]">
             {activeTab === 'STATUS' && renderStatusTab()}
             {activeTab === 'EQUIPMENT' && renderEquipmentTab()}
             {activeTab === 'SKILLS' && renderListTab('SKILL')}
             {activeTab === 'MAGIC' && renderListTab('MAGIC')}
        </div>
    </div>
  );
};
