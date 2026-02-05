import React, { useState, useMemo } from 'react';
import { Package, Filter, X } from 'lucide-react';
import { InventoryItem } from '../../types';
import { getItemCategory, getQualityLabel, getTypeLabel, isWeaponItem, isArmorItem, getQualityRank, getDefaultEquipSlot } from '../../utils/itemUtils';
import { InventoryItemCard, getRarityConfig, getItemIcon } from '../game/InventoryItemCard';
import { BaseModal } from '../ui/base/BaseModal';
import { BaseButton } from '../ui/base/BaseButton';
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

  // Merge equipped logic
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
    <div className="w-full h-full relative flex flex-col bg-surface-base animate-in fade-in duration-300 overflow-hidden">
        
        {/* Top Category Filter (Horizontal Scroll) */}
        <div className="h-12 bg-surface-glass backdrop-blur-md border-b border-white/5 flex items-center px-2 gap-2 overflow-x-auto no-scrollbar shrink-0 z-10">
            {categories.map(cat => (
                <button
                    key={cat}
                    onClick={() => setActiveTab(cat)}
                    className={clsx(
                        "px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all border",
                        activeTab === cat
                            ? "bg-accent-blue/20 text-accent-blue border-accent-blue/50"
                            : "bg-surface-base text-content-muted border-white/5"
                    )}
                >
                    {TAB_LABELS[cat] || cat}
                </button>
            ))}
        </div>

        {/* Item List (Grid) */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 pb-24">
            <div className="grid grid-cols-1 gap-2">
                {filteredItems.map((item) => (
                    <InventoryItemCard 
                        key={item.id}
                        item={item}
                        isSelected={selectedItem?.id === item.id}
                        onClick={() => setSelectedItem(item)}
                        variant="compact"
                        className="h-16"
                    />
                ))}
                
                {filteredItems.length === 0 && (
                     <div className="flex flex-col items-center justify-center py-20 opacity-30 text-content-muted">
                        <Package size={48} className="mb-4" strokeWidth={1} />
                        <span className="text-xs font-bold uppercase tracking-widest">Inventory Empty</span>
                    </div>
                )}
            </div>
        </div>

        {/* Item Detail Modal (BaseModal) */}
        {selectedItem && (
            <BaseModal
                isOpen={!!selectedItem}
                onClose={() => setSelectedItem(null)}
                title={selectedItem.名称}
                size="full"
                className="bg-surface-base"
            >
                <div className="flex flex-col h-full p-6 space-y-6">
                    {/* Header with Large Icon */}
                    <div className="flex flex-col items-center justify-center py-6 bg-surface-overlay rounded-2xl border border-white/5 relative overflow-hidden">
                        <div className={clsx("absolute inset-0 opacity-20", getRarityConfig(selectedItem.品质).bg)} />
                        <div className={clsx("relative z-10 scale-[2.0] drop-shadow-2xl animate-float", getRarityConfig(selectedItem.品质).text)}>
                            {getItemIcon(selectedItem, 48)}
                        </div>
                    </div>

                    {/* Info */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-center gap-3">
                            <span className={clsx("px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border bg-black/40", getRarityConfig(selectedItem.品质).border, getRarityConfig(selectedItem.品质).text)}>
                                {getQualityLabel(selectedItem.品质)}
                            </span>
                            <span className="text-xs text-content-muted font-bold uppercase">{getTypeLabel(selectedItem.类型)}</span>
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-2 gap-3">
                             {selectedItem.攻击力 !== undefined && (
                                <div className="bg-surface-overlay p-3 rounded-lg border border-white/5 flex justify-between">
                                    <span className="text-[10px] font-bold text-content-muted uppercase">ATK</span>
                                    <span className="font-mono font-bold text-accent-red">+{selectedItem.攻击力}</span>
                                </div>
                            )}
                             {selectedItem.防御力 !== undefined && (
                                <div className="bg-surface-overlay p-3 rounded-lg border border-white/5 flex justify-between">
                                    <span className="text-[10px] font-bold text-content-muted uppercase">DEF</span>
                                    <span className="font-mono font-bold text-accent-blue">+{selectedItem.防御力}</span>
                                </div>
                            )}
                        </div>

                        <div className="p-4 bg-surface-overlay/50 rounded-xl border border-white/5">
                            <p className="text-sm text-content-secondary italic leading-relaxed text-center">
                                "{selectedItem.描述 || 'No description.'}"
                            </p>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-auto grid grid-cols-2 gap-4 pt-4 border-t border-white/5">
                        <BaseButton variant="ghost" onClick={() => setSelectedItem(null)}>
                            关闭
                        </BaseButton>
                        
                        {(isWeaponItem(selectedItem) || isArmorItem(selectedItem)) ? (
                            selectedItem.已装备 ? (
                                <BaseButton variant="danger" onClick={() => { onUnequipItem(getDefaultEquipSlot(selectedItem), selectedItem.名称, selectedItem.id); setSelectedItem(null); }}>
                                    卸下
                                </BaseButton>
                            ) : (
                                <BaseButton variant="solid" onClick={() => { onEquipItem(selectedItem); setSelectedItem(null); }}>
                                    装备
                                </BaseButton>
                            )
                        ) : getItemCategory(selectedItem) === 'CONSUMABLE' ? (
                            <BaseButton variant="glass" onClick={() => { onUseItem(selectedItem); setSelectedItem(null); }}>
                                使用
                            </BaseButton>
                        ) : (
                            <div />
                        )}
                    </div>
                </div>
            </BaseModal>
        )}
    </div>
  );
};