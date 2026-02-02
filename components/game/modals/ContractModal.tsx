import React from 'react';
import { Scroll, PenTool, Skull, Fingerprint, ShieldCheck } from 'lucide-react';
import { Contract } from '../../../types';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

interface ContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  contracts: Contract[];
}

export const ContractModal: React.FC<ContractModalProps> = ({ isOpen, onClose, contracts = [] }) => {
  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Blood Contracts"
        icon={<Scroll size={20} />}
        size="m"
        theme="contract"
        className="flex flex-col"
    >
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 md:p-10 bg-gradient-to-b from-transparent to-red-950/20">
            {/* Background Symbol */}
            <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03] pointer-events-none">
                 <Skull size={400} strokeWidth={0.5} />
            </div>

            <div className="relative z-10 grid grid-cols-1 gap-6 max-w-2xl mx-auto">
                {contracts.length > 0 ? contracts.map((c, idx) => (
                    <div 
                        key={c.id} 
                        className="group relative bg-[#1a0f0f] border border-red-900/30 overflow-hidden transition-all hover:border-red-600/50 hover:shadow-[0_0_15px_rgba(185,28,28,0.2)]"
                    >
                        {/* Status Strip */}
                        <div className={clsx(
                            "absolute top-0 right-0 px-3 py-1 text-[10px] font-bold uppercase tracking-widest border-l border-b",
                            c.状态 === 'Active' || c.状态 === '生效中'
                                ? "bg-red-900/40 text-red-400 border-red-900/50" 
                                : "bg-zinc-900/40 text-zinc-500 border-zinc-800"
                        )}>
                            {c.状态}
                        </div>

                        <div className="p-6 md:p-8 flex flex-col gap-4">
                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-red-950/20 border border-red-900/30 text-red-500 rounded-sm shrink-0">
                                    <Fingerprint size={24} />
                                </div>
                                <div>
                                    <div className="text-[10px] text-zinc-500 uppercase tracking-widest mb-1">Contractor</div>
                                    <h3 className="text-2xl font-display uppercase tracking-wide text-zinc-200 group-hover:text-white transition-colors">
                                        {c.名称}
                                    </h3>
                                </div>
                            </div>

                            <div className="relative pl-4 border-l-2 border-red-900/30 py-1">
                                <p className="text-sm text-zinc-400 italic font-serif leading-relaxed">
                                    "{c.描述}"
                                </p>
                            </div>

                            <div className="bg-black/40 border border-red-900/10 p-4 mt-2">
                                <div className="flex items-center gap-2 text-[10px] text-red-500 uppercase tracking-widest mb-2">
                                    <ShieldCheck size={12} /> Terms of Bond
                                </div>
                                <p className="text-xs text-zinc-500 font-mono leading-relaxed">
                                    {c.条款 || "By establishing this bond, I vow to provide assistance in your rebellion. The contract is absolute."}
                                </p>
                            </div>

                            <div className="mt-2 flex justify-between items-center pt-4 border-t border-white/5">
                                <div className="text-[10px] text-zinc-600 font-mono">
                                    ID: {c.id.substring(0,8).toUpperCase()}
                                </div>
                                <div className="text-red-900/40 group-hover:text-red-600/40 transition-colors font-cursive text-xl transform -rotate-3 select-none">
                                    Signed in Blood
                                </div>
                            </div>
                        </div>
                    </div>
                )) : (
                    <div className="text-center py-20 opacity-50">
                        <PenTool size={48} className="mx-auto mb-4 text-red-900" />
                        <h3 className="text-xl font-display uppercase tracking-widest text-red-900">No Active Contracts</h3>
                    </div>
                )}
            </div>
        </div>
    </ModalWrapper>
  );
};