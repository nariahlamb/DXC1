
import React, { useState } from 'react';
import { X, ClipboardList, Zap, Settings, Globe, Shield, BookOpen, Scroll, Flag, Gem, Brain, Radar, Swords, Archive, HardDrive, StickyNote, Database, Smartphone, ChevronRight, LayoutGrid, User, Briefcase, Navigation, Map as MapIcon } from 'lucide-react';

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
        onOpenParty: () => void;
        onOpenMap?: () => void;
        onOpenInventory?: () => void;
    };
}

export const MobileMenuOverlay: React.FC<MobileMenuOverlayProps> = ({ isOpen, onClose, actions, hasPhone = true }) => {
    if (!isOpen) return null;

    const [expandedSection, setExpandedSection] = useState<string | null>('ADVENTURE');

    const toggleSection = (section: string) => {
        setExpandedSection(prev => prev === section ? null : section);
    };

    const MenuRow = ({ label, icon, onClick, disabled, badge }: any) => (
        <button
            onClick={() => {
                if (disabled) return;
                onClick();
                onClose();
            }}
            disabled={disabled}
            className={`w-full flex items-center justify-between px-5 py-3 border-l-2 border-transparent hover:border-guild-gold bg-black/20 hover:bg-white/5 transition-all group ${disabled ? 'opacity-30 cursor-not-allowed' : ''}`}
        >
            <div className="flex items-center gap-3 pl-2">
                <div className={`text-slate-500 group-hover:text-guild-gold transition-colors`}>
                    {React.cloneElement(icon, { size: 18 })}
                </div>
                <span className="text-sm font-display font-medium text-slate-300 group-hover:text-white">
                    {label}
                </span>
            </div>
            <div className="flex items-center gap-2">
                {badge > 0 && (
                    <span className="bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {badge}
                    </span>
                )}
                {/* <ChevronRight size={14} className="text-slate-700 group-hover:text-guild-gold" /> */}
            </div>
        </button>
    );

    const Section = ({ id, label, children }: { id: string, label: string, children: React.ReactNode }) => {
        const isExpanded = expandedSection === id;
        return (
            <div className="border-b border-white/5">
                <button 
                    onClick={() => toggleSection(id)}
                    className={`w-full px-5 py-4 flex items-center justify-between bg-[#0e1217] transition-colors ${isExpanded ? 'text-guild-gold' : 'text-slate-400'}`}
                >
                    <span className="text-xs font-display font-bold tracking-[0.2em] uppercase flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${isExpanded ? 'bg-guild-gold shadow-[0_0_8px_rgba(234,179,8,0.6)]' : 'bg-slate-600'}`}></span>
                        {label}
                    </span>
                    <ChevronRight size={16} className={`transition-transform duration-300 ${isExpanded ? 'rotate-90 text-guild-gold' : 'text-slate-600'}`} />
                </button>
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
                    <div className="pb-2">
                         {children}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-[100] flex flex-col justify-end animate-in fade-in duration-200">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity" onClick={onClose} />

            {/* Menu Sheet */}
            <div className="relative bg-[#0a0c10] w-full h-[80vh] md:h-auto md:max-h-[85vh] md:rounded-t-3xl border-t border-white/10 shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-24 duration-300 ease-out">

                {/* Header */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-[#0e1217] shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-1 h-5 bg-guild-gold rounded-full shadow-[0_0_10px_rgba(234,179,8,0.5)]" />
                        <span className="text-base font-display font-bold tracking-widest text-slate-100">系统菜单</span>
                    </div>
                    <button onClick={onClose} className="p-2 -mr-2 text-slate-500 hover:text-white bg-white/5 rounded-full transition-colors">
                        <X size={18} />
                    </button>
                </div>

                {/* Content List - Accordion Style */}
                <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#0a0c10]">

                    <Section id="ADVENTURE" label="冒险管理">
                        <MenuRow label="地图" icon={<MapIcon />} onClick={actions.onOpenMap || (() => {})} />
                        <MenuRow label="背包" icon={<Briefcase />} onClick={actions.onOpenInventory || (() => {})} />
                        <MenuRow label="装备" icon={<Shield />} onClick={actions.onOpenEquipment} />
                        <MenuRow label="技能 & 魔法" icon={<Zap />} onClick={actions.onOpenSkills} />
                        <MenuRow label="战利品仓库" icon={<Archive />} onClick={actions.onOpenLootVault} />
                    </Section>

                    <Section id="SOCIAL" label="社交与任务">
                        <MenuRow label="队伍" icon={<Swords />} onClick={actions.onOpenParty} />
                        <MenuRow label="眷族" icon={<Flag />} onClick={actions.onOpenFamilia} />
                        <MenuRow label="智能终端" icon={<Smartphone />} onClick={() => actions.onOpenPhone('COMM')} disabled={!hasPhone} />
                    </Section>

                    <Section id="DATA" label="资料档案">
                        <MenuRow label="公共战利品" icon={<Gem />} onClick={actions.onOpenLoot} />
                        <MenuRow label="契约书" icon={<Scroll />} onClick={actions.onOpenContract} />
                        <MenuRow label="记忆日志" icon={<Brain />} onClick={actions.onOpenMemory} />
                        <MenuRow label="笔记" icon={<StickyNote />} onClick={actions.onOpenNotes} />
                        <MenuRow label="世界百科" icon={<Globe />} onClick={actions.onOpenWorld} />
                        <MenuRow label="AI 配置" icon={<Database />} onClick={actions.onOpenLibrary} />
                    </Section>

                    <Section id="SYSTEM" label="系统">
                        <MenuRow label="存档 & 读取" icon={<HardDrive />} onClick={actions.onOpenSaveManager} />
                        <MenuRow label="系统设置" icon={<Settings />} onClick={actions.onOpenSettings} />
                    </Section>
                    
                </div>
            </div>
        </div>
    );
};
