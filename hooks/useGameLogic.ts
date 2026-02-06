
import { useState, useEffect, useRef } from 'react';
import { GameState, AppSettings, LogEntry, InventoryItem, TavernCommand, ActionOption, PhoneMessage, PhoneThread, PhonePendingMessage, Confidant, MemorySystem, MemoryEntry, SaveSlot, Task, ContextModuleConfig, PhonePost, PhoneAIResponse, ForumPost, ForumReply, SystemSettings } from '../types';
import { createNewGameState } from '../utils/dataMapper';
import { advanceGameTimeByMinutes, formatGameTime, gameTimeToMinutes, advanceDateString } from './gameLogic/time';
import { ensurePhoneStateBase } from './gameLogic/phoneUtils';
import { applyDynamicLandmarks } from '../utils/mapDynamic';
import { ensureDerivedStats, migrateNpcActionsToTracking } from './gameLogic/state';
import { applyFamousIpFirstTurnEnrichment, fetchFamousIpProfileWithAI } from '../utils/ipCharacterEnrichment';
import { generateDungeonMasterResponse, generatePhoneResponse, generateWorldInfoResponse, DEFAULT_PROMPT_MODULES, DEFAULT_MEMORY_CONFIG, dispatchAIRequest, extractThinkingBlocks, parseAIResponseText, mergeThinkingSegments, resolveServiceConfig, generateServiceCommands, buildNpcSimulationSnapshots, buildIntersectionHintBlock } from '../utils/ai';
import { Difficulty } from '../types/enums';
import { normalizePhoneState } from '../utils/normalizers';
import { createMicroserviceQueue } from '../utils/microserviceQueue';
import { useCommandQueue, CommandItem, CommandKind } from './gameLogic/commandQueue';
import { useSettingsManager } from './gameLogic/settings';
import { useMemorySummaryManager } from './gameLogic/memorySummary';
import {
    handleSetEncounterRows,
    handleUpsertBattleMapRows,
    handleSetMapVisuals,
    handleSetInitiative,
    handleConsumeDiceRows,
    handleAppendLogSummary,
    handleAppendLogOutline,
    handleSetActionOptions,
    handleUpsertNPC,
    handleUpsertInventory
} from './gameLogic/extendedCommands';
const DEFAULT_AI_CONFIG = {
    provider: 'gemini' as const,
    baseUrl: 'https://generativelanguage.googleapis.com',
    apiKey: '',
    modelId: 'gemini-3-flash-preview'
};

const DEFAULT_SERVICE_CONFIG = {
    story: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false },
    memory: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false },
    social: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false },
    world: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false },
    npcSync: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false },
    npcBrain: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false },
    phone: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false },
    state: { provider: 'gemini' as const, baseUrl: '', apiKey: '', modelId: '', forceJsonOutput: false }
};

const DEFAULT_CONTEXT_MODULES: ContextModuleConfig[] = [
    { id: 'm_sys', type: 'SYSTEM_PROMPTS', name: '系统核心设定', enabled: true, order: 0, params: {} },
    { id: 'm_world', type: 'WORLD_CONTEXT', name: '世界动态', enabled: true, order: 1, params: {} },
    { id: 'm_map', type: 'MAP_CONTEXT', name: '地图环境', enabled: true, order: 2, params: { detailLevel: 'medium', alwaysIncludeDungeon: true } },
    { id: 'm_player', type: 'PLAYER_DATA', name: '玩家数据', enabled: true, order: 3, params: {} },
    { id: 'm_social', type: 'SOCIAL_CONTEXT', name: '周边NPC', enabled: true, order: 4, params: { includeAttributes: ['appearance', 'status'], presentMemoryLimit: 30, absentMemoryLimit: 6, specialPresentMemoryLimit: 30, specialAbsentMemoryLimit: 12 } },
    { id: 'm_familia', type: 'FAMILIA_CONTEXT', name: '眷族信息', enabled: true, order: 5, params: {} },
    { id: 'm_inv', type: 'INVENTORY_CONTEXT', name: '背包/战利品', enabled: true, order: 6, params: { detailLevel: 'medium' } },
    { id: 'm_phone', type: 'PHONE_CONTEXT', name: '手机/消息', enabled: true, order: 7, params: { perThreadLimit: 10, includeMoments: true, momentLimit: 6, includePublicPosts: true, forumLimit: 6 } },
    { id: 'm_combat', type: 'COMBAT_CONTEXT', name: '战斗数据', enabled: true, order: 8, params: {} }, 
    { id: 'm_task', type: 'TASK_CONTEXT', name: '任务列表', enabled: true, order: 9, params: {} },
    { id: 'm_story', type: 'STORY_CONTEXT', name: '剧情进度', enabled: true, order: 10, params: {} },
    { id: 'm_contract', type: 'CONTRACT_CONTEXT', name: '契约书', enabled: true, order: 11, params: {} },
    { id: 'm_mem', type: 'MEMORY_CONTEXT', name: '记忆流', enabled: true, order: 12, params: {} },
    { id: 'm_hist', type: 'COMMAND_HISTORY', name: '指令历史', enabled: true, order: 13, params: {} },
    { id: 'm_input', type: 'USER_INPUT', name: '玩家输入', enabled: true, order: 14, params: {} },
];

export const DEFAULT_SETTINGS: AppSettings = {
    backgroundImage: '',
    fontSize: 'medium',
    enableActionOptions: true,
    enableStreaming: true,
    enableCombatUI: true,
    chatLogLimit: 30,
    promptModules: DEFAULT_PROMPT_MODULES,
    memoryConfig: DEFAULT_MEMORY_CONFIG,
    contextConfig: { modules: DEFAULT_CONTEXT_MODULES },
    aiConfig: {
        mode: 'unified',
        storyWorkloadMode: 'combined',
        nativeThinkingChain: true,
        unified: { ...DEFAULT_AI_CONFIG },
        services: {
            story: { ...DEFAULT_SERVICE_CONFIG.story },
            memory: { ...DEFAULT_SERVICE_CONFIG.memory },
            social: { ...DEFAULT_SERVICE_CONFIG.social },
            world: { ...DEFAULT_SERVICE_CONFIG.world },
            npcSync: { ...DEFAULT_SERVICE_CONFIG.npcSync },
            npcBrain: { ...DEFAULT_SERVICE_CONFIG.npcBrain },
            phone: { ...DEFAULT_SERVICE_CONFIG.phone },
            state: { ...DEFAULT_SERVICE_CONFIG.state },
        },
        useServiceOverrides: false,
        serviceOverridesEnabled: {
            social: false,
            world: false,
            npcSync: false,
            npcBrain: false,
            phone: false,
            state: false
        },
        multiStageThinking: false
    },
    writingConfig: {
        enableWordCountRequirement: false,
        requiredWordCount: 800,
        enableNarrativePerspective: true,
        narrativePerspective: 'third',
    }
};

const MICROSERVICE_PRIORITIES: Record<string, number> = {
    npcSync: 1,
    npcBrain: 2,
    social: 3,
    world: 4,
    phone: 5,
    memory: 6
};

const generateNextId = (prefix: string, list: any[]): string => {
    let shortPrefix = prefix;
    if (prefix === 'Inventory' || prefix === 'Item') shortPrefix = 'Itm';
    if (prefix === 'Equipment' || prefix === 'Equip') shortPrefix = 'Eq';
    if (prefix === 'Character' || prefix === 'NPC') shortPrefix = 'Char';
    if (prefix === 'Task') shortPrefix = 'Tsk';
    
    let maxId = 0;
    const regex = new RegExp(`^${shortPrefix}(\\d+)$`);
    list.forEach(item => {
        if (item.id && typeof item.id === 'string') {
            const match = item.id.match(regex);
            if (match) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxId) maxId = num;
            }
        }
    });
    return `${shortPrefix}${(maxId + 1).toString().padStart(3, '0')}`;
};

const generateLegacyId = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 9);

const createStorageSnapshot = (state: GameState): GameState => {
    // Deep clone to ensure all nested objects like Map, Memory, Loot are preserved
    const copy = structuredClone(state);

    // Clean logs to save space
    if (copy.日志) {
        copy.日志 = copy.日志.map((l: any) => {
            const { snapshot, rawResponse, ...cleanLog } = l;
            return cleanLog as LogEntry;
        });
    }

    // Ensure all critical subsections exist
    if (!copy.地图) copy.地图 = state.地图; // Fallback if deep clone missed something weird (unlikely with JSON.parse)
    if (!copy.战利品) copy.战利品 = [];
    if (!copy.记忆) copy.记忆 = { lastLogIndex: 0, instant: [], shortTerm: [], mediumTerm: [], longTerm: [] };

    return copy;
};

type DurabilityAction = 'attack' | 'skill' | 'magic' | 'guard';

const classifyDurabilityAction = (input: string): DurabilityAction | null => {
    const text = input || '';
    if (text.includes('发动魔法') || text.includes('施放') || text.includes('吟唱')) return 'magic';
    if (text.includes('发动技能') || text.includes('使用技能')) return 'skill';
    if (text.includes('防御姿态') || text.includes('防御') || text.includes('格挡')) return 'guard';
    if (text.includes('攻击') || text.includes('发起攻击') || text.includes('挥砍')) return 'attack';
    return null;
};

const applyDurabilityWear = (state: GameState, action: DurabilityAction): GameState => {
    const inventory = Array.isArray(state.背包) ? state.背包 : [];
    if (inventory.length === 0) return state;

    const equip = state.角色?.装备 || {};
    const weaponTargets = [equip.主手, equip.副手].filter((v: string) => v && v.trim());
    const armorTargets = [equip.头部, equip.身体, equip.手部, equip.腿部, equip.足部].filter((v: string) => v && v.trim());

    const amount = action === 'skill' ? 2 : 1;
    const targets = action === 'guard' ? armorTargets : weaponTargets;
    if (targets.length === 0) return state;

    const nextInventory = inventory.map(item => {
        if (!item || typeof item.名称 !== 'string') return item;
        if (!targets.includes(item.名称)) return item;
        if (typeof item.耐久 !== 'number' || item.耐久 <= 0) return item;
        const nextDurability = Math.max(0, item.耐久 - amount);
        const nextQuality = nextDurability === 0 ? 'Broken' : item.品质;
        return { ...item, 耐久: nextDurability, 品质: nextQuality };
    });

    return { ...state, 背包: nextInventory };
};

export const useGameLogic = (initialState?: GameState, onExitCb?: () => void) => {
    const [gameState, setGameState] = useState<GameState>(() => {
        if (initialState) {
            const safeState = { ...initialState } as any;
            if (!safeState.记忆) {
                safeState.记忆 = { lastLogIndex: 0, instant: [], shortTerm: [], mediumTerm: [], longTerm: [] };
            }
            if (!Array.isArray(safeState.日志)) {
                safeState.日志 = [];
            }
            // Migration
            if (typeof safeState.记忆.lastLogIndex !== 'number') {
                safeState.记忆.lastLogIndex = Math.max(0, safeState.日志.length - 10);
            }
            return ensureDerivedStats(migrateNpcActionsToTracking(safeState));
        }
        return ensureDerivedStats(migrateNpcActionsToTracking(createNewGameState("Adventurer", "男", "Human")));
    });

    const { settings, setSettings, saveSettings } = useSettingsManager({ defaultSettings: DEFAULT_SETTINGS, gameState });
    const {
        memorySummaryState,
        setMemorySummaryState,
        pendingInteraction,
        setPendingInteraction,
        getMemorySummaryRequest,
        confirmMemorySummary,
        applyMemorySummary,
        cancelMemorySummary
    } = useMemorySummaryManager({
        settings,
        setGameState,
        onResumePendingInteraction: (pending, nextState) => {
            setDraftInput('');
            handleAIInteractionRef.current?.(
                pending.input,
                pending.contextType,
                pending.commandsOverride,
                nextState,
                true,
                pending.logInputOverride
            );
        },
        clearDraftInput: () => setDraftInput(''),
    });
    const {
        commandQueue,
        pendingCommands,
        addToQueue,
        removeFromQueue,
        clearPendingCommands,
        consumeCommandQueue,
        setPendingCommands,
    } = useCommandQueue();
    const [currentOptions, setCurrentOptions] = useState<ActionOption[]>([]);
    const [lastAIResponse, setLastAIResponse] = useState<string>('');
    const [lastAIThinking, setLastAIThinking] = useState<string>('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [isStreaming, setIsStreaming] = useState(false);
    const [isPhoneProcessing, setIsPhoneProcessing] = useState(false);
    const [phoneProcessingThreadId, setPhoneProcessingThreadId] = useState<string | null>(null);
    const [phoneProcessingScope, setPhoneProcessingScope] = useState<'chat' | 'moment' | 'forum' | 'sync' | null>(null);
    const [draftInput, setDraftInput] = useState<string>('');
    const [snapshotState, setSnapshotState] = useState<GameState | null>(null);
    const [phoneNotifications, setPhoneNotifications] = useState<{ id: string; title: string; message: string }[]>([]);
    const [error, setError] = useState<string | null>(null);
    const microserviceQueueRef = useRef(createMicroserviceQueue());
    const silentUpdateInFlight = useRef(false);
    const lastWorldUpdateRef = useRef<number | null>(null);
    const lastWorldIntervalRef = useRef<number | null>(null);
    const abortControllerRef = useRef<AbortController | null>(null);
    const phoneSummaryInFlight = useRef<Set<string>>(new Set());
    const handleAIInteractionRef = useRef<((...args: any[]) => void) | null>(null);

    useEffect(() => {
        if (gameState.回合数 >= 1) {
            const slotNum = Math.max(1, ((gameState.回合数 - 1) % 3) + 1);
            const saveKey = `danmachi_save_auto_${slotNum}`;
            const optimizedState = createStorageSnapshot(gameState);
            const saveData: SaveSlot = {
                id: `auto_${slotNum}`,
                type: 'AUTO',
                timestamp: Date.now(),
                summary: `AUTO: Lv.${optimizedState.角色.等级} ${optimizedState.当前地点}`,
                data: optimizedState,
                version: '3.0'
            };
            try {
                localStorage.setItem(saveKey, JSON.stringify(saveData));
            } catch (e) { console.error("Auto-save quota exceeded", e); }
        }
    }, [gameState.回合数, gameState.当前地点, gameState.角色.头像, gameState.角色.等级, gameState.社交]);

    useEffect(() => {
        if (!gameState.地图) return;
        const locationName = gameState.当前地点 || '';
        const floor = typeof gameState.当前楼层 === 'number' ? gameState.当前楼层 : 0;
        const currentPos = gameState.世界坐标 || { x: 0, y: 0 };
        const story = gameState.剧情 as any;
        const storyText = [
            story?.备注,
            story?.主线?.当前篇章,
            story?.主线?.关键节点,
            story?.引导?.当前目标
        ].filter(Boolean).join(' ');
        const text = [locationName, storyText].filter(Boolean).join(' ');
        if (!text.trim()) return;
        const nextMap = applyDynamicLandmarks({
            mapData: gameState.地图,
            text,
            locationName,
            currentPos,
            floor,
            maxPerFloor: 60
        });
        const updatedLocations = (nextMap.surfaceLocations || []).map(loc => {
            if (!locationName || !loc?.name) return loc;
            const matched = locationName.includes(loc.name) || loc.name.includes(locationName);
            if (!matched || loc.visited) return loc;
            return { ...loc, visited: true };
        });
        const changed = updatedLocations.some((loc, idx) => loc !== nextMap.surfaceLocations?.[idx]);
        if (nextMap.surfaceLocations !== gameState.地图.surfaceLocations || changed) {
            setGameState(prev => ({
                ...prev,
                地图: {
                    ...prev.地图,
                    surfaceLocations: changed ? updatedLocations : nextMap.surfaceLocations
                }
            }));
        }
    }, [gameState.当前地点, gameState.剧情, gameState.世界坐标, gameState.当前楼层]);

    const manualSave = (slotId: number | string) => {
        const saveKey = `danmachi_save_manual_${slotId}`;
        const optimizedState = createStorageSnapshot(gameState);
        const saveData: SaveSlot = {
            id: slotId,
            type: 'MANUAL',
            timestamp: Date.now(),
            summary: `MANUAL: Lv.${optimizedState.角色.等级} ${optimizedState.当前地点} ${optimizedState.游戏时间}`,
            data: optimizedState,
            version: '3.0'
        };
        try {
            localStorage.setItem(saveKey, JSON.stringify(saveData));
            console.log(`Saved to ${saveKey}`);
        } catch (e) { alert("保存失败：本地存储空间不足"); }
    };

    const loadGame = (slotId: number | string) => {
        let targetKey = `danmachi_save_manual_${slotId}`;
        if (String(slotId).startsWith('auto')) targetKey = `danmachi_save_${slotId}`;
        const raw = localStorage.getItem(targetKey);
        if (raw) {
            try {
                const parsed = JSON.parse(raw);
                let state = parsed.data || parsed;

                // Inject Global Settings
                const globalSys = localStorage.getItem('danmachi_system_settings_global');
                if (globalSys) {
                    try {
                        const globalSettings = JSON.parse(globalSys);
                        state = {
                            ...state,
                            系统设置: { ...(state.系统设置 || {}), ...globalSettings }
                        };
                    } catch(e) {}
                }

                setGameState(ensureDerivedStats(state));
            } catch(e) { console.error("Load failed", e); }
        }
    };

    const updateStateByPath = (state: any, path: string, value: any, action: string): { success: boolean, error?: string } => {
        let cleanPath = path.startsWith('gameState.') ? path.replace('gameState.', '') : path;
        cleanPath = cleanPath.replace(/^character\./, '角色.');
        cleanPath = cleanPath.replace(/^inventory\./, '背包.');
        cleanPath = cleanPath.replace(/^confidants\./, '社交.');
        cleanPath = cleanPath.replace(/^time/, '游戏时间');
        cleanPath = cleanPath.replace(/^location/, '当前地点');
        // A-009 FIX: Normalize mid-path EN aliases (e.g., "角色.strength" -> "角色.力量")
        cleanPath = cleanPath.replace(/\.strength$/, '.力量');
        cleanPath = cleanPath.replace(/\.vitality$/, '.耐久');
        cleanPath = cleanPath.replace(/\.dexterity$/, '.灵巧');
        cleanPath = cleanPath.replace(/\.agility$/, '.敏捷');
        cleanPath = cleanPath.replace(/\.magic$/, '.魔力');

        const normalizedPath = cleanPath.replace(/\[(\d+)\]/g, '.$1');
        const parts = normalizedPath.split('.');
        let current = state;
        for (let i = 0; i < parts.length - 1; i++) {
            const part = parts[i];
            if (current[part] === undefined || current[part] === null) return { success: false, error: `Invalid path: '${part}' in '${cleanPath}'` };
            // A-010 FIX: Add array bounds validation
            if (Array.isArray(current) && !isNaN(parseInt(part))) {
                const index = parseInt(part);
                if (index < 0 || index >= current.length) {
                    return { success: false, error: `Array index out of bounds: ${index} (length: ${current.length}) in '${cleanPath}'` };
                }
            }
            current = current[part];
        }
        const lastKey = parts[parts.length - 1];
        try {
            if (action === 'set') current[lastKey] = value;
            else if (action === 'add') {
                const oldVal = current[lastKey] || 0;
                if (typeof oldVal === 'number') current[lastKey] = oldVal + (typeof value === 'number' ? value : parseFloat(value) || 0);
            } else if (action === 'push') {
                if (!Array.isArray(current[lastKey])) {
                    if (current[lastKey] === undefined) current[lastKey] = [];
                    else return { success: false, error: `Target '${lastKey}' is not array` };
                }
                if (lastKey === '背包' || path.includes('inventory') || lastKey === '公共战利品' || lastKey === '战利品') {
                    const newItem = value as InventoryItem;
                    const compItem: InventoryItem = { ...newItem, id: newItem.id, 名称: newItem.名称, 描述: newItem.描述, 数量: newItem.数量 || 1, 类型: newItem.类型 || 'loot' };

                    // Prefer id-based merge when available
                    let existingIdx = compItem.id
                        ? current[lastKey].findIndex((i: InventoryItem) => i.id && compItem.id && i.id === compItem.id)
                        : -1;

                    // Fallback to name + quality merge when no id match
                    if (existingIdx < 0) {
                        existingIdx = current[lastKey].findIndex((i: InventoryItem) =>
                            i.名称 === compItem.名称 &&
                            (i.品质 === compItem.品质 || (!i.品质 && !compItem.品质))
                        );
                    }

                    if (existingIdx >= 0) current[lastKey][existingIdx].数量 += (compItem.数量 || 1);
                    else {
                        if (!compItem.id) compItem.id = generateNextId("Item", current[lastKey]);
                        current[lastKey].push(compItem);
                    }
                } else current[lastKey].push(value);
            } else if (action === 'delete') {
               if (Array.isArray(current) && !isNaN(parseInt(lastKey))) current.splice(parseInt(lastKey), 1);
               else delete current[lastKey];
            }
            return { success: true };
        } catch (e: any) { return { success: false, error: e.message }; }
    };

    const processTavernCommands = (state: GameState, commands: TavernCommand[]): { newState: GameState, logs: LogEntry[] } => {
        let nextState = structuredClone(state);
        const systemLogs: LogEntry[] = [];
        if (Array.isArray(commands)) {
            commands.forEach(cmd => {
                try {
                    const normalizedAction = (cmd as any)?.action ?? (cmd as any)?.type ?? (cmd as any)?.command;
                    const normalizedKey = (cmd as any)?.key ?? (cmd as any)?.path;
                    if (!normalizedAction || !normalizedKey) {
                        // B-003 FIX: Escalate missing action/key to user-facing logs
                        const errorMsg = `指令错误：缺少 action/key 字段`;
                        console.warn('Command failed: missing action/key', cmd);
                        systemLogs.push({
                            id: `sys-${Date.now()}`,
                            sender: '系统',
                            text: errorMsg,
                            timestamp: Date.now(),
                            type: 'system' as const
                        });
                        return;
                    }

                    // Route extended actions
                    let handled = false;
                    let result: { success: boolean; error?: string } | undefined;
                    switch (normalizedAction) {
                        case 'set_encounter_rows':
                            result = handleSetEncounterRows(nextState, (cmd as any)?.value);
                            handled = true;
                            break;
                        case 'upsert_battle_map_rows':
                            result = handleUpsertBattleMapRows(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: `sys-${Date.now()}`,
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'set_map_visuals':
                            result = handleSetMapVisuals(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: `sys-${Date.now()}`,
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'set_initiative':
                            result = handleSetInitiative(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: `sys-${Date.now()}`,
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'consume_dice_rows':
                            result = handleConsumeDiceRows(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: `sys-${Date.now()}`,
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'append_log_summary':
                            result = handleAppendLogSummary(nextState, (cmd as any)?.value);
                            handled = true;
                            break;
                        case 'append_log_outline':
                            result = handleAppendLogOutline(nextState, (cmd as any)?.value);
                            handled = true;
                            break;
                        case 'set_action_options':
                            result = handleSetActionOptions(nextState, (cmd as any)?.value, settings);
                            handled = true;
                            break;
                        case 'upsert_npc':
                            result = handleUpsertNPC(nextState, (cmd as any)?.value);
                            handled = true;
                            break;
                        case 'upsert_inventory':
                            result = handleUpsertInventory(nextState, (cmd as any)?.value);
                            handled = true;
                            break;
                    }

                    // B-002 FIX: Check validation results and log errors to system logs
                    if (result && !result.success && result.error) {
                        const errorMsg = `指令验证失败 [${normalizedAction}]: ${result.error}`;
                        console.warn(errorMsg);
                        systemLogs.push({
                            id: `sys-${Date.now()}`,
                            sender: '系统',
                            text: errorMsg,
                            timestamp: Date.now(),
                            type: 'system' as const
                        });
                    }

                    // If not an extended action, use legacy path-based handler
                    if (!handled) {
                        const pathResult = updateStateByPath(nextState, normalizedKey, (cmd as any)?.value, normalizedAction);
                        // A-012 FIX: Log path errors to game logs (not just console)
                        if (!pathResult.success && pathResult.error) {
                            const errorMsg = `路径更新失败 [${normalizedKey}]: ${pathResult.error}`;
                            console.warn(errorMsg);
                            systemLogs.push({
                                id: `sys-${Date.now()}`,
                                sender: '系统',
                                text: errorMsg,
                                timestamp: Date.now(),
                                type: 'system' as const
                            });
                        }
                    }
                } catch (e) {
                    const action = (cmd as any)?.action ?? (cmd as any)?.type;
                    const key = (cmd as any)?.key ?? (cmd as any)?.path;
                    const errorMsg = `指令执行异常 [${action} ${key}]: ${e instanceof Error ? e.message : String(e)}`;
                    console.warn(errorMsg, e);
                    systemLogs.push({
                        id: `sys-${Date.now()}`,
                        sender: '系统',
                        text: errorMsg,
                        timestamp: Date.now(),
                        type: 'system' as const
                    });
                }
            });
        }
        // C-10.1 & REG-002 FIX: Complete combat cleanup for TavernDB fields
        if (state.战斗.是否战斗中 && !nextState.战斗.是否战斗中) {
            nextState.战斗.敌方 = null;
            nextState.战斗.战斗记录 = [];
            // Preserve last known map/visuals for revisit context; clear only action cache
            nextState.战斗.上一次行动 = undefined;
        }
        nextState = ensureDerivedStats(nextState);
        return { newState: nextState, logs: systemLogs };
    };

    const isAbortError = (error: any) => {
        if (!error) return false;
        if (error.name === 'AbortError') return true;
        return /abort/i.test(error.message || '');
    };

    const isPhoneLocallyAvailable = (state: GameState) => {
        const hasMagicPhone = (state.背包 || []).some(item => item.名称 === '魔石通讯终端');
        if (!hasMagicPhone) return { ok: false, reason: '未携带魔石通讯终端' };
        const phone = state.手机;
        if (!phone) return { ok: false, reason: '终端未接入' };
        return { ok: true, reason: '' };
    };
    const isPhoneConnected = (state: GameState) => {
        const hasMagicPhone = (state.背包 || []).some(item => item.名称 === '魔石通讯终端');
        if (!hasMagicPhone) return { ok: false, reason: '未携带魔石通讯终端' };
        const phone = state.手机;
        if (!phone) return { ok: false, reason: '终端未接入' };
        return { ok: true, reason: '' };
    };

    const resolvePhoneConfig = (cfg: AppSettings) => {
        const phoneCfg = resolveServiceConfig(cfg, 'phone');
        if (phoneCfg?.apiKey) return phoneCfg;
        const storyCfg = resolveServiceConfig(cfg, 'story');
        return storyCfg?.apiKey ? storyCfg : phoneCfg;
    };
    const isPhoneApiConfigured = (cfg: AppSettings) => {
        const aiCfg = cfg?.aiConfig;
        if (!aiCfg) return false;
        return !!resolvePhoneConfig(cfg)?.apiKey;
    };

    const isMicroserviceMode = () => {
        const mode = settings.aiConfig?.mode;
        // Allow 'separate' explicitly, OR 'unified' if it's treated as capable of dispatching services
        return mode === 'separate' || mode === 'unified';
    };

    const isServiceConfigured = (serviceKey: string) => {
        try {
            const resolved = resolveServiceConfig(settings, serviceKey);
            return !!resolved?.apiKey;
        } catch (e) {
            return false;
        }
    };
    
    const shouldBackgroundMemorySummary = () => settings.aiConfig?.mode === 'separate' && isServiceConfigured('memory');

    const buildServiceInput = (
        serviceKey: string,
        state: GameState,
        meta: { playerInput: string; logs: { sender: string; text: string }[]; appliedCommands: TavernCommand[] }
    ) => {
        const base = {
            当前日期: state.当前日期,
            游戏时间: state.游戏时间,
            当前地点: state.当前地点,
            当前楼层: state.当前楼层,
            世界坐标: state.世界坐标
        };
        const socialBrief = (state.社交 || []).map(c => ({
            姓名: c.姓名,
            是否在场: c.是否在场,
            位置详情: c.位置详情,
            坐标: c.坐标,
            好感度: c.好感度,
            关系状态: c.关系状态,
            是否队友: c.是否队友,
            特别关注: c.特别关注,
            记忆末条: c.记忆 && c.记忆.length > 0 ? c.记忆[c.记忆.length - 1].内容 : ''
        }));
        const payload: any = {
            ...base,
            玩家输入: meta.playerInput,
            叙事: meta.logs,
            已应用指令: meta.appliedCommands
        };

        // Include new optional TavernDB collections if they exist
        if (state.遭遇 && state.遭遇.length > 0) {
            payload.遭遇 = state.遭遇;
        }
        if (state.战斗?.地图 && state.战斗.地图.length > 0) {
            payload.战斗地图 = state.战斗.地图;
        }
        if (state.战斗?.视觉) {
            payload.战斗视觉 = state.战斗.视觉;
        }
        if (state.骰池 && state.骰池.length > 0) {
            payload.骰池 = state.骰池;
        }
        if (state.可选行动列表 && state.可选行动列表.length > 0) {
            payload.可选行动列表 = state.可选行动列表;
        }

        if (serviceKey === 'npcSync') {
            payload.社交 = socialBrief.map(c => ({
                姓名: c.姓名,
                是否在场: c.是否在场,
                位置详情: c.位置详情,
                坐标: c.坐标
            }));
        } else if (serviceKey === 'npcBrain') {
            payload.社交 = socialBrief;
            payload.NPC后台跟踪 = state.世界?.NPC后台跟踪 || [];
            payload.任务 = state.任务 || [];
            payload.剧情 = state.剧情 || {};
        } else if (serviceKey === 'social') {
            payload.社交 = socialBrief;
            payload.剧情 = state.剧情 || {};
        } else {
            payload.社交 = socialBrief;
        }
        const payloadText = JSON.stringify(payload, null, 2);
        if (serviceKey === 'npcBrain') {
            const snapshots = buildNpcSimulationSnapshots(state);
            const intersectionBlock = buildIntersectionHintBlock(meta.playerInput, snapshots, state.游戏时间);
            if (intersectionBlock) return `${payloadText}\n\n${intersectionBlock}`;
        }
        return payloadText;
    };

    const enqueueMicroserviceTask = (serviceKey: string, input: string, stateSnapshot: GameState, priority: number) => {
        if (!isMicroserviceMode()) return;
        if (!isServiceConfigured(serviceKey)) return;
        microserviceQueueRef.current.enqueue(async () => {
            pushDebugToast('MS', `${serviceKey} start`);
            try {
                const result = await generateServiceCommands(serviceKey, input, stateSnapshot, settings);
                setDebugLast('__DXC_MS_LAST', {
                    ts: Date.now(),
                    serviceKey,
                    tavern_commands: result.tavern_commands,
                    rawResponse: result.rawResponse,
                    repairNote: result.repairNote
                });
                if (shouldDebugMicroservice()) {
                    console.warn('[DXC][MS]', serviceKey, 'commands=', result.tavern_commands?.length || 0);
                }
                if (!result.tavern_commands || result.tavern_commands.length === 0) {
                    pushDebugToast('MS', `${serviceKey} empty`);
                    return;
                }

                // Security: Filter commands based on service role to prevent state clobbering
                const validCommands = result.tavern_commands.filter((cmd: any) => {
                    const k = String(cmd?.key || '');
                    if (serviceKey === 'npcSync' && (k.includes('好感度') || k.includes('记忆') || k.includes('关系'))) return false;
                    if (serviceKey === 'social' && (k.includes('世界') || k.includes('战斗') || k.includes('背包'))) return false;
                    if (serviceKey === 'world' && (k.includes('好感度') || k.includes('角色') || k.includes('背包'))) return false;
                    return true;
                });

                if (validCommands.length === 0) {
                     pushDebugToast('MS', `${serviceKey} filtered (0 valid)`);
                     return;
                }

                setGameState(prev => processTavernCommands(prev, validCommands).newState);
                pushDebugToast('MS', `${serviceKey} applied=${validCommands.length}`);
            } catch (e) {
                const message = e instanceof Error ? e.message : 'unknown error';
                setDebugLast('__DXC_MS_LAST', {
                    ts: Date.now(),
                    serviceKey,
                    error: message
                });
                pushDebugToast('MS', `${serviceKey} error: ${message}`);
                console.error(`Microservice ${serviceKey} failed`, e);
            }
        }, { priority });
    };

    const enqueuePhoneSyncPlan = (plan: any, baseState: GameState) => {
        if (!plan) return;
        if (!isMicroserviceMode()) {
            handlePhoneSyncPlan(plan, baseState);
            return;
        }
        microserviceQueueRef.current.enqueue(async () => {
            await handlePhoneSyncPlan(plan, baseState);
        }, { priority: MICROSERVICE_PRIORITIES.phone });
    };

    const upsertPhoneThread = (phone: any, threadType: 'private' | 'group' | 'public', title: string, members?: string[]) => {
        const dialog = phone.对话 || { 私聊: [], 群聊: [], 公共频道: [] };
        const list = threadType === 'private' ? dialog.私聊 : threadType === 'group' ? dialog.群聊 : dialog.公共频道;
        let thread = list.find((t: PhoneThread) => t.标题 === title && t.类型 === threadType);
        if (!thread) {
            thread = {
                id: generateNextId('Thr', list),
                类型: threadType,
                标题: title,
                成员: members && members.length > 0 ? members : [title],
                消息: [],
                未读: 0
            };
            if (threadType === 'private') dialog.私聊 = [...dialog.私聊, thread];
            else if (threadType === 'group') dialog.群聊 = [...dialog.群聊, thread];
            else dialog.公共频道 = [...dialog.公共频道, thread];
            phone.对话 = dialog;
        }
        return thread;
    };

    const normalizePhoneMessage = (msg: any, fallbackTime: string, sender?: string): PhoneMessage => {
        const timestampValue = typeof msg?.timestampValue === 'number' ? msg.timestampValue : Date.now();
        const timeLabel = msg?.时间戳 || fallbackTime || '未知';
        return {
            id: msg?.id || generateLegacyId(),
            发送者: msg?.发送者 || sender || '未知',
            内容: msg?.内容 || msg?.content || '',
            时间戳: timeLabel,
            timestampValue,
            类型: msg?.类型 || msg?.type || (msg?.图片描述 ? 'image' : 'text'),
            状态: msg?.状态 || msg?.status || 'received',
            图片描述: msg?.图片描述 || msg?.image_desc,
            表情包: msg?.表情包 || msg?.sticker,
            媒体类型: msg?.媒体类型 || msg?.media_type,
            送达时间: msg?.送达时间 || msg?.deliver_at_game_time,
            延迟分钟: msg?.延迟分钟 || msg?.delay_minutes,
            引用: msg?.引用
        };
    };

    const enqueuePhoneMessages = (state: GameState, aiMessages: any[], playerName: string) => {
        if (!aiMessages || aiMessages.length === 0) return state;
        const nextState = ensurePhoneStateBase({ ...state, 手机: { ...state.手机 } });
        const phone = nextState.手机;
        if (!phone) return state;
        const pending = Array.isArray(phone.待发送) ? [...phone.待发送] : [];
        const nowTime = nextState.游戏时间;
        aiMessages.forEach(raw => {
            const threadTitle = raw.thread_title || raw.threadTitle || raw.title || raw.标题 || '未知';
            const threadType = raw.thread_type || raw.threadType || raw.type || 'private';
            const sender = raw.sender || raw.发送者 || threadTitle;
            const delayMinutes = typeof raw.delay_minutes === 'number' ? raw.delay_minutes : 0;
            const deliverAt = raw.deliver_at_game_time || raw.deliverAt || (delayMinutes > 0 ? advanceGameTimeByMinutes(nowTime, delayMinutes).time : nowTime);
            const msg = normalizePhoneMessage({
                ...raw,
                发送者: sender,
                时间戳: deliverAt,
                延迟分钟: delayMinutes
            }, deliverAt, sender);
            const pendingItem: PhonePendingMessage = {
                id: generateLegacyId(),
                threadId: raw.thread_id || raw.threadId || '',
                threadTitle,
                threadType,
                deliverAt,
                payload: msg,
                status: 'scheduled',
                trigger: raw.trigger
            };
            pending.push(pendingItem);
        });
        phone.待发送 = pending;
        nextState.手机 = phone;
        return nextState;
    };

    const applyPhoneDeliveries = (state: GameState, nowTime: string) => {
        const nextState = ensurePhoneStateBase({ ...state, 手机: { ...state.手机 } });
        const phone = nextState.手机;
        if (!phone || !Array.isArray(phone.待发送) || phone.待发送.length === 0) {
            return { nextState, delivered: [] as PhoneMessage[] };
        }
        const nowValue = gameTimeToMinutes(nowTime) ?? 0;
        const pendingNext: PhonePendingMessage[] = [];
        const delivered: PhoneMessage[] = [];
        phone.待发送.forEach(item => {
            const deliverAtValue = gameTimeToMinutes(item.deliverAt);
            const isDue = deliverAtValue === null ? true : deliverAtValue <= nowValue;
            if (!isDue) {
                pendingNext.push(item);
                return;
            }
            const payload = { ...item.payload, 时间戳: item.payload.时间戳 || item.deliverAt, 状态: 'received' };
            const threadTitle = item.threadTitle || payload.发送者 || item.threadId || '未知';
            const thread = upsertPhoneThread(phone, item.threadType, threadTitle, []);
            thread.消息 = [...(thread.消息 || []), payload];
            thread.未读 = (thread.未读 || 0) + 1;
            delivered.push(payload);
        });
        phone.待发送 = pendingNext;
        nextState.手机 = phone;
        return { nextState, delivered };
    };

    const pushPhoneNotification = (title: string, message: string) => {
        const id = generateLegacyId();
        setPhoneNotifications(prev => [...prev, { id, title, message }]);
        setTimeout(() => {
            setPhoneNotifications(prev => prev.filter(n => n.id !== id));
        }, 4500);
    };

    const DEBUG_BUILD_TAG = '2026-02-02-1945';

    if (typeof window !== 'undefined') {
        (window as any).__DXC_DEBUG_BUILD = DEBUG_BUILD_TAG;
    }

    const shouldDebugMicroservice = () => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem('dxc_debug_ms') === '1';
    };

    const pushDebugToast = (title: string, message: string) => {
        if (!shouldDebugMicroservice()) return;
        pushPhoneNotification(`DEBUG ${title}`, message);
    };

    const setDebugLast = (key: string, payload: any) => {
        if (typeof window === 'undefined') return;
        (window as any)[key] = payload;
    };

    useEffect(() => {
        if (!shouldDebugMicroservice()) return;
        pushPhoneNotification('DEBUG READY', 'microservice debug enabled');
        if (typeof window !== 'undefined') {
            (window as any).__dxcDebugToast = (msg?: string) => {
                pushDebugToast('MANUAL', msg || 'ping');
                return 'ok';
            };
        }
        console.warn('DEBUG READY', DEBUG_BUILD_TAG);
        console.info('[DXC][DEBUG] microservice debug enabled');
    }, []);

    useEffect(() => {
        if (!shouldDebugMicroservice()) return;
        if (typeof window === 'undefined') return;
        const summarizeConfig = (serviceKey: string) => {
            const cfg = resolveServiceConfig(settings, serviceKey);
            return {
                hasKey: !!cfg?.apiKey,
                provider: cfg?.provider,
                baseUrl: cfg?.baseUrl,
                modelId: cfg?.modelId
            };
        };
        (window as any).__dxcDebugToast = (msg?: string) => {
            pushDebugToast('MANUAL', msg || 'ping');
            return 'ok';
        };
        (window as any).__dxcDebug = {
            build: DEBUG_BUILD_TAG,
            dump: () => ({
                mode: settings.aiConfig?.mode,
                useServiceOverrides: settings.aiConfig?.useServiceOverrides,
                serviceOverridesEnabled: settings.aiConfig?.serviceOverridesEnabled,
                isMicroserviceMode: isMicroserviceMode(),
                isProcessing,
                gameTime: gameState.游戏时间,
                nextWorldUpdateTurn: gameState.世界?.下次更新回合,
                services: {
                    world: summarizeConfig('world'),
                    memory: summarizeConfig('memory'),
                    social: summarizeConfig('social'),
                    npcSync: summarizeConfig('npcSync'),
                    npcBrain: summarizeConfig('npcBrain'),
                    phone: summarizeConfig('phone')
                }
            }),
            last: () => ({
                ms: (window as any).__DXC_MS_LAST,
                world: (window as any).__DXC_WORLD_LAST
            }),
            forceWorldUpdate: () => {
                handleWorldInfoUpdate('debug-force', gameState);
                return 'queued';
            },
            forceService: (serviceKey: string) => {
                const meta = { playerInput: '[DEBUG]', logs: [], appliedCommands: [] };
                const input = buildServiceInput(serviceKey, gameState, meta);
                const priority = (MICROSERVICE_PRIORITIES as any)?.[serviceKey] ?? 5;
                enqueueMicroserviceTask(serviceKey, input, gameState, priority);
                return 'queued';
            }
        };
    }, [settings, gameState, isProcessing]);

    const mergeThreadList = (base: PhoneThread[] = [], incoming: PhoneThread[] = []) => {
        const map = new Map(base.map(t => [t.id, t]));
        incoming.forEach(t => {
            const existing = map.get(t.id);
            if (!existing) {
                map.set(t.id, t);
                return;
            }
            map.set(t.id, { ...existing, ...t, 消息: t.消息 || existing.消息 });
        });
        return Array.from(map.values());
    };

    const mergePhoneState = (state: GameState, updates: any) => {
        if (!updates) return state;
        const nextState = ensurePhoneStateBase({ ...state, 手机: { ...state.手机 } });
        const phone = nextState.手机;
        if (!phone) return state;
        if (updates.设备) phone.设备 = { ...phone.设备, ...updates.设备 };
        if (updates.联系人) phone.联系人 = { ...phone.联系人, ...updates.联系人 };
        if (updates.朋友圈) {
            const nextMoments = Array.isArray(updates.朋友圈.帖子)
                ? [...(phone.朋友圈?.帖子 || []), ...updates.朋友圈.帖子]
                : (phone.朋友圈?.帖子 || []);
            const deduped = nextMoments.filter((post, idx, arr) => post?.id ? arr.findIndex(p => p?.id === post.id) === idx : true);
            phone.朋友圈 = { ...phone.朋友圈, ...updates.朋友圈, 帖子: deduped };
        }
        if (updates.公共帖子) {
            const nextForum = Array.isArray(updates.公共帖子.帖子)
                ? [...(phone.公共帖子?.帖子 || []), ...updates.公共帖子.帖子]
                : (phone.公共帖子?.帖子 || []);
            const deduped = nextForum.filter((post, idx, arr) => post?.id ? arr.findIndex(p => p?.id === post.id) === idx : true);
            phone.公共帖子 = { ...phone.公共帖子, ...updates.公共帖子, 帖子: deduped };
        }
        if (updates.对话) {
            const dialog = { ...phone.对话 };
            if (updates.对话.私聊) dialog.私聊 = mergeThreadList(dialog.私聊 || [], updates.对话.私聊);
            if (updates.对话.群聊) dialog.群聊 = mergeThreadList(dialog.群聊 || [], updates.对话.群聊);
            if (updates.对话.公共频道) dialog.公共频道 = mergeThreadList(dialog.公共频道 || [], updates.对话.公共频道);
            phone.对话 = dialog;
        }
        if (updates.待发送) phone.待发送 = updates.待发送;
        nextState.手机 = normalizePhoneState(phone);
        return nextState;
    };

    const appendPhoneMemoryEntries = (state: GameState, entries: string[]) => {
        if (!entries || entries.length === 0) return state;
        const nextState = { ...state, 记忆: { ...state.记忆 } };
        const list = nextState.记忆.shortTerm || [];
        const nowTime = nextState.游戏时间 || '未知';
        entries.forEach(text => {
            list.push({ content: text, timestamp: nowTime, turnIndex: nextState.回合数 || 0 });
        });
        nextState.记忆.shortTerm = list;
        return nextState;
    };

    const applyThreadSummaries = (state: GameState, summaries: any[]) => {
        if (!summaries || summaries.length === 0 || !state.手机) return state;
        const summaryMap = new Map(summaries.map(s => [s.threadId, s.summary]));
        const updateThread = (t: PhoneThread) => {
            if (!summaryMap.has(t.id)) return t;
            const lastStamp = t.消息?.[t.消息.length - 1]?.timestampValue || Date.now();
            return {
                ...t,
                摘要: summaryMap.get(t.id),
                摘要时间: state.游戏时间 || '',
                摘要更新时间: lastStamp
            };
        };
        return {
            ...state,
            手机: {
                ...state.手机,
                对话: {
                    私聊: (state.手机.对话?.私聊 || []).map(updateThread),
                    群聊: (state.手机.对话?.群聊 || []).map(updateThread),
                    公共频道: (state.手机.对话?.公共频道 || []).map(updateThread),
                }
            }
        };
    };

    const applyPhoneResponseToState = (state: GameState, response: PhoneAIResponse, playerName: string) => {
        let nextState = state;
        if (response.phone_updates) nextState = mergePhoneState(nextState, response.phone_updates);
        if (response.messages) nextState = enqueuePhoneMessages(nextState, response.messages, playerName);
        if (response.tavern_commands && response.tavern_commands.length > 0) {
            const hasPhonePayload = !!response.phone_updates || (Array.isArray(response.messages) && response.messages.length > 0);
            const commands = hasPhonePayload
                ? response.tavern_commands.filter(cmd => !(typeof cmd?.key === 'string' && cmd.key.startsWith('gameState.手机')))
                : response.tavern_commands;
            if (commands.length > 0) {
                nextState = processTavernCommands(nextState, commands).newState;
            }
        }
        if (response.short_memory && response.short_memory.length > 0) {
            nextState = appendPhoneMemoryEntries(nextState, response.short_memory);
        }
        if (response.thread_summaries && response.thread_summaries.length > 0) {
            nextState = applyThreadSummaries(nextState, response.thread_summaries);
        }
        if (typeof response.time_advance_minutes === 'number' && response.time_advance_minutes > 0) {
            const adv = advanceGameTimeByMinutes(nextState.游戏时间, response.time_advance_minutes);
            nextState = {
                ...nextState,
                游戏时间: adv.time,
                当前日期: advanceDateString(nextState.当前日期, adv.dayDelta)
            };
        }
        return nextState;
    };

    const adjustPhoneResponseForChat = (response: PhoneAIResponse) => {
        if (!response || !Array.isArray(response.messages)) return response;
        const adjusted = response.messages.map(msg => {
            if (typeof msg?.delay_minutes === 'number'
                && msg.delay_minutes > 10
                && !msg.deliver_at_game_time
                && !msg.trigger) {
                return { ...msg, delay_minutes: 8 };
            }
            return msg;
        });
        if (typeof response.time_advance_minutes === 'number') {
            return { ...response, messages: adjusted };
        }
        const shortDelays = adjusted
            .map(m => (typeof m.delay_minutes === 'number' ? m.delay_minutes : 0))
            .filter(v => v > 0 && v <= 10);
        if (shortDelays.length === 0) {
            return { ...response, messages: adjusted };
        }
        const autoAdvance = Math.min(10, Math.max(...shortDelays));
        return { ...response, messages: adjusted, time_advance_minutes: autoAdvance };
    };

    const shouldSummarizeThread = (thread: PhoneThread) => {
        const threshold = 18;
        if (!thread.消息 || thread.消息.length < threshold) return false;
        const lastStamp = thread.消息[thread.消息.length - 1]?.timestampValue || 0;
        const summaryStamp = thread.摘要更新时间 || 0;
        const newCount = thread.消息.filter(m => (m.timestampValue || 0) > summaryStamp).length;
        return newCount >= 6;
    };

    const requestThreadSummary = async (thread: PhoneThread, baseState: GameState) => {
        if (!thread || phoneSummaryInFlight.current.has(thread.id)) return;
        if (!shouldSummarizeThread(thread)) return;
        if (!isPhoneApiConfigured(settings)) return;
        phoneSummaryInFlight.current.add(thread.id);
        try {
            const snippet = (thread.消息 || []).slice(-20).map(m => `[${m.发送者}] ${m.内容}`).join('\\n');
            const input = `[THREAD_SUMMARY]\\n线程: ${thread.标题}\\n请忽略手机可用性限制，仅生成 thread_summaries。\\n消息:\\n${snippet}`;
            const resp = await generatePhoneResponse(input, baseState, settings);
            const summary = Array.isArray(resp.thread_summaries) && resp.thread_summaries.length > 0 ? resp.thread_summaries[0].summary : '';
            if (!summary) return;
            setGameState(prev => {
                const phone = prev.手机;
                if (!phone) return prev;
                const updateThread = (t: PhoneThread) => {
                    if (t.id !== thread.id) return t;
                    const lastStamp = t.消息?.[t.消息.length - 1]?.timestampValue || Date.now();
                    return { ...t, 摘要: summary, 摘要时间: prev.游戏时间 || '', 摘要更新时间: lastStamp };
                };
                return {
                    ...prev,
                    手机: {
                        ...phone,
                        对话: {
                            私聊: (phone.对话?.私聊 || []).map(updateThread),
                            群聊: (phone.对话?.群聊 || []).map(updateThread),
                            公共频道: (phone.对话?.公共频道 || []).map(updateThread),
                        }
                    }
                };
            });
        } finally {
            phoneSummaryInFlight.current.delete(thread.id);
        }
    };

    const shouldTriggerAdvance = (trigger: any, state: GameState) => {
        if (!trigger) return false;
        const location = state.当前地点 || '';
        if (Array.isArray(trigger.locations) && trigger.locations.some((l: string) => location.includes(l))) return true;
        if (Array.isArray(trigger.confidants)) {
            const present = new Set((state.社交 || []).filter(c => c.是否在场).map(c => c.姓名));
            if (trigger.confidants.some((n: string) => present.has(n))) return true;
        }
        if (Array.isArray(trigger.taskIds)) {
            const active = new Set((state.任务 || []).filter(t => t.状态 === 'active').map(t => t.id));
            if (trigger.taskIds.some((id: string) => active.has(id))) return true;
        }
        if (Array.isArray(trigger.storyKeywords)) {
            const storyText = JSON.stringify(state.剧情 || {});
            if (trigger.storyKeywords.some((k: string) => storyText.includes(k))) return true;
        }
        if (Array.isArray(trigger.worldKeywords)) {
            const worldText = JSON.stringify(state.世界 || {});
            if (trigger.worldKeywords.some((k: string) => worldText.includes(k))) return true;
        }
        return false;
    };

    const updatePendingForTriggers = (state: GameState) => {
        const phone = state.手机;
        if (!phone || !Array.isArray(phone.待发送) || phone.待发送.length === 0) return { changed: false, pending: phone?.待发送 || [] };
        const nowTime = state.游戏时间;
        let changed = false;
        const updated = phone.待发送.map(item => {
            if (item.status === 'scheduled' && shouldTriggerAdvance(item.trigger, state)) {
                changed = true;
                return { ...item, deliverAt: nowTime };
            }
            return item;
        });
        return { changed, pending: updated };
    };

    const handleAIInteraction = async (
        input: string,
        contextType: 'ACTION' | 'PHONE' = 'ACTION',
        commandsOverride?: string[],
        stateOverride?: GameState,
        skipMemoryCheck: boolean = false,
        logInputOverride?: string
    ) => {
        const baseState = stateOverride || gameState;

        if (!skipMemoryCheck) {
            const allowBackgroundSummary = shouldBackgroundMemorySummary();
            if (memorySummaryState && !allowBackgroundSummary) {
                setTimeout(() => setDraftInput(input), 0);
                return;
            }
            const summaryRequest = getMemorySummaryRequest(baseState, settings);
            if (summaryRequest) {
                pushDebugToast(
                    'MEMORY',
                    `${summaryRequest.type} trigger: entries=${Array.isArray(summaryRequest.entries) ? summaryRequest.entries.length : 0}`
                );
                if (allowBackgroundSummary) {
                    if (!memorySummaryState) {
                        setMemorySummaryState(summaryRequest);
                    }
                } else {
                    setPendingInteraction({ input, contextType, commandsOverride, stateOverride, logInputOverride });
                    setMemorySummaryState(summaryRequest);
                    setTimeout(() => setDraftInput(input), 0);
                    return;
                }
            }
        }

        if (!stateOverride) setSnapshotState(structuredClone(gameState));
        const turnIndex = (baseState.回合数 || 1);
        
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        setIsProcessing(true);
        setLastAIResponse('');
        setLastAIThinking('');
        if (settings.enableStreaming) setIsStreaming(true);
        
        const logText = logInputOverride ?? input;
        const newUserLog: LogEntry = { 
            id: generateLegacyId(), 
            text: logText, 
            sender: 'player', 
            timestamp: Date.now(), 
            turnIndex: turnIndex, 
            snapshot: JSON.stringify(createStorageSnapshot(baseState)), 
            gameTime: baseState.游戏时间 
        };

        const stateWithUserLog = { 
            ...baseState, 
            日志: [...baseState.日志, newUserLog],
            处理中: true 
        };

        setGameState(stateWithUserLog);
        
        try {

            const onStreamChunk = (() => {
                if (!settings.enableStreaming) return undefined;
                let lastEmitted = '';
                let lastTime = 0;
                const intervalMs = 80;
                const minChars = 128;
                return (chunk: string) => {
                    const now = Date.now();
                    const delta = chunk.length - lastEmitted.length;
                    const shouldEmit = (now - lastTime) >= intervalMs || delta >= minChars;
                    if (!shouldEmit) return;
                    lastEmitted = chunk;
                    lastTime = now;
                    const { thinking } = extractThinkingBlocks(chunk);
                    setLastAIResponse(chunk);
                    if (thinking) setLastAIThinking(thinking);
                };
            })();

            const shouldRunIpEnrichment = contextType === 'ACTION' && (baseState.回合数 || 1) <= 1;

            const aiResponse = await generateDungeonMasterResponse(
                input,
                stateWithUserLog,
                settings,
                "",
                commandsOverride || [],
                abortController.signal,
                onStreamChunk
            );

            const firstTurnIpProfile = shouldRunIpEnrichment
                ? await fetchFamousIpProfileWithAI(baseState.角色?.姓名 || '', settings, abortController.signal)
                : null;
            
            let nextStateForPhoneSync: GameState | null = null;
            setLastAIThinking(aiResponse.thinking || '');
            const rawCommandsForService = Array.isArray(aiResponse.tavern_commands) ? aiResponse.tavern_commands : [];

            const phoneSyncEnabled = !!aiResponse.phone_sync_plan && isPhoneApiConfigured(settings);
            let filteredCommandsForService = phoneSyncEnabled
                ? rawCommandsForService.filter(cmd => !(typeof cmd?.key === 'string' && cmd.key.startsWith('gameState.手机')))
                : rawCommandsForService;

            // A-011 FIX: In Microservice Mode, strip most World/Social writes to avoid clobbering.
            // Keep a narrow allowlist for NPC presence bootstrap from main narrative.
            if (isMicroserviceMode()) {
                filteredCommandsForService = filteredCommandsForService.filter(cmd => {
                    const k = String(cmd?.key || '');
                    const action = String(cmd?.action ?? cmd?.type ?? cmd?.command ?? '').toLowerCase();
                    if (k.startsWith('gameState.世界')) return false;
                    if (k.includes('NPC后台跟踪')) return false;
                    if (k.startsWith('gameState.社交')) {
                        const isSocialRootPush = (k === 'gameState.社交' || k === 'gameState.社交[]') && action === 'push';
                        const isSocialUpsert = action === 'upsert_npc';
                        const isPresenceFieldSet = /^gameState\.社交\[\d+\]\.(是否在场|当前状态|位置详情|坐标)$/.test(k) && action === 'set';
                        return isSocialRootPush || isSocialUpsert || isPresenceFieldSet;
                    }
                    return true;
                });
            }

            const responseLogsForService = Array.isArray(aiResponse.logs) ? aiResponse.logs : [];
            const narrativeForService = aiResponse.narrative || '';
            const logsForService = responseLogsForService.length > 0
                ? responseLogsForService
                : (narrativeForService ? [{ sender: '旁白', text: narrativeForService }] : []);
            setGameState(prev => {
                if (aiResponse.rawResponse) setLastAIResponse(aiResponse.rawResponse);
                if (aiResponse.action_options) setCurrentOptions(aiResponse.action_options || []);

                const responseId = generateLegacyId();
                const responseSnapshot = JSON.stringify(createStorageSnapshot(stateWithUserLog));
                const rawCommands = rawCommandsForService;
                const commands = filteredCommandsForService;
                let logs = responseLogsForService;
                const narrative = narrativeForService;
                
                if (logs.length === 0 && !narrative && aiResponse.rawResponse) {
                    logs = [{ sender: "system", text: `(数据解析异常，原始响应):\n${aiResponse.rawResponse}` }];
                }

                let { newState } = processTavernCommands(prev, commands);
                const wearAction = contextType === 'ACTION' ? classifyDurabilityAction(input) : null;
                if (wearAction) {
                    newState = applyDurabilityWear(newState, wearAction);
                }

                let ipEnrichmentApplied = false;
                let ipEnrichmentProfileId = '';
                if (shouldRunIpEnrichment) {
                    const enrichmentResult = applyFamousIpFirstTurnEnrichment(newState, firstTurnIpProfile);
                    if (enrichmentResult.applied) {
                        newState = enrichmentResult.state;
                        ipEnrichmentApplied = true;
                        ipEnrichmentProfileId = enrichmentResult.profileId || '';
                    }
                }

                const newLogs: LogEntry[] = [];
                const aiLogGameTime = newState.游戏时间;

                // 1-to-1 Mapping: AI generates shortTerm summary for THIS turn
                if (aiResponse.shortTerm) {
                    if (!newState.记忆.shortTerm) newState.记忆.shortTerm = [];
                    newState.记忆.shortTerm.push({
                        content: aiResponse.shortTerm,
                        timestamp: aiLogGameTime,
                        turnIndex: turnIndex
                    });
                } else {
                    // Fallback: Use logs summary if AI forgot to generate shortTerm
                    const fallbackSummary = logs.map(l => l.text).join(' ').substring(0, 100) + "...";
                    newState.记忆.shortTerm.push({
                        content: `[Auto-Gen] ${fallbackSummary}`,
                        timestamp: aiLogGameTime,
                        turnIndex: turnIndex
                    });
                }

                if (logs.length > 0) {
                    logs.forEach((l, idx) => {
                        let sender = l.sender;
                        if (sender === 'narrative' || sender === '旁白' || sender === 'narrator') sender = '旁白';
                        
                        const rawData = aiResponse.rawResponse;
                        const thinking = idx === 0 ? aiResponse.thinking : undefined;
                        const repairNote = idx === 0 ? aiResponse.repairNote : undefined;

                        newLogs.push({ 
                            id: generateLegacyId(), 
                            text: l.text, 
                            sender: sender, 
                            timestamp: Date.now() + idx, 
                            turnIndex, 
                            gameTime: aiLogGameTime,
                            rawResponse: rawData,
                            thinking,
                            repairNote,
                            responseId,
                            snapshot: responseSnapshot
                        });
                    });
                } else if (narrative) {
                     newLogs.push({ 
                         id: generateLegacyId(), 
                         text: narrative, 
                         sender: '旁白', 
                         timestamp: Date.now(), 
                         turnIndex, 
                         gameTime: aiLogGameTime,
                         rawResponse: aiResponse.rawResponse,
                         thinking: aiResponse.thinking,
                         repairNote: aiResponse.repairNote,
                         responseId,
                         snapshot: responseSnapshot
                     });
                }
                if (ipEnrichmentApplied) {
                    newLogs.push({
                        id: generateLegacyId(),
                        text: `系统已完成角色IP资料补全：${ipEnrichmentProfileId}（服装/常用物品/武器）`,
                        sender: '系统',
                        timestamp: Date.now() + 999,
                        turnIndex,
                        gameTime: aiLogGameTime,
                        responseId,
                        snapshot: responseSnapshot
                    });
                }

                newState.日志 = [...newState.日志, ...newLogs];
                newState.处理中 = false;
                newState.回合数 = (prev.回合数 || 1) + 1;
                nextStateForPhoneSync = newState;
                return newState;
            });

            if (aiResponse.phone_sync_plan && nextStateForPhoneSync) {
                enqueuePhoneSyncPlan(aiResponse.phone_sync_plan, nextStateForPhoneSync);
            }

            if (nextStateForPhoneSync && isMicroserviceMode()) {
                const meta = {
                    playerInput: input,
                    logs: logsForService,
                    appliedCommands: filteredCommandsForService
                };
                const npcNames = (nextStateForPhoneSync.社交 || []).map(c => c.姓名).filter(Boolean);
                const logText = logsForService.map(l => l.text).join('\n');
                const mentionedNpc = npcNames.some(name => logText.includes(name));
                const locationChanged = baseState.当前地点 !== nextStateForPhoneSync.当前地点;
                const hasTracking = Array.isArray(nextStateForPhoneSync.世界?.NPC后台跟踪) && nextStateForPhoneSync.世界?.NPC后台跟踪.length > 0;
                pushDebugToast(
                    'MS GATE',
                    `npc=${mentionedNpc ? 'Y' : 'N'} track=${hasTracking ? 'Y' : 'N'} move=${locationChanged ? 'Y' : 'N'}`
                );
                const socialInput = buildServiceInput('social', nextStateForPhoneSync, meta);
                const npcSyncInput = buildServiceInput('npcSync', nextStateForPhoneSync, meta);
                const npcBrainInput = buildServiceInput('npcBrain', nextStateForPhoneSync, meta);

                if (locationChanged) {
                    enqueueMicroserviceTask('npcSync', npcSyncInput, nextStateForPhoneSync, MICROSERVICE_PRIORITIES.npcSync);
                }
                if (mentionedNpc || hasTracking) {
                    enqueueMicroserviceTask('npcBrain', npcBrainInput, nextStateForPhoneSync, MICROSERVICE_PRIORITIES.npcBrain);
                }
                if (mentionedNpc) {
                    enqueueMicroserviceTask('social', socialInput, nextStateForPhoneSync, MICROSERVICE_PRIORITIES.social);
                }
            }
        } catch (error: any) {
            if (isAbortError(error)) {
                setGameState(prev => ({ ...prev, 处理中: false }));
            } else {
                console.error("Interaction failed:", error);
                setGameState(prev => ({ 
                    ...prev, 
                    处理中: false, 
                    日志: [...prev.日志, { id: generateLegacyId(), text: `Error: ${error.message}`, sender: 'system', timestamp: Date.now() }] 
                }));
            }
        } finally {
            setIsProcessing(false);
            setIsStreaming(false);
            clearPendingCommands();
            abortControllerRef.current = null;
        }
    };


    const updateConfidant = (
        id: string,
        updates: Partial<Confidant> & { 当前状态?: '在场' | '离场' | '死亡' | '失踪' }
    ) => {
        const normalizedUpdates: Partial<Confidant> & { 当前状态?: '在场' | '离场' | '死亡' | '失踪' } = { ...updates };
        if (typeof updates.是否在场 === 'boolean' && !updates.当前状态) {
            normalizedUpdates.当前状态 = updates.是否在场 ? '在场' : '离场';
        }
        if (typeof updates.当前状态 === 'string' && typeof updates.是否在场 !== 'boolean') {
            normalizedUpdates.是否在场 = updates.当前状态 === '在场';
        }
        setGameState(prev => ({ ...prev, 社交: prev.社交.map(c => c.id === id ? { ...c, ...normalizedUpdates } : c) }));
    };
    const updateMemory = (newMem: MemorySystem) => setGameState(prev => ({ ...prev, 记忆: newMem }));

    const stopInteraction = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setIsProcessing(false);
        setIsStreaming(false);
        setGameState(prev => ({ ...prev, 处理中: false }));
        clearPendingCommands();
    };
    const handlePhoneSyncPlan = async (plan: any, baseState: GameState) => {
        const connectCheck = isPhoneConnected(baseState);
        if (!connectCheck.ok) return;
        if (!isPhoneApiConfigured(settings)) return;
        try {
            setIsPhoneProcessing(true);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope('sync');
            const input = `[PHONE_SYNC_PLAN]\n${JSON.stringify(plan)}`;
            const phoneResp = await generatePhoneResponse(input, baseState, settings);
            if (!phoneResp.allowed) {
                if (phoneResp.blocked_reason) {
                    pushPhoneNotification('终端同步失败', phoneResp.blocked_reason);
                }
                return;
            }
            const playerName = baseState.角色?.姓名 || 'Player';
            const nextState = applyPhoneResponseToState(baseState, phoneResp, playerName);
            setGameState(nextState);
        } catch (e) {
            console.error('Phone sync plan failed', e);
        } finally {
            setIsPhoneProcessing(false);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope(null);
        }
    };
    const handleSendMessage = async (content: string, thread: PhoneThread) => {
        const trimmed = content.trim();
        if (!trimmed || !thread) return;
        const localCheck = isPhoneLocallyAvailable(gameState);
        if (!localCheck.ok) {
            alert(localCheck.reason || '当前无法使用手机');
            return;
        }
        const timestampValue = Date.now();
        const playerName = gameState.角色?.姓名 || 'Player';
        const newMsg: PhoneMessage = {
            id: generateNextId('Msg', thread.消息 || []),
            发送者: playerName,
            内容: trimmed,
            时间戳: gameState.游戏时间 || '未知',
            timestampValue,
            类型: 'text',
            状态: 'sent'
        };
        let nextState: GameState | null = null;
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;
            const updateThread = (t: PhoneThread) => {
                if (t.id !== thread.id) return t;
                return { ...t, 消息: [...(t.消息 || []), newMsg] };
            };
            const nextPhone = {
                ...phone,
                对话: {
                    私聊: (phone.对话?.私聊 || []).map(updateThread),
                    群聊: (phone.对话?.群聊 || []).map(updateThread),
                    公共频道: (phone.对话?.公共频道 || []).map(updateThread),
                }
            };
            const otherParty = thread.类型 === 'private'
                ? (thread.成员 || []).find(m => m && m !== playerName)
                : null;
            if (otherParty) {
                const recent = Array.isArray(nextPhone.联系人?.最近) ? nextPhone.联系人?.最近 : [];
                const nextRecent = [otherParty, ...recent.filter(n => n !== otherParty)].slice(0, 8);
                nextPhone.联系人 = { ...nextPhone.联系人, 最近: nextRecent };
            }
            nextState = { ...prev, 手机: nextPhone };
            return nextState;
        });
        if (!nextState) return;
        const otherParty = thread.类型 === 'private'
            ? (thread.成员 || []).find(m => m && m !== playerName) || thread.标题
            : thread.标题;
        const channelLabel = thread.类型 === 'private' ? '私信' : (thread.类型 === 'group' ? '群聊' : '公共频道');
        if (!isPhoneApiConfigured(settings)) {
            const finalState = appendPhoneMemoryEntries(nextState, [`【手机】与${otherParty}聊天：${trimmed}`]);
            setGameState(finalState);
            return;
        }
        try {
            setIsPhoneProcessing(true);
            setPhoneProcessingThreadId(thread.id);
            setPhoneProcessingScope('chat');
            const phoneInput = `[PHONE_CHAT]\n[手机/${channelLabel}] ${otherParty}: ${trimmed}`;
            const phoneResp = await generatePhoneResponse(phoneInput, nextState, settings);
            if (!phoneResp.allowed) {
                alert(phoneResp.blocked_reason || '当前剧情环境无法使用手机');
                setGameState(prev => {
                    const phone = prev.手机;
                    if (!phone) return prev;
                    const updateThread = (t: PhoneThread) => ({
                        ...t,
                        消息: (t.消息 || []).map(m => m.id === newMsg.id ? { ...m, 状态: 'failed' } : m)
                    });
                    return {
                        ...prev,
                        手机: {
                            ...phone,
                            对话: {
                                私聊: (phone.对话?.私聊 || []).map(updateThread),
                                群聊: (phone.对话?.群聊 || []).map(updateThread),
                                公共频道: (phone.对话?.公共频道 || []).map(updateThread),
                            }
                        }
                    };
                });
                return;
            }
            const adjustedResp = adjustPhoneResponseForChat(phoneResp);
            let finalState = applyPhoneResponseToState(nextState, adjustedResp, playerName);
            finalState = appendPhoneMemoryEntries(finalState, [`【手机】与${otherParty}聊天：${trimmed}`]);
            setGameState(finalState);
            requestThreadSummary(thread, finalState);
        } catch (e: any) {
            alert(`手机API调用失败: ${e.message || '未知错误'}`);
            setGameState(prev => appendPhoneMemoryEntries(prev, [`【手机】与${otherParty}聊天：${trimmed}`]));
        } finally {
            setIsPhoneProcessing(false);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope(null);
        }
    };
    const handleEditPhoneMessage = (id: string, content: string) => {
        if (!id) return;
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;
            const updateThread = (t: PhoneThread) => ({
                ...t,
                消息: (t.消息 || []).map(m => m.id === id ? { ...m, 内容: content } : m)
            });
            return {
                ...prev,
                手机: {
                    ...phone,
                    对话: {
                        私聊: (phone.对话?.私聊 || []).map(updateThread),
                        群聊: (phone.对话?.群聊 || []).map(updateThread),
                        公共频道: (phone.对话?.公共频道 || []).map(updateThread),
                    }
                }
            };
        });
    };
    const handleDeletePhoneMessage = (id: string) => {
        if (!id) return;
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;
            const updateThread = (t: PhoneThread) => ({
                ...t,
                消息: (t.消息 || []).filter(m => m.id !== id)
            });
            return {
                ...prev,
                手机: {
                    ...phone,
                    对话: {
                        私聊: (phone.对话?.私聊 || []).map(updateThread),
                        群聊: (phone.对话?.群聊 || []).map(updateThread),
                        公共频道: (phone.对话?.公共频道 || []).map(updateThread),
                    }
                }
            };
        });
    };

    const handlePlayerInput = (content: string) => {
        if (isProcessing) return;
        const queued = consumeCommandQueue();
        const commandPayload = queued.map(c => c.text);
        const commandBlock = commandPayload.length > 0
            ? `[用户指令]\n${commandPayload.join('\n')}\n[/用户指令]\n`
            : '';
        const aiInput = commandBlock ? `${commandBlock}${content}` : content;
        handleAIInteraction(aiInput, 'ACTION', commandPayload, undefined, false, content);
    };
    const handleCreateMoment = async (content: string, imageDesc?: string) => {
        if (!content.trim()) return;
        const localCheck = isPhoneLocallyAvailable(gameState);
        if (!localCheck.ok) {
            alert(localCheck.reason || '当前无法使用手机');
            return;
        }
        const timestampValue = Date.now();
        const postId = `Mom_${timestampValue}`;
        const newPost: PhonePost = {
            id: postId,
            发布者: gameState.角色.姓名 || 'Player',
            头像: gameState.角色.头像 || '',
            内容: content.trim(),
            时间戳: gameState.游戏时间 || '未知',
            timestampValue: timestampValue,
            点赞数: 0,
            评论: [],
            图片描述: imageDesc || undefined,
            可见性: 'friends'
        };
        const nextState: GameState = {
            ...gameState,
            手机: {
                ...gameState.手机,
                朋友圈: {
                    ...gameState.手机?.朋友圈,
                    仅好友可见: gameState.手机?.朋友圈?.仅好友可见 ?? true,
                    帖子: [...(gameState.手机?.朋友圈?.帖子 || []), newPost]
                }
            }
        };
        setGameState(nextState);
        const descText = imageDesc ? `（图片描述：${imageDesc}）` : '';
        if (!isPhoneApiConfigured(settings)) {
            const finalState = appendPhoneMemoryEntries(nextState, [`【手机】朋友圈发布：${content.trim()}`]);
            setGameState(finalState);
            return;
        }
        try {
            setIsPhoneProcessing(true);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope('moment');
            const phoneResp = await generatePhoneResponse(`[PHONE_POST] 我在朋友圈发布动态：${content.trim()}${descText}`, nextState, settings);
            if (!phoneResp.allowed) {
                alert(phoneResp.blocked_reason || '当前剧情环境无法使用手机');
                setGameState(prev => {
                    const phone = prev.手机;
                    if (!phone) return prev;
                    const nextPosts = (phone.朋友圈?.帖子 || []).filter(p => p.id !== postId);
                    return {
                        ...prev,
                        手机: {
                            ...phone,
                            朋友圈: {
                                仅好友可见: phone.朋友圈?.仅好友可见 ?? true,
                                帖子: nextPosts
                            }
                        }
                    };
                });
                return;
            }
            setGameState(prev => {
                let finalState = applyPhoneResponseToState(prev, phoneResp, gameState.角色?.姓名 || 'Player');
                finalState = appendPhoneMemoryEntries(finalState, [`【手机】朋友圈发布：${content.trim()}`]);
                return finalState;
            });
        } catch (e: any) {
            alert(`手机API调用失败: ${e.message || '未知错误'}`);
            setGameState(prev => appendPhoneMemoryEntries(prev, [`【手机】朋友圈发布：${content.trim()}`]));
        } finally {
            setIsPhoneProcessing(false);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope(null);
        }
    };
    const handleCreatePublicPost = async (payload: { title: string; content: string; imageDesc?: string; boardName?: string }) => {
        const title = payload?.title?.trim() || '';
        const content = payload?.content?.trim() || '';
        const imageDesc = payload?.imageDesc;
        const boardName = payload?.boardName;
        if (!content) return;
        const localCheck = isPhoneLocallyAvailable(gameState);
        if (!localCheck.ok) {
            alert(localCheck.reason || '当前无法使用手机');
            return;
        }
        const timestampValue = Date.now();
        const postId = `Forum_${timestampValue}`;
        const newPost: ForumPost = {
            id: postId,
            标题: title || content.slice(0, 20),
            内容: content,
            发布者: gameState.角色.姓名 || 'Player',
            头像: gameState.角色.头像 || '',
            时间戳: gameState.游戏时间 || '未知',
            timestampValue,
            板块: boardName || '热门',
            点赞数: 0,
            回复: [],
            图片描述: imageDesc || undefined,
            话题标签: boardName ? [boardName] : undefined
        };
        const nextState: GameState = {
            ...gameState,
            手机: {
                ...gameState.手机,
                公共帖子: {
                    ...gameState.手机?.公共帖子,
                    帖子: [...(gameState.手机?.公共帖子?.帖子 || []), newPost]
                }
            }
        };
        setGameState(nextState);
        const descText = imageDesc ? `（图片描述：${imageDesc}）` : '';
        const topicText = boardName ? `（板块：${boardName}）` : '';
        if (!isPhoneApiConfigured(settings)) {
            let finalState = appendPhoneMemoryEntries(nextState, [`【手机】论坛发布：${title || content}`]);
            setGameState(finalState);
            handleWorldInfoUpdate(`论坛动态：${title || content}`, finalState);
            return;
        }
        try {
            setIsPhoneProcessing(true);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope('forum');
            const phoneResp = await generatePhoneResponse(`[PHONE_POST] 我在公共论坛发布帖子：【${title || content}】${content}${descText}${topicText}`, nextState, settings);
            if (!phoneResp.allowed) {
                alert(phoneResp.blocked_reason || '当前剧情环境无法使用手机');
                setGameState(prev => {
                    const phone = prev.手机;
                    if (!phone) return prev;
                    const nextPosts = (phone.公共帖子?.帖子 || []).filter(p => p.id !== postId);
                    return {
                        ...prev,
                        手机: {
                            ...phone,
                            公共帖子: {
                                ...(phone.公共帖子 || {}),
                                帖子: nextPosts
                            }
                        }
                    };
                });
                return;
            }
            let updatedState: GameState | null = null;
            setGameState(prev => {
                let finalState = applyPhoneResponseToState(prev, phoneResp, gameState.角色?.姓名 || 'Player');
                finalState = appendPhoneMemoryEntries(finalState, [`【手机】论坛发布：${title || content}`]);
                updatedState = finalState;
                return finalState;
            });
            if (updatedState) {
                handleWorldInfoUpdate(`论坛动态：${title || content}`, updatedState);
            }
        } catch (e: any) {
            alert(`手机API调用失败: ${e.message || '未知错误'}`);
            setGameState(prev => appendPhoneMemoryEntries(prev, [`【手机】论坛发布：${title || content}`]));
            handleWorldInfoUpdate(`论坛动态：${title || content}`, nextState);
        } finally {
            setIsPhoneProcessing(false);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope(null);
        }
    };
    const handleLikeForumPost = (postId: string) => {
        if (!postId) return;
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;
            const nextPosts = (phone.公共帖子?.帖子 || []).map(post => {
                if (post.id !== postId) return post;
                return { ...post, 点赞数: (post.点赞数 || 0) + 1 };
            });
            return {
                ...prev,
                手机: {
                    ...phone,
                    公共帖子: {
                        ...(phone.公共帖子 || {}),
                        帖子: nextPosts
                    }
                }
            };
        });
    };
    const handleReplyForumPost = (payload: { postId: string; content: string }) => {
        const postId = payload?.postId;
        const content = payload?.content?.trim();
        if (!postId || !content) return;
        const localCheck = isPhoneLocallyAvailable(gameState);
        if (!localCheck.ok) {
            alert(localCheck.reason || '当前无法使用手机');
            return;
        }
        const replyId = `Reply_${Date.now()}`;
        const reply: ForumReply = {
            id: replyId,
            楼层: 1,
            发布者: gameState.角色?.姓名 || 'Player',
            内容: content,
            时间戳: gameState.游戏时间 || '未知'
        };
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;
            const nextPosts = (phone.公共帖子?.帖子 || []).map(post => {
                if (post.id !== postId) return post;
                const replies = Array.isArray(post.回复) ? post.回复 : [];
                const nextReply = { ...reply, 楼层: replies.length + 1 };
                return { ...post, 回复: [...replies, nextReply] };
            });
            let nextState = {
                ...prev,
                手机: {
                    ...phone,
                    公共帖子: {
                        ...(phone.公共帖子 || {}),
                        帖子: nextPosts
                    }
                }
            };
            nextState = appendPhoneMemoryEntries(nextState, [`【手机】论坛回复：${content}`]);
            return nextState;
        });
    };
    const handleWaitForPhoneReply = (thread?: PhoneThread | null) => {
        if (!thread || isProcessing) return;
        const target = thread.标题 || '对方';
        const waitText = thread.类型 === 'public'
            ? `我等待公共频道【${target}】的回复。`
            : thread.类型 === 'group'
                ? `我等待群聊【${target}】的回复。`
                : `我等待${target}的回复。`;
        handleAIInteraction(`（等待手机回复）${waitText}`, 'ACTION');
    };
    const handleCreateThread = (payload: { type: 'private' | 'group' | 'public'; title: string; members: string[] }) => {
        const title = payload.title?.trim();
        if (!title) return;
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;
            const dialog = phone.对话 || { 私聊: [], 群聊: [], 公共频道: [] };
            const bucket = payload.type === 'private'
                ? dialog.私聊
                : payload.type === 'group'
                    ? dialog.群聊
                    : dialog.公共频道;
            const exists = bucket.some((t: PhoneThread) => t.标题 === title && t.类型 === payload.type);
            if (exists) return prev;
            const newThread: PhoneThread = {
                id: generateNextId('Thr', bucket),
                类型: payload.type,
                标题: title,
                成员: Array.isArray(payload.members) && payload.members.length > 0 ? payload.members : [title],
                消息: [],
                未读: 0
            };
            const nextDialog = {
                ...dialog,
                私聊: payload.type === 'private' ? [...dialog.私聊, newThread] : dialog.私聊,
                群聊: payload.type === 'group' ? [...dialog.群聊, newThread] : dialog.群聊,
                公共频道: payload.type === 'public' ? [...dialog.公共频道, newThread] : dialog.公共频道
            };
            return {
                ...prev,
                手机: {
                    ...phone,
                    对话: nextDialog
                }
            };
        });
    };
    const handleWorldInfoUpdate = async (reason: string, stateOverride?: GameState) => {
        if (silentUpdateInFlight.current || isProcessing) {
            pushDebugToast('WORLD', `skip: ${silentUpdateInFlight.current ? 'in-flight' : 'processing'}`);
            return;
        }
        silentUpdateInFlight.current = true;
        const baseState = stateOverride || gameState;
        const input = reason ? `【系统】世界情报更新：${reason}` : '【系统】世界情报静默更新';
        const runUpdate = async () => {
            pushDebugToast('WORLD', `update start: ${reason || 'silent'}`);
            try {
                const useWorldService = isMicroserviceMode()
                    && (settings.aiConfig?.mode === 'separate' || settings.aiConfig?.serviceOverridesEnabled?.world);
                let aiResponse: any;
                if (useWorldService && isServiceConfigured('world')) {
                    const result = await generateServiceCommands('world', input, baseState, settings);
                    aiResponse = {
                        tavern_commands: result.tavern_commands,
                        logs: [],
                        shortTerm: '',
                        rawResponse: result.rawResponse,
                        repairNote: result.repairNote
                    };
                } else {
                    aiResponse = await generateWorldInfoResponse(
                        input,
                        baseState,
                        settings,
                        undefined,
                        undefined
                    );
                }
                let nextStateForPhoneSync: GameState | null = null;
                setGameState(prev => {
                    const rawCommands = Array.isArray(aiResponse.tavern_commands) ? aiResponse.tavern_commands : [];
                    const phoneSyncEnabled = !!aiResponse.phone_sync_plan && isPhoneApiConfigured(settings);
                    const commands = phoneSyncEnabled
                        ? rawCommands.filter(cmd => !(typeof cmd?.key === 'string' && cmd.key.startsWith('gameState.手机')))
                        : rawCommands;
                    const { newState } = processTavernCommands(prev, commands);
                    newState.处理中 = false;
                    nextStateForPhoneSync = newState;
                    return newState;
                });
                setDebugLast('__DXC_WORLD_LAST', {
                    ts: Date.now(),
                    tavern_commands: aiResponse.tavern_commands,
                    rawResponse: aiResponse.rawResponse,
                    repairNote: aiResponse.repairNote
                });
                pushDebugToast('WORLD', `update cmds=${Array.isArray(aiResponse.tavern_commands) ? aiResponse.tavern_commands.length : 0}`);
                if (aiResponse.phone_sync_plan && nextStateForPhoneSync) {
                    enqueuePhoneSyncPlan(aiResponse.phone_sync_plan, nextStateForPhoneSync);
                }
            } catch (e) {
                const message = e instanceof Error ? e.message : 'unknown error';
                setDebugLast('__DXC_WORLD_LAST', {
                    ts: Date.now(),
                    error: message
                });
                pushDebugToast('WORLD', `update error: ${message}`);
                console.error('World info update failed', e);
            } finally {
                silentUpdateInFlight.current = false;
            }
        };
        if (isMicroserviceMode()) {
            microserviceQueueRef.current.enqueue(runUpdate, { priority: MICROSERVICE_PRIORITIES.world });
        } else {
            await runUpdate();
        }
    };
    const handleMarkThreadRead = (threadId: string) => {
        if (!threadId) return;
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;
            const updateThread = (t: PhoneThread) => {
                if (t.id !== threadId) return t;
                const nextMessages = (t.消息 || []).map(m => (
                    m.状态 === 'received' ? { ...m, 状态: 'read' } : m
                ));
                return { ...t, 未读: 0, 消息: nextMessages };
            };
            return {
                ...prev,
                手机: {
                    ...phone,
                    对话: {
                        私聊: (phone.对话?.私聊 || []).map(updateThread),
                        群聊: (phone.对话?.群聊 || []).map(updateThread),
                        公共频道: (phone.对话?.公共频道 || []).map(updateThread),
                    }
                }
            };
        });
    };

    const resolveWorldUpdateInterval = (systemSettings?: SystemSettings) => {
        const direct = systemSettings?.世界更新间隔回合;
        if (typeof direct === 'number' && Number.isFinite(direct)) {
            return Math.max(0, Math.floor(direct));
        }
        const legacy = systemSettings?.更新频率;
        if (legacy === 'realtime') return 1;
        if (legacy === 'fast') return 2;
        if (legacy === 'manual') return 0;
        return 3;
    };

    const handleSilentWorldUpdate = async () => {
        await handleWorldInfoUpdate('世界情报静默更新', gameState);
    };

    useEffect(() => {
        const systemSettings = gameState.系统设置 || settings.系统设置;
        const interval = resolveWorldUpdateInterval(systemSettings);
        const currentTurn = typeof gameState.回合数 === 'number' ? gameState.回合数 : 0;
        const nextTurn = gameState.世界?.下次更新回合;

        if (lastWorldIntervalRef.current !== interval) {
            lastWorldIntervalRef.current = interval;
            lastWorldUpdateRef.current = null;
            if (!interval || interval <= 0) {
                if (nextTurn !== null && nextTurn !== undefined) {
                    setGameState(prev => ({
                        ...prev,
                        世界: {
                            ...prev.世界,
                            下次更新回合: undefined
                        }
                    }));
                }
                return;
            }
            const desired = currentTurn + interval;
            if (nextTurn !== desired) {
                setGameState(prev => ({
                    ...prev,
                    世界: {
                        ...prev.世界,
                        下次更新回合: desired
                    }
                }));
            }
            return;
        }

        if (!interval || interval <= 0) {
            if (nextTurn !== null && nextTurn !== undefined) {
                setGameState(prev => ({
                    ...prev,
                    世界: {
                        ...prev.世界,
                        下次更新回合: undefined
                    }
                }));
            }
            return;
        }

        if (typeof nextTurn !== 'number' || !Number.isFinite(nextTurn)) {
            const desired = currentTurn + interval;
            setGameState(prev => ({
                ...prev,
                世界: {
                    ...prev.世界,
                    下次更新回合: desired
                }
            }));
            return;
        }

        if (currentTurn >= nextTurn && lastWorldUpdateRef.current !== nextTurn) {
            lastWorldUpdateRef.current = nextTurn;
            pushDebugToast('WORLD', `due: turn=${currentTurn} next=${nextTurn}`);
            void handleSilentWorldUpdate().catch((error) => {
                console.error('Silent world update failed', error);
                pushDebugToast('WORLD', 'update failed');
                setError('世界静默更新失败');
            });
            const desired = currentTurn + interval;
            if (desired !== nextTurn) {
                setGameState(prev => ({
                    ...prev,
                    世界: {
                        ...prev.世界,
                        下次更新回合: desired
                    }
                }));
            }
        }
    }, [
        gameState.回合数,
        gameState.世界?.下次更新回合,
        gameState.系统设置?.世界更新间隔回合,
        gameState.系统设置?.更新频率,
        settings.系统设置?.世界更新间隔回合,
        settings.系统设置?.更新频率
    ]);

    useEffect(() => {
        if (!gameState.手机?.待发送 || gameState.手机.待发送.length === 0) return;
        const triggerResult = updatePendingForTriggers(gameState);
        let nextState = gameState;
        if (triggerResult.changed) {
            nextState = { ...nextState, 手机: { ...nextState.手机, 待发送: triggerResult.pending } };
        }
        const delivery = applyPhoneDeliveries(nextState, nextState.游戏时间);
        if (!triggerResult.changed && delivery.delivered.length === 0) return;
        let finalState = delivery.nextState;
        if (delivery.delivered.length > 0) {
            const memoryEntries = delivery.delivered
                .filter(m => m.内容)
                .map(m => `【手机】与${m.发送者 || '未知'}聊天：${m.内容}`);
            finalState = appendPhoneMemoryEntries(finalState, memoryEntries);
            pushPhoneNotification('手机新消息', `收到 ${delivery.delivered.length} 条新消息`);
            const affected = new Set(delivery.delivered.map(m => m.id));
            const allThreads = [
                ...(finalState.手机?.对话?.私聊 || []),
                ...(finalState.手机?.对话?.群聊 || []),
                ...(finalState.手机?.对话?.公共频道 || [])
            ];
            allThreads.forEach(t => {
                if ((t.消息 || []).some(m => affected.has(m.id))) {
                    requestThreadSummary(t, finalState);
                }
            });
        }
        setGameState(finalState);
    }, [gameState.游戏时间, gameState.手机?.待发送, gameState.当前地点, gameState.社交, gameState.剧情, gameState.世界]);
    const handlePlayerAction = (action: 'attack' | 'skill' | 'guard' | 'escape' | 'talk' | 'item', payload?: any) => {
        if (isProcessing) return;
        let input = "";
        const targetName = payload?.targetName ? `【${payload.targetName}】` : "";
        switch (action) {
            case 'attack': input = targetName ? `我攻击${targetName}。` : "我发起攻击。"; break;
            case 'guard': input = targetName ? `我对${targetName}保持防御姿态。` : "我采取防御姿态。"; break;
            case 'escape': input = "我尝试逃跑！"; break;
            case 'talk': input = `(自由行动) ${payload}`; break;
            case 'skill': {
                const isMagic = payload?.__kind === 'MAGIC';
                const actionLabel = isMagic ? '魔法' : '技能';
                input = `我发动${actionLabel}【${payload?.名称 || 'Unknown'}】${targetName ? `，目标${targetName}` : ""}。`;
                break;
            }
            case 'item': input = `我使用道具【${payload?.名称 || 'Unknown'}】。`; break;
        }
        if (input) handleAIInteraction(input, 'ACTION');
    };
    const handleReroll = () => {
        if (isProcessing) return;
        const logs = gameState.日志;
        if (logs.length === 0) return;
        let lastPlayerIndex = -1;
        for (let i = logs.length - 1; i >= 0; i--) { if (logs[i].sender === 'player') { lastPlayerIndex = i; break; } }
        if (lastPlayerIndex === -1) return;
        const lastLog = logs[lastPlayerIndex];
        let stateToUse = gameState;
        if (lastLog.snapshot) { try { stateToUse = JSON.parse(lastLog.snapshot); } catch (e) { stateToUse = { ...gameState, 日志: logs.slice(0, lastPlayerIndex) }; } }
        else { stateToUse = { ...gameState, 日志: logs.slice(0, lastPlayerIndex) }; }
        handleAIInteraction(lastLog.text, 'ACTION', [], stateToUse);
    };
    const applyAiResponseToState = (
        state: GameState,
        response: any,
        turnIndex: number,
        logsForResponse: LogEntry[]
    ) => {
        const rawCommands = Array.isArray(response?.tavern_commands) ? response.tavern_commands : [];
        const phoneSyncEnabled = !!(response as any)?.phone_sync_plan && isPhoneApiConfigured(settings);
        const commands = phoneSyncEnabled
            ? rawCommands.filter(cmd => !(typeof cmd?.key === 'string' && cmd.key.startsWith('gameState.手机')))
            : rawCommands;
        let { newState } = processTavernCommands(state, commands);
        if ((state.回合数 || 1) <= 1) {
            newState = applyFamousIpFirstTurnEnrichment(newState).state;
        }
        const aiLogGameTime = newState.游戏时间;

        if (!newState.记忆.shortTerm) newState.记忆.shortTerm = [];
        if (response?.shortTerm) {
            newState.记忆.shortTerm.push({
                content: response.shortTerm,
                timestamp: aiLogGameTime,
                turnIndex
            });
        } else {
            const fallbackSummary = logsForResponse.map(l => l.text).join(' ').substring(0, 100) + "...";
            newState.记忆.shortTerm.push({
                content: `[Auto-Gen] ${fallbackSummary}`,
                timestamp: aiLogGameTime,
                turnIndex
            });
        }

        newState.处理中 = false;
        newState.回合数 = (state.回合数 || 1) + 1;
        return newState;
    };

    const handleEditLog = (logId: string, newRawResponse: string) => {
        setGameState(prev => {
            const targetIndex = prev.日志.findIndex(l => l.id === logId);
            if (targetIndex === -1) return prev;
            const targetLog = prev.日志[targetIndex];
            const responseId = targetLog.responseId;
            const snapshot = targetLog.snapshot;

            if (!responseId || !snapshot) {
                return { 
                    ...prev, 
                    日志: prev.日志.map(l => l.id === logId ? { ...l, rawResponse: newRawResponse } : l) 
                };
            }

            const parsedResult = parseAIResponseText(newRawResponse);
            if (!parsedResult.response) {
                console.error("AI JSON Parse Error (Edit)", parsedResult.error);
                return { 
                    ...prev, 
                    日志: prev.日志.map(l => l.id === logId ? { ...l, rawResponse: newRawResponse } : l) 
                };
            }

            let baseState: GameState;
            try {
                baseState = JSON.parse(snapshot);
            } catch (e) {
                console.warn("Invalid snapshot for log edit.");
                return { 
                    ...prev, 
                    日志: prev.日志.map(l => l.id === logId ? { ...l, rawResponse: newRawResponse } : l) 
                };
            }

            const groupIndices = prev.日志
                .map((l, idx) => (l.responseId === responseId ? idx : -1))
                .filter(idx => idx >= 0);
            if (groupIndices.length === 0) {
                return { 
                    ...prev, 
                    日志: prev.日志.map(l => l.id === logId ? { ...l, rawResponse: newRawResponse } : l) 
                };
            }

            const start = groupIndices[0];
            const end = groupIndices[groupIndices.length - 1];
            const beforeLogs = prev.日志.slice(0, start);
            const afterLogs = prev.日志.slice(end + 1);

            const normalizedLogs = Array.isArray(parsedResult.response.logs) ? parsedResult.response.logs : [];
            const narrative = parsedResult.response.narrative || "";
            const fallbackLogs = prev.日志.slice(start, end + 1);
            const sourceLogs = normalizedLogs.length > 0
                ? normalizedLogs
                : (narrative ? [{ sender: '旁白', text: narrative }] : fallbackLogs.map(l => ({ sender: l.sender, text: l.text })));

            const turnIndex = typeof targetLog.turnIndex === 'number' ? targetLog.turnIndex : (baseState.回合数 || 0);
            const aiLogGameTime = baseState.游戏时间;
            const parsedThinking = mergeThinkingSegments(parsedResult.response);
            const parsedRepairNote = parsedResult.repairNote;
            const newLogsForResponse: LogEntry[] = sourceLogs.map((l, idx) => {
                let sender = l.sender as string;
                if (sender === 'narrative' || sender === '旁白' || sender === 'narrator') sender = '旁白';
                const textValue = (l as any).text ?? (l as any).content ?? '';
                return {
                    id: generateLegacyId(),
                    text: textValue,
                    sender,
                    timestamp: Date.now() + idx,
                    turnIndex,
                    gameTime: aiLogGameTime,
                    rawResponse: newRawResponse,
                    thinking: idx === 0 ? parsedThinking : undefined,
                    repairNote: idx === 0 ? parsedRepairNote : undefined,
                    responseId,
                    snapshot,
                };
            });

            const updatedLogs = [...beforeLogs, ...newLogsForResponse, ...afterLogs];

            const responseOrder: string[] = [];
            for (let i = beforeLogs.length; i < updatedLogs.length; i++) {
                const rid = updatedLogs[i].responseId;
                if (rid && !responseOrder.includes(rid)) responseOrder.push(rid);
            }

            let recalculatedState = { ...baseState };
            responseOrder.forEach((rid) => {
                const groupLogs = updatedLogs.filter(l => l.responseId === rid);
                const raw = groupLogs[0]?.rawResponse || "";
                if (!raw) return;
                const parsed = parseAIResponseText(raw);
                if (!parsed.response) return;
                const responseTurn = typeof groupLogs[0]?.turnIndex === 'number'
                    ? groupLogs[0].turnIndex as number
                    : (recalculatedState.回合数 || 0);
                recalculatedState = applyAiResponseToState(recalculatedState, parsed.response, responseTurn, groupLogs);
            });

            recalculatedState.日志 = updatedLogs;
            recalculatedState.处理中 = false;

            return recalculatedState;
        });
    };
    const handleDeleteLog = (logId: string) => setGameState(prev => ({ ...prev, 日志: prev.日志.filter(l => l.id !== logId) }));
    const handleUpdateLogText = (logId: string, newText: string) => setGameState(prev => ({ ...prev, 日志: prev.日志.map(l => l.id === logId ? { ...l, content: newText } : l) }));
    const handleEditUserLog = handleUpdateLogText;
    const handleUserRewrite = (logId: string, newText: string) => {
        const log = gameState.日志.find(l => l.id === logId);
        if (!log || !log.snapshot) { alert("无法回溯此节点 (缺少快照)"); return; }
        try {
            const restoredState = JSON.parse(log.snapshot);
            handleAIInteraction(newText, 'ACTION', [], restoredState);
        } catch (e) { console.error("Rewrite failed", e); }
    };
    const handleDeleteTask = (taskId: string) => {
        setGameState(prev => ({ ...prev, 任务: prev.任务.filter(t => t.id !== taskId) }));
    };

    return {
        gameState, setGameState, settings, setSettings,
        commandQueue, pendingCommands, addToQueue, removeFromQueue, currentOptions, lastAIResponse, lastAIThinking, isProcessing, isStreaming, isPhoneProcessing, phoneProcessingThreadId, phoneProcessingScope, draftInput, setDraftInput,
        memorySummaryState, confirmMemorySummary, applyMemorySummary, cancelMemorySummary,
        handleAIInteraction, stopInteraction, handlePlayerAction, handlePlayerInput, handleSendMessage, handleCreateMoment, handleCreatePublicPost, handleReplyForumPost, handleLikeForumPost, handleCreateThread, handleMarkThreadRead, handleSilentWorldUpdate, handleWaitForPhoneReply, saveSettings, manualSave, loadGame, updateConfidant, updateMemory,
        handleReroll, handleEditLog, handleDeleteLog, handleEditUserLog, handleUpdateLogText, handleUserRewrite, handleDeleteTask,
        handleEditPhoneMessage, handleDeletePhoneMessage,
        phoneNotifications,
        error, setError
    };
};
