import React, { useState, useMemo, useEffect } from 'react';
import { Package, Shield, Sword, Box, Gem, ArrowRightCircle, LogOut, Beaker, Leaf, Moon, Star } from 'lucide-react';
import { InventoryItem } from '../../../types';
import { getItemCategory, getDefaultEquipSlot, getTypeLabel, normalizeQuality, getQualityLabel, isWeaponItem, isArmorItem } from '../../../utils/itemUtils';

interface InventoryViewProps {
  items: InventoryItem[];
  equipment: { [key: string]: string }; 
  initialTab?: string;
  onEquipItem: (item: InventoryItem) => void;
  onUnequipItem: (slotKey: string, itemName?: string, itemId?: string) => void;
  onUseItem: (item: InventoryItem) => void;
  onClose?: () => void; // Optional for View mode
}

export const InventoryView: React.FC<InventoryViewProps> = ({ 
    items, 
    equipment,
    initialTab = 'ALL',
    onEquipItem,
    onUnequipItem,
    onUseItem,
    onClose
}) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);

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
      'CONSUMABLE': '消耗品',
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

  // Handle Tab Switching internally
  useEffect(() => {
    if (!categories.includes(activeTab) && activeTab !== 'ALL') {
        setActiveTab('ALL');
    }
  }, [categories, activeTab]);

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

  const handleUseItem = (item: InventoryItem) => {
      onUseItem(item);
  };

  const handleEquipClick = (item: InventoryItem) => {
      onEquipItem(item);
  };

  const handleUnequipClick = (item: InventoryItem) => {
      const slot = getDefaultEquipSlot(item);
      onUnequipItem(slot, item.名称, item.id);
  };

  const getItemIcon = (item: InventoryItem) => {
      switch(getItemCategory(item)) {
          case 'WEAPON': return <Sword size={28} />;
          case 'ARMOR': return <Shield size={28} />;
          case 'LOOT': return <Gem size={28} />;
          case 'CONSUMABLE': return <Beaker size={28} />;
          case 'MATERIAL': return <Leaf size={28} />;
          case 'KEY_ITEM': return <Box size={28} />;
          default: return <Package size={28} />;
      }
  };

  const getRarityConfig = (quality: string = 'Common') => {
      switch(normalizeQuality(quality)) {
          case 'Legendary': return { border: 'border-yellow-400', text: 'text-yellow-400', bg: 'bg-yellow-900/40', shadow: 'shadow-yellow-500/50' };
          case 'Epic': return { border: 'border-purple-400', text: 'text-purple-300', bg: 'bg-purple-900/40', shadow: 'shadow-purple-500/50' };
          case 'Rare': return { border: 'border-cyan-400', text: 'text-cyan-300', bg: 'bg-cyan-900/40', shadow: 'shadow-cyan-500/50' };
          case 'Broken': return { border: 'border-red-500', text: 'text-red-400', bg: 'bg-red-950/40', shadow: 'shadow-red-500/50' };
          case 'Pristine': return { border: 'border-white', text: 'text-white', bg: 'bg-zinc-800', shadow: 'shadow-white/20' };
          default: return { border: 'border-blue-900', text: 'text-blue-200', bg: 'bg-black', shadow: 'shadow-blue-900/30' };
      }
  };

  return (
    <div className="w-full h-full flex flex-col md:flex-row overflow-hidden bg-black/80 animate-in fade-in duration-300">
        
        {/* Background Decor */}
        <div className="absolute inset-0 pointer-events-none z-0 opacity-50">
            <div className="absolute top-0 right-0 w-[60%] h-full bg-blue-900/10 transform -skew-x-12 translate-x-32" />
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/diagmonds-light.png')] opacity-10" />
        </div>

        {/* Sidebar */}
        <div className="md:w-56 bg-zinc-950/90 z-10 flex flex-col border-b md:border-b-0 md:border-r border-blue-800/50 relative">
            <div className="p-4 bg-blue-900/20 text-white border-b border-blue-800/50">
                <div className="flex items-center gap-2">
                    <Moon size={20} className="text-cyan-200 fill-current" />
                    <div>
                        <h2 className="text-xl font-display uppercase tracking-wider text-cyan-50">背包</h2>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                {categories.map(cat => (
                    <button 
                        key={cat}
                        onClick={() => setActiveTab(cat)}
                        className={`w-full text-left px-3 py-2 font-display uppercase tracking-wider text-sm border-l-2 transition-all 
                            ${activeTab === cat 
                                ? 'border-cyan-400 bg-blue-900/30 text-cyan-300' 
                                : 'border-transparent text-zinc-500 hover:text-white hover:bg-zinc-900'
                            }
                        `}
                    >
                        {TAB_LABELS[cat] || cat}
                    </button>
                ))}
            </div>
            
            {onClose && (
                <button 
                    onClick={onClose} 
                    className="p-3 text-sm bg-zinc-900/50 text-zinc-400 hover:text-white border-t border-zinc-800 flex items-center justify-center gap-2"
                >
                    <LogOut size={16} /> 返回
                </button>
            )}
        </div>

        {/* Item Grid Area */}
        <div className="flex-1 relative z-10 overflow-y-auto custom-scrollbar p-4 bg-black/20">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pb-8">
                {filteredItems.length > 0 ? filteredItems.map((item) => {
                    const quality = item.品质 || item.稀有度 || 'Common';
                    const qualityLabel = getQualityLabel(quality);
                    const style = getRarityConfig(quality);
                    const isHovered = hoveredItem === item.id;

                    // Durability Calc
                    const durCurrent = item.耐久 ?? 0;
                    const durMax = item.最大耐久 ?? 100;
                    const durPercent = Math.min(100, (durCurrent / durMax) * 100);
                    const isBroken = durCurrent <= 0 && item.耐久 !== undefined;

                    return (
                        <div 
                            key={item.id} 
                            onMouseEnter={() => setHoveredItem(item.id)}
                            onMouseLeave={() => setHoveredItem(null)}
                            className={`group relative min-h-[140px] flex flex-col border transition-all duration-300 bg-black/60
                                ${style.border} hover:shadow-[0_0_8px_rgba(59,130,246,0.4)] hover:z-20 hover:border-cyan-400
                                ${item.已装备 ? 'ring-1 ring-cyan-500/50' : ''}
                            `}
                        >
                            <div className={`absolute top-0 right-0 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest border-l border-b
                                ${item.已装备 ? 'bg-cyan-900/80 border-cyan-500 text-cyan-200' : `bg-black/80 ${style.border} ${style.text}`}
                            `}>
                                {item.已装备 ? '已装备' : qualityLabel}
                            </div>

                            <div className="p-3 flex gap-3 items-start">
                                <div className={`w-10 h-10 shrink-0 flex items-center justify-center border bg-black/40 ${style.border} ${style.text}`}>
                                    {getItemIcon(item)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className={`font-display text-sm uppercase tracking-wide truncate ${style.text} ${isBroken ? 'line-through opacity-50' : ''}`}>
                                        {item.名称}
                                    </h3>
                                    <div className="flex items-center gap-1 mt-0.5">
                                        <span className="text-[9px] font-mono bg-zinc-900/50 px-1 border border-zinc-800 text-zinc-400">
                                            x{item.数量}
                                        </span>
                                        <span className="text-[9px] font-mono uppercase text-zinc-500">{getTypeLabel(item.类型)}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex-1 px-3 pb-2 flex flex-col gap-1">
                                <div className="grid grid-cols-2 gap-0.5 text-[10px] font-mono opacity-80">
                                    {item.攻击力 !== undefined && <span className="text-red-400">攻击 {item.攻击力}</span>}
                                    {item.防御力 !== undefined && <span className="text-blue-400">防御 {item.防御力}</span>}
                                    {item.恢复量 !== undefined && <span className="text-green-400">生命 {item.恢复量}</span>}
                                </div>

                                {item.耐久 !== undefined && (
                                    <div className="mt-auto">
                                        <div className="h-1 w-full bg-zinc-900 border border-zinc-800">
                                            <div 
                                                className={`h-full ${durPercent < 25 ? 'bg-red-600' : 'bg-cyan-500'}`} 
                                                style={{ width: `${durPercent}%` }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Hover Actions Overlay */}
                            <div className={`absolute inset-0 bg-zinc-950/95 flex flex-col items-center justify-center gap-2 p-2 transition-opacity duration-200 ${isHovered ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                                <p className="text-[10px] text-zinc-400 text-center italic line-clamp-2 mb-1">"{item.描述}"</p>
                                
                                <div className="flex gap-1 w-full px-2">
                                    {(isWeaponItem(item) || isArmorItem(item)) && (
                                        item.已装备 ? (
                                            <ActionButton onClick={() => handleUnequipClick(item)} label="卸下" color="yellow" icon={<LogOut size={12}/>} />
                                        ) : (
                                            <ActionButton onClick={() => handleEquipClick(item)} label="装备" color="cyan" icon={<Shield size={12}/>} />
                                        )
                                    )}
                                    {getItemCategory(item) === 'CONSUMABLE' && (
                                        <ActionButton onClick={() => handleUseItem(item)} label="使用" color="green" icon={<ArrowRightCircle size={12}/>} />
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                }) : (
                    <div className="col-span-full flex flex-col items-center justify-center h-48 opacity-30 text-blue-300">
                        <Package size={48} className="mb-2" />
                        <span className="font-display uppercase tracking-widest">空</span>
                    </div>
                )}
            </div>
        </div>

    </div>
  );
};

const ActionButton = ({ onClick, label, color, icon }: any) => {
    const colors: any = {
        yellow: 'border-yellow-600 text-yellow-500 hover:bg-yellow-900/30',
        cyan: 'border-cyan-600 text-cyan-500 hover:bg-cyan-900/30',
        green: 'border-green-600 text-green-500 hover:bg-green-900/30',
    };
    return (
        <button 
            onClick={onClick}
            className={`flex-1 py-1 border ${colors[color]} font-display text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-all hover:scale-105`}
        >
            {icon} {label}
        </button>
    );
};