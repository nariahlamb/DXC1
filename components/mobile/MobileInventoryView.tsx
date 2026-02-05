
import React, { useState, useMemo, useEffect } from 'react';
import { Package, Shield, Sword, Box, Gem, ArrowRightCircle, LogOut, Beaker, Leaf, Moon, Star, Menu, Sparkles, Zap } from 'lucide-react';
import { InventoryItem } from '../../types';
import { getItemCategory, getDefaultEquipSlot, getTypeLabel, normalizeQuality, getQualityLabel, isWeaponItem, isArmorItem, getQualityRank } from '../../utils/itemUtils';
import { InventoryItemCard, getRarityConfig, getItemIcon } from '../game/InventoryItemCard';
import clsx from 'clsx';

interface MobileInventoryViewProps {
  items: InventoryItem[];
  equipment: { [key: string]: string };
  onEquipItem: (item: InventoryItem) => void;
  onUnequipItem: (slotKey: string, itemName?: string, itemId?: string) => void;
  onUseItem: (item: InventoryItem) => void;
}

export const MobileInventoryView: React.FC<MobileInventoryViewProps> = ({
    items,
    equipment,
    onEquipItem,
    onUnequipItem,
    onUseItem
}) => {
  const [activeTab, setActiveTab] = useState<string>('ALL');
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
      'CONSUMABLE': '物品',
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

  const filteredItems = useMemo(() => {
      let filtered = allItems;
      if (activeTab !== 'ALL') {
          filtered = allItems.filter(i => getItemCategory(i) === activeTab);
      }
      return filtered.sort((a, b) => {
          if (a.已装备 !== b.已装备) return a.已装备 ? -1 : 1;
          const rankA = getQualityRank(a.品质);
          const rankB = getQualityRank(b.品质);
          if (rankA !== rankB) return rankB - rankA;
          return 0;
      });
  }, [allItems, activeTab]);





  return (
    <div className="w-full h-full relative flex overflow-hidden bg-black/80 animate-in fade-in duration-300">

        {/* Background Decor */}
        <div className="absolute inset-0 pointer-events-none z-0 opacity-50">
            <div className="absolute top-0 right-0 w-[60%] h-full bg-blue-900/10 transform -skew-x-12 translate-x-32" />
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/diagmonds-light.png')] opacity-10" />
        </div>

        {/* Sidebar Categories (Vertical) */}
        <div className="w-16 bg-zinc-950/95 border-r border-white/5 z-10 flex flex-col overflow-y-auto custom-scrollbar shrink-0 no-scrollbar">
            <div className="p-3 bg-zinc-900/50 text-cyan-100 border-b border-white/5 flex flex-col items-center justify-center gap-1">
                <Package size={16} className="text-cyan-400" />
            </div>
            {categories.map(cat => (
                <button
                    key={cat}
                    onClick={() => setActiveTab(cat)}
                    className={clsx(
                        "p-3 w-full text-[9px] font-bold uppercase tracking-widest border-l-2 transition-all flex flex-col items-center justify-center gap-2 aspect-square",
                        activeTab === cat
                            ? "border-cyan-400 bg-cyan-900/20 text-cyan-300"
                            : "border-transparent text-zinc-500 hover:text-white hover:bg-white/5"
                    )}
                >
                    <span className="scale-100">{TAB_LABELS[cat] ? TAB_LABELS[cat][0] : cat}</span>
                </button>
            ))}
        </div>

        {/* Item List */}
        <div className="flex-1 relative z-10 overflow-y-auto custom-scrollbar bg-black/20 p-3">
            <div className="flex flex-col gap-2 pb-24">
                {filteredItems.map((item) => (
                    <InventoryItemCard 
                        key={item.id}
                        item={item}
                        isSelected={selectedItem?.id === item.id}
                        onClick={() => setSelectedItem(item)}
                        variant="grid"
                    />
                ))}
                
                {filteredItems.length === 0 && (
                     <div className="flex flex-col items-center justify-center py-20 opacity-30">
                        <Package size={48} className="mb-4 text-slate-700" strokeWidth={1} />
                        <span className="text-xs font-display text-slate-600 tracking-[0.2em] uppercase">背包为空</span>
                    </div>
                )}
            </div>
        </div>

        {/* Item Detail Modal (Bottom Sheet) */}
        {selectedItem && (
            <div className="fixed inset-0 z-50 flex flex-col justify-end animate-in fade-in duration-200">
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedItem(null)} />
                <div className={clsx(
                    "relative bg-[#09090b] border-t-2 rounded-t-2xl p-6 pb-8 shadow-2xl animate-in slide-in-from-bottom-full max-h-[85vh] overflow-y-auto",
                    'border-transparent' // Removed specific border color to use glow/strip approach or just neutral
                )}>
                    {/* Handle Bar */}
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 w-12 h-1 bg-zinc-800 rounded-full" />
                
                    <div className="flex gap-5 mb-6 mt-2 relative">
                        <div className={clsx(
                            "w-24 h-24 shrink-0 flex items-center justify-center rounded-lg bg-black/40 shadow-xl relative overflow-hidden",
                            getRarityConfig(selectedItem.品质).glow
                        )}>
                             <div className={clsx("absolute left-0 top-0 bottom-0 w-1", getRarityConfig(selectedItem.品质).strip)} />
                             <div className={clsx("absolute inset-0 opacity-20", getRarityConfig(selectedItem.品质).bg)} />
                             {getItemIcon(selectedItem, 40)}
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                            <h3 className={clsx("text-xl font-bold uppercase tracking-wide leading-tight mb-2 drop-shadow-md", getRarityConfig(selectedItem.品质).text)}>
                                {selectedItem.名称}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                                <span className={clsx("px-2 py-0.5 rounded border bg-black/40 font-bold border-current", getRarityConfig(selectedItem.品质).text)}>
                                    {getQualityLabel(selectedItem.品质)}
                                </span>
                                <span className="text-zinc-600">/</span>
                                <span className="bg-zinc-800/80 px-2 py-0.5 rounded border border-white/5 font-bold uppercase">
                                    {getTypeLabel(selectedItem.类型)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4">
                        {/* Stats Board */}
                        <div className="grid grid-cols-2 gap-2">
                             {selectedItem.攻击力 !== undefined && (
                                <div className="bg-white/5 border border-white/5 p-2 rounded flex justify-between items-center">
                                    <span className="text-[10px] text-zinc-500 uppercase font-bold">攻击</span>
                                    <span className="text-red-400 font-mono font-bold text-sm">+{selectedItem.攻击力}</span>
                                </div>
                            )}
                             {selectedItem.防御力 !== undefined && (
                                <div className="bg-white/5 border border-white/5 p-2 rounded flex justify-between items-center">
                                    <span className="text-[10px] text-zinc-500 uppercase font-bold">防御</span>
                                    <span className="text-blue-400 font-mono font-bold text-sm">+{selectedItem.防御力}</span>
                                </div>
                            )}
                            {selectedItem.恢复量 !== undefined && (
                                <div className="bg-white/5 border border-white/5 p-2 rounded flex justify-between items-center">
                                    <span className="text-[10px] text-zinc-500 uppercase font-bold">恢复</span>
                                    <span className="text-emerald-400 font-mono font-bold text-sm">{selectedItem.恢复量}</span>
                                </div>
                            )}
                            {/* Value */}
                            <div className="bg-white/5 border border-white/5 p-2 rounded flex justify-between items-center">
                                <span className="text-[10px] text-zinc-500 uppercase font-bold">估值</span>
                                <span className="text-amber-400 font-mono font-bold text-sm">{selectedItem.价值 ?? 0}</span>
                            </div>
                        </div>
                        
                        {/* Description */}
                        <div className="bg-black/20 p-4 rounded-lg border border-white/5">
                            <p className="text-sm text-zinc-300 italic leading-relaxed font-serif text-center opacity-90">
                                "{selectedItem.描述 || '暂无描述'}"
                            </p>
                        </div>
                        
                        {/* Special Effects */}
                         {(selectedItem.效果 || selectedItem.魔剑) && (
                             <div className="space-y-2">
                                {selectedItem.魔剑 && (
                                    <div className="border border-purple-500/30 bg-purple-900/10 p-3 rounded">
                                        <div className="text-[10px] text-purple-400 font-bold uppercase mb-1 flex items-center gap-1">
                                            <Sparkles size={12} /> 魔剑技
                                        </div>
                                        <div className="text-sm text-purple-200">{selectedItem.魔剑.魔法名称}</div>
                                    </div>
                                )}
                                {selectedItem.效果 && (
                                    <div className="text-xs text-cyan-300/80 px-2 py-1 border-l-2 border-cyan-500">
                                        {selectedItem.效果}
                                    </div>
                                )}
                             </div>
                         )}
                    </div>

                    <div className="mt-8 flex gap-3">
                        <button
                            onClick={() => setSelectedItem(null)}
                            className="px-4 py-3 bg-zinc-800 text-zinc-400 border border-zinc-700 font-bold uppercase rounded-sm"
                        >
                            关闭
                        </button>
                        
                        {(isWeaponItem(selectedItem) || isArmorItem(selectedItem)) && (
                            selectedItem.已装备 ? (
                                <button
                                    onClick={() => { onUnequipItem(getDefaultEquipSlot(selectedItem), selectedItem.名称, selectedItem.id); setSelectedItem(null); }}
                                    className="flex-1 py-3 bg-red-900/40 hover:bg-red-900/60 text-red-400 border border-red-800 font-bold uppercase rounded-sm"
                                >
                                    卸下
                                </button>
                            ) : (
                                <button
                                    onClick={() => { onEquipItem(selectedItem); setSelectedItem(null); }}
                                    className="flex-1 py-3 bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-500/30 font-bold uppercase rounded-sm"
                                >
                                    装备
                                </button>
                            )
                        )}
                        {getItemCategory(selectedItem) === 'CONSUMABLE' && (
                            <button
                                onClick={() => { onUseItem(selectedItem); setSelectedItem(null); }}
                                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 font-bold uppercase rounded-sm"
                            >
                                使用
                            </button>
                        )}
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};
