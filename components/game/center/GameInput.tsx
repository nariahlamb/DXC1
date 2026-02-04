import React, { useState, useEffect } from 'react';
import { Command, X, RotateCcw, Loader2, Square, ArrowUp } from 'lucide-react';
import { CombatState } from '../../../types';

interface GameInputProps {
  onSendMessage: (msg: string) => void;
  onReroll?: () => void;
  onStopInteraction?: () => void;
  isProcessing: boolean;
  combatState: CombatState;
  commandQueue: { id: string, text: string, undoAction?: () => void }[];
  onRemoveCommand?: (id: string) => void;
  draftInput?: string;
  setDraftInput?: (val: string) => void;
  enableCombatUI?: boolean;
  isHellMode?: boolean;
}

export const GameInput: React.FC<GameInputProps> = ({ 
    onSendMessage, 
    onReroll, 
    onStopInteraction,
    isProcessing, 
    combatState, 
    commandQueue, 
    onRemoveCommand,
    draftInput,
    setDraftInput,
    enableCombatUI,
    isHellMode
}) => {
    const [input, setInput] = useState('');
    const inputRef = React.useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (draftInput !== undefined) {
            setInput(draftInput);
        }
    }, [draftInput]);

    useEffect(() => {
        // Auto-focus only on desktop (md breakpoint) to prevent keyboard popup on mobile
        // when navigating menus or loading the page
        if (window.innerWidth >= 768 && !isProcessing) {
            inputRef.current?.focus();
        }
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setInput(e.target.value);
        if (setDraftInput) setDraftInput(e.target.value);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isProcessing) return;
        const hasCommands = commandQueue.length > 0;
        if (!input.trim() && !hasCommands) return;
        const safeInput = input.trim() ? input : '执行用户指令';
        onSendMessage(safeInput);
        setInput('');
        if (setDraftInput) setDraftInput('');
        
        // Keep focus on desktop after submit
        if (window.innerWidth >= 768) {
             inputRef.current?.focus();
        }
    };

    const handleStop = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (onStopInteraction) onStopInteraction();
    };

    const inputPlaceholder = isProcessing || combatState.是否战斗中
        ? "处理中..."
        : combatState.是否战斗中
            ? (enableCombatUI ? "战斗中 | 输入文字进行自由行动..." : "战斗模式 | 请输入指令...")
            : "你打算做什么？";

    return (
        <div className="p-4 md:p-6 z-20 pt-8" style={{
            background: 'linear-gradient(to top, #0e1217, rgba(14,18,23,0.8) 50%, transparent)'
        }}>

            {commandQueue.length > 0 && (
                <div className="mb-3 animate-in slide-in-from-bottom-2 max-w-4xl mx-auto">
                    <div className="flex items-center gap-2 text-[10px] text-zinc-400 uppercase tracking-widest mb-2">
                        <Command size={10} />
                        用户指令
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {commandQueue.map(cmd => (
                            <div key={cmd.id} className="bg-white/5 border border-white/10 text-amber-200 text-xs px-2 py-1 flex items-center gap-2 rounded-full">
                                <span>{cmd.text}</span>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRemoveCommand?.(cmd.id);
                                    }}
                                    className="hover:text-white"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <form onSubmit={handleSubmit} className="relative group max-w-4xl mx-auto flex items-center gap-4">
                {onReroll && (
                    <button
                        type="button"
                        onClick={!isProcessing ? onReroll : undefined}
                        disabled={isProcessing}
                        title="重掷"
                        className={`w-12 h-12 flex items-center justify-center rounded-full transition-all duration-300 backdrop-blur-md
                            ${isProcessing
                                ? 'text-zinc-600 cursor-not-allowed bg-white/5'
                                : 'text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.1)] active:scale-95 border border-white/10'
                            }
                        `}
                    >
                        <RotateCcw size={20} className={isProcessing ? 'animate-spin' : ''} />
                    </button>
                )}

                <div className="flex-1 relative">
                    <div className="flex justify-end mb-1 opacity-0 group-hover:opacity-100 transition-opacity absolute -top-6 right-0">
                        {isProcessing && (
                            <span className="text-[10px] text-zinc-400 animate-pulse font-mono tracking-widest">
                                AI GENERATING...
                            </span>
                        )}
                    </div>

                    <div className={`
                        relative flex items-center
                        input-hud-glass rounded-full px-6 py-4
                        transition-all duration-300
                        group-focus-within:ring-2 group-focus-within:ring-hestia-blue-500/30
                    `}>
                        <input
                            ref={inputRef}
                            type="text"
                            value={input}
                            onChange={handleInputChange}
                            placeholder={inputPlaceholder}
                            disabled={isProcessing}
                            className="flex-1 bg-transparent text-slate-100 text-base outline-none placeholder:text-slate-500 disabled:cursor-not-allowed font-ui tracking-wide"
                        />

                        {/* Glow Indicator when typing */}
                        {input && !isProcessing && (
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-hestia-blue-400 shadow-[0_0_12px_rgba(56,189,248,0.8)] animate-pulse" />
                        )}
                    </div>
                </div>

                <button
                    type={isProcessing ? "button" : "submit"}
                    onClick={isProcessing ? handleStop : undefined}
                    disabled={!input.trim() && !isProcessing && commandQueue.length === 0}
                    className={`w-14 h-14 flex items-center justify-center rounded-full transition-all duration-300 shadow-lg backdrop-blur-md
                        ${isProcessing
                            ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 animate-pulse'
                            : 'bg-hestia-blue-600 hover:bg-hestia-blue-500 text-white border border-hestia-blue-400/50 hover:shadow-[0_0_25px_rgba(56,189,248,0.4)] disabled:opacity-30 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:border-slate-700'
                        }
                    `}
                >
                    {isProcessing ? (
                        <Square size={20} fill="currentColor" />
                    ) : (
                        <ArrowUp size={24} strokeWidth={2.5} />
                    )}
                </button>
            </form>
        </div>
    );
};
