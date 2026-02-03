
import React, { useState } from 'react';
import { X, ClipboardList, Zap, Settings, Globe, Shield, BookOpen, Scroll, Flag, Gem, Brain, Radar, Swords, Archive, HardDrive, StickyNote, Database, Smartphone, ChevronRight, LayoutGrid, User, Briefcase, Navigation } from 'lucide-react';

interface MobileMenuOverlayProps {
    isOpen: boolean;
    onClose: () => void;
    hasPhone?: boolean;
    initialGroup?: 'ADVENTURE' | 'SOCIAL' | 'SYSTEM';
    actions: {
        onOpenSettings: () => void;
        onOpenEquipment: () => void;
        onOpenSocial: () => void;
        onOpenTasks: () => void;
        onOpenSkills: () => void;
        onOpenPhone: (tab?: 'COMM' | 'CHAT' | 'CONTACTS' | 'MOMENTS' | 'FORUM') => void;
        onOpenWorld: () => void;
        onOpenFamilia: () => void;
        onOpenStory: () => void;
        onOpenContract: () => void;
        onOpenLoot: () => void;
        onOpenLootVault: () => void;
        onOpenSaveManager: () => void;
        onOpenMemory: () => void;
        onOpenNotes: () => void;
        onOpenLibrary: () => void;
        onOpenPresent: () => void;
        onOpenParty: () => void;
    };
}

export const MobileMenuOverlay: React.FC<MobileMenuOverlayProps> = ({ isOpen, onClose, actions, hasPhone = true }) => {
    if (!isOpen) return null;

    const MenuRow = ({ label, icon, onClick, disabled, badge }: any) => (
        <button
            onClick={() => {
                if (disabled) return;
                onClick();
                onClose();
            }}
            disabled={disabled}
            className={`w-full flex items-center justify-between px-5 py-4 border-b border-white/5 bg-[#0a0c10] hover:bg-[#151921] transition-all group ${disabled ? 'opacity-30 cursor-not-allowed' : ''}`}
        >
            <div className="flex items-center gap-4">
                <div className={`text-slate-500 group-hover:text-guild-gold transition-colors`}>
                    {React.cloneElement(icon, { size: 20 })}
                </div>
                <span className="text-sm font-display font-bold tracking-wider text-slate-300 group-hover:text-white uppercase">
                    {label}
                </span>
            </div>
            <div className="flex items-center gap-2">
                {badge > 0 && (
                    <span className="bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {badge}
                    </span>
                )}
                <ChevronRight size={16} className="text-slate-600 group-hover:text-guild-gold" />
            </div>
        </button>
    );

    const SectionHeader = ({ label }: { label: string }) => (
        <div className="px-5 py-2 bg-[#0e1217] text-[10px] font-display font-bold text-bronze-500/60 tracking-[0.2em] uppercase flex items-center gap-2 mt-2">
            <span className="w-1 h-1 rounded-full bg-bronze-500/40"></span>
            {label}
            <span className="flex-1 h-px bg-bronze-500/10 ml-2"></span>
        </div>
    );

    return (
        <div className="fixed inset-0 z-[100] flex flex-col justify-end animate-in fade-in duration-200">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity" onClick={onClose} />

            {/* Menu Sheet */}
            <div className="relative bg-[#0a0c10] w-full h-full md:h-auto md:max-h-[85vh] md:rounded-t-3xl border-t border-white/10 shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-24 duration-300 ease-out">

                {/* Header */}
                <div className="flex justify-between items-center px-6 py-5 border-b border-white/5 bg-[#0e1217] shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-1 h-6 bg-guild-gold rounded-full shadow-[0_0_10px_rgba(234,179,8,0.5)]" />
                        <span className="text-lg font-display font-bold tracking-widest text-slate-100">系统菜单</span>
                    </div>
                    <button onClick={onClose} className="p-2 -mr-2 text-slate-500 hover:text-white bg-white/5 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Content List */}
                <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#0a0c10]">

                    <SectionHeader label="冒险管理" />
                    <MenuRow label="装备 / Equipment" icon={<Shield />} onClick={actions.onOpenEquipment} />
                    <MenuRow label="技能 & 魔法 / Skills" icon={<Zap />} onClick={actions.onOpenSkills} />
                    <MenuRow label="战利品仓库 / Vault" icon={<Archive />} onClick={actions.onOpenLootVault} />

                    <SectionHeader label="社交与任务" />
                    <MenuRow label="队伍 / Party" icon={<Swords />} onClick={actions.onOpenParty} />
                    <MenuRow label="眷族 / Familia" icon={<Flag />} onClick={actions.onOpenFamilia} />
                    <MenuRow label="智能终端 / Phone" icon={<Smartphone />} onClick={() => actions.onOpenPhone('COMM')} disabled={!hasPhone} />

                    <SectionHeader label="资料档案" />
                    <MenuRow label="公共战利品 / Loot" icon={<Gem />} onClick={actions.onOpenLoot} />
                    <MenuRow label="契约书 / Contracts" icon={<Scroll />} onClick={actions.onOpenContract} />
                    <MenuRow label="记忆日志 / Memory" icon={<Brain />} onClick={actions.onOpenMemory} />
                    <MenuRow label="笔记 / Notes" icon={<StickyNote />} onClick={actions.onOpenNotes} />
                    <MenuRow label="世界百科 / World" icon={<Globe />} onClick={actions.onOpenWorld} />
                    <MenuRow label="AI 配置 / Library" icon={<Database />} onClick={actions.onOpenLibrary} />

                    <SectionHeader label="系统" />
                    <MenuRow label="存档 & 读取 / Save" icon={<HardDrive />} onClick={actions.onOpenSaveManager} />
                    <MenuRow label="系统设置 / Settings" icon={<Settings />} onClick={actions.onOpenSettings} />
                </div>
            </div>
        </div>
    );
};
