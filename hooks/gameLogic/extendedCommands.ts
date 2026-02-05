import { GameState } from '../../types/gamestate';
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
    validateSchema
} from '../../utils/contracts';
import type { BattleMapRow } from '../../types/combat';
import type { DiceRow, TavernActionOption as ActionOption, LogSummary, LogOutline } from '../../types/extended';

// Extended command handlers for TavernDB-style commands

export function handleSetEncounterRows(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    if (!Array.isArray(value)) {
        return { success: false, error: 'set_encounter_rows requires array value' };
    }

    const validatedRows = value.map(row => validateSchema(EncounterRowSchema, row));
    const errors = validatedRows.filter(r => !r.success);

    if (errors.length > 0) {
        console.warn('set_encounter_rows validation errors:', errors.map(e => 'error' in e ? e.error : ''));
        return { success: false, error: `Validation failed for ${errors.length} rows` };
    }

    state.遭遇 = validatedRows.map(r => (r as any).data);
    return { success: true };
}

export function handleUpsertBattleMapRows(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    if (!Array.isArray(value)) {
        return { success: false, error: 'upsert_battle_map_rows requires array value' };
    }

    const validatedRows = value.map(row => validateSchema(BattleMapRowUpsertSchema, row));
    const errors = validatedRows.filter(r => !r.success);

    if (errors.length > 0) {
        console.warn('upsert_battle_map_rows validation errors:', errors.map(e => 'error' in e ? e.error : ''));
        return { success: false, error: `Validation failed for ${errors.length} rows` };
    }

    const newRows = validatedRows.map(r => (r as any).data as BattleMapRow);

    // Ensure battle map array exists
    if (!state.战斗.地图) {
        state.战斗.地图 = [];
    }

    // Upsert logic: merge by UNIT_ID
    newRows.forEach(newRow => {
        const existingIndex = state.战斗.地图!.findIndex(
            (existing) => existing.UNIT_ID === newRow.UNIT_ID
        );
        if (existingIndex >= 0) {
            // Update existing
            state.战斗.地图![existingIndex] = { ...state.战斗.地图![existingIndex], ...newRow };
        } else {
            // Insert new
            state.战斗.地图!.push(newRow);
        }
    });

    return { success: true };
}

export function handleSetMapVisuals(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    const validation = validateSchema(MapVisualsSchema, value);

    if (!validation.success) {
        console.warn('set_map_visuals validation error:', (validation as any).error);
        return { success: false, error: (validation as any).error };
    }

    state.战斗.视觉 = (validation as any).data;
    return { success: true };
}

export function handleConsumeDiceRows(
    state: GameState,
    value: unknown
): { success: boolean; error?: string; consumed?: DiceRow[] } {
    // value can be: { ids: string[] } or { count: number }
    const payload = value as any;

    if (!state.骰池) {
        state.骰池 = [];
    }

    let consumed: DiceRow[] = [];

    if (Array.isArray(payload?.ids)) {
        // Consume by IDs
        const idSet = new Set(payload.ids);
        consumed = state.骰池.filter(die => idSet.has(die.id));
        state.骰池 = state.骰池.filter(die => !idSet.has(die.id));
    } else if (typeof payload?.count === 'number' && payload.count > 0) {
        // Consume first N dice
        consumed = state.骰池.slice(0, payload.count);
        state.骰池 = state.骰池.slice(payload.count);
    } else {
        return { success: false, error: 'consume_dice_rows requires ids array or count number' };
    }

    // Mark consumed dice as 已使用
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
            state.社交[index] = { ...state.社交[index], ...npc };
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
        if (item.id) {
            index = state.背包.findIndex(existing => existing.id === item.id);
        } else {
            index = state.背包.findIndex(existing => existing.名称 === item.名称);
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
