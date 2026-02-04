
import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { LogEntry, CombatState, CharacterStats, Skill, MagicSpell, InventoryItem, Confidant, ActionOption } from '../../types';
import { MessageSquare, Sword, Eye, Loader2, ChevronRight, MousePointer2, Terminal, Layers, ChevronUp, Info, Search, Grid } from 'lucide-react';
import { CombatPanel } from './CombatPanel';
import { LogEntryItem } from './center/LogEntry';
import { GameInput } from './center/GameInput';
import { EditLogModal } from './center/EditLogModal';

interface CenterPanelProps {
  logs: LogEntry[];
  combatState: CombatState;
  playerStats: CharacterStats;
  skills: Skill[];
  magic: MagicSpell[];
  inventory?: InventoryItem[];
  confidants: Confidant[];
  onSendMessage: (msg: string) => void;
  onReroll?: () => void;
  lastRawResponse?: string;
  lastThinking?: string;
  onPlayerAction: (action: 'attack' | 'skill' | 'guard' | 'escape' | 'talk' | 'item', payload?: any) => void;
  isProcessing?: boolean;
  isStreaming?: boolean;
  commandQueue?: { id: string, text: string, undoAction?: () => void }[];
  onRemoveCommand?: (id: string) => void;
  
  onEditLog?: (logId: string, newRawResponse: string) => void;
  onDeleteLog?: (logId: string) => void;
  onEditUserLog?: (logId: string, newText: string) => void;
  onUpdateLogText?: (logId: string, newText: string) => void;
  onStopInteraction?: () => void;
  handleUserRewrite?: (logId: string, newText: string) => void; 
  draftInput?: string;
  setDraftInput?: (val: string) => void;

  actionOptions?: ActionOption[];
  fontSize?: 'small' | 'medium' | 'large'; 
  chatLogLimit?: number | null;
  className?: string;
  enableCombatUI?: boolean;
  isHellMode?: boolean;
}

export const CenterPanel: React.FC<CenterPanelProps> = ({ 
    logs, 
    combatState,
    playerStats,
    skills,
    magic,
    inventory,
    confidants = [],
    onSendMessage, 
    onReroll, 
    onPlayerAction,
    isProcessing,
    isStreaming,
    lastRawResponse,
    lastThinking,
    commandQueue = [],
    onRemoveCommand,
    
    onEditLog,
    onDeleteLog,
    onEditUserLog,
    onUpdateLogText,
    onStopInteraction,
    handleUserRewrite,
    draftInput,
    setDraftInput,

    actionOptions = [],
    fontSize = 'medium',
    chatLogLimit = 30,
    className = '',
    enableCombatUI = true,
    isHellMode
}) => {
  const [showCombatUI, setShowCombatUI] = useState(false); 
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editMode, setEditMode] = useState<'AI_RAW' | 'USER_TEXT'>('AI_RAW');
  const [jumpTarget, setJumpTarget] = useState('');
  const [jumpHint, setJumpHint] = useState('');
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const jumpHideTimer = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  
  // Refs for scrolling
  const endRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const logRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  
  const prevProcessing = useRef(isProcessing);
  const prevLogsLength = useRef(logs.length);

  // Theme constants
  const halftoneColor = isHellMode ? 'bg-red-900/10' : 'bg-transparent';
  const textColor = isHellMode ? 'text-red-500' : 'text-slate-300';
  const processingText = isHellMode ? 'text-red-600' : 'text-cyan-400';
  const turnDividerColor = isHellMode ? 'border-red-900 text-red-600' : 'border-slate-700 text-slate-500';
  const turnDividerGradient = isHellMode ? 'from-transparent to-red-900' : 'from-transparent to-slate-800';
  const actionBorder = isHellMode ? 'border-red-500/50' : 'border-slate-600/50';
  const actionIcon = isHellMode ? 'text-red-500' : 'text-cyan-500';
  const actionChevron = isHellMode ? 'text-red-600' : 'text-slate-600';
  const actionBgHighlight = isHellMode ? 'bg-red-500/10' : 'bg-cyan-500/10';
  const marqueeTextClass = isHellMode ? 'text-red-200' : 'text-slate-200';
  const marqueeDuplicateClass = isHellMode ? 'text-red-300/70' : 'text-slate-200/50';
  const showCombatShortcut = combatState.是否战斗中 && enableCombatUI && !isProcessing;
  const showQuickActions = !isProcessing && !combatState.是否战斗中 && actionOptions.length > 0;
  const hasCommandQueue = commandQueue.length > 0;
  const logPaddingClass = (showQuickActions || showCombatShortcut)
      ? (hasCommandQueue ? 'pb-24 md:pb-52' : 'pb-16 md:pb-40')
      : (hasCommandQueue ? 'pb-20 md:pb-32' : 'pb-6 md:pb-16');
  const actionDockOffset = hasCommandQueue ? 'bottom-[8rem] md:bottom-[130px]' : 'bottom-[4.5rem] md:bottom-[80px]';

  const turnIndices = logs
      .map(l => (typeof l.turnIndex === 'number' ? l.turnIndex : null))
      .filter((t): t is number => t !== null);
  const uniqueTurns = Array.from(new Set(turnIndices)).sort((a: number, b: number) => a - b);
  const playableTurns = uniqueTurns.filter((t: number) => t > 0);
  const orderedTurns = playableTurns.length > 0 ? playableTurns : uniqueTurns;
  const totalTurns = orderedTurns.length;
  const limit = chatLogLimit === null ? null : (typeof chatLogLimit === 'number' ? chatLogLimit : 30);
  const startTurnIndex = limit ? Math.max(0, totalTurns - limit) : 0;
  const visibleTurns = orderedTurns.slice(startTurnIndex);
  const visibleTurnSet = new Set(visibleTurns);
  const visibleLogs = logs.filter(l => {
      const t = typeof l.turnIndex === 'number' ? l.turnIndex : null;
      if (t === null) return limit === null;
      if (t === 0) return true;
      return visibleTurnSet.has(t);
  });
  const normalizedQuery = filterQuery.trim().toLowerCase();
  const filteredLogs = visibleLogs.filter(log => {
      if (!normalizedQuery) return true;
      const senderMatch = (log.sender || '').toLowerCase().includes(normalizedQuery);
      const textMatch = (log.text || '').toLowerCase().includes(normalizedQuery);
      return senderMatch || textMatch;
  });
  const aiActionSeen = new Set<string>();
  const logIndexMap = new Map<string, number>();
  logs.forEach((log, idx) => logIndexMap.set(log.id, idx));
  const turnThinkingMap = new Map<number, string>();
  logs.forEach((log) => {
      if (typeof log.turnIndex === 'number' && log.thinking && !turnThinkingMap.has(log.turnIndex)) {
          turnThinkingMap.set(log.turnIndex, log.thinking);
      }
  });

  const handleJump = () => {
      const target = parseInt(jumpTarget, 10);
      const maxTurn = totalTurns > 0 ? (orderedTurns[orderedTurns.length - 1] as number) : 0;
      const minTurn = totalTurns > 0 ? (orderedTurns[0] as number) : 0;
      if (Number.isNaN(target) || target < minTurn || target > maxTurn) {
          setJumpHint(`范围: ${minTurn}-${maxTurn || minTurn}`);
          return;
      }
      if (!visibleTurnSet.has(target)) {
          setJumpHint('目标楼层未渲染');
          return;
      }
      const targetLog = logs.find(l => l.turnIndex === target);
      if (!targetLog) {
          setJumpHint('目标楼层不存在');
          return;
      }
      const el = logRefs.current.get(targetLog.id);
      if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setJumpHint(`已跳转: ${target}`);
      }
  };

  const scrollToLatest = () => {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Scroll Logic
  useLayoutEffect(() => {
      if (prevLogsLength.current === 0 && logs.length > 0) {
          endRef.current?.scrollIntoView({ behavior: 'auto' });
      }
  }, []);

  useEffect(() => {
      if (prevProcessing.current === true && isProcessing === false) {
          if (logs.length > 0) {
              const lastLog = logs[logs.length - 1];
              const lastLogElement = logRefs.current.get(lastLog.id);
              if (lastLogElement) {
                  lastLogElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
              } else {
                  endRef.current?.scrollIntoView({ behavior: 'smooth' });
              }
          }
      }
      else if (isStreaming) {
           endRef.current?.scrollIntoView({ behavior: 'smooth' });
      }

      prevProcessing.current = !!isProcessing;
      prevLogsLength.current = logs.length;
      setJumpHint('');
  }, [isProcessing, isStreaming, logs, lastRawResponse]); 

  useEffect(() => {
      if (isToolsOpen && searchInputRef.current) {
          searchInputRef.current.focus();
      }

      const handleClickOutside = (event: MouseEvent) => {
          if (toolsRef.current && !toolsRef.current.contains(event.target as Node)) {
              setIsToolsOpen(false);
          }
      };

      if (isToolsOpen) {
          document.addEventListener('mousedown', handleClickOutside);
      }
      return () => {
          document.removeEventListener('mousedown', handleClickOutside);
      };
  }, [isToolsOpen]);

  // Fix: Scroll to bottom when exiting combat UI
  useEffect(() => {
      if (!showCombatUI && logs.length > 0) {
          setTimeout(() => {
              endRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 50);
      }
  }, [showCombatUI]);

  useEffect(() => {
      if (!enableCombatUI && showCombatUI) {
          setShowCombatUI(false);
      }
  }, [enableCombatUI, showCombatUI]);

  const handleEditAIClick = (log: LogEntry) => {
      if (log.rawResponse) {
          setEditingLogId(log.id);
          setEditContent(log.rawResponse);
          setEditMode('AI_RAW');
      }
  };

  const handleEditUserClick = (logId: string) => {
      const log = logs.find(l => l.id === logId);
      if (log) {
          setEditingLogId(logId);
          setEditContent(log.text);
          setEditMode('USER_TEXT');
      }
  };

  const handleApplyEdit = (content: string, type: 'REWRITE' | 'TEXT_ONLY') => {
      if (editingLogId) {
          if (editMode === 'AI_RAW' && onEditLog) {
              onEditLog(editingLogId, content);
          } else if (editMode === 'USER_TEXT') {
              if (type === 'REWRITE' && handleUserRewrite) {
                  handleUserRewrite(editingLogId, content);
              } else if (type === 'TEXT_ONLY' && onUpdateLogText) {
                  onUpdateLogText(editingLogId, content);
              }
          }
          setEditingLogId(null);
      }
  };

  const setLogRef = (id: string, el: HTMLDivElement | null) => {
      if (el) {
          logRefs.current.set(id, el);
      } else {
          logRefs.current.delete(id);
      }
  };

  const TurnDivider = ({ turn }: { turn?: number }) => {
      if (turn === undefined || turn === 0) return null;
      return (
          <div className="w-full flex items-center justify-center py-6 mb-4 opacity-70">
              <div className={`h-px w-12 md:w-32 bg-gradient-to-r ${turnDividerGradient}`}></div>
              <div className={`mx-4 px-2 py-0.5 text-[10px] font-mono tracking-[0.3em] uppercase text-slate-500 border border-slate-800/50 bg-slate-900/50 rounded-full`}>
                   Turn {turn}
              </div>
              <div className={`h-px w-12 md:w-32 bg-gradient-to-l ${turnDividerGradient}`}></div>
          </div>
      );
  };
  const TurnThinking = ({ thinking }: { thinking?: string }) => {
      if (!thinking) return null;
      return (
          <div className="flex justify-center -mt-2 mb-6">
              <details className="max-w-[90%] bg-emerald-950/40 border border-emerald-700/60 px-3 py-2 rounded">
                  <summary className="cursor-pointer text-[10px] uppercase tracking-widest text-emerald-300 flex items-center gap-2">
                      <Info size={12} className="text-emerald-400" /> 思考过程
                  </summary>
                  <div className="mt-2 text-[11px] text-emerald-100 font-mono whitespace-pre-wrap leading-relaxed">
                      {thinking}
                  </div>
              </details>
          </div>
      );
  };

  // Horizontal scroll for action options
  const actionScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
      const el = actionScrollRef.current;
      if (!el) return;
      const handleWheel = (e: WheelEvent) => {
          if (e.deltaY !== 0) {
              e.preventDefault();
              el.scrollLeft += e.deltaY;
          }
      };
      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => el.removeEventListener('wheel', handleWheel);
  }, [showQuickActions]);

  if (combatState.是否战斗中 && showCombatUI && enableCombatUI) {
      return (
          <div className={`w-full lg:w-[60%] h-full relative flex flex-col bg-iron-900/90 md:border-r md:border-bronze-800/40 ${className}`}>
              <div className="absolute top-4 right-4 z-50">
                  <button 
                    type="button"
                    onClick={() => setShowCombatUI(false)}
                    className="bg-iron-900/80 text-hestia-blue-100 border border-bronze-300/50 px-3 py-1 text-xs uppercase hover:bg-hestia-blue-900/20 hover:text-hestia-blue-100 flex items-center gap-2"
                  >
                      <MessageSquare size={14} /> <span className="hidden md:inline">返回剧情</span> <span className="md:hidden">返回</span>
                  </button>
              </div>

              <CombatPanel 
                  combatState={combatState} 
                  playerStats={playerStats} 
                  skills={skills}
                  magic={magic}
                  inventory={inventory || []}
                  onPlayerAction={(action, payload) => {
                      onPlayerAction(action, payload);
                      setShowCombatUI(false); 
                  }}
              />
          </div>
      );
  }

  return (
    <div className={`w-full lg:flex-1 lg:min-w-[520px] h-full relative flex flex-col overflow-hidden ${className}`}>

      {/* Background Ambience - Minimal */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-[#0e1217]" />
      {/* Magic Circle Overlay - Static (Subtler) */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.02] flex items-center justify-center overflow-hidden mix-blend-screen">
        <div className="w-[600px] h-[600px] rounded-full border-[1px] border-slate-500/30 flex items-center justify-center" style={{ boxShadow: '0 0 100px rgba(100,116,139,0.05)' }}>
            <div className="w-[500px] h-[500px] border border-slate-500/20 rotate-45" />
            <div className="absolute w-[450px] h-[450px] border border-slate-500/10 rounded-full" />
            <div className="absolute w-[300px] h-[300px] border-2 border-slate-500/5 rotate-12" />
        </div>
      </div>

      {isProcessing && !isStreaming && (
          <div className="absolute inset-0 z-50 bg-iron-900/50 backdrop-blur-sm flex items-center justify-center animate-in fade-in">
              <div className={`flex flex-col items-center gap-4 ${processingText}`}>
                  <div className="relative">
                      <Loader2 size={48} className="animate-spin" />
                      <div className="absolute inset-0 flex items-center justify-center">
                          <Eye size={18} className="animate-pulse" />
                      </div>
                  </div>
                  <span className="font-display text-xl uppercase tracking-widest animate-pulse">处理中...</span>
              </div>
          </div>
      )}

      {/* Floating Tools Button */}
      <div 
        ref={toolsRef}
        className={`absolute top-4 right-4 z-40 flex flex-col items-end transition-all duration-300 ${isToolsOpen ? 'z-50' : 'z-40'}`}
      >
          <button
            onClick={() => setIsToolsOpen(!isToolsOpen)}
            className={`
                w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-all duration-300
                border border-white/10 backdrop-blur-md
                ${isToolsOpen ? 'bg-guild-gold text-black rotate-90' : 'bg-black/40 hover:bg-black/60 text-parchment-100'}
            `}
            title="更多操作"
          >
              {isToolsOpen ? <ChevronRight size={20} /> : <Grid size={18} />}
          </button>

          {/* Expanded Menu */}
          <div className={`
                mt-3 bg-[#0a0a0f]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl overflow-hidden
                flex flex-col gap-0 min-w-[240px] origin-top-right transition-all duration-200
                ${isToolsOpen 
                    ? 'opacity-100 scale-100 translate-y-0' 
                    : 'opacity-0 scale-95 -translate-y-4 pointer-events-none h-0'}
          `}>
                {/* Search Row */}
                <div className="p-3 border-b border-white/5 flex items-center gap-3">
                    <Search size={14} className="text-bronze-400 shrink-0" />
                    <input
                        ref={searchInputRef}
                        value={filterQuery}
                        onChange={(e) => setFilterQuery(e.target.value)}
                        placeholder="搜索记录..."
                        className="bg-transparent text-parchment-100 text-xs outline-none w-full placeholder:text-bronze-600/50 font-sans"
                    />
                </div>

                {/* Jump Row */}
                {totalTurns > 0 && (
                    <div className="p-3 border-b border-white/5 flex items-center justify-between gap-2">
                         <div className="flex items-center gap-2 text-bronze-400 text-xs">
                            <Layers size={14} />
                            <span className="font-mono text-[10px] opacity-70">
                                {visibleTurns[0]}-{visibleTurns[visibleTurns.length - 1]}/{totalTurns}
                            </span>
                         </div>
                         <div className="flex items-center gap-1 bg-black/20 rounded px-1 border border-white/5">
                            <input
                                type="number"
                                value={jumpTarget}
                                onChange={(e) => setJumpTarget(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleJump()}
                                className="w-12 bg-transparent text-parchment-100 text-center text-xs outline-none focus:text-guild-gold font-mono py-1"
                                placeholder="#"
                            />
                            <button 
                                onClick={handleJump} 
                                className="text-bronze-400 hover:text-guild-gold p-1"
                            >
                                <ChevronRight size={12} />
                            </button>
                         </div>
                    </div>
                )}

                {/* Actions Row */}
                <button
                    onClick={() => {
                        scrollToLatest();
                        setIsToolsOpen(false);
                    }}
                    className="p-3 flex items-center gap-3 text-xs text-bronze-300 hover:text-parchment-100 hover:bg-white/5 transition-colors text-left"
                >
                    <div className="w-5 h-5 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                        <ChevronUp size={12} className="rotate-180" />
                    </div>
                    <span>回到最新消息</span>
                </button>
          </div>
      </div>

      {/* Logs Scroll Area */}
      <div 
        ref={containerRef}
        className={`flex-1 overflow-y-auto p-4 md:p-10 z-10 custom-scrollbar scroll-smooth ${logPaddingClass}`}
        style={{
            maskImage: 'linear-gradient(to bottom, transparent, black 20px, black 95%, transparent)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 20px, black 95%, transparent)'
        }}
      >
        {filterQuery && (
            <div className="mb-4 text-center text-[10px] text-bronze-500 font-display">
                — 搜索结果: {filteredLogs.length} 条 —
            </div>
        )}

        {filteredLogs.map((log) => {
            const globalIndex = logIndexMap.get(log.id) ?? 0;
            const prevLog = logs[globalIndex - 1];
            const isNewTurn = log.turnIndex !== undefined && log.turnIndex > 0 && (!prevLog || log.turnIndex !== prevLog.turnIndex);
            
            const showAiToolbar = !!log.rawResponse;
            const aiActionKey = log.responseId || (log.rawResponse ? `${log.rawResponse}::${log.turnIndex ?? 0}` : '');
            const aiActionAnchor = !!log.rawResponse && !!aiActionKey && !aiActionSeen.has(aiActionKey);
            if (aiActionAnchor) aiActionSeen.add(aiActionKey);

            return (
                <div key={log.id} ref={(el) => setLogRef(log.id, el)}>
                    {isNewTurn && <TurnDivider turn={log.turnIndex} />}
                    {isNewTurn && <TurnThinking thinking={log.turnIndex !== undefined ? turnThinkingMap.get(log.turnIndex) : undefined} />}
                    <LogEntryItem 
                        log={log} 
                        isLatest={globalIndex === logs.length - 1} 
                        playerStats={playerStats} 
                        confidants={confidants}
                        onEditClick={handleEditAIClick}
                        onDelete={onDeleteLog}
                        onEditUserLog={handleEditUserClick}
                        aiActionAnchor={aiActionAnchor}
                        fontSize={fontSize} 
                        showAiToolbar={showAiToolbar}
                        isHellMode={isHellMode}
                    />
                </div>
            );
        })}

        {filteredLogs.length === 0 && (
            <div className="py-10 text-center text-bronze-400 text-xs font-display italic">
                没有匹配的记录
            </div>
        )}
        
        {/* Streaming Raw Data Display */}
        {isStreaming && lastRawResponse ? (
            <div className={`p-4 my-4 border-l-2 bg-slate-900/50 backdrop-blur-sm shadow-lg text-[10px] md:text-xs whitespace-pre-wrap font-mono leading-relaxed break-all rounded-r-lg ${isHellMode ? 'border-red-500 text-red-200' : 'border-cyan-500 text-slate-300'}`}>
                <div className="flex items-center gap-2 mb-2 text-hestia-blue-400 font-display font-bold uppercase tracking-widest border-b-2 border-hestia-blue-500/30 pb-1">
                    <Terminal size={12} className="animate-pulse" /> 数据流接入中...
                </div>
                {lastThinking && (
                    <details className="mb-3 bg-emerald-950/40 border border-emerald-700/60 px-3 py-2 rounded">
                        <summary className="cursor-pointer text-[10px] uppercase tracking-widest text-emerald-300">
                            AI 思考 (实时)
                        </summary>
                        <div className="mt-2 text-[10px] text-emerald-100 whitespace-pre-wrap leading-relaxed">
                            {lastThinking}
                        </div>
                    </details>
                )}
                {lastRawResponse}
                <span className="animate-pulse ml-1 text-hestia-blue-400">_</span>
            </div>
        ) : isStreaming && isProcessing ? (
            <div className={`flex gap-2 items-center p-4 opacity-50 animate-pulse ${textColor}`}>
                <Loader2 size={16} className="animate-spin" />
                <span className="text-xs font-mono">初始化数据流...</span>
            </div>
        ) : null}

        <div ref={endRef} />
      </div>

      {(showCombatShortcut || showQuickActions) && (
          <div className={`absolute ${actionDockOffset} left-0 w-full z-50 pointer-events-none`}>
              <div className="w-full flex flex-col justify-end gap-3 pointer-events-auto">
                  {showCombatShortcut && (
                      <div className="flex justify-center px-4 md:px-10">
                          <button 
                            type="button"
                            onClick={() => setShowCombatUI(true)}
                            className="bg-red-600 text-hestia-blue-100 border-2 border-red-300/60 px-6 py-2 font-display text-base md:text-xl uppercase tracking-widest hover:scale-105 transition-transform flex items-center gap-2 shadow-[0_0_25px_red] animate-pulse"
                          >
                              <Sword size={20} /> 进入战斗面板
                          </button>
                      </div>
                  )}

                  {showQuickActions && (
                      <>
                          <div 
                              ref={actionScrollRef}
                              className="flex gap-3 overflow-x-auto px-4 pb-3 custom-scrollbar snap-x touch-pan-x items-end"
                          >
                              {actionOptions.map((opt, idx) => {
                                  const shouldMarquee = opt.length > 12;
                                  return (
                                  <button
                                      key={idx}
                                      onClick={() => {
                                          if (setDraftInput) setDraftInput(opt);
                                      }}
                                      className={`flex-shrink-0 snap-start text-left min-w-[140px] max-w-[220px] group transition-all transform active:scale-95 option-card`}
                                  >
                                      <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity ${actionBgHighlight}`} />
                                      <div className="flex items-center gap-2 mb-1 relative z-10">
                                          <MousePointer2 size={14} className={`${actionIcon} shrink-0 text-guild-gold`} />
                                          <div className="relative overflow-hidden w-full">
                                              <div className={`flex w-max items-center gap-6 ${shouldMarquee ? 'action-option-marquee' : ''}`}>
                                                  <span className={`font-bold text-xs md:text-sm whitespace-nowrap leading-tight text-parchment-100 font-display`}>
                                                      {opt}
                                                  </span>
                                                  {shouldMarquee && (
                                                      <span className={`font-bold text-xs md:text-sm whitespace-nowrap leading-tight text-parchment-100/70 font-display`}>
                                                          {opt}
                                                      </span>
                                                  )}
                                              </div>
                                          </div>
                                      </div>
                                      <ChevronRight size={14} className={`absolute bottom-1 right-1 opacity-50 group-hover:opacity-100 transition-all text-guild-gold`} />
                                  </button>
                              )})}
                              <div className="w-4 flex-shrink-0" />
                          </div>
                      </>
                  )}
              </div>
              <style>{`
                @keyframes actionOptionMarquee {
                  0% { transform: translateX(0); }
                  100% { transform: translateX(-50%); }
                }
                .action-option-marquee {
                  animation: actionOptionMarquee 8s linear infinite;
                }
              `}</style>
          </div>
      )}

      {/* Input Area */}
      <GameInput 
          onSendMessage={onSendMessage} 
          onReroll={onReroll}
          onStopInteraction={onStopInteraction}
          isProcessing={!!isProcessing}
          combatState={combatState}
          commandQueue={commandQueue}
          onRemoveCommand={onRemoveCommand}
          draftInput={draftInput}
          setDraftInput={setDraftInput}
          enableCombatUI={enableCombatUI}
          isHellMode={isHellMode}
      />

      {/* Editing Modal */}
      {editingLogId && (
          <EditLogModal 
            initialContent={editContent} 
            mode={editMode}
            onClose={() => setEditingLogId(null)} 
            onApply={handleApplyEdit} 
          />
      )}
    </div>
  );
};
