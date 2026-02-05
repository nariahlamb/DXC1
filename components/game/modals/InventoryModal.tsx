import React, { useState, useMemo, useEffect } from 'react';
import { Package, Shield, Sword, Box, Gem, ArrowRightCircle, LogOut, Beaker, Leaf, Sparkles, Zap, Hammer } from 'lucide-react';
import { InventoryItem } from '../../../types';
import { getItemCategory, getDefaultEquipSlot, getTypeLabel, normalizeQuality, getQualityLabel, isWeaponItem, isArmorItem } from '../../../utils/itemUtils';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[];
  equipment: { [key: string]: string };
  initialTab?: string;
  onEquipItem: (item: InventoryItem) => void;
  onUnequipItem: (slotKey: string, itemName?: string, itemId?: string) => void;
  onUseItem: (item: InventoryItem) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
    isOpen,
    onClose,
    items,
    equipment,
    initialTab = 'ALL',
    onEquipItem,
    onUnequipItem,
    onUseItem
}) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  // Merge equipped items logic
  const allItems = useMemo(() => {
      const safeItems = Array.isArray(items) ? items : [];
      const safeEquipment = equipment || {};

      const equippedList: InventoryItem[] = [];
      Object.entries(safeEquipment).forEach(([slot, itemName]) => {
          if (itemName) {
              const existsInInventory = safeItems.some(i => i.名称 === itemName);
              if (!existsInInventory) {
                  equippedList.push({
                      id: `equipped-${slot}`,
                      名称: itemName as string,
                      描述: '当前已装备',
                      数量: 1,
                      类型: slot === '主手' || slot === '副手' ? 'weapon' : 'armor',
                      品质: 'Common',
                      已装备: true,
                      装备槽位: slot
                  });
              }
          }
      });
      return [...safeItems, ...equippedList];
  }, [items, equipment]);

  const TAB_LABELS: Record<string, string> = {
      'ALL': '全部',
      'WEAPON': '武器',
      'ARMOR': '防具',
      'CONSUMABLE': '消耗',
      'MATERIAL': '素材',
      'KEY_ITEM': '重要',
      'LOOT': '掉落',
      'OTHER': '杂项'
  };

  const categories = useMemo(() => {
      const cats = new Set<string>(['ALL']);
      allItems.forEach(item => {
          cats.add(getItemCategory(item));
      });
      return Array.from(cats);
  }, [allItems]);

  useEffect(() => {
    if (isOpen) {
        if (!categories.includes(activeTab) && activeTab !== 'ALL') {
            setActiveTab('ALL');
        } else if (initialTab && categories.includes(initialTab)) {
            setActiveTab(initialTab);
        }
        setSelectedItem(null);
    }
  }, [isOpen, categories, initialTab]);

  const filteredItems = useMemo(() => {
      let filtered = allItems;
      if (activeTab !== 'ALL') {
          filtered = allItems.filter(i => getItemCategory(i) === activeTab);
      }
      return filtered.sort((a, b) => {
          if (a.已装备 !== b.已装备) return a.已装备 ? -1 : 1;
          return 0;
      });
  }, [allItems, activeTab]);

  const getItemIcon = (item: InventoryItem, size: number = 24) => {
      const cat = getItemCategory(item);
      const props = { size, className: "text-zinc-200" };

      if (isWeaponItem(item)) return <Sword {...props} />;
      if (isArmorItem(item)) return <Shield {...props} />;
      if (cat === 'LOOT') return <Gem {...props} />;
      if (cat === 'CONSUMABLE') return <Beaker {...props} />;
      if (cat === 'MATERIAL') return <Leaf {...props} />;
      if (cat === 'KEY_ITEM') return <Box {...props} />;
      return <Package {...props} />;
  };

  const getRarityConfig = (quality: string = 'Common') => {
      switch(normalizeQuality(quality)) {
          case 'Legendary': return {
              text: 'text-yellow-400',
              bg: 'bg-yellow-500',
              border: 'border-yellow-500',
              shadow: 'shadow-yellow-500/20',
              gradient: 'from-yellow-900/40 to-yellow-900/10'
          };
          case 'Epic': return {
              text: 'text-purple-400',
              bg: 'bg-purple-500',
              border: 'border-purple-500',
              shadow: 'shadow-purple-500/20',
              gradient: 'from-purple-900/40 to-purple-900/10'
          };
          case 'Rare': return {
              text: 'text-cyan-400',
              bg: 'bg-cyan-500',
              border: 'border-cyan-500',
              shadow: 'shadow-cyan-500/20',
              gradient: 'from-cyan-900/40 to-cyan-900/10'
          };
          case 'Broken': return {
              text: 'text-red-400',
              bg: 'bg-red-500',
              border: 'border-red-500',
              shadow: 'shadow-red-500/20',
              gradient: 'from-red-900/40 to-red-900/10'
          };
          default: return {
              text: 'text-slate-400',
              bg: 'bg-slate-500',
              border: 'border-slate-600',
              shadow: 'shadow-slate-500/10',
              gradient: 'from-slate-800/40 to-slate-900/10'
          };
      }
  };

  const handleAction = (type: 'equip' | 'unequip' | 'use') => {
      if (!selectedItem) return;
      if (type === 'equip') onEquipItem(selectedItem);
      if (type === 'unequip') {
          const slot = selectedItem.装备槽位 || getDefaultEquipSlot(selectedItem);
          onUnequipItem(slot, selectedItem.名称, selectedItem.id);
      }
      if (type === 'use') onUseItem(selectedItem);
  };

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="战术背包"
        icon={<Package size={20} />}
        size="xl"
        theme="monitor"
        className="flex flex-col h-full overflow-hidden bg-zinc-950 border-none"
    >
        <div className="flex flex-1 overflow-hidden">
            {/* Sidebar (Darkest Layer) */}
            <div className="hidden md:flex flex-col w-48 bg-[#050508] border-r border-white/5 shrink-0 overflow-y-auto custom-scrollbar p-3">
                <div className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase mb-4 px-2">分类索引</div>
                <div className="space-y-2">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setActiveTab(cat)}
                            className={clsx(
                                "w-full text-left px-4 py-2.5 text-[11px] font-bold tracking-wider rounded-full transition-all duration-300 relative overflow-hidden group font-ui",
                                activeTab === cat
                                    ? "bg-hestia-blue-900/40 text-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.2)]"
                                    : "text-slate-500 hover:text-slate-300 hover:bg-white/5"
                            )}
                        >
                             <span className="relative z-10 flex justify-between items-center">
                                {TAB_LABELS[cat] || cat}
                                {activeTab === cat && <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full shadow-[0_0_5px_cyan]" />}
                             </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Mobile Tabs */}
            <div className="md:hidden flex overflow-x-auto border-b border-white/5 bg-[#050508] shrink-0 p-2 gap-2">
                {categories.map(cat => (
                    <button
                        key={cat}
                        onClick={() => setActiveTab(cat)}
                        className={clsx(
                            "px-4 py-2 text-xs font-bold tracking-wider whitespace-nowrap rounded-full transition-colors",
                            activeTab === cat
                                ? "bg-hestia-blue-900/40 text-cyan-300 border border-cyan-500/30"
                                : "text-slate-500 bg-white/5"
                        )}
                    >
                        {TAB_LABELS[cat] || cat}
                    </button>
                ))}
            </div>

            {/* Item Grid (Mid Layer) */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-[#0a0a0f] relative">
                 {/* Background Pattern */}
                 <div className="absolute inset-0 opacity-[0.05] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 relative z-10">
                    {filteredItems.length > 0 ? filteredItems.map((item) => {
                        const quality = item.品质 || item.稀有度 || 'Common';
                        const rarityStyle = getRarityConfig(quality);
                        const isSelected = selectedItem?.id === item.id;
                        const isBroken = (item.耐久 ?? 1) <= 0;
                        const primaryStat = item.攻击力 ? { label: 'ATK', val: item.攻击力, icon: Sword } :
                                            item.防御力 ? { label: 'DEF', val: item.防御力, icon: Shield } :
                                            item.恢复量 ? { label: 'HP', val: item.恢复量, icon: Beaker } : null;

                        return (
                            <div
                                key={item.id}
                                onClick={() => setSelectedItem(item)}
                                className={clsx(
                                    "group relative flex flex-col h-40 cursor-pointer transition-all duration-200 select-none overflow-hidden",
                                    "bg-[#0a0a0c] hover:bg-[#121216]",
                                    "border",
                                    isSelected 
                                        ? `border-opacity-100 ${rarityStyle.border} ring-1 ring-${rarityStyle.border.split('-')[1]}-500` 
                                        : `border-white/10 hover:border-white/20`,
                                    "rounded-sm" // Tactical square corners
                                )}
                            >
                                {/* Active Selection Indicator */}
                                {isSelected && (
                                    <div className={`absolute inset-0 bg-${rarityStyle.bg}/5 pointer-events-none`} />
                                )}

                                {/* Card Header */}
                                <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/5 bg-black/20">
                                    <div className="flex items-center gap-1.5">
                                        <div className={`w-1.5 h-1.5 rounded-sm ${rarityStyle.bg}`} />
                                        <span className={`text-[9px] font-bold uppercase tracking-wider ${rarityStyle.text}`}>
                                            {isWeaponItem(item) ? 'OP-Weap' : isArmorItem(item) ? 'OP-Gear' : getItemCategory(item)}
                                        </span>
                                    </div>
                                    {item.已装备 && ( 
                                        <div className="flex items-center gap-1 text-[9px] font-bold text-cyan-400 bg-cyan-950/50 px-1.5 py-0.5 rounded-sm border border-cyan-500/30">
                                            <span>E</span>
                                        </div>
                                    )}
                                </div>

                                {/* Card Body - Icon Area */}
                                <div className={`flex-1 relative flex items-center justify-center bg-gradient-to-b ${rarityStyle.gradient} opacity-80 group-hover:opacity-100 transition-opacity`}>
                                    <div className={`transition-transform duration-300 group-hover:scale-110 drop-shadow-lg ${isBroken ? 'opacity-50 grayscale' : ''}`}>
                                        {getItemIcon(item, 42)}
                                    </div>
                                    {/* Quantity Overlay */}
                                    {item.数量 > 1 && (
                                        <div className="absolute bottom-1 right-1 text-[10px] font-mono font-bold text-white bg-black/60 px-1 rounded backdrop-blur-sm border border-white/10">
                                            x{item.数量}
                                        </div>
                                    )}
                                </div>

                                {/* Card Footer - Info & Stats */}
                                <div className="p-2 bg-[#050508] border-t border-white/5 space-y-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <span className={`text-[11px] font-bold truncate leading-tight ${isSelected ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-200'}`}>
                                            {item.名称}
                                        </span>
                                    </div>
                                    
                                    <div className="flex items-center justify-between">
                                        {/* Primary Stat */}
                                        {primaryStat ? (
                                            <div className="flex items-center gap-1 text-zinc-500">
                                                <primaryStat.icon size={10} />
                                                <span className="text-[10px] font-mono font-bold text-zinc-300">{primaryStat.val}</span>
                                            </div>
                                        ) : (
                                            <div className="h-3" /> // Spacer
                                        )}

                                        {/* Level Requirement */}
                                        {item.等级需求 && (
                                            <span className="text-[9px] font-mono text-zinc-600">LV.{item.等级需求}</span>
                                        )}
                                    </div>
                                </div>

                                {/* Broken Overlay */}
                                {isBroken && (
                                    <div className="absolute inset-0 z-20 pointer-events-none bg-[repeating-linear-gradient(45deg,rgba(0,0,0,0),rgba(0,0,0,0)_10px,rgba(220,38,38,0.1)_10px,rgba(220,38,38,0.1)_20px)] border-2 border-red-500/50" />
                                )}
                            </div>
                        );
                    }) : (
                        <div className="col-span-full flex flex-col items-center justify-center py-32 opacity-30">
                            <Package size={48} className="mb-4 text-slate-700" strokeWidth={1} />
                            <span className="text-xs font-display text-slate-600 tracking-[0.2em] uppercase">Inventory Empty</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Detail Panel (Lightest Layer / Glass) */}
            <div className={clsx(
                "w-80 bg-zinc-900/60 border-l border-white/10 flex flex-col shrink-0 transition-all duration-300 backdrop-blur-xl absolute right-0 inset-y-0 z-30 shadow-2xl md:relative",
                selectedItem ? "translate-x-0 opacity-100" : "translate-x-full opacity-0 md:w-0 md:border-none md:overflow-hidden"
            )} style={{ width: selectedItem ? '20rem' : undefined }}>
                {selectedItem && (() => {
                    const quality = selectedItem.品质 || selectedItem.稀有度 || 'Common';
                    const rarityStyle = getRarityConfig(quality);

                    return (
                        <div className="flex flex-col h-full relative">
                            {/* Close Button (Mobile) */}
                            <button
                                onClick={() => setSelectedItem(null)}
                                className="md:hidden absolute top-4 left-4 z-50 p-2 bg-black/40 rounded-full text-slate-400"
                            >
                                <ArrowRightCircle className="rotate-180" size={20} />
                            </button>

                            {/* Hero Section */}
                            <div className="relative p-6 bg-white/5 border-b border-white/5">
                                <div className={clsx("absolute inset-0 opacity-10 pointer-events-none", rarityStyle.bg)} />
                                <div className="relative z-10 flex flex-col items-center">
                                    <div className="mb-4 relative group">
                                         <div className="absolute inset-0 bg-black/20 rounded-full blur-xl transform group-hover:scale-125 transition-transform duration-700" />
                                         <div className={clsx("relative z-10 scale-125 drop-shadow-2xl", rarityStyle.text)}>
                                            {getItemIcon(selectedItem, 48)}
                                         </div>
                                    </div>
                                    <h2 className="text-lg font-display font-bold text-white text-center leading-tight mb-2 tracking-wide">
                                        {selectedItem.名称}
                                    </h2>
                                    <div className="flex gap-2">
                                        <span className={clsx("text-[9px] font-bold uppercase px-2 py-0.5 rounded-sm border backdrop-blur-md tracking-wider", rarityStyle.text, rarityStyle.border, "bg-black/40")}>
                                            {getQualityLabel(quality)}
                                        </span>
                                        <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-sm border border-white/10 bg-white/5 text-zinc-400 tracking-wider">
                                            {getTypeLabel(selectedItem.类型)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Scrollable Content */}
                            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
                                {/* Lore */}
                                <div className="text-zinc-500 text-xs font-serif italic leading-relaxed text-center relative px-4">
                                    <span className="absolute left-0 top-0 opacity-20 text-2xl">"</span>
                                    {selectedItem.描述 || 'No description available.'}
                                    <span className="absolute right-0 bottom-0 opacity-20 text-2xl">"</span>
                                </div>

                                {/* Stats */}
                                <div className="space-y-3">
                                    <div className="text-[10px] uppercase text-cyan-500/60 tracking-wider font-bold mb-2 flex items-center gap-2">
                                        <div className="h-px bg-cyan-900/30 flex-1"/>
                                        Statistics
                                        <div className="h-px bg-cyan-900/30 flex-1"/>
                                    </div>

                                    <div className="space-y-1.5">
                                        {selectedItem.攻击力 !== undefined && (
                                            <div className="flex items-center justify-between bg-black/20 border border-white/5 px-3 py-2 rounded-sm">
                                                <span className="text-[10px] text-zinc-500 uppercase tracking-wider flex items-center gap-2">Attack</span>
                                                <span className="text-red-400 font-mono font-bold text-sm">+{selectedItem.攻击力}</span>
                                            </div>
                                        )}
                                        {selectedItem.防御力 !== undefined && (
                                            <div className="flex items-center justify-between bg-black/20 border border-white/5 px-3 py-2 rounded-sm">
                                                <span className="text-[10px] text-zinc-500 uppercase tracking-wider flex items-center gap-2">Defense</span>
                                                <span className="text-blue-400 font-mono font-bold text-sm">+{selectedItem.防御力}</span>
                                            </div>
                                        )}
                                        {selectedItem.恢复量 !== undefined && (
                                            <div className="flex items-center justify-between bg-black/20 border border-white/5 px-3 py-2 rounded-sm">
                                                <span className="text-[10px] text-zinc-500 uppercase tracking-wider flex items-center gap-2">Recovery</span>
                                                <span className="text-emerald-400 font-mono font-bold text-sm">{selectedItem.恢复量}</span>
                                            </div>
                                        )}
                                        <div className="flex items-center justify-between bg-black/20 border border-white/5 px-3 py-2 rounded-sm">
                                            <span className="text-[10px] text-zinc-500 uppercase tracking-wider flex items-center gap-2">Value</span>
                                            <span className="text-amber-400 font-mono font-bold text-sm">{selectedItem.价值 ?? 0} <span className="text-[9px] text-amber-600/70">G</span></span>
                                        </div>
                                    </div>
                                </div>

                                {/* Durability */}
                                {selectedItem.耐久 !== undefined && (
                                    <div className="space-y-1">
                                        <div className="flex justify-between text-[9px] uppercase text-zinc-500 font-bold">
                                            <span>Durability</span>
                                            <span className={selectedItem.耐久 < 20 ? 'text-red-500' : 'text-zinc-400'}>
                                                {selectedItem.耐久}/{selectedItem.最大耐久 ?? 100}
                                            </span>
                                        </div>
                                        <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                                            <div
                                                className={clsx("h-full transition-all duration-500", selectedItem.耐久 < 20 ? "bg-red-500" : "bg-cyan-500")}
                                                style={{ width: `${Math.min(100, (selectedItem.耐久 / (selectedItem.最大耐久 || 100)) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Magic/Effects */}
                                {(selectedItem.效果 || selectedItem.魔剑) && (
                                    <div className="space-y-3 pt-2">
                                         {selectedItem.魔剑 && (
                                            <div className="bg-purple-900/10 border border-purple-500/20 p-3 rounded-sm">
                                                <div className="text-[9px] uppercase tracking-widest text-purple-400 mb-1 flex items-center gap-1">
                                                    <Sparkles size={10} /> Magic Sword
                                                </div>
                                                <div className="text-sm font-display text-purple-200 mb-1">{selectedItem.魔剑.魔法名称}</div>
                                                <div className="flex justify-between text-[10px] text-purple-300/60 font-mono">
                                                    <span>{selectedItem.魔剑.属性}</span>
                                                    <span>PWR {selectedItem.魔剑.威力}</span>
                                                </div>
                                            </div>
                                        )}

                                        {selectedItem.效果 && (
                                            <div className="pl-3 border-l-2 border-cyan-500/50 space-y-1">
                                                <div className="text-[9px] uppercase tracking-[0.2em] text-cyan-500/80 font-bold">Effect</div>
                                                <div className="text-xs text-zinc-300 leading-relaxed font-serif italic opacity-90">
                                                    {selectedItem.效果}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Footer Actions */}
                            <div className="p-4 bg-[#050508]/80 border-t border-white/5 backdrop-blur-md">
                                {(isWeaponItem(selectedItem) || isArmorItem(selectedItem)) && (
                                    selectedItem.已装备 ? (
                                        <button
                                            onClick={() => handleAction('unequip')}
                                            className="w-full bg-amber-950/30 hover:bg-amber-900/40 border border-amber-700/50 text-amber-500 hover:text-amber-200 py-3 text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 rounded-sm"
                                        >
                                            <LogOut size={14} /> Unequip
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => handleAction('equip')}
                                            className="w-full bg-cyan-600 hover:bg-cyan-500 text-white py-3 text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(8,145,178,0.3)] hover:shadow-[0_0_30px_rgba(8,145,178,0.5)] rounded-sm"
                                        >
                                            <Sparkles size={14} /> Equip
                                        </button>
                                    )
                                )}
                                {getItemCategory(selectedItem) === 'CONSUMABLE' && (
                                    <button
                                        onClick={() => handleAction('use')}
                                        className="w-full bg-emerald-700 hover:bg-emerald-600 text-white py-3 text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] rounded-sm"
                                    >
                                        <Zap size={14} /> Use Item
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })()}
            </div>
        </div>
    </ModalWrapper>
  );
};
