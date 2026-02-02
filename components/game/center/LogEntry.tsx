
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
            <div className="group relative flex w-full justify-center my-4 animate-in fade-in duration-300">
                <ActionMenu />
                <div className="flex flex-col items-center">
                    <AiActionHeader align="center" />
                    <AiActionHeader align="center" />
                    <div className="relative max-w-[90%] bg-zinc-900/90 border border-zinc-800 px-6 py-2 shadow-sm">
                        <div className="absolute inset-0 bg-stripes opacity-5 pointer-events-none" />
                        <div className="flex items-center gap-3 text-center">
                            {content.includes('好感度') || content.includes('up') ? (
                                <Sparkles size={14} className="text-yellow-500 shrink-0" />
                            ) : (
                                <Terminal size={14} className="text-green-500 shrink-0" />
                            )}
                            <span className={`font-mono text-xs md:text-sm text-zinc-300 ${content.includes('好感度') ? 'text-yellow-100' : ''}`}>
                                {content}
                            </span>
                        </div>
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
            <div className="group relative w-full my-4 animate-in fade-in duration-1000">
                {/* Action Menu - Hover to reveal on Desktop */}
                <div className="absolute top-0 right-4 z-30 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ActionMenu />
                </div>

                <div className="flex flex-col items-center">
                    <AiActionHeader align="center" />
                    
                    <div className="relative w-full md:w-[96%] px-6 py-4 rounded-sm overflow-hidden">
                         {/* Clean Background for Narrator */}
                        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-blue-900/5 to-transparent pointer-events-none" />
                        
                        <div className="relative z-10 text-center">
                            {renderDecoratedText(content, `font-serif text-slate-300 text-justify tracking-wide text-sm md:text-base leading-loose drop-shadow-sm`)}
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
            <div className="group relative flex w-full justify-end my-4 pl-10 animate-in slide-in-from-right-4 fade-in duration-300">
                <ActionMenu />

                <div className="flex items-end gap-4 max-w-full">
                    <div className="flex flex-col items-end">
                    <div className="bg-slate-800 text-slate-100 px-5 py-3 rounded-2xl rounded-tr-none shadow-lg min-w-[60px] group-hover:bg-slate-700 transition-colors relative overflow-hidden tech-clip-r">
                        <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                        {renderDecoratedText(content, `font-ui tracking-wide ${textSizeClass} relative z-10`)}
                    </div>
                    <MobileActions align="right" />
                    <RepairHint align="right" />
                </div>
                    
                    <div className="w-12 h-12 md:w-14 md:h-14 shrink-0 rounded-full border-2 border-bronze-400/30 overflow-hidden bg-iron-900 shadow-xl relative group-hover:scale-105 transition-transform duration-300">
                         <div className="absolute inset-0 border border-white/10 rounded-full z-10" />
                        <img src={playerStats.头像 || "https://picsum.photos/200"} alt="You" className="w-full h-full object-cover" />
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
            
            <div className="flex items-start gap-4 max-w-full">
                {/* NPC Avatar with "Broken Frame" look */}
                <div className="flex flex-col items-center gap-1 mt-1">
                    <div className={`w-12 h-12 md:w-14 md:h-14 shrink-0 border border-bronze-500/40 overflow-hidden shadow-[0_5px_15px_rgba(0,0,0,0.5)] bg-iron-900 relative z-10 rounded-sm transform -rotate-2 group-hover:rotate-0 transition-transform duration-300 ease-out
                        ${!avatarUrl ? bgColor : ''}
                    `}>
                        {avatarUrl ? (
                            <img src={avatarUrl} alt={senderName} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-hestia-blue-100 font-display font-bold text-xl">
                                {initial}
                            </div>
                        )}
                         {/* Gloss Overlay */}
                         <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/20 pointer-events-none" />
                    </div>
                </div>

                <div className="flex flex-col items-start relative max-w-[85%]">
                    <AiActionHeader align="left" />
                    
                    {/* Name Tag */}
                    <div className="bg-slate-900 border-l-2 border-cyan-500 text-slate-400 px-3 py-0.5 text-[10px] md:text-xs font-bold uppercase tracking-widest mb-1 shadow-sm font-mono self-start">
                        {senderName}
                    </div>

                    {/* Dialog Box */}
                    <div className="astral-glass text-slate-200 px-5 py-4 shadow-lg relative min-w-[120px] tech-clip-l backdrop-blur-sm">
                         <div className="absolute top-0 left-0 w-0.5 h-full bg-cyan-500/30" />
                        {renderDecoratedText(content, `font-ui ${textSizeClass}`)}
                    </div>
                    
                    <MobileActions align="left" />
                    <RepairHint align="left" />
                </div>
            </div>
        </div>
    );
};
