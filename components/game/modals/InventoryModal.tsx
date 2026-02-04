import React, { useState, useMemo, useEffect } from 'react';
import { Package, Shield, Sword, Box, Gem, ArrowRightCircle, LogOut, Beaker, Leaf, Star, Info, Sparkles, AlertCircle, Zap, Hammer } from 'lucide-react';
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
          // Sort by Equipped first, then Rarity maybe?
          if (a.已装备 !== b.已装备) return a.已装备 ? -1 : 1;
          return 0;
      });
  }, [allItems, activeTab]);

  // Set first item as selected if none selected
  useEffect(() => {
      if (!selectedItem && filteredItems.length > 0) {
          // Optional: Auto select first item? User might prefer empty state.
          // setSelectedItem(filteredItems[0]); 
      }
  }, [filteredItems, selectedItem]);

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
              border: 'border-yellow-500', 
              text: 'text-yellow-400', 
              bg: 'bg-yellow-500/10',
              glow: 'shadow-[0_0_20px_rgba(234,179,8,0.2)]',
              badge: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
          };
          case 'Epic': return { 
              border: 'border-amber-500', 
              text: 'text-amber-400', 
              bg: 'bg-amber-500/10',
              glow: 'shadow-[0_0_20px_rgba(245,158,11,0.2)]',
              badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30'
          };
          case 'Rare': return { 
              border: 'border-blue-500', 
              text: 'text-cyan-400', 
              bg: 'bg-blue-500/10',
              glow: 'shadow-[0_0_20px_rgba(59,130,246,0.2)]',
              badge: 'bg-blue-500/20 text-cyan-300 border-blue-500/30'
          };
          case 'Broken': return { 
              border: 'border-red-600', 
              text: 'text-red-400', 
              bg: 'bg-red-900/10',
              glow: 'shadow-[0_0_20px_rgba(220,38,38,0.2)]',
              badge: 'bg-red-500/20 text-red-300 border-red-500/30'
          };
          case 'Pristine': return { 
              border: 'border-white', 
              text: 'text-white', 
              bg: 'bg-white/5',
              glow: 'shadow-[0_0_15px_rgba(255,255,255,0.1)]',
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
        className="flex flex-col h-full overflow-hidden"
    >
        {/* Mobile Tabs */}
        <div className="md:hidden flex overflow-x-auto border-b border-white/5 bg-dungeon-black/40 shrink-0">
            {categories.map(cat => (
                <button
                    key={cat}
                    onClick={() => setActiveTab(cat)}
                    className={clsx(
                        "px-4 py-3 text-xs font-bold tracking-wider whitespace-nowrap transition-colors border-b-2 font-ui",
                        activeTab === cat
                            ? "border-hestia-blue-500 text-hestia-blue-400 bg-hestia-blue-900/10"
                            : "border-transparent text-slate-500 hover:text-slate-300"
                    )}
                >
                    {TAB_LABELS[cat] || cat}
                </button>
            ))}
        </div>

        <div className="flex flex-1 overflow-hidden">
            {/* Desktop Sidebar */}
            <div className="hidden md:flex flex-col w-40 border-r border-white/5 bg-dungeon-black/40 shrink-0 overflow-y-auto custom-scrollbar">
                <div className="p-2 space-y-1">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setActiveTab(cat)}
                            className={clsx(
                                "w-full text-left px-4 py-3 text-[11px] font-bold tracking-wider transition-all rounded-lg border border-transparent truncate flex items-center justify-between group font-ui",
                                activeTab === cat
                                    ? "bg-hestia-blue-900/20 text-hestia-blue-100 border-hestia-blue-500/30 shadow-inner"
                                    : "text-slate-500 hover:text-slate-300 hover:bg-white/5"
                            )}
                        >
                             <span>{TAB_LABELS[cat] || cat}</span>
                             {activeTab === cat && <div className="w-1.5 h-1.5 bg-hestia-blue-400 rounded-full shadow-[0_0_8px_rgba(56,189,248,0.8)] animate-pulse" />}
                        </button>
                    ))}
                </div>
            </div>

            {/* Item Grid */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-gradient-to-br from-[#0a0a0f] to-[#050508]">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-4">
                    {filteredItems.length > 0 ? filteredItems.map((item) => {
                        const quality = item.品质 || item.稀有度 || 'Common';
                        const rarityStyle = getRarityConfig(quality);
                        const isSelected = selectedItem?.id === item.id;
                        const isBroken = (item.耐久 ?? 1) <= 0;

                        return (
                            <div
                                key={item.id}
                                onClick={() => setSelectedItem(item)}
                                className={clsx(
                                    "group relative flex flex-col h-28 cursor-pointer transition-all duration-300 ease-out select-none overflow-hidden rounded-xl",
                                    "bg-[#0e1016] hover:bg-[#151720] hover:-translate-y-1",
                                    isSelected ? "ring-2 ring-hestia-blue-500/60 bg-[#151720] shadow-[0_0_25px_rgba(14,165,233,0.15)]" : "border border-white/5 hover:border-white/10",
                                    "shadow-lg"
                                )}
                            >
                                {/* Rarity Glow (Hover) */}
                                <div className={clsx("absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none duration-500", rarityStyle.bg)} />

                                {/* Equipped Indicator */}
                                {item.已装备 && (
                                    <div className="absolute top-2 right-2 z-20">
                                        <div className="w-2 h-2 bg-hestia-blue-400 rounded-full shadow-[0_0_8px_cyan] animate-pulse" />
                                    </div>
                                )}

                                <div className="flex flex-col h-full p-3 relative z-10">
                                    {/* Icon Area */}
                                    <div className="flex-1 flex items-center justify-center mb-2">
                                        <div className={clsx("relative transition-transform duration-300 group-hover:scale-110", isBroken && "opacity-50 grayscale")}>
                                            {getItemIcon(item, 32)}
                                            {/* Subtle Glow behind icon */}
                                            <div className={clsx("absolute inset-0 blur-xl opacity-20 scale-150", rarityStyle.bg)}></div>
                                        </div>
                                    </div>

                                    {/* Name & Count */}
                                    <div className="mt-auto">
                                        <h3 className={clsx(
                                            "text-xs font-bold truncate text-center mb-1 font-display tracking-wide",
                                            isSelected ? "text-white" : "text-slate-400 group-hover:text-slate-200",
                                            isBroken && "line-through text-slate-600"
                                        )} title={item.名称}>
                                            {item.名称}
                                        </h3>
                                        <div className="flex justify-center items-center gap-2 text-[9px] font-mono text-slate-600">
                                            {item.数量 > 1 && <span className="bg-white/5 px-1.5 rounded text-slate-400">x{item.数量}</span>}
                                            {item.等级需求 !== undefined && <span className="text-slate-600">Lv.{item.等级需求}</span>}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    }) : (
                        <div className="col-span-full flex flex-col items-center justify-center py-32 opacity-30">
                            <Package size={64} className="mb-6 text-slate-700" strokeWidth={1} />
                            <span className="text-sm font-display text-slate-600 tracking-[0.2em] uppercase">背包空空如也</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Detail Panel */}
            <div className={clsx(
                "w-80 bg-[#0c0d12] border-l border-white/5 flex flex-col shrink-0 transition-all duration-500 absolute inset-y-0 right-0 z-30 shadow-2xl md:relative",
                selectedItem ? "translate-x-0 opacity-100" : "translate-x-full opacity-0 md:w-0 md:border-none md:overflow-hidden"
            )} style={{ width: selectedItem ? '22rem' : undefined }}>
                {selectedItem ? (
                    <div className="flex flex-col h-full relative overflow-hidden">
                        {/* Header Background */}
                        <div className="absolute top-0 inset-x-0 h-48 bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />

                        {/* Dynamic Backgrounds */}
                        <div className={clsx("absolute top-0 right-0 w-80 h-80 blur-[100px] opacity-10 pointer-events-none", getRarityConfig(selectedItem.品质).bg)} />

                        {/* Close Button (Mobile Only) */}
                        <button
                            onClick={() => setSelectedItem(null)}
                            className="md:hidden absolute top-4 left-4 z-50 p-2 bg-black/40 rounded-full text-slate-400"
                        >
                            <ArrowRightCircle className="rotate-180" size={20} />
                        </button>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6 relative z-10">

                            {/* Hero Section */}
                            <div className="flex flex-col items-center pt-4">
                                <div className="relative w-28 h-28 flex items-center justify-center mb-5 group">
                                    <div className="absolute inset-0 border border-white/10 rounded-full animate-[spin_20s_linear_infinite] opacity-30" />
                                    <div className="absolute inset-2 border border-dashed border-white/5 rounded-full animate-[spin_25s_linear_infinite_reverse] opacity-20" />
                                    <div className={clsx("relative z-10 drop-shadow-[0_0_25px_rgba(0,0,0,0.5)] scale-125", getRarityConfig(selectedItem.品质).text)}>
                                        {getItemIcon(selectedItem, 56)}
                                    </div>
                                </div>

                                <h2 className="text-2xl font-display font-bold text-white text-center leading-tight mb-3 tracking-wide">
                                    {selectedItem.名称}
                                </h2>

                                <div className="flex gap-2">
                                    <span className={clsx("text-[9px] font-bold uppercase px-3 py-1 rounded-full border backdrop-blur-sm tracking-wider", getRarityConfig(selectedItem.品质).badge)}>
                                        {getQualityLabel(selectedItem.品质 || 'Common')}
                                    </span>
                                    <span className="text-[9px] font-bold uppercase px-3 py-1 rounded-full border border-white/10 bg-white/5 text-slate-400 tracking-wider">
                                        {getTypeLabel(selectedItem.类型)}
                                    </span>
                                </div>
                            </div>

                            <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                            {/* Lore Quote */}
                            <div className="relative pl-4 border-l-2 border-slate-800 italic text-slate-500 text-xs font-serif leading-loose">
                                "{selectedItem.描述 || '这件物品看起来平平无奇，但或许隐藏着什么秘密。'}"
                            </div>

                            {/* Stats Section */}
                            <div className="space-y-3">
                                <div className="text-[10px] uppercase text-slate-600 tracking-[0.2em] font-bold mb-2">属性规格</div>
                                <div className="grid grid-cols-1 gap-2">
                                    {selectedItem.攻击力 !== undefined && (
                                        <div className="flex items-center justify-between bg-white/5 border border-white/5 p-3 rounded-lg">
                                            <span className="text-xs text-slate-400 flex items-center gap-2"><Sword size={14} className="text-red-900/50"/> 攻击力</span>
                                            <span className="text-red-400 font-mono font-bold text-sm">+{selectedItem.攻击力}</span>
                                        </div>
                                    )}
                                    {selectedItem.防御力 !== undefined && (
                                        <div className="flex items-center justify-between bg-white/5 border border-white/5 p-3 rounded-lg">
                                            <span className="text-xs text-slate-400 flex items-center gap-2"><Shield size={14} className="text-blue-900/50"/> 防御力</span>
                                            <span className="text-blue-400 font-mono font-bold text-sm">+{selectedItem.防御力}</span>
                                        </div>
                                    )}
                                    {selectedItem.恢复量 !== undefined && (
                                        <div className="flex items-center justify-between bg-white/5 border border-white/5 p-3 rounded-lg">
                                            <span className="text-xs text-slate-400 flex items-center gap-2"><Beaker size={14} className="text-green-900/50"/> 恢复量</span>
                                            <span className="text-green-400 font-mono font-bold text-sm">{selectedItem.恢复量}</span>
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between bg-white/5 border border-white/5 p-3 rounded-lg">
                                        <span className="text-xs text-slate-400 flex items-center gap-2"><Gem size={14} className="text-amber-900/50"/> 价值</span>
                                        <span className="text-amber-400 font-mono font-bold text-sm">{selectedItem.价值 ?? 0} <span className="text-[10px] text-amber-600">G</span></span>
                                    </div>
                                </div>
                            </div>

                            {/* Durability Bar */}
                            {selectedItem.耐久 !== undefined && (
                                <div className="bg-black/20 p-3 rounded-lg border border-white/5">
                                    <div className="flex justify-between text-[10px] uppercase text-slate-500 font-bold mb-2">
                                        <span className="flex items-center gap-1.5"><Hammer size={12}/> 耐久度</span>
                                        <span className={selectedItem.耐久 < 20 ? 'text-red-500' : 'text-slate-400'}>
                                            {selectedItem.耐久}/{selectedItem.最大耐久 ?? 100}
                                        </span>
                                    </div>
                                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className={clsx("h-full transition-all duration-500", selectedItem.耐久 < 20 ? "bg-red-500" : "bg-hestia-blue-500")}
                                            style={{ width: `${Math.min(100, (selectedItem.耐久 / (selectedItem.最大耐久 || 100)) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Effects / Magic */}
                            {(selectedItem.效果 || selectedItem.魔剑) && (
                                <div className="bg-hestia-blue-900/10 border border-hestia-blue-500/20 p-4 rounded-lg space-y-3 relative overflow-hidden">
                                    <div className="absolute -top-10 -right-10 w-24 h-24 bg-hestia-blue-500/10 blur-2xl rounded-full pointer-events-none" />

                                    <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
                                        <Sparkles size={14} /> 特殊效果
                                    </div>

                                    {selectedItem.魔剑 && (
                                        <div className="text-xs text-purple-300 bg-purple-900/20 p-2 rounded border border-purple-500/20">
                                            <span className="text-purple-200 font-bold block mb-1 font-display">魔剑: {selectedItem.魔剑.魔法名称}</span>
                                            <div className="flex justify-between text-[10px] opacity-80">
                                                <span>{selectedItem.魔剑.属性}属性</span>
                                                <span>威力 {selectedItem.魔剑.威力}</span>
                                            </div>
                                        </div>
                                    )}

                                    {selectedItem.效果 && (
                                         <div className="text-xs text-slate-300 leading-relaxed pl-2 border-l border-cyan-500/30">
                                            {selectedItem.效果}
                                         </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Action Footer */}
                        <div className="p-4 border-t border-white/5 bg-black/40 backdrop-blur-md flex justify-end gap-3 shrink-0">
                             {(isWeaponItem(selectedItem) || isArmorItem(selectedItem)) && (
                                selectedItem.已装备 ? (
                                    <button
                                        onClick={() => handleAction('unequip')}
                                        className="bg-amber-900/20 hover:bg-amber-900/40 border border-amber-700/50 text-amber-500 hover:text-amber-200 px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 rounded-lg"
                                    >
                                        <LogOut size={16} /> 卸下
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => handleAction('equip')}
                                        className="bg-hestia-blue-600 hover:bg-hestia-blue-500 text-white px-8 py-2.5 text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(14,165,233,0.3)] hover:shadow-[0_0_30px_rgba(14,165,233,0.5)] rounded-lg"
                                    >
                                        <Sparkles size={16} /> 装备
                                    </button>
                                )
                             )}
                             {getItemCategory(selectedItem) === 'CONSUMABLE' && (
                                 <button
                                     onClick={() => handleAction('use')}
                                     className="bg-emerald-700 hover:bg-emerald-600 text-white px-8 py-2.5 text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] rounded-lg"
                                 >
                                     <Zap size={16} /> 使用
                                 </button>
                             )}
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-700 p-8 text-center hidden md:flex">
                        <ArrowRightCircle size={48} strokeWidth={1} className="mb-4 opacity-20" />
                        <span className="text-xs uppercase tracking-[0.2em] opacity-50 font-display">选择物品查看详情</span>
                    </div>
                )}
            </div>
        </div>
    </ModalWrapper>
  );
};
