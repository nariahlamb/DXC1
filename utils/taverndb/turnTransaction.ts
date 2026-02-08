import { LogEntry, TavernCommand } from '../../types';

export interface CommandApplyResult<TState> {
  newState: TState;
  logs: LogEntry[];
  hasError?: boolean;
}

export interface TurnTransactionResult<TState> extends CommandApplyResult<TState> {
  rolledBack: boolean;
}

interface TurnTransactionOptions {
  forceAtomic?: boolean;
  transactionalActions?: Iterable<string>;
}

const DEFAULT_TRANSACTIONAL_ACTIONS = new Set([
  'set_encounter_rows',
  'upsert_battle_map_rows',
  'set_map_visuals',
  'set_initiative',
  'consume_dice_rows',
  'refill_dice_pool',
  'roll_dice_check',
  'set_action_economy',
  'spend_action_resource',
  'resolve_attack_check',
  'resolve_saving_throw',
  'resolve_damage_roll',
  'append_combat_resolution'
]);

const ERROR_LOG_PATTERN = /失败|异常|错误|invalid|missing|out of bounds/i;

const normalizeAction = (cmd: TavernCommand) =>
  String((cmd as any)?.action ?? (cmd as any)?.type ?? (cmd as any)?.command ?? (cmd as any)?.mode ?? '')
    .trim()
    .toLowerCase();

const getTransactionMarker = (cmd: TavernCommand) => {
  const marker =
    (cmd as any)?.transactionId
    ?? (cmd as any)?.txId
    ?? (cmd as any)?.turnId
    ?? (cmd as any)?.turn
    ?? (cmd as any)?.回合;

  if (marker === undefined || marker === null || marker === '') return '';
  return String(marker);
};

const shouldUseTransaction = (
  commands: TavernCommand[],
  options: TurnTransactionOptions
) => {
  if (commands.length <= 1) return false;
  if (options.forceAtomic) return true;

  if (commands.some((cmd) => (cmd as any)?.atomic === true || (cmd as any)?.transaction === true)) {
    return true;
  }

  const markerSet = new Set(commands.map(getTransactionMarker).filter(Boolean));
  if (markerSet.size > 0) return true;

  const actionSet = options.transactionalActions
    ? new Set(Array.from(options.transactionalActions, (item) => String(item).trim().toLowerCase()))
    : DEFAULT_TRANSACTIONAL_ACTIONS;

  const transactionalCount = commands.reduce((count, cmd) => {
    return actionSet.has(normalizeAction(cmd)) ? count + 1 : count;
  }, 0);

  return transactionalCount > 1;
};

const hasApplyError = <TState>(result: CommandApplyResult<TState>) => {
  if (result.hasError) return true;
  return (result.logs || []).some((log) => ERROR_LOG_PATTERN.test(String(log?.text || '')));
};

export const applyTurnTransaction = <TState>(
  baseState: TState,
  commands: TavernCommand[],
  applyCommands: (state: TState, cmds: TavernCommand[]) => CommandApplyResult<TState>,
  options: TurnTransactionOptions = {}
): TurnTransactionResult<TState> => {
  if (!Array.isArray(commands) || commands.length === 0) {
    return {
      newState: baseState,
      logs: [],
      hasError: false,
      rolledBack: false
    };
  }

  if (!shouldUseTransaction(commands, options)) {
    return {
      ...applyCommands(baseState, commands),
      rolledBack: false
    };
  }

  const draftState = structuredClone(baseState);
  const applied = applyCommands(draftState, commands);

  if (!hasApplyError(applied)) {
    return {
      ...applied,
      rolledBack: false
    };
  }

  const rollbackLog: LogEntry = {
    id: `sys-${Date.now()}-tx`,
    sender: '系统',
    text: '回合事务回滚：检测到命令批次错误，已撤销本批次状态变更。',
    timestamp: Date.now(),
    type: 'system'
  };

  return {
    newState: baseState,
    logs: [...(applied.logs || []), rollbackLog],
    hasError: true,
    rolledBack: true
  };
};
