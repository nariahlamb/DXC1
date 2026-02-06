import React, { useState, useEffect, useMemo } from 'react';
import { CombatContainer } from '../combat/CombatContainer';
import { BattleStage } from '../combat/BattleStage';
import { ActionDock } from '../combat/ActionDock';
import { BattleTimeline } from '../combat/BattleTimeline';
import { normalizeCombatState } from '../../adapters/combatAdapter';
import { CombatState, CharacterStats, Skill, MagicSpell, InventoryItem, ActionOption } from '../../types';
import { DicePool, EncounterRow, LogOutline, LogSummary, TavernActionOption } from '../../types/extended';

interface CombatPanelProps {
  combatState: CombatState;
  playerStats: CharacterStats;
  skills: Skill[];
  magic: MagicSpell[];
  inventory?: InventoryItem[];
  dicePool?: DicePool;
  actionOptions?: (ActionOption | TavernActionOption)[];
  encounters?: EncounterRow[];
  logSummaries?: LogSummary[];
  logOutlines?: LogOutline[];
  onPlayerAction: (action: 'attack' | 'skill' | 'guard' | 'escape' | 'talk' | 'item', payload?: any) => void;
  onActionOptionSelect?: (text: string) => void;
}

const DicePoolPanel: React.FC<{ dice?: DicePool }> = ({ dice }) => {
  if (!dice || dice.length === 0) return null;
  return (
    <div className="bg-zinc-950/70 border border-zinc-800 rounded-sm p-3 shadow-sm">
      <div className="text-[11px] uppercase tracking-wide text-hestia-blue-300 mb-2">骰池</div>
      <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar pr-1">
        {dice.map(row => (
          <div
            key={row.id}
            className="flex items-center justify-between text-[11px] bg-black/30 border border-zinc-800 rounded px-2 py-1"
          >
            <div className="flex items-center gap-2">
              <span className="text-hestia-blue-300 font-mono uppercase">{row.类型?.toUpperCase() || 'D?'}</span>
              <span className="text-zinc-200 font-semibold">{row.数值}</span>
              {row.用途 && <span className="text-zinc-500">{row.用途}</span>}
            </div>
            {row.已使用 && <span className="text-[10px] text-amber-400">已使用</span>}
          </div>
        ))}
      </div>
    </div>
  );
};

const ActionOptionsPanel: React.FC<{ options?: (ActionOption | TavernActionOption)[]; onSelect?: (text: string) => void }> = ({ options, onSelect }) => {
  if (!options || options.length === 0) return null;
  const renderLabel = (opt: ActionOption | TavernActionOption) => (typeof opt === 'string' ? opt : opt.名称 || opt.id || '行动');
  const renderDesc = (opt: ActionOption | TavernActionOption) => (typeof opt === 'string' ? '' : opt.描述 || '');
  const renderMeta = (opt: ActionOption | TavernActionOption) => {
    if (typeof opt === 'string') return '';
    const cost = opt.消耗;
    if (!cost) return opt.类型 || '';
    const parts = [] as string[];
    if (cost.体力) parts.push(`体力${cost.体力}`);
    if (cost.精神) parts.push(`精神${cost.精神}`);
    if (cost.法利) parts.push(`法利${cost.法利}`);
    if (cost.物品) parts.push(`物品:${cost.物品}`);
    return [opt.类型, parts.join(' / ')].filter(Boolean).join(' · ');
  };
  return (
    <div className="bg-zinc-950/70 border border-zinc-800 rounded-sm p-3 shadow-sm">
      <div className="text-[11px] uppercase tracking-wide text-hestia-blue-300 mb-2">可选行动</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto custom-scrollbar pr-1">
        {options.map((opt, idx) => {
          const label = renderLabel(opt);
          const desc = renderDesc(opt);
          const meta = renderMeta(opt);
          return (
            <button
              type="button"
              key={idx}
              onClick={onSelect ? () => onSelect(desc || label) : undefined}
              className={`w-full text-left bg-black/30 border border-zinc-800 hover:border-hestia-blue-500/60 hover:bg-hestia-blue-950/40 transition-colors rounded px-3 py-2 ${onSelect ? '' : 'cursor-default'}`}
            >
              <div className="text-sm font-semibold text-zinc-100">{label}</div>
              {meta && <div className="text-[11px] text-hestia-blue-300 mt-0.5">{meta}</div>}
              {desc && <div className="text-[11px] text-zinc-400 mt-1 leading-snug">{desc}</div>}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const EncounterPanel: React.FC<{ encounters?: EncounterRow[] }> = ({ encounters }) => {
  if (!encounters || encounters.length === 0) return null;
  return (
    <div className="bg-zinc-950/70 border border-zinc-800 rounded-sm p-3 shadow-sm">
      <div className="text-[11px] uppercase tracking-wide text-hestia-blue-300 mb-2">遭遇</div>
      <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar pr-1">
        {encounters.map(row => (
          <div key={row.id} className="text-[11px] bg-black/30 border border-zinc-800 rounded px-2 py-1">
            <div className="flex justify-between items-center">
              <span className="text-zinc-100 font-semibold">{row.名称}</span>
              <span className="text-hestia-blue-300">{row.类型}</span>
            </div>
            {row.状态 && <div className="text-amber-300 mt-0.5">{row.状态}</div>}
            {row.描述 && <div className="text-zinc-400 mt-0.5 leading-snug">{row.描述}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};

const LogsPanel: React.FC<{ summaries?: LogSummary[]; outlines?: LogOutline[] }> = ({ summaries, outlines }) => {
  if ((!summaries || summaries.length === 0) && (!outlines || outlines.length === 0)) return null;
  return (
    <div className="bg-zinc-950/70 border border-zinc-800 rounded-sm p-3 shadow-sm space-y-2">
      {summaries && summaries.length > 0 && (
        <div>
          <div className="text-[11px] uppercase tracking-wide text-hestia-blue-300 mb-1">日志摘要</div>
          <div className="space-y-1 max-h-24 overflow-y-auto custom-scrollbar pr-1">
            {summaries.map((s, idx) => (
              <div key={idx} className="text-[11px] bg-black/30 border border-zinc-800 rounded px-2 py-1">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-100">回合 {s.回合}</span>
                  <span className="text-zinc-500">{s.时间}</span>
                </div>
                <div className="text-zinc-300 leading-snug">{s.摘要}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      {outlines && outlines.length > 0 && (
        <div>
          <div className="text-[11px] uppercase tracking-wide text-hestia-blue-300 mb-1">日志大纲</div>
          <div className="space-y-1 max-h-24 overflow-y-auto custom-scrollbar pr-1">
            {outlines.map((o, idx) => (
              <div key={idx} className="text-[11px] bg-black/30 border border-zinc-800 rounded px-2 py-1">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-100">{o.标题}</span>
                  <span className="text-zinc-500">{o.章节}</span>
                </div>
                <div className="text-zinc-400 leading-snug truncate">{o.事件列表?.join(' / ')}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const CombatPanel: React.FC<CombatPanelProps> = ({
  combatState,
  playerStats,
  skills,
  magic,
  inventory = [],
  dicePool,
  actionOptions,
  encounters,
  logSummaries,
  logOutlines,
  onPlayerAction,
  onActionOptionSelect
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

  const initiativeUnitNames = useMemo(() => {
    const names: Record<string, string> = {};
    combatState.地图?.forEach(row => {
      names[row.UNIT_ID] = row.名称;
    });
    enemies.forEach(e => {
      names[e.id] = e.name;
    });
    return names;
  }, [combatState.地图, enemies]);

  const hasMapData = !!(combatState.视觉 && combatState.地图 && combatState.地图.length > 0);

  return (
    <CombatContainer>

      {/* Top Layer: Logs & HUD elements */}
      <BattleTimeline
        logs={logs}
        initiative={{
          order: combatState.initiative_order,
          current: combatState.current_actor ?? null,
          unitNames: initiativeUnitNames
        }}
      />

      {/* Center: The Battlefield */}
      <BattleStage
        enemies={enemies}
        selectedId={selectedEnemyId}
        onSelectEnemy={setSelectedEnemyId}
        mapVisuals={combatState.视觉}
        battleMap={combatState.地图}
        missingMapHint={!hasMapData}
      />

      {/* Info Panels */}
      <div className="w-full px-4 md:px-6 py-3 bg-zinc-950/70 border-t border-zinc-900">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <DicePoolPanel dice={dicePool} />
          <ActionOptionsPanel options={actionOptions} onSelect={onActionOptionSelect} />
          <EncounterPanel encounters={encounters} />
          <LogsPanel summaries={logSummaries} outlines={logOutlines} />
        </div>
        {!hasMapData && (
          <div className="mt-3 text-[12px] text-amber-300 bg-amber-900/20 border border-amber-700/40 rounded-sm px-3 py-2">
            战斗地图数据缺失（视觉/位置），显示卡片视图。请确保 TavernDB 返回 视觉 与 地图 字段以启用战术地图。
          </div>
        )}
      </div>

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
