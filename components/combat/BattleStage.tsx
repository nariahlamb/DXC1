import React from 'react';
import { motion, LayoutGroup, AnimatePresence } from 'framer-motion';
import { CombatUnit } from '../../types/combat-normalized';
import { UnitCard } from './UnitCard';

interface BattleStageProps {
  enemies: CombatUnit[];
  selectedId: string | null;
  onSelectEnemy: (id: string) => void;
}

export const BattleStage: React.FC<BattleStageProps> = ({ enemies, selectedId, onSelectEnemy }) => {
  return (
    <div className="flex-1 w-full relative overflow-y-auto overflow-x-hidden custom-scrollbar p-4 md:p-8 flex items-center justify-center">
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
