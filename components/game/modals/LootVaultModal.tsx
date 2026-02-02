import React from 'react';
import { Archive, Gem, Box, Shield, Sword, Beaker, Leaf, Star } from 'lucide-react';
import { InventoryItem } from '../../../types';
import { getItemCategory, getTypeLabel, getQualityLabel, normalizeQuality } from '../../../utils/itemUtils';
import { ModalWrapper } from '../../ui/ModalWrapper';

interface LootVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: InventoryItem[];
}

const getQualityStyle = (quality: string = 'Common') => {
  switch (normalizeQuality(quality)) {
    case 'Legendary': return { border: 'border-yellow-500', text: 'text-yellow-400', glow: 'shadow-[0_0_8px_rgba(234,179,8,0.35)]' };
    case 'Epic': return { border: 'border-purple-500', text: 'text-purple-300', glow: 'shadow-[0_0_8px_rgba(168,85,247,0.35)]' };
    case 'Rare': return { border: 'border-cyan-500', text: 'text-cyan-300', glow: 'shadow-[0_0_8px_rgba(34,211,238,0.35)]' };
    case 'Broken': return { border: 'border-red-600', text: 'text-red-400', glow: 'shadow-[0_0_8px_rgba(220,38,38,0.35)]' };
    default: return { border: 'border-zinc-700', text: 'text-zinc-200', glow: 'shadow-[0_0_5px_rgba(24,24,27,0.35)]' };
  }
};

const getItemIcon = (category: string) => {
  switch (category) {
    case 'WEAPON': return <Sword size={24} />;
    case 'ARMOR': return <Shield size={24} />;
    case 'CONSUMABLE': return <Beaker size={24} />;
    case 'MATERIAL': return <Leaf size={24} />;
    case 'KEY_ITEM': return <Box size={24} />;
    default: return <Gem size={24} />;
  }
};

export const LootVaultModal: React.FC<LootVaultModalProps> = ({ isOpen, onClose, items }) => {
  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Loot Vault"
        icon={<Archive size={20} />}
        size="l"
        theme="guild"
        className="flex flex-col"
    >
        <div className="p-4 md:p-6 overflow-y-auto custom-scrollbar flex-1 bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')]">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {items.length > 0 ? items.map((item) => {
              const quality = item.品质 || item.稀有度 || 'Common';
              const style = getQualityStyle(quality);
              const durCurrent = item.耐久 ?? null;
              const durMax = item.最大耐久 ?? null;
              const durPercent = durCurrent !== null && durMax ? Math.min(100, (durCurrent / durMax) * 100) : null;
              const category = getItemCategory(item);
              return (
                <div key={item.id} className={`relative bg-black/70 border ${style.border} p-3 flex flex-col gap-2 ${style.glow}`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 flex items-center justify-center border ${style.border} ${style.text} bg-black/60 shrink-0`}>
                      {getItemIcon(category)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <h3 className={`font-bold text-sm truncate ${style.text}`}>{item.名称}</h3>
                        <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-1.5 rounded">x{item.数量}</span>
                      </div>
                      <div className="text-[9px] text-zinc-400 uppercase tracking-widest mt-0.5">
                        {getTypeLabel(item.类型)} | {getQualityLabel(quality)}
                      </div>
                      <div className="flex gap-2 mt-1">
                        {item.价值 !== undefined && <span className="text-[9px] text-amber-300 font-mono">G {item.价值}</span>}
                        {item.重量 !== undefined && <span className="text-[9px] text-zinc-500 font-mono">WT {item.重量}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-[9px] font-mono bg-black/50 p-1.5 border border-zinc-800">
                    {item.攻击力 !== undefined && <span className="text-red-400">ATK {item.攻击力}</span>}
                    {item.防御力 !== undefined && <span className="text-blue-400">DEF {item.防御力}</span>}
                    {item.恢复量 !== undefined && <span className="text-green-400">HEAL {item.恢复量}</span>}
                    {item.等级需求 !== undefined && <span className="text-purple-300">Lv.{item.等级需求}</span>}
                  </div>

                  {durPercent !== null && (
                    <div className="mt-auto">
                      <div className="h-1 w-full bg-zinc-900 border border-zinc-800">
                        <div className={`h-full ${durPercent < 25 ? 'bg-red-600' : 'bg-emerald-500'}`} style={{ width: `${durPercent}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              );
            }) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 text-zinc-500">
                <Gem size={48} className="mb-3 opacity-50" />
                <span className="font-display text-lg uppercase tracking-widest">Vault Empty</span>
              </div>
            )}
          </div>
        </div>
    </ModalWrapper>
  );
};