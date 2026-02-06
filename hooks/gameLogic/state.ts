import { GameState } from '../../types';
import { computeMaxCarry, computeMaxHp, computeMaxMind, computeMaxStamina } from '../../utils/characterMath';

export const migrateNpcActionsToTracking = (state: GameState): GameState => {
    if (!state || !Array.isArray(state.社交) || state.社交.length === 0) return state;
    const world = state.世界 || ({} as any);
    const existing = Array.isArray(world.NPC后台跟踪) ? [...world.NPC后台跟踪] : [];
    const existingNames = new Set(existing.map((t: any) => t.NPC));
    let changed = false;
    const nextConfidants = state.社交.map((c: any) => {
        if (c?.当前行动) {
            if (!existingNames.has(c.姓名)) {
                existing.push({
                    NPC: c.姓名,
                    当前行动: c.当前行动,
                    位置: c.位置详情,
                    预计完成: undefined,
                    进度: undefined
                });
                existingNames.add(c.姓名);
            }
            const { 当前行动, ...rest } = c;
            changed = true;
            return rest;
        }
        return c;
    });
    if (!changed) return state;
    return {
        ...state,
        社交: nextConfidants,
        世界: {
            ...world,
            NPC后台跟踪: existing
        }
    };
};

const normalizeConfidantPresence = (confidant: any) => {
    if (!confidant || typeof confidant !== 'object') return confidant;

    const status = confidant.当前状态;
    const hasStatus = typeof status === 'string' && status.length > 0;
    const hasPresence = typeof confidant.是否在场 === 'boolean';

    let normalizedPresence: boolean | undefined = hasPresence ? confidant.是否在场 : undefined;
    if (status === '在场') normalizedPresence = true;
    if (status === '离场' || status === '死亡' || status === '失踪') normalizedPresence = false;

    const normalizedStatus = hasStatus
        ? status
        : (typeof normalizedPresence === 'boolean' ? (normalizedPresence ? '在场' : '离场') : undefined);

    const presenceUnchanged = normalizedPresence === confidant.是否在场;
    const statusUnchanged = normalizedStatus === undefined || normalizedStatus === confidant.当前状态;
    if (presenceUnchanged && statusUnchanged) return confidant;

    return {
        ...confidant,
        ...(typeof normalizedPresence === 'boolean' ? { 是否在场: normalizedPresence } : {}),
        ...(normalizedStatus ? { 当前状态: normalizedStatus } : {})
    };
};

export const ensureDerivedStats = (state: GameState): GameState => {
    if (!state?.角色) return state;
    const baseAbilities = state.角色.隐藏基础能力 || { 力量: 0, 耐久: 0, 灵巧: 0, 敏捷: 0, 魔力: 0 };
    const maxCarry = computeMaxCarry(state.角色);
    const maxHp = computeMaxHp(state.角色);
    const maxMind = computeMaxMind(state.角色);
    const maxStamina = computeMaxStamina(state.角色);
    const nextMap = state.地图 ? {
        ...state.地图,
        macroLocations: Array.isArray(state.地图.macroLocations) ? state.地图.macroLocations : [],
        midLocations: Array.isArray(state.地图.midLocations) ? state.地图.midLocations : [],
        smallLocations: Array.isArray(state.地图.smallLocations) ? state.地图.smallLocations : [],
        surfaceLocations: Array.isArray(state.地图.surfaceLocations) ? state.地图.surfaceLocations : [],
        dungeonStructure: Array.isArray(state.地图.dungeonStructure) ? state.地图.dungeonStructure : []
    } : state.地图;
    const hasBodyParts = !!state.角色.身体部位;
    let nextBodyParts = state.角色.身体部位;
    if (hasBodyParts) {
        const cap = (value: number) => Math.max(1, Math.round(value));
        const mkPart = (ratio: number, current?: number) => {
            const max = cap(maxHp * ratio);
            return { 当前: Math.min(current ?? max, max), 最大: max };
        };
        const b = state.角色.身体部位!;
        nextBodyParts = {
            头部: mkPart(0.15, b.头部?.当前),
            胸部: mkPart(0.30, b.胸部?.当前),
            腹部: mkPart(0.15, b.腹部?.当前),
            左臂: mkPart(0.10, b.左臂?.当前),
            右臂: mkPart(0.10, b.右臂?.当前),
            左腿: mkPart(0.10, b.左腿?.当前),
            右腿: mkPart(0.10, b.右腿?.当前)
        };
    }
    const nextCurrentHp = hasBodyParts
        ? Object.values(nextBodyParts || {}).reduce((sum: number, p: any) => sum + (p?.当前 || 0), 0)
        : Math.min(state.角色.生命值 || maxHp, maxHp);
    const nextConfidants = Array.isArray(state.社交)
        ? state.社交.map(normalizeConfidantPresence)
        : state.社交;

    return {
        ...state,
        社交: nextConfidants,
        角色: {
            ...state.角色,
            最大负重: maxCarry,
            隐藏基础能力: baseAbilities,
            最大生命值: maxHp,
            生命值: nextCurrentHp,
            最大精神力: maxMind,
            精神力: Math.min(state.角色.精神力 ?? maxMind, maxMind),
            最大体力: maxStamina,
            体力: Math.min(state.角色.体力 ?? maxStamina, maxStamina),
            身体部位: nextBodyParts
        },
        地图: nextMap
    };
};
