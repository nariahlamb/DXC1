import React from 'react';
import { X, Gem, Archive, Box, Shield, Sword, Beaker, Leaf, Star } from 'lucide-react';
import { InventoryItem } from '../../../types';
import { getItemCategory, getTypeLabel, getQualityLabel, normalizeQuality } from '../../../utils/itemUtils';
import { ModalWrapper } from '../../ui/ModalWrapper';

interface LootModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[];
  carrier?: string;
}

export const LootModal: React.FC<LootModalProps> = ({ isOpen, onClose, items, carrier }) => {
  const getQualityStyle = (quality: string = 'Common') => {
      switch (normalizeQuality(quality)) {
          case 'Legendary': return { border: 'border-yellow-500', text: 'text-yellow-400', glow: 'shadow-[0_0_8px_rgba(234,179,8,0.5)]' };
          case 'Epic': return { border: 'border-purple-500', text: 'text-purple-300', glow: 'shadow-[0_0_8px_rgba(168,85,247,0.5)]' };
          case 'Rare': return { border: 'border-cyan-500', text: 'text-cyan-300', glow: 'shadow-[0_0_8px_rgba(34,211,238,0.5)]' };
          case 'Broken': return { border: 'border-red-600', text: 'text-red-400', glow: 'shadow-[0_0_8px_rgba(220,38,38,0.5)]' };
          default: return { border: 'border-[#78350f]', text: 'text-[#e7e5e4]', glow: 'shadow-[0_0_8px_rgba(120,53,15,0.4)]' };
      }
  };

  const getItemIcon = (itemCategory: string) => {
      switch(itemCategory) {
          case 'WEAPON': return <Sword size={24} />;
          case 'ARMOR': return <Shield size={24} />;
          case 'CONSUMABLE': return <Beaker size={24} />;
          case 'MATERIAL': return <Leaf size={24} />;
          case 'KEY_ITEM': return <Box size={24} />;
          default: return <Gem size={24} />;
      }
  };

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Public Loot"
        icon={<Archive size={20} />}
        size="m"
        theme="guild"
        className="flex flex-col"
    >
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-[#1c1917] bg-[url('https://www.transparenttextures.com/patterns/dark-leather.png')]">
            {carrier && (
                <div className="text-[10px] font-mono text-[#d4af37] mb-4 text-center border-b border-[#78350f] pb-2">
                    CARRIER: {carrier}
                </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {items.length > 0 ? items.map((item) => {
                    const quality = item.品质 || item.稀有度 || 'Common';
                    const style = getQualityStyle(quality);
                    const durCurrent = item.耐久 ?? null;
                    const durMax = item.最大耐久 ?? null;
                    const durPercent = durCurrent !== null && durMax ? Math.min(100, (durCurrent / durMax) * 100) : null;
                    const category = getItemCategory(item);
                    return (
                    <div key={item.id} className={`relative bg-[#0c0a09] border ${style.border} p-3 flex flex-col gap-2 hover:bg-[#1c1917] transition-all group hover:${style.glow}`}>
                        
                        <div className="flex gap-3">
                            <div className={`w-12 h-12 bg-[#292524] border ${style.border} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${style.text}`}>
                                 {getItemIcon(category)}
                            </div>
                            
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start mb-0.5">
                                    <h3 className={`font-bold text-sm truncate group-hover:text-[#d4af37] transition-colors ${style.text}`}>{item.名称}</h3>
                                    <span className="text-[#a8a29e] font-mono text-[10px] bg-[#292524] px-1.5 rounded">x{item.数量}</span>
                                </div>
                                <div className="text-[9px] text-[#a8a29e] uppercase tracking-widest">{getTypeLabel(item.类型)} | {getQualityLabel(quality)}</div>
                                
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                    <span className={`text-[9px] font-bold uppercase px-1 py-0.5 border ${item.获取途径 === 'dungeon' ? 'border-red-900 text-red-500' : 'border-blue-900 text-blue-500'}`}>
                                        {item.获取途径 === 'dungeon' ? 'Drop' : 'Other'}
                                    </span>
                                    {item.价值 !== undefined && (
                                        <span className="text-[9px] text-[#d4af37] font-mono">G {item.价值}</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1 text-[9px] font-mono bg-black/40 p-1.5 border border-[#78350f]">
                            {item.攻击力 !== undefined && <span className="text-red-400">ATK {item.攻击力}</span>}
                            {item.防御力 !== undefined && <span className="text-blue-400">DEF {item.防御力}</span>}
                            {item.恢复量 !== undefined && <span className="text-green-400">HEAL {item.恢复量}</span>}
                            {item.等级需求 !== undefined && <span className="text-purple-300">REQ Lv.{item.等级需求}</span>}
                        </div>

                        {item.附加属性 && item.附加属性.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                                {item.附加属性.map((s, i) => (
                                    <span key={i} className="text-[9px] text-cyan-300 border border-cyan-900 px-1 py-0.5 flex items-center gap-1">
                                        <Star size={8} /> {s.名称} {s.数值}
                                    </span>
                                ))}
                            </div>
                        )}

                        {durPercent !== null && (
                            <div className="mt-auto">
                                <div className="h-1 w-full bg-[#292524] border border-[#44403c]">
                                    <div className={`h-full ${durPercent < 25 ? 'bg-red-600' : 'bg-emerald-500'}`} style={{ width: `${durPercent}%` }} />
                                </div>
                            </div>
                        )}
                    </div>
                )}) : (
                    <div className="col-span-full flex flex-col items-center justify-center py-12 text-[#57534e]">
                        <Box size={48} className="mb-3 opacity-50" />
                        <span className="font-display text-lg uppercase tracking-widest">No Loot</span>
                    </div>
                )}
            </div>
        </div>
    </ModalWrapper>
  );
};