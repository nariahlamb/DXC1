import type { GameState } from '../../types/gamestate';
import {
    EncounterRowSchema,
    MapVisualsSchema,
    ActionOptionSchema,
    LogSummarySchema,
    LogOutlineSchema,
    NPCTavernDBSchema,
    InventoryItemTavernDBSchema,
    BattleMapRowUpsertSchema,
    DicePoolRefillSchema,
    RollDiceCheckSchema,
    ActionEconomySchema,
    SpendActionResourceSchema,
    ResolveAttackCheckSchema,
    ResolveSavingThrowSchema,
    ResolveDamageRollSchema,
    InitiativeSchema,
    CombatResolutionEventSchema,
    validateSchema
} from '../../utils/contracts';
import type { BattleMapRow } from '../../types/combat';
import type {
    DiceRow,
    TavernActionOption as ActionOption,
    LogSummary,
    LogOutline,
    CombatResolutionEvent,
    DicePoolRefillPayload,
    RollDiceCheckPayload,
    DiceType,
    SetActionEconomyPayload,
    SpendActionResourcePayload,
    ResolveAttackCheckPayload,
    ResolveSavingThrowPayload,
    ResolveDamageRollPayload
} from '../../types/extended';
import {
    rollD20Check,
    rollDiceExpression,
    rollStandardDie,
    STANDARD_DICE_TYPES,
    parseDiceExpression
} from '../../utils/diceEngine';
import { z } from 'zod'; // A-005 FIX: Import z for inline schema validation

// Helper: push user-visible system message if available
const pushMsg = (pushSystemMessage: ((msg: string) => void) | undefined, msg: string) => {
    if (pushSystemMessage) pushSystemMessage(msg);
    return msg;
};

const nowTag = () => Date.now().toString(36);
const randomTag = () => Math.random().toString(36).slice(2, 8);
const makeDiceId = () => `Die_${nowTag()}_${randomTag()}`;
const makeResolutionId = () => `Res_${nowTag()}_${randomTag()}`;

const consumeDiceFromPoolByType = (
    state: GameState,
    type: DiceType,
    amount: number
): DiceRow[] => {
    if (!state.骰池 || !Array.isArray(state.骰池) || amount <= 0) return [];
    const consumed: DiceRow[] = [];
    const remaining: DiceRow[] = [];

    for (const row of state.骰池) {
        if (row.类型 === type && consumed.length < amount) {
            consumed.push({ ...row, 已使用: true });
            continue;
        }
        remaining.push(row);
    }

    state.骰池 = remaining;
    return consumed;
};

const diceTypeBySides = (sides: number): DiceType | null => {
    const mapping: Record<number, DiceType> = {
        4: 'd4',
        6: 'd6',
        8: 'd8',
        10: 'd10',
        12: 'd12',
        20: 'd20',
        100: 'd100'
    };
    return mapping[sides] || null;
};

const consumeByDiceExpression = (
    state: GameState,
    expression: string
): number[] | null => {
    const parsed = parseDiceExpression(expression);
    if (!parsed || parsed.count <= 0) return [];
    const type = diceTypeBySides(parsed.sides);
    if (!type) return null;
    const consumed = consumeDiceFromPoolByType(state, type, parsed.count);
    if (consumed.length < parsed.count) return null;
    return consumed.map(row => row.数值);
};

const ensureCombatResolutionStore = (state: GameState) => {
    if (!state.战斗) state.战斗 = {} as any;
    if (!state.战斗.判定事件) state.战斗.判定事件 = [];
};

const pushCombatEvent = (state: GameState, event: CombatResolutionEvent) => {
    ensureCombatResolutionStore(state);
    state.战斗.判定事件!.push(event);
    if (state.战斗.判定事件!.length > 60) {
        state.战斗.判定事件 = state.战斗.判定事件!.slice(-60);
    }
};

const applyDamageToUnit = (
    state: GameState,
    targetUnitId: string | undefined,
    damage: number
): { before?: number; after?: number } => {
    if (!targetUnitId || !state.战斗?.地图 || !Number.isFinite(damage) || damage <= 0) {
        return {};
    }
    const target = state.战斗.地图.find(row => row.UNIT_ID === targetUnitId);
    if (!target?.生命值) return {};
    const before = target.生命值.当前;
    const after = Math.max(0, before - Math.floor(damage));
    target.生命值.当前 = after;
    return { before, after };
};

const LEGACY_BATTLEMAP_TYPES = new Set(['config', 'token', 'wall', 'terrain', 'zone']);

const toFiniteInt = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value);
    if (typeof value === 'string') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return Math.round(parsed);
    }
    return null;
};

const parseObjectLike = (value: unknown): Record<string, any> | null => {
    if (!value) return null;
    if (typeof value === 'object') return value as Record<string, any>;
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch {
            return null;
        }
    }
    return null;
};

const parseLegacyPoint = (value: unknown): { x: number; y: number } | null => {
    if (typeof value === 'string') {
        const tupleMatch = value.trim().match(/^\(?\s*(-?\d+)\s*[,，]\s*(-?\d+)\s*\)?$/);
        if (tupleMatch) {
            const x = Number(tupleMatch[1]);
            const y = Number(tupleMatch[2]);
            if (Number.isFinite(x) && Number.isFinite(y)) {
                return { x: Math.round(x), y: Math.round(y) };
            }
        }
    }
    const obj = parseObjectLike(value);
    if (!obj) return null;
    const x = toFiniteInt(obj.x ?? obj.X ?? obj.col ?? obj.Col ?? obj.column ?? obj.列);
    const y = toFiniteInt(obj.y ?? obj.Y ?? obj.row ?? obj.Row ?? obj.行);
    if (x === null || y === null) return null;
    return { x, y };
};

const parseLegacySize = (value: unknown): { w: number; h: number } | null => {
    if (typeof value === 'string') {
        const sizeMatch = value.trim().match(/^(\d+)\s*[xX×]\s*(\d+)$/);
        if (sizeMatch) {
            const w = Number(sizeMatch[1]);
            const h = Number(sizeMatch[2]);
            if (Number.isFinite(w) && Number.isFinite(h)) {
                return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
            }
        }
    }
    const obj = parseObjectLike(value);
    if (!obj) return null;
    const w = toFiniteInt(obj.w ?? obj.W ?? obj.width ?? obj.宽度);
    const h = toFiniteInt(obj.h ?? obj.H ?? obj.height ?? obj.高度);
    if (w === null || h === null) return null;
    return { w: Math.max(1, w), h: Math.max(1, h) };
};

const parseLegacyMapSize = (value: unknown): { 宽度: number; 高度: number } | null => {
    if (typeof value === 'string') {
        const sizeMatch = value.trim().match(/^(\d+)\s*[xX×]\s*(\d+)$/);
        if (sizeMatch) {
            const width = Number(sizeMatch[1]);
            const height = Number(sizeMatch[2]);
            if (Number.isFinite(width) && Number.isFinite(height)) {
                return { 宽度: Math.max(1, Math.round(width)), 高度: Math.max(1, Math.round(height)) };
            }
        }
    }
    const obj = parseObjectLike(value);
    if (!obj) return null;
    const width = toFiniteInt(obj.w ?? obj.W ?? obj.width ?? obj.宽度 ?? obj.x);
    const height = toFiniteInt(obj.h ?? obj.H ?? obj.height ?? obj.高度 ?? obj.y);
    if (width === null || height === null) return null;
    return { 宽度: Math.max(1, width), 高度: Math.max(1, height) };
};

const parseLegacyHp = (row: Record<string, any>): { 当前: number; 最大: number } | undefined => {
    const hpObj = parseObjectLike(row.生命值 ?? row.hp ?? row.HP);
    const current = toFiniteInt(hpObj?.当前 ?? hpObj?.current ?? hpObj?.cur ?? row.当前生命 ?? row.currentHp ?? row.hpCurrent);
    const max = toFiniteInt(hpObj?.最大 ?? hpObj?.max ?? row.最大生命 ?? row.maxHp ?? row.hpMax);
    if (current === null || max === null) return undefined;
    return { 当前: Math.max(0, current), 最大: Math.max(1, max) };
};

const parseLegacyEffects = (row: Record<string, any>): string[] => {
    const source = row.状态效果 ?? row.effects ?? row.effect ?? row.效果 ?? row.BUFFS ?? row.DEBUFFS ?? row.tactical;
    if (Array.isArray(source)) return source.map(item => String(item)).filter(Boolean).slice(0, 6);
    if (typeof source === 'string' && source.trim()) {
        return source.split(/[;,，；|/]/g).map(item => item.trim()).filter(Boolean).slice(0, 6);
    }
    return [];
};

const normalizeLegacyIcon = (raw: unknown): string | undefined => {
    if (typeof raw !== 'string') return undefined;
    const icon = raw.trim();
    if (!icon) return undefined;
    if (/^(https?:\/\/|data:)/i.test(icon)) return icon;
    const diceBearMatch = icon.match(/^([a-z0-9_-]+)\s*:\s*(.+)$/i);
    if (diceBearMatch) {
        const style = diceBearMatch[1];
        const seed = encodeURIComponent(diceBearMatch[2].trim());
        return `https://api.dicebear.com/9.x/${style}/svg?seed=${seed}`;
    }
    return icon;
};

const normalizeLegacyUnitType = (legacyType: string, row: Record<string, any>): BattleMapRow['类型'] => {
    const lower = legacyType.toLowerCase();
    if (lower === 'wall') return '障碍物';
    if (lower === 'terrain' || lower === 'zone') return '地形';
    if (lower === 'token') {
        const hints = [
            row.阵营,
            row.faction,
            row.side,
            row.单位类型,
            row.单位名称,
            row.名称,
            row.name,
            row.UNIT_ID,
            row.id
        ].filter(Boolean).join(' ').toLowerCase();
        if (/(player|pc|main|主角|玩家)/.test(hints)) return '玩家';
        if (/(ally|friend|companion|友方|同伴|队友|随从)/.test(hints)) return '友方';
        if (/(enemy|mob|hostile|敌|怪)/.test(hints)) return '敌人';
        return '其他';
    }
    if (legacyType === '玩家' || legacyType === '敌人' || legacyType === '友方' || legacyType === '障碍物' || legacyType === '地形' || legacyType === '其他') {
        return legacyType;
    }
    return '其他';
};

const normalizeLegacyStatus = (row: Record<string, any>): BattleMapRow['状态'] | undefined => {
    const raw = String(row.状态 ?? row.status ?? '').trim();
    if (!raw) return undefined;
    if (raw === '正常' || raw === '倒地' || raw === '死亡' || raw === '隐身' || raw === '其他') return raw;
    if (/dead|killed|死亡/.test(raw.toLowerCase())) return '死亡';
    if (/down|倒地/.test(raw.toLowerCase())) return '倒地';
    if (/stealth|invisible|隐/.test(raw.toLowerCase())) return '隐身';
    return '其他';
};

const normalizeBattleMapPayload = (
    rows: unknown[]
): { normalizedRows: unknown[]; mapSize?: { 宽度: number; 高度: number }; errors: string[] } => {
    const normalizedRows: unknown[] = [];
    const errors: string[] = [];
    let mapSize: { 宽度: number; 高度: number } | undefined;

    rows.forEach((rawRow, index) => {
        if (!rawRow || typeof rawRow !== 'object') {
            normalizedRows.push(rawRow);
            return;
        }

        const row = rawRow as Record<string, any>;
        const legacyType = String(row.类型 ?? row.type ?? '').trim();
        const looksLikeLegacy = LEGACY_BATTLEMAP_TYPES.has(legacyType.toLowerCase())
            || ('单位名称' in row && '坐标' in row)
            || ('Token' in row && ('坐标' in row || '位置' in row || 'position' in row));

        if (!looksLikeLegacy) {
            normalizedRows.push(rawRow);
            return;
        }

        if (legacyType.toLowerCase() === 'config') {
            const parsedSize = parseLegacyMapSize(row.坐标 ?? row.位置 ?? row.position ?? row.大小 ?? row.size);
            if (!parsedSize) {
                errors.push(`Config 行 ${index + 1} 缺少合法地图尺寸`);
                return;
            }
            mapSize = parsedSize;
            return;
        }

        const position = parseLegacyPoint(row.坐标 ?? row.位置 ?? row.position);
        if (!position) {
            errors.push(`行 ${index + 1} 缺少合法坐标`);
            return;
        }

        const legacySize = parseLegacySize(row.大小 ?? row.size ?? row.尺寸);
        const unitName = String(row.单位名称 ?? row.名称 ?? row.name ?? row.UNIT_ID ?? row.id ?? `单位_${index + 1}`).trim();
        const unitIdCandidate = row.UNIT_ID ?? row.id ?? row.单位ID ?? unitName ?? `UNIT_${index + 1}`;
        const unitId = String(unitIdCandidate).trim();
        if (!unitId) {
            errors.push(`行 ${index + 1} 缺少 UNIT_ID`);
            return;
        }

        const hp = parseLegacyHp(row);
        const status = normalizeLegacyStatus(row);
        const effects = parseLegacyEffects(row);
        const icon = normalizeLegacyIcon(row.Token ?? row.token ?? row.图标 ?? row.icon);
        const descParts = [row.描述, row.description, row.tactical, row.效果].filter(Boolean).map(item => String(item).trim()).filter(Boolean);
        const normalizedRow: any = {
            UNIT_ID: unitId,
            名称: unitName || unitId,
            类型: normalizeLegacyUnitType(legacyType, row),
            位置: position
        };

        if (status) normalizedRow.状态 = status;
        if (hp) normalizedRow.生命值 = hp;
        if (icon) normalizedRow.图标 = icon;
        if (descParts.length > 0) normalizedRow.描述 = descParts.join(' / ');
        if (effects.length > 0) normalizedRow.状态效果 = effects;
        if (legacySize) normalizedRow.尺寸 = { 宽度: legacySize.w, 高度: legacySize.h };

        normalizedRows.push(normalizedRow);
    });

    return { normalizedRows, mapSize, errors };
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

    const { normalizedRows, mapSize, errors: normalizeErrors } = normalizeBattleMapPayload(value);
    if (normalizeErrors.length > 0) {
        const msg = pushMsg(pushSystemMessage, `Legacy payload normalization failed: ${normalizeErrors.join('; ')}`);
        return { success: false, error: msg };
    }

    if (!state.战斗) {
        state.战斗 = {} as any;
    }

    if (mapSize) {
        if (!state.战斗.视觉) {
            state.战斗.视觉 = {
                地图尺寸: { ...mapSize }
            } as any;
        } else {
            state.战斗.视觉.地图尺寸 = { ...mapSize };
        }
    }

    if (normalizedRows.length === 0) {
        return { success: true };
    }

    const validatedRows = normalizedRows.map(row => validateSchema(BattleMapRowUpsertSchema, row));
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
            const x = row.位置?.x;
            const y = row.位置?.y;
            const inZeroBased = x >= 0 && y >= 0 && x < width && y < height;
            const inOneBased = x >= 1 && y >= 1 && x <= width && y <= height;
            if (!inZeroBased && !inOneBased) {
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
    const toFiniteNumber = (input: unknown, fallback: number) => {
        if (typeof input === 'number' && Number.isFinite(input)) return input;
        if (typeof input === 'string') {
            const parsed = Number(input);
            if (Number.isFinite(parsed)) return parsed;
        }
        return fallback;
    };

    const parseGridSize = (raw: unknown): { 宽度: number; 高度: number } | null => {
        if (typeof raw !== 'string') return null;
        const match = raw.trim().match(/^(\d+)\s*[xX×]\s*(\d+)$/);
        if (!match) return null;
        const width = Number(match[1]);
        const height = Number(match[2]);
        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
        return { 宽度: width, 高度: height };
    };

    const normalizeLighting = (raw: unknown): '明亮' | '昏暗' | '黑暗' | '其他' | undefined => {
        if (raw === null || raw === undefined) return undefined;
        const text = String(raw).trim();
        if (!text) return undefined;
        const lower = text.toLowerCase();
        if (/(bright|daylight|light|明亮|亮|强光)/.test(lower)) return '明亮';
        if (/(dim|gloom|昏暗|微光|弱光)/.test(lower)) return '昏暗';
        if (/(dark|pitch|黑暗|漆黑|无光)/.test(lower)) return '黑暗';
        if (text === '明亮' || text === '昏暗' || text === '黑暗' || text === '其他') return text as any;
        return '其他';
    };

    const normalizeVisuals = (raw: unknown): unknown => {
        if (!raw || typeof raw !== 'object') return raw;
        const input = raw as any;

        const visualJSON = parseObjectLike(input.VisualJSON ?? input.visualJSON ?? input.visual_json);
        const dimensions = parseObjectLike(
            input.地图尺寸
            ?? visualJSON?.dimensions
            ?? input.dimensions
            ?? input.mapSize
            ?? visualJSON?.mapSize
        );
        const gridSize = parseGridSize(input.GridSize ?? input.gridSize);
        const width = Math.max(1, Math.round(toFiniteNumber(dimensions?.width ?? dimensions?.w ?? dimensions?.宽度 ?? gridSize?.宽度, 20)));
        const height = Math.max(1, Math.round(toFiniteNumber(dimensions?.height ?? dimensions?.h ?? dimensions?.高度 ?? gridSize?.高度, 20)));

        const terrainSource = Array.isArray(input.特殊区域)
            ? input.特殊区域
            : (Array.isArray(visualJSON?.terrain_objects)
                ? visualJSON.terrain_objects
                : (Array.isArray(input.terrain_objects) ? input.terrain_objects : []));

        const specialZones = terrainSource
            .map((item: any) => parseObjectLike(item))
            .filter((item): item is Record<string, any> => !!item)
            .map((item) => {
                const zonePosition = parseObjectLike(item.位置 ?? item.position);
                const x = toFiniteNumber(item.x ?? zonePosition?.x ?? zonePosition?.X, 0);
                const y = toFiniteNumber(item.y ?? zonePosition?.y ?? zonePosition?.Y, 0);
                const range = Math.max(1, Math.round(toFiniteNumber(item.范围 ?? item.range ?? item.w ?? item.h, 1)));
                const effect = [item.效果, item.tactical, item.description].filter(Boolean).join(' / ');
                return {
                    名称: String(item.名称 || item.type || item.name || '地形对象'),
                    位置: { x, y },
                    范围: range,
                    效果: effect || undefined
                };
            });

        const light = normalizeLighting(
            input.光照
            ?? input.light
            ?? input.lighting
            ?? visualJSON?.lighting
            ?? visualJSON?.light
        );

        return {
            地图尺寸: { 宽度: width, 高度: height },
            地形描述: input.地形描述 || visualJSON?.ground || input.SceneName || visualJSON?.mapName || input.mapName,
            特殊区域: specialZones.length > 0 ? specialZones : undefined,
            光照: light,
            天气: input.天气 || input.weather || visualJSON?.weather
        };
    };

    const normalizedValue = normalizeVisuals(value);
    const validation = validateSchema(MapVisualsSchema, normalizedValue);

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

export function handleRefillDicePool(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string; added?: number } {
    const validation = validateSchema(DicePoolRefillSchema, value);
    if (!validation.success) {
        const msg = `Invalid payload: ${(validation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = (validation as any).data as DicePoolRefillPayload;
    const diceTypes: DiceType[] = (payload.类型 && payload.类型.length > 0
        ? payload.类型
        : STANDARD_DICE_TYPES) as DiceType[];

    if (!state.骰池) {
        state.骰池 = [];
    }

    const generated: DiceRow[] = [];
    for (let i = 0; i < payload.count; i += 1) {
        for (const type of diceTypes) {
            generated.push({
                id: makeDiceId(),
                类型: type,
                数值: rollStandardDie(type),
                用途: payload.用途 || '预生成骰池',
                时间戳: new Date().toISOString(),
                已使用: false
            });
        }
    }

    state.骰池.push(...generated);
    return { success: true, added: generated.length };
}

export function handleRollDiceCheck(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string; event?: CombatResolutionEvent } {
    const validation = validateSchema(RollDiceCheckSchema, value);
    if (!validation.success) {
        const msg = `Invalid payload: ${(validation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = (validation as any).data as RollDiceCheckPayload;
    const diceType = payload.骰子类型 || 'd20';
    const modifier =
        (payload.属性调整 || 0) +
        (payload.熟练加值 || 0) +
        (payload.额外加值 || 0);

    let rollValue = 0;
    let total = 0;
    let success: boolean | undefined = undefined;
    let diceLabel: string = diceType;
    const steps: CombatResolutionEvent['步骤'] = [];

    if (payload.表达式) {
        const expressionResult = rollDiceExpression(payload.表达式);
        if (!expressionResult) {
            const msg = `Invalid dice expression: ${payload.表达式}`;
            pushSystemMessage?.(msg);
            return { success: false, error: msg };
        }

        const term = expressionResult.terms[0];
        diceLabel = payload.表达式;
        rollValue = expressionResult.total;
        total = expressionResult.total + modifier;
        success = typeof payload.DC === 'number' ? total >= payload.DC : undefined;

        steps.push({
            标签: `表达式 ${payload.表达式}`,
            数值: expressionResult.total,
            类型: '掷骰',
            说明: term
                ? `掷骰结果 [${term.rolls.join(', ')}] + 修正 ${expressionResult.modifier}`
                : `常量结果 ${expressionResult.total}`
        });
    } else if (diceType === 'd20') {
        const needRolls = (payload.优势 || payload.劣势) ? 2 : 1;
        const poolRolls = payload.消耗骰池 !== false
            ? consumeDiceFromPoolByType(state, 'd20', needRolls)
            : [];
        const forcedRolls = poolRolls.map(row => row.数值);
        const check = rollD20Check({
            modifier,
            dc: payload.DC,
            advantage: payload.优势,
            disadvantage: payload.劣势,
            forcedRolls
        });

        rollValue = check.selected;
        total = check.total;
        success = check.success;
        const modeLabel = check.mode === 'normal' ? '普通' : check.mode === 'advantage' ? '优势' : '劣势';
        steps.push({
            标签: `${modeLabel} d20`,
            数值: check.selected,
            类型: '掷骰',
            说明: `候选 [${check.rolls.join(', ')}] -> 取 ${check.selected}`
        });
    } else {
        rollValue = rollStandardDie(diceType);
        total = rollValue + modifier;
        success = typeof payload.DC === 'number' ? total >= payload.DC : undefined;
        steps.push({
            标签: `${diceType} 掷骰`,
            数值: rollValue,
            类型: '掷骰'
        });
    }

    if (modifier !== 0) {
        steps.push({
            标签: '修正值',
            数值: modifier,
            类型: '对抗',
            说明: `属性 ${payload.属性调整 || 0} / 熟练 ${payload.熟练加值 || 0} / 其他 ${payload.额外加值 || 0}`
        });
    }
    if (typeof payload.DC === 'number') {
        steps.push({
            标签: '对抗 DC',
            数值: payload.DC,
            类型: '对抗',
            说明: success ? '判定通过' : '判定失败'
        });
    }

    const event: CombatResolutionEvent = {
        id: makeResolutionId(),
        时间: state.游戏时间 || new Date().toISOString(),
        回合: state.回合数,
        行动者: payload.行动者,
        目标: payload.目标,
        动作: payload.动作,
        骰子: diceLabel,
        掷骰: rollValue,
        修正: modifier,
        对抗值: payload.DC,
        是否成功: success,
        结果: typeof success === 'boolean' ? (success ? '成功' : '失败') : `总值 ${total}`,
        步骤: steps,
        标签: [...(payload.标签 || []), 'dnd_check']
    };

    pushCombatEvent(state, event);

    return { success: true, event };
}

export function handleSetActionEconomy(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string } {
    const validation = validateSchema(ActionEconomySchema, value);
    if (!validation.success) {
        const msg = `Invalid payload: ${(validation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = (validation as any).data as SetActionEconomyPayload;
    if (!state.战斗) state.战斗 = {} as any;
    state.战斗.行动经济 = {
        回合: payload.回合,
        当前行动者: payload.当前行动者,
        资源: payload.资源.map(row => ({ ...row }))
    };
    return { success: true };
}

export function handleSpendActionResource(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string } {
    const validation = validateSchema(SpendActionResourceSchema, value);
    if (!validation.success) {
        const msg = `Invalid payload: ${(validation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = (validation as any).data as SpendActionResourcePayload;
    if (!state.战斗?.行动经济) {
        return { success: false, error: '行动经济未初始化' };
    }

    const row = state.战斗.行动经济.资源.find(item => item.单位ID === payload.单位ID);
    if (!row) {
        return { success: false, error: `未找到单位资源: ${payload.单位ID}` };
    }

    const cost = payload.消耗 || 1;
    const before = row[payload.资源];
    row[payload.资源] = Math.max(0, before - cost);

    pushCombatEvent(state, {
        id: makeResolutionId(),
        时间: state.游戏时间 || new Date().toISOString(),
        回合: state.回合数,
        行动者: payload.单位ID,
        动作: `${payload.资源}消耗`,
        是否成功: before >= cost,
        结果: before >= cost
            ? `${payload.资源} ${before} -> ${row[payload.资源]}`
            : `${payload.资源}不足（${before}）`,
        步骤: [{
            标签: payload.资源,
            数值: row[payload.资源],
            类型: '状态',
            说明: payload.原因 || '行动经济扣减'
        }],
        标签: ['action_economy']
    });

    return { success: true };
}

export function handleResolveAttackCheck(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string; event?: CombatResolutionEvent } {
    const validation = validateSchema(ResolveAttackCheckSchema, value);
    if (!validation.success) {
        const msg = `Invalid payload: ${(validation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = (validation as any).data as ResolveAttackCheckPayload;
    const poolRolls = payload.消耗骰池 !== false
        ? consumeDiceFromPoolByType(state, 'd20', (payload.优势 || payload.劣势) ? 2 : 1)
        : [];
    const check = rollD20Check({
        modifier: payload.命中加值 || 0,
        dc: payload.命中DC,
        advantage: payload.优势,
        disadvantage: payload.劣势,
        forcedRolls: poolRolls.map(row => row.数值)
    });

    const steps: CombatResolutionEvent['步骤'] = [
        {
            标签: '攻击检定',
            数值: check.selected,
            类型: '掷骰',
            说明: `候选 [${check.rolls.join(', ')}]，修正 ${check.modifier >= 0 ? `+${check.modifier}` : check.modifier}`
        },
        {
            标签: '命中DC',
            数值: payload.命中DC,
            类型: '对抗',
            说明: check.success ? '命中' : '未命中'
        }
    ];

    let damage = 0;
    let hpChange: { before?: number; after?: number } = {};
    if (check.success && payload.伤害表达式) {
        const forced = payload.消耗骰池 !== false ? consumeByDiceExpression(state, payload.伤害表达式) : [];
        const dmgRoll = rollDiceExpression(payload.伤害表达式, undefined);
        if (!dmgRoll) {
            return { success: false, error: `Invalid damage expression: ${payload.伤害表达式}` };
        }
        if (Array.isArray(forced) && forced.length > 0 && dmgRoll.terms[0]) {
            dmgRoll.terms[0].rolls = forced;
            dmgRoll.terms[0].subtotal = forced.reduce((sum, val) => sum + val, 0);
            dmgRoll.total = dmgRoll.terms[0].subtotal + dmgRoll.modifier;
        }
        damage = dmgRoll.total + (payload.伤害加值 || 0);
        hpChange = applyDamageToUnit(state, payload.目标UNIT_ID, damage);
        steps.push({
            标签: '伤害',
            数值: damage,
            类型: '伤害',
            说明: `${payload.伤害表达式}${payload.伤害加值 ? ` + ${payload.伤害加值}` : ''}`
        });
    }

    const event: CombatResolutionEvent = {
        id: makeResolutionId(),
        时间: state.游戏时间 || new Date().toISOString(),
        回合: state.回合数,
        行动者: payload.行动者,
        目标: payload.目标,
        动作: payload.动作,
        骰子: 'd20',
        掷骰: check.selected,
        修正: check.modifier,
        对抗值: payload.命中DC,
        是否成功: check.success,
        伤害: damage > 0 ? damage : undefined,
        结果: check.success
            ? (hpChange.before !== undefined ? `命中并造成 ${damage} 伤害（HP ${hpChange.before} -> ${hpChange.after}）` : `命中并造成 ${damage} 伤害`)
            : '攻击未命中',
        步骤: steps,
        标签: [...(payload.标签 || []), 'attack_check']
    };
    pushCombatEvent(state, event);
    return { success: true, event };
}

export function handleResolveSavingThrow(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string; event?: CombatResolutionEvent } {
    const validation = validateSchema(ResolveSavingThrowSchema, value);
    if (!validation.success) {
        const msg = `Invalid payload: ${(validation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = (validation as any).data as ResolveSavingThrowPayload;
    const poolRolls = payload.消耗骰池 !== false
        ? consumeDiceFromPoolByType(state, 'd20', (payload.优势 || payload.劣势) ? 2 : 1)
        : [];
    const check = rollD20Check({
        modifier: payload.豁免加值 || 0,
        dc: payload.DC,
        advantage: payload.优势,
        disadvantage: payload.劣势,
        forcedRolls: poolRolls.map(row => row.数值)
    });

    const damageExpr = check.success ? payload.成功伤害表达式 : payload.失败伤害表达式;
    let damage = 0;
    let hpChange: { before?: number; after?: number } = {};
    if (damageExpr) {
        const dmgRoll = rollDiceExpression(damageExpr);
        if (!dmgRoll) {
            return { success: false, error: `Invalid damage expression: ${damageExpr}` };
        }
        damage = dmgRoll.total + (payload.伤害加值 || 0);
        hpChange = applyDamageToUnit(state, payload.目标UNIT_ID, damage);
    }

    const event: CombatResolutionEvent = {
        id: makeResolutionId(),
        时间: state.游戏时间 || new Date().toISOString(),
        回合: state.回合数,
        行动者: payload.行动者,
        目标: payload.目标 || payload.来源,
        动作: payload.动作,
        骰子: 'd20',
        掷骰: check.selected,
        修正: check.modifier,
        对抗值: payload.DC,
        是否成功: check.success,
        伤害: damage > 0 ? damage : undefined,
        结果: check.success
            ? `豁免成功${damage > 0 ? `，仍受 ${damage} 伤害` : ''}`
            : `豁免失败${damage > 0 ? `，受到 ${damage} 伤害` : ''}`,
        步骤: [
            {
                标签: `豁免${payload.豁免类型 ? `(${payload.豁免类型})` : ''}`,
                数值: check.selected,
                类型: '掷骰',
                说明: `候选 [${check.rolls.join(', ')}]，修正 ${check.modifier >= 0 ? `+${check.modifier}` : check.modifier}`
            },
            {
                标签: '豁免DC',
                数值: payload.DC,
                类型: '对抗',
                说明: check.success ? '通过' : '失败'
            },
            ...(damage > 0 ? [{
                标签: '伤害',
                数值: damage,
                类型: '伤害' as const,
                说明: hpChange.before !== undefined ? `HP ${hpChange.before} -> ${hpChange.after}` : undefined
            }] : [])
        ],
        标签: [...(payload.标签 || []), 'saving_throw']
    };
    pushCombatEvent(state, event);
    return { success: true, event };
}

export function handleResolveDamageRoll(
    state: GameState,
    value: unknown,
    pushSystemMessage?: (msg: string) => void
): { success: boolean; error?: string; event?: CombatResolutionEvent } {
    const validation = validateSchema(ResolveDamageRollSchema, value);
    if (!validation.success) {
        const msg = `Invalid payload: ${(validation as any).error}`;
        pushSystemMessage?.(msg);
        return { success: false, error: msg };
    }

    const payload = (validation as any).data as ResolveDamageRollPayload;
    const dmgRoll = rollDiceExpression(payload.伤害表达式);
    if (!dmgRoll) {
        return { success: false, error: `Invalid damage expression: ${payload.伤害表达式}` };
    }
    const damage = dmgRoll.total + (payload.伤害加值 || 0);
    const hpChange = applyDamageToUnit(state, payload.目标UNIT_ID, damage);

    const event: CombatResolutionEvent = {
        id: makeResolutionId(),
        时间: state.游戏时间 || new Date().toISOString(),
        回合: state.回合数,
        行动者: payload.行动者,
        目标: payload.目标,
        动作: payload.动作,
        骰子: payload.伤害表达式,
        掷骰: dmgRoll.total,
        修正: payload.伤害加值 || 0,
        伤害: damage,
        是否成功: true,
        结果: hpChange.before !== undefined
            ? `造成 ${damage} 伤害（HP ${hpChange.before} -> ${hpChange.after}）`
            : `造成 ${damage} 伤害`,
        步骤: [{
            标签: '伤害掷骰',
            数值: damage,
            类型: '伤害',
            说明: `${payload.伤害表达式}${payload.伤害加值 ? ` + ${payload.伤害加值}` : ''}`
        }],
        标签: [...(payload.标签 || []), 'damage_roll']
    };
    pushCombatEvent(state, event);
    return { success: true, event };
}

export function handleAppendCombatResolution(
    state: GameState,
    value: unknown
): { success: boolean; error?: string } {
    const entries = Array.isArray(value) ? value : [value];
    if (!entries.length) {
        return { success: false, error: 'append_combat_resolution requires non-empty value' };
    }

    const validated = entries.map(item => validateSchema(CombatResolutionEventSchema, item));
    const errors = validated.filter(item => !item.success);
    if (errors.length > 0) {
        return { success: false, error: `Validation failed for ${errors.length} combat resolution entries` };
    }

    if (!state.战斗) {
        state.战斗 = {} as any;
    }
    if (!state.战斗.判定事件) {
        state.战斗.判定事件 = [];
    }

    const nextRows = validated.map(item => (item as any).data as CombatResolutionEvent);
    state.战斗.判定事件.push(...nextRows);
    if (state.战斗.判定事件.length > 60) {
        state.战斗.判定事件 = state.战斗.判定事件.slice(-60);
    }

    return { success: true };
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
    const rows = Array.isArray(value)
        ? value
        : (value && typeof value === 'object' ? [value] : null);

    if (!rows) {
        return { success: false, error: 'upsert_npc requires array value' };
    }

    const validatedRows = rows.map(row => validateSchema(NPCTavernDBSchema, row));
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
        const { 特别关注: _ignoredSpecialAttention, ...safeNpc } = npc as any;
        if (index >= 0) {
            const currentSpecialAttention = !!state.社交[index].特别关注;
            state.社交[index] = {
                记忆: state.社交[index].记忆 || [],
                好感度: state.社交[index].好感度 ?? 0,
                关系状态: state.社交[index].关系状态 || '普通',
                种族: state.社交[index].种族 || '未知',
                眷族: state.社交[index].眷族 || '无',
                身份: state.社交[index].身份 || '未知',
                ...state.社交[index],
                ...safeNpc,
                特别关注: currentSpecialAttention
            };
        } else {
            // A-XXX FIX: Default 是否在场 to true for new NPCs so they appear in "周围的人"
            const newConfidant = {
                记忆: [],
                好感度: 0,
                关系状态: '普通',
                种族: '未知',
                眷族: '无',
                身份: '未知',
                特别关注: false,
                是否在场: true,
                当前状态: '在场' as const,
                ...safeNpc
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
