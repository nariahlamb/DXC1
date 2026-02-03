
import React, { useState, useMemo, useEffect } from 'react';
import { Package, Shield, Sword, Box, Gem, ArrowRightCircle, LogOut, Beaker, Leaf, Moon, Star, Menu } from 'lucide-react';
import { InventoryItem } from '../../types';
import { getItemCategory, getDefaultEquipSlot, getTypeLabel, normalizeQuality, getQualityLabel, isWeaponItem, isArmorItem } from '../../utils/itemUtils';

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
          return 0;
      });
  }, [allItems, activeTab]);

  const getItemIcon = (item: InventoryItem) => {
      switch(getItemCategory(item)) {
          case 'WEAPON': return <Sword size={24} />;
          case 'ARMOR': return <Shield size={24} />;
          case 'LOOT': return <Gem size={24} />;
          case 'CONSUMABLE': return <Beaker size={24} />;
          case 'MATERIAL': return <Leaf size={24} />;
          case 'KEY_ITEM': return <Box size={24} />;
          default: return <Package size={24} />;
      }
  };

  const getRarityConfig = (quality: string = 'Common') => {
      switch(normalizeQuality(quality)) {
          case 'Legendary': return { border: 'border-yellow-400', text: 'text-yellow-400', bg: 'bg-yellow-900/20' };
          case 'Epic': return { border: 'border-purple-400', text: 'text-purple-300', bg: 'bg-purple-900/20' };
          case 'Rare': return { border: 'border-cyan-400', text: 'text-cyan-300', bg: 'bg-cyan-900/20' };
          case 'Broken': return { border: 'border-red-500', text: 'text-red-400', bg: 'bg-red-950/20' };
          default: return { border: 'border-blue-900', text: 'text-blue-200', bg: 'bg-black/40' };
      }
  };

  return (
    <div className="w-full h-full flex overflow-hidden bg-[#050a14]">

        {/* Sidebar Categories (PC Style) */}
        <div className="w-20 bg-[#0a0c10] border-r border-white/5 flex flex-col overflow-y-auto custom-scrollbar shrink-0">
            {categories.map(cat => (
                <button
                    key={cat}
                    onClick={() => setActiveTab(cat)}
                    className={`p-3 text-[10px] font-bold uppercase tracking-widest border-l-2 transition-all flex flex-col items-center gap-1
                        ${activeTab === cat
                            ? 'border-cyan-400 bg-blue-900/20 text-cyan-300'
                            : 'border-transparent text-zinc-600 hover:text-zinc-300'
                        }
                    `}
                >
                    {getItemIcon({ 类型: cat === 'ALL' ? 'package' : cat.toLowerCase() } as any)}
                    <span className="scale-90">{TAB_LABELS[cat] || cat}</span>
                </button>
            ))}
        </div>

        {/* Item Grid */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 bg-[url('https://www.transparenttextures.com/patterns/diagmonds-light.png')]">
            <div className="grid grid-cols-2 gap-2 pb-24">
                {filteredItems.map((item) => {
                    const quality = item.品质 || item.稀有度 || 'Common';
                    const style = getRarityConfig(quality);
                    const durCurrent = item.耐久 ?? 0;
                    const durMax = item.最大耐久 ?? 100;
                    const durPercent = Math.min(100, (durCurrent / durMax) * 100);

                    return (
                        <div
                            key={item.id}
                            onClick={() => setSelectedItem(item)}
                            className={`relative flex flex-col border bg-[#0e1217] transition-all active:scale-95 min-h-[100px]
                                ${style.border} ${style.bg}
                                ${item.已装备 ? 'ring-1 ring-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.3)]' : ''}
                            `}
                        >
                            <div className="p-2 flex gap-2">
                                <div className={`w-8 h-8 shrink-0 flex items-center justify-center border bg-black/60 rounded-sm ${style.border} ${style.text}`}>
                                    {getItemIcon(item)}
                                </div>
                                <div className="flex-1 min-w-0 overflow-hidden">
                                    <h3 className={`font-display text-xs uppercase tracking-wide truncate ${style.text}`}>
                                        {item.名称}
                                    </h3>
                                    <div className="text-[9px] text-zinc-500 mt-0.5 truncate">
                                        {getTypeLabel(item.类型)} x{item.数量}
                                    </div>
                                </div>
                            </div>

                            {/* Stats Preview */}
                            <div className="mt-auto p-2 pt-0 grid grid-cols-1 gap-0.5 text-[9px] font-mono opacity-80">
                                {item.攻击力 !== undefined && <span className="text-red-400">ATK {item.攻击力}</span>}
                                {item.防御力 !== undefined && <span className="text-blue-400">DEF {item.防御力}</span>}
                            </div>

                            {item.已装备 && (
                                <div className="absolute top-0 right-0 bg-cyan-600 text-white text-[8px] px-1 font-bold">E</div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>

        {/* Item Detail Modal (Bottom Sheet) */}
        {selectedItem && (
            <div className="fixed inset-0 z-50 flex flex-col justify-end animate-in fade-in duration-200">
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedItem(null)} />
                <div className={`relative bg-[#0e1217] border-t-2 ${getRarityConfig(selectedItem.品质).border} p-5 pb-8 shadow-2xl animate-in slide-in-from-bottom-full`}>
                    <div className="flex gap-4 mb-4">
                        <div className={`w-16 h-16 flex items-center justify-center border-2 bg-black/40 ${getRarityConfig(selectedItem.品质).border} ${getRarityConfig(selectedItem.品质).text}`}>
                            {React.cloneElement(getItemIcon(selectedItem) as React.ReactElement, { size: 32 })}
                        </div>
                        <div className="flex-1">
                            <h3 className={`text-xl font-display uppercase tracking-widest ${getRarityConfig(selectedItem.品质).text}`}>
                                {selectedItem.名称}
                            </h3>
                            <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                                <span className="bg-white/10 px-1.5 py-0.5 rounded">{getQualityLabel(selectedItem.品质)}</span>
                                <span>{getTypeLabel(selectedItem.类型)}</span>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-black/20 p-3 rounded mb-4">
                        {selectedItem.攻击力 !== undefined && <span className="text-red-400">攻击力: {selectedItem.攻击力}</span>}
                        {selectedItem.防御力 !== undefined && <span className="text-blue-400">防御力: {selectedItem.防御力}</span>}
                        {selectedItem.恢复量 !== undefined && <span className="text-green-400">恢复量: {selectedItem.恢复量}</span>}
                        {selectedItem.价值 !== undefined && <span className="text-yellow-500">价值: {selectedItem.价值}</span>}
                    </div>

                    <p className="text-xs text-zinc-400 italic leading-relaxed mb-6 font-serif">"{selectedItem.描述}"</p>

                    <div className="flex gap-3">
                        {(isWeaponItem(selectedItem) || isArmorItem(selectedItem)) && (
                            selectedItem.已装备 ? (
                                <button
                                    onClick={() => { onUnequipItem(getDefaultEquipSlot(selectedItem), selectedItem.名称, selectedItem.id); setSelectedItem(null); }}
                                    className="flex-1 py-3 bg-yellow-900/40 text-yellow-500 border border-yellow-700 font-bold uppercase"
                                >
                                    卸下装备
                                </button>
                            ) : (
                                <button
                                    onClick={() => { onEquipItem(selectedItem); setSelectedItem(null); }}
                                    className="flex-1 py-3 bg-cyan-900/40 text-cyan-400 border border-cyan-700 font-bold uppercase"
                                >
                                    装备
                                </button>
                            )
                        )}
                        {getItemCategory(selectedItem) === 'CONSUMABLE' && (
                            <button
                                onClick={() => { onUseItem(selectedItem); setSelectedItem(null); }}
                                className="flex-1 py-3 bg-green-900/40 text-green-400 border border-green-700 font-bold uppercase"
                            >
                                使用
                            </button>
                        )}
                        <button
                            onClick={() => setSelectedItem(null)}
                            className="px-4 py-3 bg-zinc-800 text-zinc-400 border border-zinc-700 font-bold uppercase"
                        >
                            关闭
                        </button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};
