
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
        <div className="fixed inset-0 z-[100] flex flex-col justify-end animate-in fade-in duration-200">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={onClose} />

            {/* Menu Sheet */}
            <div className="relative bg-[#0e1217] rounded-t-3xl border-t border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in slide-in-from-bottom-24 duration-300 ease-out">

                {/* Header */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-[#0e1217]">
                    <div className="flex items-center gap-3">
                        <div className="w-1 h-5 bg-guild-gold rounded-full" />
                        <span className="text-base font-display font-bold tracking-widest text-slate-200">终端系统</span>
                    </div>
                    <button onClick={onClose} className="p-2 -mr-2 text-slate-500 hover:text-slate-200 transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Category Tabs */}
                <div className="flex p-2 gap-2 bg-[#0a0c10]">
                    {[
                        { key: 'ADVENTURE', label: '冒险' },
                        { key: 'SOCIAL', label: '社交' },
                        { key: 'SYSTEM', label: '系统' }
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveGroup(tab.key as 'ADVENTURE' | 'SOCIAL' | 'SYSTEM')}
                            className={`flex-1 py-2.5 rounded-lg text-xs font-bold tracking-wider transition-all ${
                                activeGroup === tab.key
                                    ? 'bg-slate-800 text-guild-gold shadow-sm'
                                    : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Quick Actions (Pinned) */}
                <div className="px-4 pt-4 pb-2">
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            onClick={() => { actions.onOpenTasks(); onClose(); }}
                            className="flex items-center justify-center gap-2 h-10 rounded bg-amber-900/20 border border-amber-900/50 text-amber-200 text-xs font-bold tracking-wide active:scale-95 transition-transform"
                        >
                            <ClipboardList size={14} />
                            <span>当前任务</span>
                        </button>
                        <button
                            onClick={() => { actions.onOpenStory(); onClose(); }}
                            className="flex items-center justify-center gap-2 h-10 rounded bg-emerald-900/20 border border-emerald-900/50 text-emerald-200 text-xs font-bold tracking-wide active:scale-95 transition-transform"
                        >
                            <BookOpen size={14} />
                            <span>剧情回顾</span>
                        </button>
                    </div>
                </div>

                {/* Main Grid Content */}
                <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                    <div className="grid grid-cols-2 gap-3">
                        {filteredItems.map((item, idx) => (
                            <button
                                key={idx}
                                data-initial-tab={item.dataTab}
                                onClick={() => {
                                    if (item.disabled) return;
                                    item.action();
                                    onClose();
                                }}
                                className={`flex items-center gap-3 p-3 rounded-lg border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] active:bg-white/[0.08] transition-all group text-left ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                            >
                                <div className={`p-2 rounded-md bg-[#0a0c10] text-guild-gold ring-1 ring-white/5 group-hover:text-hestia-blue-300 transition-colors`}>
                                    {React.cloneElement(item.icon as React.ReactElement, { size: 16 })}
                                </div>
                                <span className="text-xs font-bold text-slate-300 group-hover:text-white tracking-wide">{item.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Drag Handle */}
                <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 bg-white/10 rounded-full" />
            </div>
        </div>
    );
};
