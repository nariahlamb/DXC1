import React, { useEffect, useMemo, useState } from 'react';
import { Shield, Sword, User, Gem, ChevronRight, Star, AlertCircle, RefreshCw } from 'lucide-react';
import { InventoryItem } from '../../../types';
import { getQualityLabel, getTypeLabel, isWeaponItem, isArmorItem } from '../../../utils/itemUtils';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

interface EquipmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  equipment: any;
  inventory: InventoryItem[];
  onUnequipItem: (slotKey: string, itemName?: string, itemId?: string) => void;
}

export const EquipmentModal: React.FC<EquipmentModalProps> = ({ 
    isOpen, 
    onClose, 
    equipment, 
    inventory, 
    onUnequipItem
}) => {
  const equipSlots = [
    { key: '主手', label: '主手武器', icon: <Sword size={16}/> },
    { key: '副手', label: '副手武器', icon: <Shield size={16}/> },
    { key: '头部', label: '头部防具', icon: <User size={16}/> },
    { key: '身体', label: '身体防具', icon: <Shield size={16}/> },
    { key: '手部', label: '手部防具', icon: <Shield size={16}/> },
    { key: '腿部', label: '腿部防具', icon: <User size={16}/> },
    { key: '足部', label: '足部防具', icon: <User size={16}/> },
    { key: '饰品1', label: '饰品 I', icon: <Gem size={16}/> },
    { key: '饰品2', label: '饰品 II', icon: <Gem size={16}/> },
    { key: '饰品3', label: '饰品 III', icon: <Gem size={16}/> }
  ];

  const [activeSlot, setActiveSlot] = useState<string>(equipSlots[0].key);

  useEffect(() => {
      if (!isOpen) return;
      const firstSlotWithItem = equipSlots.find(slot => equipment?.[slot.key]);
      setActiveSlot(firstSlotWithItem?.key || equipSlots[0].key);
  }, [isOpen, equipment]);

  const slotItem = useMemo(() => {
      const itemName = equipment?.[activeSlot];
      if (itemName) {
          const byName = inventory.find(i => i.名称 === itemName);
          if (byName) return { item: byName, label: itemName };
      }
      const bySlot = inventory.find(i => i.已装备 && i.装备槽位 === activeSlot);
      if (bySlot) return { item: bySlot, label: bySlot.名称 };
      if (itemName) return { item: null, label: itemName };
      return { item: null, label: '' };
  }, [activeSlot, equipment, inventory]);

  const getQualityLabelSafe = (quality?: string) => getQualityLabel(quality);
  const getTypeLabelSafe = (type?: string) => getTypeLabel(type);

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Equipment"
        icon={<Shield size={20} />}
        size="l"
        theme="monitor"
        className="flex flex-col md:flex-row overflow-hidden"
    >
        {/* Slot List (Left Panel) */}
        <div className="w-full md:w-1/3 border-b md:border-b-0 md:border-r border-white/10 bg-black/20 shrink-0 flex flex-col overflow-y-auto custom-scrollbar">
            <div className="p-4 space-y-1">
                <div className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-2 px-2">Slots</div>
                {equipSlots.map((slot) => {
                    const itemName = equipment?.[slot.key];
                    const isActive = activeSlot === slot.key;
                    return (
                        <button
                            key={slot.key}
                            type="button"
                            onClick={() => setActiveSlot(slot.key)}
                            className={clsx(
                                "w-full flex items-center gap-3 p-3 text-left transition-all border",
                                isActive
                                    ? "border-hestia-blue-500/50 bg-hestia-blue-900/20 text-hestia-blue-100"
                                    : "border-transparent hover:bg-white/5 text-zinc-400"
                            )}
                        >
                            <div className={clsx(
                                "w-8 h-8 flex items-center justify-center rounded-sm border",
                                isActive ? "border-hestia-blue-500 text-hestia-blue-400" : "border-zinc-700 text-zinc-600"
                            )}>
                                {slot.icon}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="text-[10px] uppercase font-bold tracking-wider opacity-70">{slot.label}</div>
                                <div className={clsx("text-xs truncate", itemName ? "text-white" : "text-zinc-600 italic")}>
                                    {itemName || 'Empty'}
                                </div>
                            </div>
                            {isActive && <ChevronRight size={14} className="text-hestia-blue-400" />}
                        </button>
                    );
                })}
            </div>
        </div>

        {/* Detail View (Right Panel) */}
        <div className="flex-1 bg-gradient-to-br from-transparent to-black/40 p-4 md:p-8 overflow-y-auto custom-scrollbar relative">
            {/* Background Decor */}
            <div className="absolute top-0 right-0 p-32 opacity-[0.02] pointer-events-none">
                <Shield size={400} />
            </div>

            <div className="relative z-10 max-w-2xl mx-auto">
                {/* Header Info */}
                <div className="flex items-start justify-between border-b border-white/10 pb-6 mb-6">
                    <div>
                        <div className="text-[10px] uppercase text-zinc-500 tracking-widest mb-1">Selected Slot</div>
                        <div className="text-2xl font-display text-white tracking-wide">{equipSlots.find(s => s.key === activeSlot)?.label}</div>
                    </div>
                    {slotItem.label && (
                        <button
                            type="button"
                            onClick={() => onUnequipItem(activeSlot, slotItem.label, slotItem.item?.id)}
                            className="flex items-center gap-2 px-4 py-2 border border-red-500/50 text-red-400 hover:bg-red-900/20 transition-colors text-xs uppercase font-bold tracking-wider rounded-sm"
                        >
                            <RefreshCw size={14} /> Unequip
                        </button>
                    )}
                </div>

                {/* Main Item Card */}
                <div className="bg-[#0f0f14] border border-white/10 p-6 shadow-xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-hestia-blue-500/5 rounded-full blur-3xl" />

                    <div className="flex items-start gap-5 relative z-10">
                        <div className="w-20 h-20 bg-black/50 border border-white/10 flex items-center justify-center text-zinc-500 shadow-inner shrink-0">
                            {slotItem.item && isWeaponItem(slotItem.item)
                                ? <Sword size={32} className="text-hestia-blue-400" />
                                : slotItem.item && isArmorItem(slotItem.item)
                                    ? <Shield size={32} className="text-hestia-blue-400" />
                                    : <Gem size={32} className="text-hestia-blue-400" />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="text-[10px] uppercase text-hestia-blue-500 tracking-widest font-bold mb-1">Current Equipment</div>
                            <div className={clsx("text-xl md:text-2xl font-bold truncate font-display", slotItem.label ? "text-white" : "text-zinc-600 italic")}>
                                {slotItem.label || 'No Equipment'}
                            </div>
                            {slotItem.item && (
                                <div className="flex flex-wrap gap-2 text-[10px] text-zinc-400 mt-3">
                                    <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded-sm">TYPE: {getTypeLabelSafe(slotItem.item.类型)}</span>
                                    <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded-sm text-hestia-blue-300">RANK: {getQualityLabelSafe(slotItem.item.品质 || slotItem.item.稀有度)}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {slotItem.item ? (
                        <div className="mt-6 space-y-6">
                            {/* Stats Grid */}
                            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                                {slotItem.item.攻击力 !== undefined && (
                                    <div className="bg-black/40 border border-white/5 p-2 px-3 text-red-400 flex justify-between">
                                        <span>ATK</span> <span>{slotItem.item.攻击力}</span>
                                    </div>
                                )}
                                {slotItem.item.防御力 !== undefined && (
                                    <div className="bg-black/40 border border-white/5 p-2 px-3 text-hestia-blue-400 flex justify-between">
                                        <span>DEF</span> <span>{slotItem.item.防御力}</span>
                                    </div>
                                )}
                                {slotItem.item.恢复量 !== undefined && (
                                    <div className="bg-black/40 border border-white/5 p-2 px-3 text-green-400 flex justify-between">
                                        <span>HEAL</span> <span>{slotItem.item.恢复量}</span>
                                    </div>
                                )}
                            </div>

                            {/* Description */}
                            <div className="text-sm text-zinc-400 leading-relaxed border-t border-white/5 pt-4 font-serif italic">
                                "{slotItem.item.描述 || 'No description available.'}"
                            </div>

                            {/* Additional Info / Effects */}
                            <div className="space-y-3">
                                {slotItem.item.魔剑 && (
                                    <div className="border border-purple-500/30 bg-purple-900/10 p-3 rounded-sm">
                                        <div className="text-[10px] text-purple-400 uppercase font-bold mb-1 flex items-center gap-2">
                                            <Star size={10} fill="currentColor"/> Magic Sword Arts
                                        </div>
                                        <div className="text-xs text-purple-200">
                                            <span className="text-white font-bold">{slotItem.item.魔剑.魔法名称 || slotItem.item.名称}</span>
                                            <span className="mx-2 opacity-50">|</span>
                                            {slotItem.item.魔剑.属性} / Power {slotItem.item.魔剑.威力}
                                        </div>
                                    </div>
                                )}

                                {(slotItem.item.效果 || slotItem.item.攻击特效) && (
                                    <div className="space-y-2">
                                        {slotItem.item.效果 && (
                                            <div className="text-xs text-hestia-blue-300 flex items-start gap-2">
                                                <AlertCircle size={14} className="mt-0.5 shrink-0"/>
                                                <span>Effect: {slotItem.item.效果}</span>
                                            </div>
                                        )}
                                        {slotItem.item.攻击特效 && slotItem.item.攻击特效 !== '无' && (
                                            <div className="text-xs text-red-300 flex items-start gap-2">
                                                <AlertCircle size={14} className="mt-0.5 shrink-0"/> 
                                                <span>Special: {slotItem.item.攻击特效}</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Durability */}
                            {slotItem.item.耐久 !== undefined && (
                                <div>
                                    <div className="flex justify-between text-[10px] text-zinc-500 uppercase mb-1">
                                        <span>Durability</span>
                                        <span className={slotItem.item.耐久 < 20 ? 'text-red-500' : 'text-zinc-400'}>{slotItem.item.耐久}/{slotItem.item.最大耐久 ?? 100}</span>
                                    </div>
                                    <div className="h-1 bg-white/10 w-full overflow-hidden">
                                        <div
                                            className={clsx("h-full transition-all", slotItem.item.耐久 < 20 ? "bg-red-500" : "bg-hestia-blue-500")}
                                            style={{ width: `${Math.min(100, (slotItem.item.耐久 / (slotItem.item.最大耐久 || 100)) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="mt-8 flex flex-col items-center justify-center text-zinc-600 space-y-2 opacity-50">
                            <Shield size={48} strokeWidth={1} />
                            <div className="text-sm font-display tracking-widest">SLOT EMPTY</div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </ModalWrapper>
  );
};