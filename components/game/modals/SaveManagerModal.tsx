import React, { useEffect, useRef, useState } from 'react';
import { HardDrive, Clock, FileDown, FileUp, Database, Save, RotateCw, Trash2 } from 'lucide-react';
import { GameState, SaveSlot } from '../../../types';
import { ModalWrapper } from '../../ui/ModalWrapper';
import clsx from 'clsx';

interface SaveManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  onSaveGame: (slotId?: number | string) => void;
  onLoadGame: (slotId: number | string) => void;
  onUpdateGameState: (newState: GameState) => void;
}

export const SaveManagerModal: React.FC<SaveManagerModalProps> = ({
  isOpen,
  onClose,
  gameState,
  onSaveGame,
  onLoadGame,
  onUpdateGameState,
}) => {
  const [saveSlots, setSaveSlots] = useState<SaveSlot[]>([]);
  const [autoSlots, setAutoSlots] = useState<SaveSlot[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      loadSaveSlots();
    }
  }, [isOpen]);

  const loadSaveSlots = () => {
    const manual: SaveSlot[] = [];
    for (let i = 1; i <= 3; i++) {
      const raw = localStorage.getItem(`danmachi_save_manual_${i}`);
      if (raw) {
        try {
          const data = JSON.parse(raw);
          manual.push({ id: i, type: 'MANUAL', timestamp: data.timestamp, summary: data.summary, data: data.data });
        } catch (e) {}
      }
    }
    setSaveSlots(manual);

    const auto: SaveSlot[] = [];
    for (let i = 1; i <= 3; i++) {
      const raw = localStorage.getItem(`danmachi_save_auto_${i}`);
      if (raw) {
        try {
          const data = JSON.parse(raw);
          auto.push({ id: `auto_${i}`, type: 'AUTO', timestamp: data.timestamp, summary: data.summary, data: data.data });
        } catch (e) {}
      }
    }
    auto.sort((a, b) => b.timestamp - a.timestamp);
    setAutoSlots(auto);
  };

  const handleExportSave = () => {
    const exportData = {
      id: 'export',
      type: 'EXPORT',
      timestamp: Date.now(),
      summary: `Export: ${gameState.角色?.姓名 || 'Player'} - Lv.${gameState.角色?.等级 || '1'}`,
      data: gameState,
      version: '3.0',
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `danmachi_save_${gameState.角色?.姓名 || 'player'}_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportSave = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const content = ev.target?.result as string;
        let parsed;
        try {
          parsed = JSON.parse(content);
        } catch (jsonErr) {
          throw new Error('Format Error (Invalid JSON)');
        }

        let stateToLoad = parsed.data ? parsed.data : parsed;

        if (stateToLoad.character && !stateToLoad.角色) stateToLoad.角色 = stateToLoad.character;
        if (stateToLoad.inventory && !stateToLoad.背包) stateToLoad.背包 = stateToLoad.inventory;
        if (stateToLoad.worldMap && !stateToLoad.地图) stateToLoad.地图 = stateToLoad.worldMap;
        if (stateToLoad.logs && !stateToLoad.日志) stateToLoad.日志 = stateToLoad.logs;

        const missingFields = [];
        if (!stateToLoad.角色) missingFields.push('Character');
        if (!stateToLoad.地图) missingFields.push('Map');

        if (missingFields.length > 0) {
          throw new Error(`Incomplete save data. Missing: ${missingFields.join(', ')}`);
        }

        const summary = parsed.summary || stateToLoad.角色?.姓名 || 'Unknown Save';
        const timeStr = parsed.timestamp ? new Date(parsed.timestamp).toLocaleString() : 'Unknown Date';

        if (window.confirm(`Import this save?\n\nInfo: ${summary}\nTime: ${timeStr}\n\nWARNING: Unsaved progress will be lost!`)) {
          onUpdateGameState(stateToLoad);
          alert('Save imported successfully!');
          onClose();
        }
      } catch (err: any) {
        console.error('Import Error:', err);
        alert('Import Failed: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <ModalWrapper
        isOpen={isOpen}
        onClose={onClose}
        title="Data Management"
        icon={<HardDrive size={20} />}
        size="m"
        theme="default"
        className="flex flex-col"
    >
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8 bg-gradient-to-br from-transparent to-zinc-900/50">
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* Auto Saves */}
            <div className="space-y-3">
              <h4 className="flex items-center gap-2 text-[10px] font-bold uppercase text-zinc-500 tracking-widest border-b border-white/10 pb-2">
                 <Clock size={12} /> Auto Saves
              </h4>
              {autoSlots.length > 0 ? (
                autoSlots.map((slot) => (
                  <div key={slot.id} className="group flex items-center gap-3 bg-black/40 border border-white/5 p-3 hover:border-blue-500/30 transition-all rounded-sm">
                    <div className="p-2 bg-white/5 rounded-sm text-zinc-400 group-hover:text-blue-400 transition-colors">
                        <Save size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-zinc-300 truncate group-hover:text-white transition-colors">{slot.summary}</div>
                      <div className="text-[10px] text-zinc-600 font-mono">{new Date(slot.timestamp).toLocaleString()}</div>
                    </div>
                    <button 
                        onClick={() => { onLoadGame(slot.id); onClose(); }}
                        className="px-3 py-1 bg-white/5 hover:bg-blue-600 hover:text-white text-[10px] font-bold uppercase tracking-wider text-zinc-400 transition-colors rounded-sm"
                    >
                        Load
                    </button>
                  </div>
                ))
              ) : (
                <div className="text-zinc-600 text-xs italic px-2">No auto saves found.</div>
              )}
            </div>

            {/* Manual Saves */}
            <div className="space-y-3">
              <h4 className="flex items-center gap-2 text-[10px] font-bold uppercase text-zinc-500 tracking-widest border-b border-white/10 pb-2">
                 <HardDrive size={12} /> Manual Slots
              </h4>
              {[1, 2, 3].map((id) => {
                const slot = saveSlots.find((s) => s.id === id);
                return (
                  <div key={id} className="group flex items-center gap-3 bg-black/40 border border-white/5 p-3 hover:border-emerald-500/30 transition-all rounded-sm">
                    <div className="font-display text-lg w-6 text-zinc-600 group-hover:text-emerald-500 transition-colors text-center">{id}</div>
                    <div className="flex-1 min-w-0">
                      {slot ? (
                        <>
                          <div className="text-xs font-bold text-zinc-300 truncate group-hover:text-white transition-colors">{slot.summary}</div>
                          <div className="text-[10px] text-zinc-600 font-mono">{new Date(slot.timestamp).toLocaleString()}</div>
                        </>
                      ) : (
                        <div className="text-zinc-600 italic text-xs">Empty Slot</div>
                      )}
                    </div>
                    <div className="flex gap-1">
                        <button 
                            onClick={() => { onSaveGame(id); loadSaveSlots(); }}
                            className="p-2 hover:bg-emerald-600 hover:text-white text-zinc-500 transition-colors rounded-sm"
                            title="Save"
                        >
                            <Save size={14} />
                        </button>
                        {slot && (
                        <button 
                            onClick={() => { onLoadGame(id); onClose(); }}
                            className="p-2 hover:bg-blue-600 hover:text-white text-zinc-500 transition-colors rounded-sm"
                            title="Load"
                        >
                            <RotateCw size={14} />
                        </button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Backup & Import */}
          <div className="border-t border-white/5 pt-6 mt-4">
            <h4 className="flex items-center gap-2 text-[10px] font-bold uppercase text-zinc-500 tracking-widest mb-4">
              <Database size={12} /> Backup & Migration
            </h4>
            <div className="flex flex-col md:flex-row gap-4">
              <button 
                onClick={handleExportSave} 
                className="flex-1 flex flex-col items-center justify-center p-6 border border-dashed border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20 transition-all group rounded-sm"
              >
                <FileDown size={24} className="mb-2 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
                <span className="font-bold uppercase text-xs text-zinc-400 group-hover:text-white transition-colors">Export Save Data</span>
                <span className="text-[10px] text-zinc-700 font-mono mt-1">Download .json</span>
              </button>
              
              <div 
                onClick={() => fileInputRef.current?.click()} 
                className="flex-1 flex flex-col items-center justify-center p-6 border border-dashed border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-blue-500/30 transition-all group cursor-pointer rounded-sm"
              >
                <FileUp size={24} className="mb-2 text-zinc-600 group-hover:text-blue-400 transition-colors" />
                <span className="font-bold uppercase text-xs text-zinc-400 group-hover:text-blue-400 transition-colors">Import Save Data</span>
                <span className="text-[10px] text-zinc-700 font-mono mt-1 group-hover:text-blue-500/70">Upload .json</span>
                <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleImportSave} />
              </div>
            </div>
          </div>
        </div>
    </ModalWrapper>
  );
};