import React, { useState, useEffect, useMemo } from 'react';
import { CombatContainer } from '../combat/CombatContainer';
import { BattleStage } from '../combat/BattleStage';
import { ActionDock } from '../combat/ActionDock';
import { BattleTimeline } from '../combat/BattleTimeline';
import { normalizeCombatState } from '../../adapters/combatAdapter';
import { CombatState, CharacterStats, Skill, MagicSpell, InventoryItem } from '../../types';

interface CombatPanelProps {
  combatState: CombatState;
  playerStats: CharacterStats;
  skills: Skill[];
  magic: MagicSpell[];
  inventory?: InventoryItem[];
  onPlayerAction: (action: 'attack' | 'skill' | 'guard' | 'escape' | 'talk' | 'item', payload?: any) => void;
}

export const CombatPanel: React.FC<CombatPanelProps> = ({
  combatState,
  playerStats,
  skills,
  magic,
  inventory = [],
  onPlayerAction
}) => {
  // Normalize Data
  const enemies = useMemo(() =>
    normalizeCombatState(combatState, playerStats.等级),
    [combatState, playerStats.等级]
  );

  const logs = useMemo(() =>
    combatState.战斗记录 || [],
    [combatState.战斗记录]
  );

  // Local State
  const [selectedEnemyId, setSelectedEnemyId] = useState<string | null>(null);

  // Auto-select first enemy if none selected or selection invalid
  useEffect(() => {
    if (enemies.length > 0) {
      if (!selectedEnemyId || !enemies.find(e => e.id === selectedEnemyId)) {
        setSelectedEnemyId(enemies[0].id);
      }
    } else {
      setSelectedEnemyId(null);
    }
  }, [enemies, selectedEnemyId]);

  // Action Handler Wrapper
  const handleAction = (action: 'attack' | 'skill' | 'guard' | 'escape' | 'talk' | 'item', payload?: any) => {
    const selectedEnemy = enemies.find(e => e.id === selectedEnemyId);

    // Inject target info if applicable
    const finalPayload = selectedEnemy && ['attack', 'skill'].includes(action)
      ? { ...(payload || {}), targetId: selectedEnemy.id, targetName: selectedEnemy.name }
      : payload;

    onPlayerAction(action, finalPayload);
  };

  return (
    <CombatContainer>

      {/* Top Layer: Logs & HUD elements can go here */}
      <BattleTimeline logs={logs} />

      {/* Center: The Battlefield */}
      <BattleStage
        enemies={enemies}
        selectedId={selectedEnemyId}
        onSelectEnemy={setSelectedEnemyId}
        mapVisuals={combatState.视觉}
        battleMap={combatState.地图}
      />

      {/* Bottom: Controls & Player Status */}
      <ActionDock
        playerStats={playerStats}
        skills={skills}
        magic={magic}
        inventory={inventory}
        onAction={handleAction}
      />

    </CombatContainer>
  );
};
