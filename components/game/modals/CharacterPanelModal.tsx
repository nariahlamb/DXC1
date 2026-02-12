
import React, { useState } from 'react';
import { User, Swords, Sparkles, Shield, Star, Zap, Scroll, Shirt, Hand, Footprints, Trash2 } from 'lucide-react';
import { Skill, MagicSpell, InventoryItem, CharacterStats, Difficulty } from '../../../types';
import { ModalWrapper } from '../../ui/ModalWrapper';
import { LeftPanel } from '../LeftPanel';
import Icons from '../../../utils/iconMapper';
import clsx from 'clsx';
import { UnifiedItemDetailSections } from '../UnifiedItemDetailSections';
import { findBestInventoryMatch } from '../../../utils/equipmentLinking';

type CharacterTab = 'STATUS' | 'EQUIP' | 'SKILLS';

interface CharacterPanelModalProps {
    isOpen: boolean;
    onClose: () => void;
    stats: CharacterStats;
    equipment: any;
    inventory: InventoryItem[];
    skills: Skill[];
    magic: MagicSpell[];
    onUnequipItem: (slotKey: string, itemName?: string, itemId?: string) => void;
    isHellMode?: boolean;
    difficulty?: Difficulty;
    initialTab?: CharacterTab;
}

const TAB_CONFIG: { id: CharacterTab; label: string; icon: React.ReactNode }[] = [
    { id: 'STATUS', label: '属性', icon: <User size={16} /> },
    { id: 'EQUIP',  label: '装备', icon: <Icons.Shield size={16} /> },
    { id: 'SKILLS', label: '技能', icon: <Icons.Skill size={16} /> },
];

export const CharacterPanelModal: React.FC<CharacterPanelModalProps> = ({
    isOpen,
    onClose,
    stats,
    equipment,
    inventory,
    skills,
    magic,
    onUnequipItem,
    isHellMode,
    difficulty,
    initialTab = 'STATUS',
}) => {
    const [activeTab, setActiveTab] = useState<CharacterTab>(initialTab);

    React.useEffect(() => {
        if (isOpen) setActiveTab(initialTab);
    }, [isOpen, initialTab]);

    if (!isOpen) return null;

    return (
        <ModalWrapper
            isOpen={isOpen}
            onClose={onClose}
            title="角色面板"
            icon={<User className="w-5 h-5 text-cyan-400" />}
            theme="default"
            size="l"
            noBodyPadding
            className="!p-0"
        >
            <div className="flex flex-col h-full min-h-0">
                {/* Tab Bar */}
                <div className="flex shrink-0 bg-zinc-900/80 backdrop-blur-md border-b border-white/5">
                    {TAB_CONFIG.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={clsx(
                                'flex-1 flex items-center justify-center gap-2 py-3 text-xs font-bold uppercase tracking-widest transition-all relative',
                                activeTab === tab.id
                                    ? 'text-cyan-300'
                                    : 'text-zinc-600 hover:text-zinc-300'
                            )}
                        >
                            <span className="opacity-80">{tab.icon}</span>
                            <span>{tab.label}</span>
                            {activeTab === tab.id && (
                                <div className="absolute bottom-0 left-[20%] right-[20%] h-[2px] bg-cyan-400 rounded-full shadow-[0_0_8px_rgba(34,211,238,0.4)]" />
                            )}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="flex-1 min-h-0 overflow-hidden">
                    {activeTab === 'STATUS' && (
                        <div className="h-full overflow-y-auto overflow-x-hidden custom-scrollbar animate-in fade-in duration-200">
                            <LeftPanel
                                stats={stats}
                                isHellMode={isHellMode}
                                difficulty={difficulty}
                                className="w-full h-full border-none shadow-none bg-transparent"
                            />
                        </div>
                    )}
                    {activeTab === 'EQUIP' && (
                        <div className="h-full min-h-0 animate-in fade-in duration-200">
                            <EquipmentContent
                                equipment={equipment}
                                inventory={inventory}
                                onUnequipItem={onUnequipItem}
                            />
                        </div>
                    )}
                    {activeTab === 'SKILLS' && (
                        <div className="h-full min-h-0 animate-in fade-in duration-200">
                            <SkillsContent
                                skills={skills}
                                magic={magic}
                            />
                        </div>
                    )}
                </div>
            </div>
        </ModalWrapper>
    );
};

// --- Equipment Content (extracted from EquipmentModal) ---

import { getQualityLabel, getTypeLabel } from '../../../utils/itemUtils';

const EquipmentContent: React.FC<{
    equipment: any;
    inventory: InventoryItem[];
    onUnequipItem: (slotKey: string, itemName?: string, itemId?: string) => void;
}> = ({ equipment, inventory, onUnequipItem }) => {
    const [selectedEquip, setSelectedEquip] = useState<InventoryItem | null>(null);
    const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null);

    const getQualityLabelSafe = (quality?: string) => { try { return getQualityLabel(quality); } catch { return quality || '普通'; } };
    const getTypeLabelSafe = (type?: string) => { try { return getTypeLabel(type); } catch { return type || '其他'; } };

    const qualityColor = (q?: string) => {
        const label = getQualityLabelSafe(q);
        if (label.includes('传说') || label.includes('E')) return 'text-amber-400 border-amber-500/30';
        if (label.includes('史诗') || label.includes('D')) return 'text-purple-400 border-purple-500/30';
        if (label.includes('稀有') || label.includes('C')) return 'text-blue-400 border-blue-500/30';
        if (label.includes('优良') || label.includes('B')) return 'text-green-400 border-green-500/30';
        return 'text-zinc-400 border-zinc-700/30';
    };

    const SLOT_CONFIG = [
        { key: '主手', label: '主手', icon: <Swords size={18} /> },
        { key: '副手', label: '副手', icon: <Shield size={18} /> },
        { key: '头部', label: '头部', icon: <User size={18} /> },
        { key: '身体', label: '身体', icon: <Shirt size={18} /> },
        { key: '手部', label: '手部', icon: <Hand size={18} /> },
        { key: '腿部', label: '腿部', icon: <Shield size={18} /> },
        { key: '足部', label: '足部', icon: <Footprints size={18} /> },
        { key: '饰品1', label: '饰品1', icon: <Star size={18} /> },
        { key: '饰品2', label: '饰品2', icon: <Star size={18} /> },
        { key: '饰品3', label: '饰品3', icon: <Star size={18} /> },
    ];

    const SLOT_ALIASES: Record<string, string[]> = {
        主手: ['武器'],
        身体: ['躯干'],
    };

    const equippedItems = SLOT_CONFIG.map(slot => {
        const keys = [slot.key, ...(SLOT_ALIASES[slot.key] || [])];
        const matchedKey = keys.find((key) => equipment?.[key]);
        const raw = matchedKey ? equipment?.[matchedKey] : null;
        if (!raw) return { ...slot, item: null, matchedKey: slot.key };
        const item = typeof raw === 'string' ? { 名称: raw } : raw;
        return { ...slot, item, matchedKey };
    });

    const getEquipMeta = (item: any): InventoryItem | null => {
        if (!item) return null;
        const itemName = item.名称 || item.name;
        const matched = findBestInventoryMatch(Array.isArray(inventory) ? inventory : [], { id: item.id, name: itemName });
        if (matched) return matched;

        const normalized = {
            ...item,
            id: item.id || itemName || `equip_${Date.now()}`,
            名称: itemName || '未知装备',
            描述: item.描述 || '',
            数量: item.数量 ?? 1,
            类型: item.类型 || '武器',
            品质: item.品质 || item.quality,
        };

        return normalized as InventoryItem;
    };

    const resolvedItems = equippedItems.map((slot) => {
        const equipMeta = slot.item ? getEquipMeta(slot.item) : null;
        return { ...slot, equipMeta };
    });

    const getQuickStats = (item?: InventoryItem | null) => {
        if (!item) return [] as string[];
        const rows = [
            item.攻击力 !== undefined ? `攻 ${item.攻击力}` : null,
            item.防御力 !== undefined ? `防 ${item.防御力}` : null,
            item.恢复量 !== undefined ? `回 ${item.恢复量}` : null,
            item.价值 !== undefined ? `值 ${item.价值}` : null,
            item.重量 !== undefined ? `重 ${item.重量}` : null,
        ].filter((entry): entry is string => Boolean(entry));
        return rows;
    };

    return (
        <div className="p-2 sm:p-6 h-full min-h-0">
            <div className="flex flex-row gap-2 sm:gap-4 h-full min-h-0">
                {/* Left: Equipment List (Compact on Mobile) */}
                <div className="w-[85px] sm:w-[240px] xl:w-[44%] flex-none shrink-0 space-y-1.5 sm:space-y-2 overflow-y-auto custom-scrollbar pr-0 sm:pr-1 pb-2">
                {resolvedItems.map(slot => {
                    const equipMeta = slot.equipMeta;
                    const quickStats = getQuickStats(equipMeta);
                    const selected = selectedEquip?.id === equipMeta?.id && selectedEquip?.名称 === equipMeta?.名称;

                    return (
                    <div
                        key={slot.key}
                        onClick={() => {
                            if (!equipMeta && !selectedEquip) return; // Allow clicking empty slots if functionality added later, for now only equip
                            if (equipMeta) {
                                setSelectedEquip(equipMeta);
                                setSelectedSlotKey(slot.matchedKey || slot.key);
                            } else {
                                // Optional: Handle empty slot selection
                                setSelectedEquip(null);
                                setSelectedSlotKey(null);
                            }
                        }}
                        className={clsx(
                            'group relative p-1.5 sm:p-3 rounded-lg border transition-all cursor-pointer flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-1 sm:gap-3',
                            equipMeta
                                ? clsx(
                                    `bg-zinc-900/40 ${qualityColor(equipMeta.品质).split(' ')[1]} hover:bg-zinc-800/60`,
                                    selected && 'ring-1 ring-cyan-400/50 bg-zinc-800/80 shadow-[0_0_10px_rgba(34,211,238,0.15)]'
                                )
                                : 'bg-zinc-900/20 border-zinc-800/30 opacity-60'
                        )}
                    >
                        <div className={clsx(
                            'w-9 h-9 sm:w-10 sm:h-10 rounded-md sm:rounded-lg flex items-center justify-center shrink-0 transition-colors',
                            equipMeta ? 'bg-zinc-800/60' : 'bg-zinc-900/40'
                        )}>
                            <span className={clsx(equipMeta ? qualityColor(equipMeta.品质).split(' ')[0] : 'text-zinc-700', 'scale-90 sm:scale-100')}>
                                {slot.icon}
                            </span>
                        </div>
                        <div className="flex-1 min-w-0 w-full flex flex-col justify-center">
                            <div className="text-[9px] sm:text-[10px] text-zinc-500 font-mono uppercase tracking-wider mb-0.5 mt-0.5 sm:mt-0">{slot.label}</div>
                            {equipMeta ? (
                                <>
                                    <div className={clsx('text-[10px] sm:text-sm font-bold truncate w-full', qualityColor(equipMeta.品质).split(' ')[0])}>
                                        {equipMeta.名称}
                                    </div>
                                    {quickStats.length > 0 && (
                                        <div className="hidden sm:flex flex-wrap gap-2 mt-1 text-[10px] text-zinc-500">
                                            {quickStats.slice(0, 3).map((entry, index) => (
                                                <span key={`${entry}-${index}`}>{entry}</span>
                                            ))}
                                            {quickStats.length > 3 && <span>...</span>}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="text-[10px] sm:text-xs text-zinc-700 italic">Empty</div>
                            )}
                        </div>
                        
                        {/* Desktop Keep Unequip Button */}
                        {equipMeta && (
                            <button
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onUnequipItem(slot.matchedKey || slot.key, equipMeta.名称, equipMeta.id);
                                }}
                                className="hidden sm:block absolute top-2 right-2 p-1.5 rounded-md bg-red-900/30 text-red-400 hover:bg-red-900/50 text-[10px] font-bold uppercase transition-colors opacity-0 group-hover:opacity-100"
                                title="卸下"
                            >
                                            <Trash2 size={12} />
                            </button>
                        )}
                        
                        {/* Mobile Selection Indicator */}
                        {selected && (
                             <div className="sm:hidden absolute inset-0 border-2 border-cyan-400/30 rounded-lg pointer-events-none animate-pulse"></div>
                        )}
                    </div>
                    );
                })}
                </div>

                {/* Right: Detail Panel */}
                <div className="flex-1 min-w-0 border border-white/10 rounded-xl bg-zinc-950/80 p-3 sm:p-4 space-y-3 overflow-y-auto custom-scrollbar relative">
                    {selectedEquip ? (
                        <>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/5">
                                <div className="min-w-0">
                                    <div className={clsx('text-sm sm:text-base font-bold truncate', qualityColor(selectedEquip.品质).split(' ')[0])}>
                                        {selectedEquip.名称}
                                    </div>
                                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider flex items-center gap-2 mt-0.5">
                                        <span>{getTypeLabelSafe(selectedEquip.类型)}</span>
                                        <span className="w-1 h-1 rounded-full bg-zinc-700"></span>
                                        <span>{getQualityLabelSafe(selectedEquip.品质)}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 self-end sm:self-auto">
                                    <button
                                        onClick={() => setSelectedEquip(null)}
                                        className="sm:hidden text-[10px] px-2 py-1 rounded border border-zinc-700 text-zinc-400 hover:text-zinc-200"
                                    >
                                        关闭
                                    </button>
                                    {selectedSlotKey && (
                                        <button
                                            onClick={() => onUnequipItem(selectedSlotKey, selectedEquip.名称, selectedEquip.id)}
                                            className="text-[10px] px-2 py-1.5 sm:py-1 flex items-center gap-1.5 rounded border border-red-900/70 bg-red-900/20 text-red-300 hover:text-red-100 transition-colors"
                                        >
                                                        <Trash2 size={12} />
                                            <span>卸下</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-4">
                               <UnifiedItemDetailSections item={selectedEquip} />
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-zinc-600/50">
                             <Shield size={40} className="mb-3 opacity-20" />
                             <span className="text-xs font-bold uppercase tracking-widest text-center px-4">
                                 选择装备<br/>查看详情
                             </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- Skills Content (extracted from SkillsModal) ---

const ABILITY_ICONS: Record<string, React.FC<any>> = {
    MAGIC: Icons.Magic,
    SKILL: Icons.Skill,
    '主动': Icons.SkillActive,
    '被动': Icons.SkillPassive,
    '支援': Icons.SkillSupport,
    '治愈': Icons.SkillHeal,
    '攻击': Icons.SkillActive,
    '强化': Icons.SkillBuff
};

const getAbilityIcon = (ability: any, defaultType: string, size = 28) => {
    const type = ability?.类型 || ability?.type || defaultType;
    const IconComp = ABILITY_ICONS[type] || ABILITY_ICONS[defaultType];
    return IconComp ? <IconComp size={size} /> : <Sparkles size={size} />;
};

const normalizeTags = (tags?: string[] | string) => {
    if (!tags) return [];
    return Array.isArray(tags) ? tags : [tags];
};

const formatCost = (cost: any) => {
    if (!cost) return null;
    if (typeof cost === 'string') return cost;
    if (typeof cost === 'object') {
        return Object.entries(cost)
            .filter(([, v]) => v)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');
    }
    return String(cost);
};

type AbilityTab = 'skills' | 'magic';

const SkillsContent: React.FC<{ skills: Skill[]; magic: MagicSpell[] }> = ({ skills, magic }) => {
    const [tab, setTab] = useState<AbilityTab>('skills');
    const [selectedAbility, setSelectedAbility] = useState<{ kind: 'skill' | 'magic'; data: Skill | MagicSpell } | null>(null);
    const safeSkills = Array.isArray(skills) ? skills : [];
    const safeMagic = Array.isArray(magic) ? magic : [];

    const activeKind: 'skill' | 'magic' = tab === 'skills' ? 'skill' : 'magic';
    const activeItems = tab === 'skills' ? safeSkills : safeMagic;

    React.useEffect(() => {
        if (activeItems.length === 0) {
            setSelectedAbility(null);
            return;
        }

        if (!selectedAbility || selectedAbility.kind !== activeKind) {
            setSelectedAbility({ kind: activeKind, data: activeItems[0] as Skill | MagicSpell });
            return;
        }

        const exists = activeItems.some((item) => item.名称 === selectedAbility.data.名称);
        if (!exists) {
            setSelectedAbility({ kind: activeKind, data: activeItems[0] as Skill | MagicSpell });
        }
    }, [activeItems, activeKind, selectedAbility]);

    return (
        <div className="p-4 sm:p-6 h-full min-h-0">
            {/* Sub-tabs */}
            <div className="flex gap-1 mb-4 bg-zinc-900/50 p-1 rounded-lg">
                <button
                    onClick={() => setTab('skills')}
                    className={clsx(
                        'flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-all flex items-center justify-center gap-1.5',
                        tab === 'skills' ? 'bg-cyan-900/30 text-cyan-300 shadow-inner' : 'text-zinc-600 hover:text-zinc-300'
                    )}
                >
                    <Zap size={14} /> 技能 <span className="text-zinc-600 font-mono">({safeSkills.length})</span>
                </button>
                <button
                    onClick={() => setTab('magic')}
                    className={clsx(
                        'flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-all flex items-center justify-center gap-1.5',
                        tab === 'magic' ? 'bg-purple-900/30 text-purple-300 shadow-inner' : 'text-zinc-600 hover:text-zinc-300'
                    )}
                >
                    <Scroll size={14} /> 魔法 <span className="text-zinc-600 font-mono">({safeMagic.length})</span>
                </button>
            </div>

            <div className="flex flex-col xl:flex-row gap-4 h-full min-h-0">
                <div className="xl:w-[44%] space-y-2 overflow-y-auto custom-scrollbar pr-1">
                    {activeItems.length > 0 ? activeItems.map((ability, index) => {
                        const isSkill = activeKind === 'skill';
                        const tags = normalizeTags((ability as any).标签 as any);
                        const selected = selectedAbility?.kind === activeKind && selectedAbility?.data?.名称 === ability.名称;

                        return (
                            <button
                                type="button"
                                key={`${activeKind}-${index}`}
                                onClick={() => setSelectedAbility({ kind: activeKind, data: ability as Skill | MagicSpell })}
                                className={clsx(
                                    'w-full text-left group p-3 rounded-lg border transition-all',
                                    isSkill
                                        ? 'bg-zinc-900/30 border-zinc-800/30 hover:border-cyan-500/20'
                                        : 'bg-zinc-900/30 border-zinc-800/30 hover:border-purple-500/20',
                                    selected && (isSkill ? 'ring-1 ring-cyan-400/50' : 'ring-1 ring-purple-400/50')
                                )}
                            >
                                <div className="flex items-start gap-3">
                                    <div className={clsx(
                                        'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                                        isSkill ? 'bg-cyan-900/20 text-cyan-400' : 'bg-purple-900/20 text-purple-400'
                                    )}>
                                        {getAbilityIcon(ability, isSkill ? 'SKILL' : 'MAGIC', 20)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="font-bold text-sm text-zinc-100 truncate">{ability.名称}</span>
                                            {isSkill && (ability as Skill).等级 && (
                                                <span className="text-[9px] px-1.5 py-0.5 bg-cyan-900/30 text-cyan-400 rounded font-mono">
                                                    Lv.{(ability as Skill).等级}
                                                </span>
                                            )}
                                            {!isSkill && (ability as MagicSpell).类别 && (
                                                <span className="text-[9px] px-1.5 py-0.5 bg-purple-900/30 text-purple-400 rounded font-mono">
                                                    {(ability as MagicSpell).类别}
                                                </span>
                                            )}
                                        </div>
                                        {ability.描述 && <p className="text-[11px] text-zinc-500 leading-relaxed line-clamp-2">{ability.描述}</p>}
                                        <div className="flex flex-wrap gap-1 mt-1.5">
                                            {tags.map((tag, i) => (
                                                <span key={i} className="text-[9px] px-1.5 py-0.5 bg-zinc-800/60 text-zinc-500 rounded">{tag}</span>
                                            ))}
                                            {ability.消耗 && (
                                                <span className={clsx(
                                                    'text-[9px] px-1.5 py-0.5 rounded',
                                                    isSkill ? 'bg-amber-900/20 text-amber-400' : 'bg-violet-900/20 text-violet-400'
                                                )}>
                                                    {formatCost(ability.消耗)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </button>
                        );
                    }) : (
                        <EmptySlate text={activeKind === 'skill' ? '暂无习得技能' : '暂无习得魔法'} icon={activeKind === 'skill' ? <Zap size={32} /> : <Sparkles size={32} />} />
                    )}
                </div>

                <div className="flex-1 min-h-0 border border-white/10 rounded-xl bg-zinc-950/80 p-4 space-y-3 overflow-y-auto custom-scrollbar">
                    {selectedAbility ? (
                        <>
                            <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <div className={clsx('text-base font-bold truncate', selectedAbility.kind === 'skill' ? 'text-cyan-300' : 'text-purple-300')}>
                                        {selectedAbility.data.名称}
                                    </div>
                                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider">
                                        {selectedAbility.kind === 'skill' ? '技能' : '魔法'}
                                        {selectedAbility.kind === 'skill' && (selectedAbility.data as Skill).类别 ? ` · ${(selectedAbility.data as Skill).类别}` : ''}
                                        {selectedAbility.kind === 'magic' && (selectedAbility.data as MagicSpell).类别 ? ` · ${(selectedAbility.data as MagicSpell).类别}` : ''}
                                    </div>
                                </div>
                                <button
                                    onClick={() => setSelectedAbility(null)}
                                    className="text-[10px] px-2 py-1 rounded border border-zinc-700 text-zinc-400 hover:text-zinc-200"
                                >
                                    收起
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                {(selectedAbility.data as Skill).等级 && <div className="bg-black/40 border border-white/5 p-2 rounded flex justify-between"><span className="text-[10px] text-zinc-500">等级</span><span className="text-cyan-300 font-mono">{(selectedAbility.data as Skill).等级}</span></div>}
                                {(selectedAbility.data as MagicSpell).属性 && <div className="bg-black/40 border border-white/5 p-2 rounded flex justify-between"><span className="text-[10px] text-zinc-500">属性</span><span className="text-purple-300 font-mono">{(selectedAbility.data as MagicSpell).属性}</span></div>}
                                {selectedAbility.data.范围 && <div className="bg-black/40 border border-white/5 p-2 rounded flex justify-between"><span className="text-[10px] text-zinc-500">范围</span><span className="text-zinc-300 font-mono">{selectedAbility.data.范围}</span></div>}
                                {selectedAbility.data.冷却 && <div className="bg-black/40 border border-white/5 p-2 rounded flex justify-between"><span className="text-[10px] text-zinc-500">冷却</span><span className="text-zinc-300 font-mono">{selectedAbility.data.冷却}</span></div>}
                            </div>

                            {selectedAbility.data.消耗 && (
                                <div className="text-xs text-amber-300/90 border-l-2 border-amber-500/60 pl-3 bg-amber-900/10 py-1">
                                    消耗：{formatCost(selectedAbility.data.消耗)}
                                </div>
                            )}
                            {selectedAbility.data.描述 && (
                                <div className="text-xs text-zinc-300 leading-relaxed border-l-2 border-cyan-500/60 pl-3 bg-cyan-900/10 py-1">
                                    {selectedAbility.data.描述}
                                </div>
                            )}
                            {selectedAbility.data.效果 && (
                                <div className="text-xs text-emerald-300/90 leading-relaxed border-l-2 border-emerald-500/60 pl-3 bg-emerald-900/10 py-1">
                                    {selectedAbility.data.效果}
                                </div>
                            )}
                            {(selectedAbility.data as MagicSpell).咏唱 && (
                                <div className="text-xs text-purple-300/90 leading-relaxed border-l-2 border-purple-500/60 pl-3 bg-purple-900/10 py-1">
                                    咏唱：{(selectedAbility.data as MagicSpell).咏唱}
                                </div>
                            )}
                        </>
                    ) : (
                        <EmptySlate text="选择左侧技能查看详情" icon={<Zap size={30} />} />
                    )}
                </div>
            </div>
        </div>
    );
};

const EmptySlate = ({ text, icon }: { text: string; icon: React.ReactNode }) => (
    <div className="flex flex-col items-center justify-center py-16 text-zinc-700">
        <span className="opacity-40 mb-3">{icon}</span>
        <span className="text-xs font-bold uppercase tracking-widest">{text}</span>
    </div>
);
