import React from 'react';
import { motion, LayoutGroup, AnimatePresence } from 'framer-motion';
import { CombatUnit } from '../../types/combat-normalized';
import { MapVisuals, BattleMapRow } from '../../types/combat';
import { UnitCard } from './UnitCard';

interface BattleStageProps {
  enemies: CombatUnit[];
  selectedId: string | null;
  onSelectEnemy: (id: string) => void;
  mapVisuals?: MapVisuals;
  battleMap?: BattleMapRow[];
}

export const BattleStage: React.FC<BattleStageProps> = ({
  enemies,
  selectedId,
  onSelectEnemy,
  mapVisuals,
  battleMap
}) => {
  // Simple grid background if map visuals present
  const containerStyle = mapVisuals ? {
    backgroundImage: 'linear-gradient(rgba(60, 160, 240, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(60, 160, 240, 0.1) 1px, transparent 1px)',
    backgroundSize: '40px 40px'
  } : {};

  return (
    <div
      className="flex-1 w-full relative overflow-y-auto overflow-x-hidden custom-scrollbar p-4 md:p-8 flex items-center justify-center"
      style={containerStyle}
    >
      {/* Map Context Overlay */}
      {mapVisuals && (
        <div className="absolute top-0 left-0 right-0 p-2 bg-black/40 backdrop-blur-sm border-b border-white/10 flex justify-between items-center px-4 text-xs text-blue-200/70 z-10">
          <span>
             Map: {mapVisuals.地图尺寸.宽度}x{mapVisuals.地图尺寸.高度}
             {mapVisuals.光照 && ` | Light: ${mapVisuals.光照}`}
          </span>
          {mapVisuals.地形描述 && <span className="italic">{mapVisuals.地形描述}</span>}
        </div>
      )}

      {/* Grid Entity Placeholder (debug/vis) */}
      {battleMap && battleMap.length > 0 && (
         <div className="absolute bottom-2 right-2 text-[10px] text-zinc-500 font-mono bg-black/80 p-2 rounded border border-white/5 z-10">
            Entities: {battleMap.length}
            {battleMap.map(b => (
                <div key={b.UNIT_ID}>{b.名称} ({b.位置.x},{b.位置.y}) [{b.状态}]</div>
            ))}
         </div>
      )}

      <LayoutGroup>
        <motion.div
          layout
          className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6"
        >
          <AnimatePresence>
            {enemies.map((enemy) => (
              <UnitCard
                key={enemy.id}
                unit={enemy}
                isSelected={enemy.id === selectedId}
                onSelect={onSelectEnemy}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      </LayoutGroup>

      {enemies.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-zinc-600 animate-pulse">
          <div className="text-center">
            <div className="text-4xl mb-2">⚔️</div>
            <div className="uppercase tracking-widest text-sm">Searching for hostiles...</div>
          </div>
        </div>
      )}
    </div>
  );
};
