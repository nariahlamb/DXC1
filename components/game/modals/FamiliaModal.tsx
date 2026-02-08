import React from 'react';
import { Scroll, Crown, Coins, Home, Package, ShieldCheck, Skull, Flag } from 'lucide-react';
import { FamiliaState } from '../../../types';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

interface FamiliaModalProps {
  isOpen: boolean;
  onClose: () => void;
  familia: FamiliaState;
}

export const FamiliaModal: React.FC<FamiliaModalProps> = ({ isOpen, onClose, familia }) => {
  const safeFamilia = familia || {
      名称: "无",
      主神: "None",
      等级: "I",
      资金: 0,
      声望: 0,
      仓库: [],
      设施状态: {}
  };

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Familia"
        icon={<Crown size={18} className="text-amber-500" />}
        size="xl"
        theme="contract"
    >
        <div className="flex flex-col h-full bg-[#050508] text-zinc-100 overflow-hidden relative">
            {/* Ambient Background */}
            <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-red-950/10 to-transparent pointer-events-none" />
            
            <div className="relative z-10 flex flex-col h-full p-6 space-y-6 overflow-y-auto custom-scrollbar">
                
                {/* --- Top Section: Profile & Core Stats --- */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    
                    {/* Compact Identity Card */}
                    <div className="lg:col-span-4 bg-zinc-900/60 border border-white/5 rounded-xl p-5 flex flex-col items-center justify-center relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Flag size={80} />
                        </div>
                        <div className="w-16 h-16 bg-red-950/30 border border-red-500/30 rounded-full flex items-center justify-center text-red-500 mb-3 shadow-[0_0_20px_rgba(239,68,68,0.1)]">
                            <Crown size={32} />
                        </div>
                        <div className="text-center">
                            <h2 className="text-xl font-display font-bold uppercase tracking-wider text-white">
                                {safeFamilia.名称}
                            </h2>
                            <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">
                                Patron: <span className="text-zinc-300 ml-1">{safeFamilia.主神}</span>
                            </p>
                        </div>
                        <div className="mt-4 px-3 py-1 bg-zinc-800/80 rounded-full border border-white/5 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                            Rank {safeFamilia.等级}
                        </div>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="lg:col-span-8 grid grid-cols-2 gap-4">
                        <div className="bg-zinc-900/40 border border-white/5 rounded-xl p-5 flex flex-col justify-between group hover:border-amber-500/30 transition-all">
                            <div className="flex items-center gap-2 mb-2">
                                <div className="p-1.5 bg-amber-500/10 text-amber-500 rounded border border-amber-500/20">
                                    <Coins size={14} />
                                </div>
                                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Warehouse Funds</span>
                            </div>
                            <div>
                                <div className="text-2xl font-mono font-bold text-amber-400">
                                    {safeFamilia.资金?.toLocaleString()} <span className="text-xs text-amber-600/60 ml-1 font-sans">Valis</span>
                                </div>
                                <div className="w-full h-1 bg-zinc-800/50 rounded-full mt-2 overflow-hidden">
                                     <div className="h-full bg-amber-500/40 w-2/3 animate-pulse-slow" />
                                </div>
                            </div>
                        </div>

                        <div className="bg-zinc-900/40 border border-white/5 rounded-xl p-5 flex flex-col justify-between group hover:border-purple-500/30 transition-all">
                            <div className="flex items-center gap-2 mb-2">
                                <div className="p-1.5 bg-purple-500/10 text-purple-500 rounded border border-purple-500/20">
                                    <ShieldCheck size={14} />
                                </div>
                                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Renown Point</span>
                            </div>
                            <div>
                                <div className="text-2xl font-mono font-bold text-purple-400">
                                    {safeFamilia.声望 ?? 0} <span className="text-xs text-purple-600/60 ml-1 font-sans">Favor</span>
                                </div>
                                <div className="w-full h-1 bg-zinc-800/50 rounded-full mt-2 overflow-hidden">
                                    <div className="h-full bg-purple-500/40" style={{ width: `${Math.min(100, (safeFamilia.声望 ?? 0) / 100)}%` }} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- Lower Section: Inventory & Base --- */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Compact Warehouse */}
                    <div className="bg-zinc-900/40 border border-white/5 rounded-xl p-5 flex flex-col h-64">
                        <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                            <div className="flex items-center gap-2">
                                <Package className="text-red-500" size={16} />
                                <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-300">Base Storage</h3>
                            </div>
                            <span className="text-[10px] text-zinc-500 font-mono">{safeFamilia.仓库?.length || 0} ITEMS</span>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-1">
                            {safeFamilia.仓库 && safeFamilia.仓库.length > 0 ? (
                                safeFamilia.仓库.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center bg-zinc-800/30 hover:bg-zinc-800/60 px-3 py-2 border border-white/5 rounded transition-colors group">
                                        <span className="text-zinc-300 text-xs truncate mr-4">{item.名称}</span>
                                        <span className="text-zinc-500 text-[10px] font-mono group-hover:text-red-400 transition-colors">x{item.数量}</span>
                                    </div>
                                ))
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center opacity-20 py-4">
                                     <Package size={24} className="mb-2" />
                                     <p className="text-[10px] uppercase tracking-widest">Empty</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Compact Facilities */}
                    <div className="bg-zinc-900/40 border border-white/5 rounded-xl p-5 flex flex-col h-64">
                         <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                            <div className="flex items-center gap-2">
                                <Home className="text-red-500" size={16} />
                                <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-300">Home Residence</h3>
                            </div>
                            <div className="flex gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-2">
                            {safeFamilia.设施状态 && Object.keys(safeFamilia.设施状态).length > 0 ? (
                                Object.entries(safeFamilia.设施状态).map(([name, status]) => (
                                    <div key={name} className="flex flex-col gap-1.5 bg-zinc-800/30 p-3 border border-white/5 rounded">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-zinc-300 text-xs font-medium">{name}</span>
                                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-950/30 text-red-400 border border-red-900/30">
                                                {String(status)}
                                            </span>
                                        </div>
                                        <div className="flex gap-1 h-1">
                                            {[1,2,3,4,5].map(dot => (
                                                <div key={dot} className={clsx("flex-1 rounded-full", dot <= 3 ? "bg-red-500/40" : "bg-zinc-800")} />
                                            ))}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center opacity-20 py-4">
                                     <Home size={24} className="mb-2" />
                                     <p className="text-[10px] uppercase tracking-widest">No Active Facility</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* --- Bottom Signature --- */}
                <div className="pt-2 flex justify-between items-center opacity-40">
                    <div className="text-[9px] font-mono uppercase tracking-[0.4em] text-zinc-500">
                        Hestia Familia Administration Bureau
                    </div>
                    <div className="text-red-900/50 font-display italic text-lg transform -rotate-2 select-none">
                        Familia Myth
                    </div>
                </div>
            </div>
        </div>
    </ModalWrapper>
  );
};
