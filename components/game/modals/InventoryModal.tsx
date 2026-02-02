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
        <div className="md:hidden flex overflow-x-auto border-b border-white/10 bg-black/20 shrink-0">
            {categories.map(cat => (
                <button 
                    key={cat}
                    onClick={() => setActiveTab(cat)}
                    className={clsx(
                        "px-4 py-3 text-xs font-bold tracking-wider whitespace-nowrap transition-colors border-b-2",
                        activeTab === cat 
                            ? "border-blue-500 text-blue-400 bg-white/5" 
                            : "border-transparent text-zinc-500 hover:text-zinc-300"
                    )}
                >
                    {TAB_LABELS[cat] || cat}
                </button>
            ))}
        </div>

        <div className="flex flex-1 overflow-hidden">
            {/* Desktop Sidebar */}
            <div className="hidden md:flex flex-col w-36 border-r border-white/10 bg-black/20 shrink-0 overflow-y-auto custom-scrollbar">
                <div className="p-2 space-y-1">
                    {categories.map(cat => (
                        <button 
                            key={cat}
                            onClick={() => setActiveTab(cat)}
                            className={clsx(
                                "w-full text-left px-4 py-3 text-[10px] font-bold tracking-wider transition-all rounded-sm border-l-2 truncate flex items-center justify-between group",
                                activeTab === cat 
                                    ? "border-blue-500 bg-blue-500/10 text-blue-400" 
                                    : "border-transparent text-zinc-500 hover:text-zinc-300 hover:bg-white/5"
                            )}
                        >
                             <span>{TAB_LABELS[cat] || cat}</span>
                             {activeTab === cat && <div className="w-1.5 h-1.5 bg-blue-500 rounded-full shadow-[0_0_5px_cyan] animate-pulse" />}
                        </button>
                    ))}
                </div>
            </div>

            {/* Item Grid */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 bg-gradient-to-br from-[#0a0a0f] to-[#141928]">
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
                                    "group relative flex flex-col h-24 cursor-pointer transition-all duration-300 ease-out select-none overflow-hidden",
                                    "bg-[#141928]/80 hover:bg-[#1e2538] hover:scale-[1.02]",
                                    "border-l-[3px]",
                                    rarityStyle.border,
                                    isSelected ? "ring-1 ring-blue-500/50 bg-[#1e2538] shadow-[0_0_15px_rgba(0,0,0,0.5)]" : "border-t border-r border-b border-white/5",
                                    "shadow-lg"
                                )}
                            >
                                {/* Rarity Glow (Hover) */}
                                <div className={clsx("absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity pointer-events-none", rarityStyle.bg)} />
                                
                                {/* Equipped Indicator */}
                                {item.已装备 && (
                                    <div className="absolute top-0 right-0 p-1 z-10">
                                        <div className="w-2 h-2 bg-blue-500 rounded-full shadow-[0_0_6px_cyan]" />
                                    </div>
                                )}

                                <div className="flex h-full">
                                    {/* Icon Column */}
                                    <div className="w-20 shrink-0 bg-black/40 flex items-center justify-center p-2 relative">
                                        <div className={clsx("relative z-10 transition-transform group-hover:scale-110", isBroken && "opacity-50 grayscale")}>
                                            {getItemIcon(item, 28)}
                                        </div>
                                        {/* Faint Background Circle */}
                                        <div className="absolute inset-0 m-auto w-12 h-12 rounded-full border border-white/5 group-hover:scale-125 transition-transform opacity-20" />
                                    </div>

                                    {/* Content Column */}
                                    <div className="flex-1 p-2 flex flex-col min-w-0">
                                        <div className="flex justify-between items-start">
                                            <h3 className={clsx(
                                                "text-xs font-bold truncate pr-1 leading-tight",
                                                isSelected ? "text-white" : "text-zinc-300 group-hover:text-white",
                                                isBroken && "line-through text-zinc-600"
                                            )} title={item.名称}>
                                                {item.名称}
                                            </h3>
                                        </div>
                                        
                                        {/* Quick Stats Grid */}
                                        <div className="mt-auto grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] font-mono text-zinc-500">
                                            {item.攻击力 !== undefined && <span className="text-red-400/80 truncate">ATK {item.攻击力}</span>}
                                            {item.防御力 !== undefined && <span className="text-blue-400/80 truncate">DEF {item.防御力}</span>}
                                            {item.数量 > 1 && <span className="text-zinc-400 font-bold">x{item.数量}</span>}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    }) : (
                        <div className="col-span-full flex flex-col items-center justify-center py-24 opacity-30">
                            <Package size={48} className="mb-4 text-zinc-600" />
                            <span className="text-sm font-display text-zinc-600 tracking-widest uppercase">暂无物资</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Detail Panel */}
            <div className={clsx(
                "w-80 bg-[#0f111a] border-l border-white/10 flex flex-col shrink-0 transition-all duration-300 absolute inset-y-0 right-0 z-20 shadow-2xl md:relative",
                selectedItem ? "translate-x-0" : "translate-x-full md:translate-x-0 md:w-0 md:border-none md:opacity-0 overflow-hidden" // Hide on desktop if none selected by shrinking
            )} style={{ width: selectedItem ? '20rem' : undefined }}>
                {selectedItem ? (
                    <div className="flex flex-col h-full relative overflow-hidden">
                        {/* Dynamic Backgrounds */}
                        <div className={clsx("absolute top-0 right-0 w-64 h-64 blur-[80px] opacity-10 pointer-events-none", getRarityConfig(selectedItem.品质).bg)} />
                        
                        {/* Header / Hero */}
                        <div className="p-6 pb-4 relative z-10 flex flex-col items-center border-b border-white/5">
                            <div className="relative w-32 h-32 flex items-center justify-center mb-4 group">
                                {/* Rotating Magic Circle Metaphor */}
                                <div className="absolute inset-0 border border-white/10 rounded-full animate-[spin_10s_linear_infinite] opacity-30 group-hover:opacity-50 transition-opacity" />
                                <div className="absolute inset-2 border border-dashed border-white/10 rounded-full animate-[spin_15s_linear_infinite_reverse] opacity-20" />
                                
                                <div className={clsx("relative z-10 drop-shadow-[0_0_15px_rgba(0,0,0,0.8)] scale-150 transition-transform hover:scale-[1.6]", getRarityConfig(selectedItem.品质).text)}>
                                    {getItemIcon(selectedItem, 48)}
                                </div>
                            </div>
                            
                            <h2 className="text-2xl font-serif font-bold text-white text-center leading-tight mb-2 tracking-wide block">
                                {selectedItem.名称}
                            </h2>
                            
                            <div className="flex items-center gap-2 flex-wrap justify-center">
                                <span className={clsx("text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border backdrop-blur-sm", getRarityConfig(selectedItem.品质).badge)}>
                                    {getQualityLabel(selectedItem.品质 || 'Common')}
                                </span>
                                <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border border-white/10 bg-white/5 text-zinc-400">
                                    {getTypeLabel(selectedItem.类型)}
                                </span>
                            </div>
                        </div>

                        {/* Scrollable Content */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
                            {/* Lore Quote */}
                            <div className="relative pl-4 border-l-2 border-zinc-700 italic text-zinc-500 text-xs font-serif leading-relaxed">
                                "{selectedItem.描述 || '这件物品看起来平平无奇，但或许隐藏着什么秘密。'}"
                            </div>

                            {/* Stats Section */}
                            <div className="space-y-3">
                                <div className="text-[10px] uppercase text-zinc-600 tracking-widest font-bold">属性规格</div>
                                <div className="grid grid-cols-1 gap-2">
                                    {selectedItem.攻击力 !== undefined && (
                                        <div className="flex items-center justify-between bg-black/40 border border-white/5 p-2 px-3 rounded-sm">
                                            <span className="text-xs text-zinc-400 flex items-center gap-2"><Sword size={12}/> 攻击力</span>
                                            <span className="text-red-400 font-mono font-bold">{selectedItem.攻击力}</span>
                                        </div>
                                    )}
                                    {selectedItem.防御力 !== undefined && (
                                        <div className="flex items-center justify-between bg-black/40 border border-white/5 p-2 px-3 rounded-sm">
                                            <span className="text-xs text-zinc-400 flex items-center gap-2"><Shield size={12}/> 防御力</span>
                                            <span className="text-blue-400 font-mono font-bold">{selectedItem.防御力}</span>
                                        </div>
                                    )}
                                    {selectedItem.恢复量 !== undefined && (
                                        <div className="flex items-center justify-between bg-black/40 border border-white/5 p-2 px-3 rounded-sm">
                                            <span className="text-xs text-zinc-400 flex items-center gap-2"><Beaker size={12}/> 恢复量</span>
                                            <span className="text-green-400 font-mono font-bold">{selectedItem.恢复量}</span>
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between bg-black/40 border border-white/5 p-2 px-3 rounded-sm">
                                        <span className="text-xs text-zinc-400 flex items-center gap-2"><Gem size={12}/> 价值</span>
                                        <span className="text-amber-400 font-mono font-bold">{selectedItem.价值 ?? 0} G</span>
                                    </div>
                                </div>
                            </div>

                            {/* Durability Bar */}
                            {selectedItem.耐久 !== undefined && (
                                <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] uppercase text-zinc-500 font-bold">
                                        <span className="flex items-center gap-1"><Hammer size={10}/> 耐久度</span>
                                        <span className={selectedItem.耐久 < 20 ? 'text-red-500' : 'text-zinc-400'}>
                                            {selectedItem.耐久}/{selectedItem.最大耐久 ?? 100}
                                        </span>
                                    </div>
                                    <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                                        <div 
                                            className={clsx("h-full transition-all duration-500", selectedItem.耐久 < 20 ? "bg-red-500" : "bg-blue-500")} 
                                            style={{ width: `${Math.min(100, (selectedItem.耐久 / (selectedItem.最大耐久 || 100)) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Effects / Magic */}
                            {(selectedItem.效果 || selectedItem.魔剑) && (
                                <div className="bg-blue-900/10 border border-blue-500/20 p-3 rounded-sm space-y-2">
                                    <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase">
                                        <Sparkles size={12} /> 特殊效果
                                    </div>
                                    {selectedItem.魔剑 && (
                                        <div className="text-[10px] text-purple-300">
                                            <span className="text-purple-200 font-bold block mb-0.5">魔剑: {selectedItem.魔剑.魔法名称}</span>
                                            威力: {selectedItem.魔剑.威力} ({selectedItem.魔剑.属性})
                                        </div>
                                    )}
                                    {selectedItem.效果 && (
                                         <div className="text-[10px] text-zinc-300 leading-relaxed">
                                            {selectedItem.效果}
                                         </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Action Footer */}
                        <div className="p-4 border-t border-white/10 bg-black/40 flex justify-end gap-2">
                             {(isWeaponItem(selectedItem) || isArmorItem(selectedItem)) && (
                                selectedItem.已装备 ? (
                                    <button 
                                        onClick={() => handleAction('unequip')}
                                        className="bg-amber-700/20 hover:bg-amber-600 border border-amber-600 text-amber-500 hover:text-white px-6 py-2 text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_10px_rgba(245,158,11,0.1)] hover:shadow-[0_0_15px_rgba(245,158,11,0.4)]"
                                    >
                                        <LogOut size={14} /> 卸下
                                    </button>
                                ) : (
                                    <button 
                                        onClick={() => handleAction('equip')}
                                        className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_10px_rgba(59,130,246,0.3)] hover:shadow-[0_0_20px_rgba(59,130,246,0.5)]"
                                    >
                                        <Sparkles size={14} /> 装备
                                    </button>
                                )
                             )}
                             {getItemCategory(selectedItem) === 'CONSUMABLE' && (
                                 <button 
                                     onClick={() => handleAction('use')}
                                     className="bg-green-700 hover:bg-green-600 text-white px-6 py-2 text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_10px_rgba(34,197,94,0.3)] hover:shadow-[0_0_20px_rgba(34,197,94,0.5)]"
                                 >
                                     <Zap size={14} /> 使用
                                 </button>
                             )}
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-zinc-700 p-8 text-center hidden md:flex">
                        <ArrowRightCircle size={32} className="mb-4 opacity-20" />
                        <span className="text-xs uppercase tracking-widest opacity-50">选择物品查看详情</span>
                    </div>
                )}
            </div>
        </div>
    </ModalWrapper>
  );
};
