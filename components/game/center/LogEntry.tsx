
import React from 'react';
import { LogEntry, CharacterStats, Confidant } from '../../../types';
import { Edit2, Terminal, Trash2, Sparkles } from 'lucide-react';
import { getAvatarColor } from '../../../utils/uiUtils';

interface LogEntryProps {
  log: LogEntry;
  isLatest: boolean;
  playerStats: CharacterStats;
  confidants: Confidant[];
  onEditClick: (log: LogEntry) => void;
  onDelete?: (logId: string) => void;
  onEditUserLog?: (logId: string) => void;
  aiActionAnchor?: boolean;
  fontSize?: 'small' | 'medium' | 'large';
  showAiToolbar?: boolean; 
  isHellMode?: boolean;
}

export const LogEntryItem: React.FC<LogEntryProps> = ({ 
    log, 
    isLatest, 
    playerStats, 
    confidants, 
    onEditClick, 
    onDelete,
    onEditUserLog,
    aiActionAnchor = false,
    fontSize = 'medium',
    showAiToolbar = false,
    isHellMode = false
}) => {
    
    const senderName = log.sender || "System";
    const isNarrator = ['旁白', 'narrator', 'narrative', 'scene', '环境'].includes(senderName.toLowerCase());
    const isSystem = ['system', '系统', 'hint', 'guide'].includes(senderName.toLowerCase());
    const isPlayer = senderName === 'player';
    
    const content = log.text || "";
    const isPrimaryAiLog = !!log.rawResponse;
    const isAiLog = !isPlayer && isPrimaryAiLog;
    const showAiActions = isAiLog && aiActionAnchor;
    const canEditAI = showAiActions && !!onEditClick;
    const canDeleteAI = showAiActions && !!onDelete;
    const canEditUser = isPlayer && !!onEditUserLog;
    const canDeleteUser = isPlayer && !!onDelete;
    const hasInlineActions = canEditUser || canDeleteUser;
    const hasActions = showAiActions || hasInlineActions;

    const getTextSize = () => {
        switch(fontSize) {
            case 'small': return 'text-xs leading-relaxed';
            case 'large': return 'text-base md:text-xl leading-relaxed';
            case 'medium': default: return 'text-sm md:text-base leading-relaxed';
        }
    };
    const textSizeClass = getTextSize();

    const renderDecoratedText = (text: string, className: string) => {
        const lines = text.split('\n');
        return (
            <div className={`${className} whitespace-pre-wrap space-y-1`} style={{ textShadow: '0 0 5px rgba(100, 200, 255, 0.2)' }}>
                {lines.map((line, idx) => {
                    const trimmed = line.trim();
                    if (!trimmed) {
                        // For Narrator, further reduce spacing (h-0.5 is 0.125rem/2px)
                        return <div key={idx} className={isNarrator ? "h-0.5" : "h-3"} />;
                    }
                    const isJudge = trimmed.startsWith('【判定】');
                    if (isJudge) {
                        return (
                            <div
                                key={idx}
                                className="px-2 py-1 border border-blue-600/50 bg-blue-950/40 text-blue-200 font-mono tracking-widest text-[11px] uppercase"
                            >
                                {line}
                            </div>
                        );
                    }
                    return (
                        <div key={idx}>
                            {line}
                        </div>
                    );
                })}
            </div>
        );
    };


    const RepairHint = ({ align }: { align: 'left' | 'right' | 'center' }) => {
        if (!log.repairNote) return null;
        const alignClass = align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start';
        return (
            <div className={`mt-2 flex ${alignClass}`}>
                <div className="max-w-[90%] px-2 py-1 text-[10px] text-amber-200 border border-amber-700/60 bg-amber-900/30 uppercase tracking-wider">
                    本条消息已自动修复：{log.repairNote}
                </div>
            </div>
        );
    };

    const AiActionHeader = ({ align }: { align: 'left' | 'right' | 'center' }) => {
        if (!showAiActions) return null;
        const alignClass = align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start';
        return (
            <div className={`mb-2 flex gap-2 ${alignClass}`}>
                {canEditAI && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onEditClick(log);
                        }}
                        className="flex items-center justify-center w-7 h-7 border border-iron-800 text-dungeon-200 bg-iron-900/70 hover:text-hestia-blue-100 hover:border-green-500"
                        title="查看原文"
                        aria-label="查看原文"
                    >
                        <Terminal size={12} />
                    </button>
                )}
                {canDeleteAI && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete?.(log.id);
                        }}
                        className="flex items-center justify-center w-7 h-7 border border-iron-800 text-dungeon-200 bg-iron-900/70 hover:text-hestia-blue-100 hover:border-red-500"
                        title="删除消息"
                        aria-label="删除消息"
                    >
                        <Trash2 size={12} />
                    </button>
                )}
            </div>
        );
    };

    const MobileActions = ({ align }: { align: 'left' | 'right' | 'center' }) => {
        if (!hasInlineActions) return null;
        const alignClass = align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start';
        return (
            <div className={`md:hidden mt-2 flex gap-2 ${alignClass}`}>
                {canEditUser && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onEditUserLog?.(log.id);
                        }}
                        className="flex items-center gap-1 px-2 py-1 text-[10px] uppercase tracking-wider border border-iron-800 text-dungeon-200 bg-iron-900/70 hover:text-hestia-blue-100 hover:border-hestia-blue-500"
                    >
                        <Edit2 size={12} /> 编辑
                    </button>
                )}
                {canDeleteUser && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete?.(log.id);
                        }}
                        className="flex items-center gap-1 px-2 py-1 text-[10px] uppercase tracking-wider border border-iron-800 text-dungeon-200 bg-iron-900/70 hover:text-hestia-blue-100 hover:border-red-500"
                    >
                        <Trash2 size={12} /> 删除
                    </button>
                )}
            </div>
        );
    };

    // Unified Action Menu - Desktop Only
    const ActionMenu = () => {
        if (!hasInlineActions) return null;

        return (
            <div className="hidden md:block absolute z-30" style={{ top: '-1.5rem', right: isPlayer ? 'auto' : '0', left: isPlayer ? '-0.5rem' : 'auto' }}>
                <div className="relative">
                    <div className={`
                        flex flex-row gap-1 
                        bg-iron-900/90 backdrop-blur-md border border-iron-800 p-1.5 rounded-lg shadow-xl
                        transition-all duration-200 origin-center
                        opacity-0 scale-95 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto
                    `}>
                        {/* Edit Action */}
                        {canEditUser && (
                            <button 
                                onClick={(e) => { 
                                    e.stopPropagation(); 
                                    onEditUserLog!(log.id); 
                                }}
                                className="flex items-center gap-2 px-2 py-1.5 text-xs text-dungeon-200 hover:text-hestia-blue-100 hover:bg-hestia-blue-700/40 rounded transition-colors whitespace-nowrap"
                                title="编辑内容"
                            >
                                <Edit2 size={12} />
                            </button>
                        )}

                        {/* Delete Action */}
                        {canDeleteUser && (
                            <button 
                                onClick={(e) => { 
                                    e.stopPropagation(); 
                                    onDelete?.(log.id); 
                                }}
                                className="flex items-center gap-2 px-2 py-1.5 text-xs text-dungeon-200 hover:text-hestia-blue-100 hover:bg-red-600 rounded transition-colors whitespace-nowrap"
                                title="删除消息"
                            >
                                <Trash2 size={12} />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    // --- 1. SYSTEM MESSAGE (系统通知) ---
    if (isSystem) {
        return (
            <div className="group relative flex w-full justify-center my-6 animate-in fade-in duration-300">
                <ActionMenu />
                <div className="flex flex-col items-center max-w-[85%]">
                    <AiActionHeader align="center" />

                    <div className="bubble-system flex items-center gap-3 shadow-lg">
                        {content.includes('好感度') || content.includes('up') ? (
                            <Sparkles size={14} className="text-guild-gold shrink-0 animate-pulse" />
                        ) : (
                            <Terminal size={14} className="text-green-500 shrink-0" />
                        )}
                        <span className={`font-mono text-xs md:text-sm tracking-wide ${content.includes('好感度') ? 'text-guild-gold-100' : 'text-slate-300'}`}>
                            {content}
                        </span>
                    </div>

                    <MobileActions align="center" />
                    <RepairHint align="center" />
                </div>
            </div>
        );
    }

    // --- 2. NARRATOR (旁白/环境描写) ---
    if (isNarrator) {
        return (
            <div className="group relative w-full my-8 animate-in fade-in duration-1000">
                {/* Action Menu - Hover to reveal on Desktop */}
                <div className="absolute top-0 right-4 z-30 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ActionMenu />
                </div>

                <div className="flex flex-col items-center">
                    <AiActionHeader align="center" />

                    {/* Cinematic Narrative Container - No Box, Just Text */}
                    <div className="relative w-full max-w-4xl px-4 md:px-12 py-2">
                         {/* Subtle left accent for focus */}
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-transparent via-hestia-blue-900/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                        <div className="narrative-container">
                            {renderDecoratedText(content, `prose-cinematic text-slate-200 text-justify text-base md:text-lg drop-shadow-md`)}
                        </div>
                    </div>

                    <MobileActions align="center" />
                    <RepairHint align="center" />
                </div>
            </div>
        );
    }

    // --- 3. PLAYER MESSAGE (玩家) ---
    if (isPlayer) {
        return (
            <div className="group relative flex w-full justify-end my-6 pl-10 animate-in slide-in-from-right-4 fade-in duration-300">
                <ActionMenu />

                <div className="flex items-end gap-4 max-w-full">
                    <div className="flex flex-col items-end">
                        <div className="bubble-dialogue bg-gradient-to-l from-hestia-blue-900/40 to-transparent border-r-2 border-l-0 border-hestia-blue-500 rounded-l-lg rounded-r-none text-right">
                            <div className="text-[10px] text-hestia-blue-300 font-bold uppercase tracking-widest mb-1 opacity-70">YOU</div>
                            {renderDecoratedText(content, `font-ui tracking-wide text-slate-100 ${textSizeClass}`)}
                        </div>
                        <MobileActions align="right" />
                        <RepairHint align="right" />
                    </div>

                    <div className="w-10 h-10 md:w-12 md:h-12 shrink-0 rounded-full border border-hestia-blue-500/30 overflow-hidden shadow-[0_0_15px_rgba(59,130,246,0.2)]">
                        <img src={playerStats.头像 || "https://picsum.photos/200"} alt="You" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                    </div>
                </div>
            </div>
        );
    }

    // --- 4. NPC DIALOGUE (角色对话) ---
    const npc = confidants.find(c => c.姓名 === senderName);
    const avatarUrl = npc?.头像;
    const initial = senderName[0] || "?";
    const bgColor = getAvatarColor(senderName);

    return (
        <div className="group relative flex w-full justify-start my-6 pr-10 animate-in slide-in-from-left-4 fade-in duration-300">
            <div className="absolute right-0 top-0">
                 <ActionMenu />
            </div>

            <div className="flex items-start gap-5 max-w-full">
                {/* Cinematic Avatar - Larger, Floating */}
                <div className="flex flex-col items-center gap-1 mt-1">
                    <div className={`w-14 h-14 md:w-16 md:h-16 shrink-0 rounded-lg overflow-hidden shadow-2xl relative z-10 transform transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-1 border border-white/10
                        ${!avatarUrl ? bgColor : ''}
                    `}>
                        {avatarUrl ? (
                            <img src={avatarUrl} alt={senderName} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-hestia-blue-100 font-display font-bold text-xl bg-slate-800">
                                {initial}
                            </div>
                        )}
                         {/* Gloss Overlay */}
                         <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />
                    </div>
                </div>

                <div className="flex flex-col items-start relative max-w-[85%]">
                    <AiActionHeader align="left" />

                    <div className="bubble-dialogue shadow-[0_4px_20px_-4px_rgba(0,0,0,0.5)] backdrop-blur-sm">
                         {/* Name Tag - Integrated */}
                        <div className="text-[10px] text-hestia-blue-300 font-bold uppercase tracking-widest mb-1 flex items-center gap-2">
                             {senderName}
                             <div className="h-px w-8 bg-hestia-blue-500/30"></div>
                        </div>

                        {renderDecoratedText(content, `font-ui text-slate-100 ${textSizeClass}`)}
                    </div>

                    <MobileActions align="left" />
                    <RepairHint align="left" />
                </div>
            </div>
        </div>
    );
};
