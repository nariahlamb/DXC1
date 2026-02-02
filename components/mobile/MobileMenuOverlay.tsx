
import React, { useState } from 'react';
import { X, ClipboardList, Zap, Settings, Globe, Shield, BookOpen, Scroll, Flag, Gem, Brain, Radar, Swords, Archive, HardDrive, StickyNote, Database, Smartphone } from 'lucide-react';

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

export const MobileMenuOverlay: React.FC<MobileMenuOverlayProps> = ({ isOpen, onClose, actions, hasPhone = true, initialGroup = 'ADVENTURE' }) => {
    if (!isOpen) return null;

    const [activeGroup, setActiveGroup] = useState<'ADVENTURE' | 'SOCIAL' | 'SYSTEM'>(initialGroup);

    const menuItems = [
        // Removed Inventory (Briefcase) and Map (Navigation) as they are in bottom bar
        { label: "装备", icon: <Shield />, action: actions.onOpenEquipment, color: "bg-orange-900/80 border-orange-700", group: 'ADVENTURE' },
        { label: "技能/魔法", icon: <Zap />, action: actions.onOpenSkills, color: "bg-yellow-800/80 border-yellow-600", group: 'ADVENTURE' },
        { label: "战利品仓库", icon: <Archive />, action: actions.onOpenLootVault, color: "bg-amber-800/80 border-amber-600", group: 'ADVENTURE' },
        { label: "公共战利品", icon: <Gem />, action: actions.onOpenLoot, color: "bg-amber-900/80 border-amber-700", group: 'ADVENTURE' },
        
        { label: "队伍", icon: <Swords />, action: actions.onOpenParty, color: "bg-indigo-900/80 border-indigo-700", group: 'SOCIAL' },
        { label: "智能终端", icon: <Smartphone />, action: () => actions.onOpenPhone('COMM'), color: "bg-pink-900/80 border-pink-700", disabled: !hasPhone, group: 'SOCIAL', dataTab: 'COMM' },
        { label: "眷族", icon: <Flag />, action: actions.onOpenFamilia, color: "bg-blue-800/80 border-blue-600", group: 'SOCIAL' },

        { label: "存档", icon: <HardDrive />, action: actions.onOpenSaveManager, color: "bg-slate-900/80 border-slate-700", group: 'SYSTEM' },
        { label: "契约", icon: <Scroll />, action: actions.onOpenContract, color: "bg-red-900/80 border-red-700", group: 'SYSTEM' },
        // Removed Map

        { label: "周围", icon: <Radar />, action: actions.onOpenPresent, color: "bg-iron-900/80 border-iron-800", group: 'SOCIAL' },
        { label: "世界", icon: <Globe />, action: actions.onOpenWorld, color: "bg-cyan-900/80 border-cyan-700", group: 'SYSTEM' },
        { label: "记忆", icon: <Brain />, action: actions.onOpenMemory, color: "bg-emerald-900/80 border-emerald-700", group: 'SYSTEM' },
        { label: "笔记", icon: <StickyNote />, action: actions.onOpenNotes, color: "bg-cyan-900/80 border-cyan-700", group: 'SYSTEM' },
        { label: "资料库", icon: <Database />, action: actions.onOpenLibrary, color: "bg-emerald-900/80 border-emerald-700", group: 'SYSTEM' },
        { label: "系统", icon: <Settings />, action: actions.onOpenSettings, color: "bg-iron-900/90 border border-bronze-500/60", group: 'SYSTEM' },
    ];

    const filteredItems = menuItems.filter(item => item.group === activeGroup);

    return (
        <div className="absolute inset-0 z-50 flex flex-col justify-end animate-in fade-in duration-200">
            {/* Backdrop with heavy blur */}
            <div className="absolute inset-0 bg-iron-900/70 backdrop-blur-md transition-opacity" onClick={onClose} />
            
            {/* Menu Sheet */}
            <div className="relative bg-iron-900 rounded-t-[2rem] border-t border-bronze-800/40 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in slide-in-from-bottom-24 duration-300 ease-out">
                
                {/* Header */}
                <div className="flex justify-between items-center p-5 bg-iron-900/80 backdrop-blur shadow-[0_2px_8px_rgba(0,0,0,0.3)]">
                    <div className="flex items-center gap-3">
                        <div className="w-1.5 h-6 bg-gradient-to-b from-guild-gold to-bronze-600 skew-x-[-12deg] glow-gold-subtle" />
                        <span className="text-lg font-display uppercase tracking-widest text-guild-gold text-glow-gold">终端界面</span>
                    </div>
                    <button onClick={onClose} className="p-2 panel-metal rounded-full text-dungeon-300 hover:text-guild-gold transition-all btn-press glow-gold-subtle">
                        <X size={18} />
                    </button>
                </div>

                {/* Category Tabs */}
                <div className="flex gap-2 px-5 py-3 bg-iron-900/70">
                    {[
                        { key: 'ADVENTURE', label: '冒险' },
                        { key: 'SOCIAL', label: '社交' },
                        { key: 'SYSTEM', label: '资料' }
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveGroup(tab.key as 'ADVENTURE' | 'SOCIAL' | 'SYSTEM')}
                            className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-widest transition-all transform -skew-x-6 btn-press ${
                                activeGroup === tab.key
                                    ? 'panel-metal border-2 border-guild-gold/60 text-guild-gold glow-gold-subtle'
                                    : 'bg-iron-900/60 text-dungeon-400 hover:text-hestia-blue-100 hover:border-bronze-400/40'
                            }`}
                        >
                            <span className="transform skew-x-6 inline-block">{tab.label}</span>
                        </button>
                    ))}
                </div>

                {/* Pinned Tasks / Story */}
                <div className="px-5 py-4 bg-iron-900/75">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-guild-gold/40 to-transparent" />
                        <span className="text-[10px] uppercase tracking-widest text-guild-gold">任务 / 剧情</span>
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-guild-gold/40 to-transparent" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            onClick={() => { actions.onOpenTasks(); onClose(); }}
                            className="h-12 panel-metal border-2 border-amber-600/40 hover:border-amber-600/80 flex items-center justify-center gap-2 text-amber-100 text-[10px] uppercase tracking-widest btn-press transition-all hover:glow-gold-subtle"
                        >
                            <ClipboardList size={16} />
                            任务
                        </button>
                        <button
                            onClick={() => { actions.onOpenStory(); onClose(); }}
                            className="h-12 panel-metal border-2 border-emerald-600/40 hover:border-emerald-600/80 flex items-center justify-center gap-2 text-emerald-100 text-[10px] uppercase tracking-widest btn-press transition-all hover:glow-gold-subtle"
                        >
                            <BookOpen size={16} />
                            剧情
                        </button>
                    </div>
                </div>

                {/* Grid Content */}
                <div className="flex-1 overflow-y-auto p-6 pb-24 bg-iron-900 bg-noise">
                    <div className="grid grid-cols-3 gap-4 md:gap-6">
                        {filteredItems.map((item, idx) => (
                            <button
                                key={idx}
                                data-initial-tab={item.dataTab}
                                onClick={() => {
                                    if (item.disabled) return;
                                    item.action();
                                    onClose();
                                }}
                                className={`aspect-square panel-metal border-2 border-bronze-400/40 hover:border-guild-gold/60 flex flex-col items-center justify-center gap-2 rounded-2xl shadow-lg btn-press transition-all group hover:glow-gold-subtle ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                            >
                                <div className="text-guild-gold opacity-80 group-hover:scale-110 group-hover:rotate-12 transition-all group-hover:opacity-100">{item.icon}</div>
                                <span className="text-[10px] font-bold uppercase text-hestia-blue-100 tracking-wide">{item.label}</span>
                            </button>
                        ))}
                    </div>
                </div>
                
                {/* Drag Handle Decor */}
                <div className="absolute top-2 left-1/2 -translate-x-1/2 w-12 h-1 bg-bronze-800 rounded-full opacity-30" />
            </div>
        </div>
    );
};
