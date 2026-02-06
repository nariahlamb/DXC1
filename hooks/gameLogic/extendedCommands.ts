import type { GameState } from '../../types/gamestate';
import {
    EncounterRowSchema,
    BattleMapRowSchema,
    MapVisualsSchema,
    DiceRowSchema,
    ActionOptionSchema,
    LogSummarySchema,
    LogOutlineSchema,
    NPCTavernDBSchema,
    InventoryItemTavernDBSchema,
    BattleMapRowUpsertSchema,
    EnemySchema,
    InitiativeSchema,
    validateSchema
} from '../../utils/contracts';
import type { BattleMapRow } from '../../types/combat';
import type { DiceRow, TavernActionOption as ActionOption, LogSummary, LogOutline } from '../../types/extended';
import { z } from 'zod'; // A-005 FIX: Import z for inline schema validation

// Helper: push user-visible system message if available
const pushMsg = (pushSystemMessage: ((msg: string) => void) | undefined, msg: string) => {
    if (pushSystemMessage) pushSystemMessage(msg);
    return msg;
};

export function handleSetEncounterRows(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string } {
    if (!Array.isArray(value)) {
        const msg = 'set_encounter_rows requires array value';
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const validatedRows = value.map(row => validateSchema(EncounterRowSchema, row));
    const errors = validatedRows.filter(r => !r.success);

    if (errors.length > 0) {
        const msg = `Validation failed for ${errors.length} rows`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    state.遭遇 = validatedRows.map(r => (r as any).data);
    return { success: true };
}

export function handleUpsertBattleMapRows(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string } {
    if (!Array.isArray(value)) {
        const msg = pushMsg(pushSystemMessage, 'upsert_battle_map_rows requires array value');
        return { success: false, error: msg };
    }

    const validatedRows = value.map(row => validateSchema(BattleMapRowUpsertSchema, row));
    const errors = validatedRows.filter(r => !r.success);

    if (errors.length > 0) {
        const details = errors.map(e => ('error' in e ? e.error : '')).join('; ');
        const msg = pushMsg(pushSystemMessage, `Validation failed: ${details}`);
        return { success: false, error: msg };
    }

    const newRows = validatedRows.map(r => (r as any).data as BattleMapRow);

    if (!state.战斗.地图) {
        state.战斗.地图 = [];
    }

    const width = state.战斗?.视觉?.地图尺寸?.宽度;
    const height = state.战斗?.视觉?.地图尺寸?.高度;
    const seen = new Set<string>();

    for (const row of newRows) {
        if (seen.has(row.UNIT_ID)) {
            const msg = pushMsg(pushSystemMessage, `Duplicate UNIT_ID in payload: ${row.UNIT_ID}`);
            return { success: false, error: msg };
        }
        seen.add(row.UNIT_ID);
        if (typeof width === 'number' && typeof height === 'number') {
            if (row.位置?.x < 0 || row.位置?.y < 0 || row.位置?.x >= width || row.位置?.y >= height) {
                const msg = pushMsg(pushSystemMessage, `坐标超出地图范围 (${row.UNIT_ID} @ ${row.位置?.x},${row.位置?.y})`);
                return { success: false, error: msg };
            }
        }
    }

    newRows.forEach(newRow => {
        const existingIndex = state.战斗.地图!.findIndex(
            (existing) => existing.UNIT_ID === newRow.UNIT_ID
        );
        if (existingIndex >= 0) {
            const existing = state.战斗.地图![existingIndex];
            state.战斗.地图![existingIndex] = {
                ...existing,
                ...newRow,
                位置: newRow.位置 ? { ...existing.位置, ...newRow.位置 } : existing.位置,
                生命值: newRow.生命值 ? { ...existing.生命值, ...newRow.生命值 } : existing.生命值
            };
        } else {
            state.战斗.地图!.push(newRow);
        }
    });

    return { success: true };
}

export function handleSetMapVisuals(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string } {
    const validation = validateSchema(MapVisualsSchema, value);

    if (!validation.success) {
        const msg = (validation as any).error;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    state.战斗.视觉 = (validation as any).data;
    return { success: true };
}

export function handleConsumeDiceRows(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string; consumed?: DiceRow[] } {
    const payloadSchema = z.union([
        z.object({ ids: z.array(z.string()) }),
        z.object({ count: z.number().min(1) })
    ]);

    const payloadValidation = validateSchema(payloadSchema, value);
    if (!payloadValidation.success) {
        const msg = `Invalid payload: ${(payloadValidation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = value as any;

    if (!state.骰池) {
        state.骰池 = [];
    }

    let consumed: DiceRow[] = [];

    if (Array.isArray(payload?.ids)) {
        const idSet = new Set(payload.ids);
        consumed = state.骰池.filter(die => idSet.has(die.id));
        state.骰池 = state.骰池.filter(die => !idSet.has(die.id));
    } else if (typeof payload?.count === 'number' && payload.count > 0) {
        consumed = state.骰池.slice(0, payload.count);
        state.骰池 = state.骰池.slice(payload.count);
    } else {
        const msg = 'consume_dice_rows requires ids array or count number';
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    if (!consumed || consumed.length === 0) {
        const msg = 'consume_dice_rows 未找到可消费的骰子';
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    consumed.forEach(die => {
        die.已使用 = true;
    });

    return { success: true, consumed };
}

export function handleAppendLogSummary(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    const validation = validateSchema(LogSummarySchema, value);

    if (!validation.success) {
        console.warn('append_log_summary validation error:', (validation as any).error);
        return { success: false, error: (validation as any).error };
    }

    if (!state.日志摘要) {
        state.日志摘要 = [];
    }

    state.日志摘要.push((validation as any).data);
    return { success: true };
}

export function handleAppendLogOutline(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    const validation = validateSchema(LogOutlineSchema, value);

    if (!validation.success) {
        console.warn('append_log_outline validation error:', (validation as any).error);
        return { success: false, error: (validation as any).error };
    }

    if (!state.日志大纲) {
        state.日志大纲 = [];
    }

    state.日志大纲.push((validation as any).data);
    return { success: true };
}

export function handleSetActionOptions(
    state: GameState,
    value: unknown,
    settings?: { enableActionOptions?: boolean }
): { success: boolean; error?: string } {
    // Gate this feature if not enabled in settings
    if (settings && !settings.enableActionOptions) {
        console.warn('set_action_options: feature disabled in settings');
        return { success: false, error: 'Action options feature is disabled' };
    }

    if (!Array.isArray(value)) {
        return { success: false, error: 'set_action_options requires array value' };
    }

    const validatedOptions = value.map(opt => validateSchema(ActionOptionSchema, opt));
    const errors = validatedOptions.filter(r => !r.success);

    if (errors.length > 0) {
        console.warn('set_action_options validation errors:', errors.map(e => 'error' in e ? e.error : ''));
        return { success: false, error: `Validation failed for ${errors.length} options` };
    }

    state.可选行动列表 = validatedOptions.map(r => (r as any).data as ActionOption);
    return { success: true };
}

export function handleUpsertNPC(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    if (!Array.isArray(value)) {
        return { success: false, error: 'upsert_npc requires array value' };
    }

    const validatedRows = value.map(row => validateSchema(NPCTavernDBSchema, row));
    const errors = validatedRows.filter(r => !r.success);

    if (errors.length > 0) {
        console.warn('upsert_npc validation errors:', errors.map(e => 'error' in e ? e.error : ''));
        return { success: false, error: `Validation failed for ${errors.length} NPCs` };
    }

    const newNPCs = validatedRows.map(r => (r as any).data);

    if (!state.社交) {
        state.社交 = [];
    }

    newNPCs.forEach(npc => {
        const index = state.社交.findIndex(existing => existing.id === npc.id);
        if (index >= 0) {
            // A-006 FIX: Apply defaults first, then spread npc to avoid overwriting with undefined
            state.社交[index] = {
                记忆: state.社交[index].记忆 || [],
                好感度: state.社交[index].好感度 ?? 0,
                关系状态: state.社交[index].关系状态 || '普通',
                种族: state.社交[index].种族 || '未知',
                眷族: state.社交[index].眷族 || '无',
                身份: state.社交[index].身份 || '未知',
                ...state.社交[index],
                ...npc
            };
        } else {
            const newConfidant = {
                记忆: [],
                好感度: 0,
                关系状态: '普通',
                种族: '未知',
                眷族: '无',
                身份: '未知',
                ...npc
            };
            state.社交.push(newConfidant as any);
        }
    });

    return { success: true };
}

export function handleUpsertInventory(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    if (!Array.isArray(value)) {
        return { success: false, error: 'upsert_inventory requires array value' };
    }

    const validatedItems = value.map(item => validateSchema(InventoryItemTavernDBSchema, item));
    const errors = validatedItems.filter(r => !r.success);

    if (errors.length > 0) {
        console.warn('upsert_inventory validation errors:', errors.map(e => 'error' in e ? e.error : ''));
        return { success: false, error: `Validation failed for ${errors.length} items` };
    }

    const newItems = validatedItems.map(r => (r as any).data);

    if (!state.背包) {
        state.背包 = [];
    }

    newItems.forEach(item => {
        let index = -1;
        // A-007 FIX: Match by both 名称 AND 品质 to prevent item loss when qualities differ
        if (item.id) {
            index = state.背包.findIndex(existing => existing.id === item.id);
        } else {
            index = state.背包.findIndex(existing =>
                existing.名称 === item.名称 &&
                (existing.品质 === item.品质 || (!existing.品质 && !item.品质))
            );
        }

        if (index >= 0) {
            state.背包[index] = { ...state.背包[index], ...item };
        } else {
            const newItem = {
                id: item.id || crypto.randomUUID(),
                数量: 1,
                描述: '',
                类型: '杂项',
                ...item
            };
            state.背包.push(newItem as any);
        }
    });

    return { success: true };
}

export function handleSetInitiative(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string } {
    const validation = validateSchema(InitiativeSchema, value);
    if (!validation.success) {
        const msg = (validation as any).error;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const { initiative_order, current_actor, unit_names } = (validation as any).data;

    if (initiative_order && state.战斗?.地图) {
        const mapIds = new Set(state.战斗.地图.map(row => row.UNIT_ID));
        const missing = initiative_order.filter(id => !mapIds.has(id));
        if (missing.length > 0) {
            pushSystemMessage?.(`initiative_order contains unknown UNIT_ID: ${missing.join(', ')}`);
        }
    }

    if (!state.战斗) {
        state.战斗 = {} as any;
    }
    state.战斗.initiative_order = initiative_order;
    state.战斗.current_actor = current_actor;
    if (unit_names) {
        (state.战斗 as any).unit_names = unit_names;
    }

    return { success: true };
}
