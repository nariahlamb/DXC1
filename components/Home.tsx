import React, { useEffect, useState, useRef, Suspense, lazy } from 'react';
import { GameState, SaveSlot } from '../types';
import { createNewGameState } from '../utils/dataMapper';
import { useAppSettings } from '../hooks/useAppSettings';

// Lazy Load Modals
const SettingsModal = lazy(() => import('./game/modals/SettingsModal').then(m => ({ default: m.SettingsModal })));

// Decoupled Components
import { MagicCircleBackground } from './home/MagicCircleBackground';
import { GameTitle } from './home/GameTitle';
import { MainMenu } from './home/MainMenu';

interface HomeProps {
  onStart: (savedState?: GameState) => void;
  onNewGame: () => void;
}

export const Home: React.FC<HomeProps> = ({ onStart, onNewGame }) => {
  const [loaded, setLoaded] = useState(false);
  
  // Decoupled Settings Logic
  const { settings, saveSettings } = useAppSettings();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLoadModalOpen, setIsLoadModalOpen] = useState(false);
  const [saveSlots, setSaveSlots] = useState<SaveSlot[]>([]);
  const [autoSlots, setAutoSlots] = useState<SaveSlot[]>([]);
  
  useEffect(() => {
      const timer = setTimeout(() => setLoaded(true), 100);
      return () => clearTimeout(timer);
  }, []);

  const loadSaveSlots = () => {
    const manual: SaveSlot[] = [];
    for (let i = 1; i <= 3; i++) {
        const raw = localStorage.getItem(`danmachi_save_manual_${i}`);
        if (!raw) continue;
        try {
            const data = JSON.parse(raw);
            manual.push({ id: i, type: 'MANUAL', timestamp: data.timestamp, summary: data.summary, data: data.data });
        } catch {}
    }
    setSaveSlots(manual);

    const auto: SaveSlot[] = [];
    for (let i = 1; i <= 3; i++) {
        const raw = localStorage.getItem(`danmachi_save_auto_${i}`);
        if (!raw) continue;
        try {
            const data = JSON.parse(raw);
            auto.push({ id: `auto_${i}`, type: 'AUTO', timestamp: data.timestamp, summary: data.summary, data: data.data });
        } catch {}
    }
    auto.sort((a, b) => b.timestamp - a.timestamp);
    setAutoSlots(auto);
  };

  const handleLoadGame = (slotId: number | string) => {
    const isAuto = String(slotId).startsWith('auto');
    const targetKey = isAuto ? `danmachi_save_${slotId}` : `danmachi_save_manual_${slotId}`;
    const savedData = localStorage.getItem(targetKey);
    if (!savedData) {
        alert("未找到该存档。");
        return;
    }
    try {
        const parsedData = JSON.parse(savedData);
        const stateToLoad = parsedData.data ? parsedData.data : parsedData;
        setIsLoadModalOpen(false);
        onStart(stateToLoad);
    } catch (e) {
        alert("存档损坏 / Save Data Corrupted");
    }
  };

  const handleOpenLoadModal = () => {
    loadSaveSlots();
    setIsLoadModalOpen(true);
  };

  const getLatestSave = (): SaveSlot | null => {
    const candidates: SaveSlot[] = [];
    const pushSlot = (key: string, id: number | string, type: 'AUTO' | 'MANUAL') => {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      try {
        const data = JSON.parse(raw);
        candidates.push({
          id,
          type,
          timestamp: data.timestamp ?? 0,
          summary: data.summary,
          data: data.data ? data.data : data
        });
      } catch {}
    };

    for (let i = 1; i <= 3; i++) {
      pushSlot(`danmachi_save_auto_${i}`, `auto_${i}`, 'AUTO');
      pushSlot(`danmachi_save_manual_${i}`, i, 'MANUAL');
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.timestamp - a.timestamp);
    return candidates[0];
  };

  const handleQuickContinue = () => {
    const latest = getLatestSave();
    if (!latest) {
      handleOpenLoadModal();
      return;
    }
    onStart(latest.data as GameState);
  };

  return (
    <div className="relative w-full min-h-[100dvh] overflow-hidden bg-dungeon-black text-white font-sans selection:bg-hestia-blue-600 selection:text-white">
      
      {/* 1. Background Layer */}
      <MagicCircleBackground />

      {/* 2. Main Content Layer */}
      <div className={`relative z-10 w-full h-full min-h-[100dvh] flex flex-col items-center p-6 transition-all duration-1000 ${loaded ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}>
        
        {/* Title Section - Elevated */}
        <div className="flex-1 flex flex-col justify-center items-center -mt-20">
             <GameTitle />
        </div>

        {/* Menu Section - Bottom Anchored */}
        <div className="w-full max-w-sm mb-12 md:mb-20">
            <div className="backdrop-blur-sm bg-black/40 border-t border-b border-white/10 py-6 px-8 rounded-2xl relative overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 pointer-events-none"/>
                <MainMenu 
                    onNewGame={onNewGame}
                    onLoadGame={handleQuickContinue}
                    onOpenSettings={() => setIsSettingsOpen(true)}
                />
            </div>
        </div>
      </div>
      
      {/* 3. Settings Modal (Global) */}
      <Suspense fallback={null}>
          <SettingsModal
              isOpen={isSettingsOpen}
              onClose={() => setIsSettingsOpen(false)}
              settings={settings}
              avatarUrl=""
              onSaveSettings={saveSettings}
              onSaveGame={() => {}}
              onLoadGame={handleLoadGame}
              onUpdateAvatar={() => {}}
              onExitGame={() => setIsSettingsOpen(false)}
              gameState={createNewGameState("Preview", "Male", "Human")}
              onUpdateGameState={(newState) => onStart(newState)}
          />
      </Suspense>

      {/* Load Game Modal (Inline) - Refined Style */}
      {isLoadModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-6 animate-in fade-in duration-300">
          <div className="w-full max-w-3xl glass-elite border border-white/10 shadow-2xl rounded-lg overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="flex items-center justify-between bg-white/5 px-6 py-4 border-b border-white/10">
              <div className="text-xl font-display uppercase tracking-widest text-guild-gold drop-shadow-md">Select Save File</div>
              <button onClick={() => setIsLoadModalOpen(false)} className="text-zinc-400 hover:text-white transition-colors">Close</button>
            </div>
            
            {/* Content */}
            <div className="p-6 overflow-y-auto custom-scrollbar space-y-8">
              {/* Auto Saves */}
              <div>
                <div className="text-xs font-bold uppercase text-hestia-blue-400 border-b border-white/10 pb-2 mb-4 tracking-wider flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-hestia-blue-400 animate-pulse" />
                    Auto Records
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {autoSlots.length > 0 ? autoSlots.map(slot => (
                    <button
                      key={slot.id}
                      onClick={() => handleLoadGame(slot.id)}
                      className="group relative bg-white/5 border border-white/10 p-4 text-left hover:bg-white/10 hover:border-hestia-blue-400/50 transition-all duration-300 rounded-sm"
                    >
                      <div className="absolute top-0 left-0 w-[2px] h-full bg-hestia-blue-400/0 group-hover:bg-hestia-blue-400 transition-colors" />
                      <div className="text-xs font-bold text-hestia-blue-100 mb-1 group-hover:text-white transition-colors">AUTO #{String(slot.id).replace('auto_', '')}</div>
                      <div className="text-[10px] text-zinc-500 mb-2 font-mono">{new Date(slot.timestamp).toLocaleString()}</div>
                      <div className="text-xs text-zinc-300 truncate font-serif italic">{slot.summary || '无摘要'}</div>
                    </button>
                  )) : (
                    <div className="text-xs text-zinc-600 italic py-4">No Auto Records Found</div>
                  )}
                </div>
              </div>

              {/* Manual Saves */}
              <div>
                <div className="text-xs font-bold uppercase text-guild-gold border-b border-white/10 pb-2 mb-4 tracking-wider flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-guild-gold animate-pulse" />
                    Manual Records
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map(id => {
                    const slot = saveSlots.find(s => s.id === id);
                    return (
                      <button
                        key={id}
                        disabled={!slot}
                        onClick={() => slot && handleLoadGame(id)}
                        className={`group relative border p-4 text-left transition-all duration-300 rounded-sm
                            ${slot 
                                ? 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-guild-gold/50 cursor-pointer' 
                                : 'bg-transparent border-white/5 text-zinc-700 cursor-not-allowed opacity-50'
                            }`}
                      >
                        {slot && <div className="absolute top-0 left-0 w-[2px] h-full bg-guild-gold/0 group-hover:bg-guild-gold transition-colors" />}
                        <div className={`text-xs font-bold mb-1 transition-colors ${slot ? 'text-guild-gold/80 group-hover:text-guild-gold' : 'text-zinc-600'}`}>SLOT {id}</div>
                        {slot ? (
                          <>
                            <div className="text-[10px] text-zinc-500 mb-2 font-mono">{new Date(slot.timestamp).toLocaleString()}</div>
                            <div className="text-xs text-zinc-300 truncate font-serif italic">{slot.summary || '无摘要'}</div>
                          </>
                        ) : (
                          <div className="text-[10px] italic">Empty Slot</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};