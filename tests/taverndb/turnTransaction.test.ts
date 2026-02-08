import { describe, expect, it } from 'vitest';
import { applyTurnTransaction } from '../../utils/taverndb/turnTransaction';
import { TavernCommand } from '../../types';

describe('turn transaction', () => {
  it('rolls back when transactional command batch has errors', () => {
    const initialState = { hp: 10, mode: 'combat' };
    const commands: TavernCommand[] = [
      { action: 'set_action_economy', value: { 回合: 3, 资源: [] } },
      { action: 'resolve_attack_check', value: { 行动者: 'A' } }
    ];

    const result = applyTurnTransaction(initialState, commands, () => ({
      newState: { hp: 0, mode: 'combat' },
      hasError: true,
      logs: [
        {
          id: 'sys-1',
          sender: '系统',
          text: '指令验证失败 [resolve_attack_check]: invalid payload',
          timestamp: Date.now(),
          type: 'system'
        }
      ]
    }));

    expect(result.rolledBack).toBe(true);
    expect(result.newState).toEqual(initialState);
    expect(result.logs.some((log) => String(log.text).includes('回合事务回滚'))).toBe(true);
  });

  it('keeps non-transactional command result even when command has errors', () => {
    const initialState = { location: 'A' };
    const commands: TavernCommand[] = [
      { action: 'set', key: 'gameState.当前地点', value: 'B' }
    ];

    const result = applyTurnTransaction(initialState, commands, () => ({
      newState: { location: 'B' },
      hasError: true,
      logs: [
        {
          id: 'sys-2',
          sender: '系统',
          text: '路径更新失败',
          timestamp: Date.now(),
          type: 'system'
        }
      ]
    }));

    expect(result.rolledBack).toBe(false);
    expect(result.newState).toEqual({ location: 'B' });
  });

  it('rolls back when transaction marker is provided', () => {
    const initialState = { turn: 2, stamina: 10 };
    const commands = [
      { action: 'set', key: 'gameState.角色.体力', value: 5, transactionId: 'turn-2' },
      { action: 'set', key: 'gameState.角色.精神力', value: 0, transactionId: 'turn-2' }
    ] as TavernCommand[];

    const result = applyTurnTransaction(initialState, commands, () => ({
      newState: { turn: 2, stamina: 5 },
      hasError: true,
      logs: []
    }));

    expect(result.rolledBack).toBe(true);
    expect(result.newState).toEqual(initialState);
  });
});
