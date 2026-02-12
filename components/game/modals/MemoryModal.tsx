import React, { useState, useEffect } from 'react';
import { Brain, Save, Plus, Trash2, Layers } from 'lucide-react';
import { MemorySystem, LogEntry } from '../../../types';
import { ModalWrapper } from '../../ui/ModalWrapper';

interface MemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  memory: MemorySystem;
  logs?: LogEntry[]; 
  onUpdateMemory: (newMemory: MemorySystem) => void;
  embedded?: boolean;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({ isOpen, onClose, memory, logs = [], onUpdateMemory, embedded = false }) => {
  const [localMemory, setLocalMemory] = useState<MemorySystem>(memory);

  useEffect(() => {
    if (isOpen) {
        setLocalMemory(JSON.parse(JSON.stringify(memory)));
    }
  }, [isOpen, memory]);

  const handleSave = () => {
    onUpdateMemory(localMemory);
    onClose();
  };

  const handleUpdateList = (key: keyof MemorySystem, newList: any[]) => {
      setLocalMemory(prev => ({ ...prev, [key]: newList }));
  };

  const MemoryListEditor = ({ title, list, onChange, placeholder, isObject }: { title: string, list: any[], onChange: (l: any[]) => void, placeholder: string, isObject?: boolean }) => {
      const addItem = () => {
          if (isObject) {
              onChange([...list, { content: "", timestamp: "Manual" }]);
          } else {
              onChange([...list, ""]);
          }
      };

      const updateItem = (index: number, val: string) => {
          const newArr = [...list];
          if (isObject) {
              newArr[index].content = val;
          } else {
              newArr[index] = val;
          }
          onChange(newArr);
      };

      const removeItem = (index: number) => {
          onChange(list.filter((_, i) => i !== index));
      };

      return (
        <div className="flex-1 flex flex-col min-h-[250px] bg-zinc-900/50 p-3 border border-zinc-800 overflow-hidden rounded-sm">
            <div className="flex justify-between items-center mb-2 shrink-0">
                <h4 className="text-zinc-400 font-bold uppercase text-[10px] tracking-wider">{title} ({list.length})</h4>
                <button 
                    onClick={addItem} 
                    className="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-1 hover:bg-zinc-700 transition-colors flex items-center gap-1 rounded-sm"
                >
                    <Plus size={10} /> Add
                </button>
            </div>
            
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 bg-black/40 p-2 border border-zinc-800/50">
                {list.length === 0 && <div className="text-zinc-600 text-[10px] italic p-2">{placeholder}</div>}
                {list.map((item, idx) => (
                    <div key={idx} className="flex flex-col gap-1 border-b border-zinc-800 pb-2 mb-2 last:border-0 last:mb-0 last:pb-0">
                        {isObject && (
                            <div className="flex items-center gap-2 mb-0.5">
                                <span className="text-[9px] text-zinc-600 font-mono">
                                    {item.timestamp || 'No Time'}
                                </span>
                                {item.turnIndex && (
                                    <span className="text-[9px] bg-zinc-800 text-zinc-400 px-1 rounded-sm">
                                        T{item.turnIndex}
                                    </span>
                                )}
                            </div>
                        )}
                        <div className="flex gap-2">
                            <textarea
                                className="flex-1 bg-transparent text-zinc-300 font-mono text-[10px] p-1 border border-transparent focus:border-zinc-700 outline-none resize-none h-12 leading-relaxed"
                                value={isObject ? item.content : item}
                                onChange={(e) => updateItem(idx, e.target.value)}
                            />
                            <button 
                                onClick={() => removeItem(idx)}
                                className="text-zinc-600 hover:text-red-500 px-1 self-start"
                            >
                                <Trash2 size={12} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      );
  };

  const InstantMemoryView = () => {
      const recentLogs = logs.filter(l => l.sender !== 'system').slice(-20);
      const groupedLogs: { [key: number]: LogEntry[] } = {};
      const turns: number[] = [];

      recentLogs.forEach(log => {
          const turn = log.turnIndex || 0;
          if (!groupedLogs[turn]) {
              groupedLogs[turn] = [];
              turns.push(turn);
          }
          groupedLogs[turn].push(log);
      });

      return (
        <div className="flex-1 flex flex-col min-h-[250px] bg-zinc-900/50 p-3 border border-zinc-800 overflow-hidden rounded-sm">
            <div className="flex justify-between items-center mb-2 shrink-0">
                <h4 className="text-zinc-400 font-bold uppercase text-[10px] tracking-wider">1. Instant Memory (Logs)</h4>
                <span className="text-[9px] text-zinc-600 uppercase bg-black px-1.5 py-0.5 border border-zinc-800">Read-Only</span>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 bg-black/40 p-2 border border-zinc-800/50">
                {turns.length > 0 ? turns.map(turn => (
                    <div key={turn} className="bg-zinc-900/30 border border-zinc-800/50 p-2">
                        <div className="flex items-center gap-2 mb-1 border-b border-zinc-800 pb-1">
                            <Layers size={10} className="text-purple-500"/>
                            <span className="text-[9px] font-bold text-purple-400 uppercase">
                                TURN {turn} <span className="text-zinc-600 font-mono ml-1">[{groupedLogs[turn][0]?.gameTime || '??:??'}]</span>
                            </span>
                        </div>
                        {groupedLogs[turn].map((log, idx) => (
                            <div key={`${log.id}-${log.timestamp}-${idx}`} className="mb-1 last:mb-0 flex gap-2">
                                <span className="text-[9px] font-bold text-zinc-500 uppercase shrink-0 min-w-[30px] text-right">{log.sender}:</span>
                                <span className="text-[10px] font-mono text-zinc-400 leading-snug whitespace-pre-wrap">{log.text}</span>
                            </div>
                        ))}
                    </div>
                )) : <div className="text-zinc-600 text-[10px] italic p-2">Waiting for input...</div>}
            </div>
        </div>
      );
  };

  const memoryContent = (
    <div className="flex-1 p-4 md:p-6 overflow-y-auto custom-scrollbar bg-[#0f0f12]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full">
            <InstantMemoryView />

            <MemoryListEditor 
                title="2. Short Term (Context)"
                list={localMemory.shortTerm}
                onChange={(l) => handleUpdateList('shortTerm', l)}
                placeholder="Recent conversation summaries..."
                isObject
            />

            <MemoryListEditor 
                title="3. Medium Term (Episode)"
                list={localMemory.mediumTerm}
                onChange={(l) => handleUpdateList('mediumTerm', l)}
                placeholder="Summarized events of the current period..."
            />

            <MemoryListEditor 
                title="4. Long Term (Facts)"
                list={localMemory.longTerm}
                onChange={(l) => handleUpdateList('longTerm', l)}
                placeholder="Critical facts, relationships, world lore..."
            />
        </div>
    </div>
  );

  const footerContent = (
    <div className="flex justify-between items-center w-full">
        <div className="text-[10px] text-zinc-600 font-mono">
            WARNING: MEMORY MODIFICATION MAY CAUSE INSTABILITY.
        </div>
        <button 
            onClick={handleSave}
            className="flex items-center gap-2 bg-purple-900/20 text-purple-300 border border-purple-900/50 px-4 py-1.5 hover:bg-purple-900/40 transition-colors uppercase font-bold text-xs rounded-sm"
        >
            <Save size={14} /> Save Changes
        </button>
    </div>
  );

  if (embedded) return (
    <div className="flex flex-col h-full">
        {memoryContent}
        <div className="shrink-0 px-4 py-3 border-t border-white/5 bg-black/20">
            {footerContent}
        </div>
    </div>
  );

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Memory Core"
        icon={<Brain size={20} />}
        size="l"
        theme="default"
        footer={footerContent}
        className="flex flex-col"
    >
        {memoryContent}
    </ModalWrapper>
  );
};
