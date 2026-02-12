
import { useState, useEffect, useRef, useCallback } from 'react';
import { GameState, AppSettings, LogEntry, InventoryItem, TavernCommand, ActionOption, PhoneMessage, PhoneThread, PhonePendingMessage, Confidant, MemorySystem, MemoryEntry, SaveSlot, Task, ContextModuleConfig, PhonePost, PhoneAIResponse, ForumPost, ForumReply, SystemSettings } from '../types';
import { createNewGameState } from '../utils/dataMapper';
import { advanceGameTimeByMinutes, formatGameTime, gameTimeToMinutes, advanceDateString } from './gameLogic/time';
import { ensurePhoneStateBase } from './gameLogic/phoneUtils';
import { applyDynamicLandmarks } from '../utils/mapDynamic';
import { ensureDerivedStats, migrateNpcActionsToTracking } from './gameLogic/state';
import { applyFamousIpFirstTurnEnrichment, fetchFamousIpProfileWithAI } from '../utils/ipCharacterEnrichment';
import { generateDungeonMasterResponse, generatePhoneResponse, generateWorldInfoResponse, DEFAULT_PROMPT_MODULES, DEFAULT_MEMORY_CONFIG, dispatchAIRequest, extractThinkingBlocks, parseAIResponseText, mergeThinkingSegments, resolveServiceConfig, generateServiceCommands, buildNpcSimulationSnapshots, buildIntersectionHintBlock, generateMemorySummary } from '../utils/ai';
import { Difficulty } from '../types/enums';
import { normalizePhoneState } from '../utils/normalizers';
import { createMicroserviceQueue } from '../utils/microserviceQueue';
import { filterStoryCommands, getAiRoutingProfile, shouldUseNarrativeOnlyPipeline } from '../utils/aiRouting';
import { shouldUseNpcMemoryFallback } from '../utils/npcMemoryFallback';
import { useCommandQueue, CommandItem, CommandKind } from './gameLogic/commandQueue';
import { useSettingsManager } from './gameLogic/settings';
import { useMemorySummaryManager } from './gameLogic/memorySummary';
import { getManagedJson, getSaveStorageKey, loadMemoryState, saveMemoryState, saveSlotToStorage, loadGlobalSystemSettings } from '../utils/storage/storageAdapter';
import { parseMapStructure } from '../utils/mapStructure';
import { reconcileEquipmentNameByInventory } from '../utils/equipmentLinking';
import { applyTurnTransaction } from '../utils/taverndb/turnTransaction';
import { replaceUserPlaceholders, replaceUserPlaceholdersDeep, resolvePlayerName } from '../utils/userPlaceholder';
import {
    handleSetEncounterRows,
    handleUpsertBattleMapRows,
    handleSetMapVisuals,
    handleSetInitiative,
    handleConsumeDiceRows,
    handleRefillDicePool,
    handleRollDiceCheck,
    handleSetActionEconomy,
    handleSpendActionResource,
    handleResolveAttackCheck,
    handleResolveSavingThrow,
    handleResolveDamageRoll,
    handleAppendCombatResolution,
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
    {
        id: 'm_phone',
        type: 'PHONE_CONTEXT',
        name: '手机/消息',
        enabled: true,
        order: 7,
        params: {
            perThreadLimit: 10,
            includeMoments: true,
            momentLimit: 6,
            includePublicPosts: true,
            forumLimit: 6,
            excludeThreadTitles: ['公会导航服务', '健康统计助手', '健康服务助手']
        }
    },
    { id: 'm_combat', type: 'COMBAT_CONTEXT', name: '战斗数据', enabled: true, order: 8, params: {} }, 
    { id: 'm_task', type: 'TASK_CONTEXT', name: '任务列表', enabled: true, order: 9, params: {} },
    { id: 'm_story', type: 'STORY_CONTEXT', name: '剧情进度', enabled: true, order: 10, params: {} },
    { id: 'm_contract', type: 'CONTRACT_CONTEXT', name: '契约书', enabled: true, order: 11, params: {} },
    {
        id: 'm_mem',
        type: 'MEMORY_CONTEXT',
        name: '记忆流',
        enabled: true,
        order: 12,
        params: { aiOnlyContext: true, includePrecedingUser: true, contextLayerLimit: 12 }
    },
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
    state: 0,
    npcSync: 1,
    social: 2,
    npcBrain: 3,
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

const normalizeLocationName = (value: unknown): string => {
    if (typeof value !== 'string') return '';
    return value
        .trim()
        .toLowerCase()
        .replace(/[\s·•_\-()（）[\]【】,，.。:：]/g, '');
};

const TASK_RANKS: Task['评级'][] = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

const normalizeTaskStatus = (value: unknown): Task['状态'] => {
    const text = String(value || '').trim().toLowerCase();
    if (text === 'completed' || text === '已完成') return 'completed';
    if (text === 'failed' || text === '失败' || text === '已失败') return 'failed';
    return 'active';
};

const normalizeTaskRank = (value: unknown, fallback: Task['评级'] = 'E'): Task['评级'] => {
    const text = String(value || '').trim().toUpperCase();
    return (TASK_RANKS as string[]).includes(text) ? (text as Task['评级']) : fallback;
};

const normalizeTaskText = (value: unknown): string => {
    let text = String(value || '')
        .trim()
        .toLowerCase()
        .replace(/[\s·•_\-()（）\[\]【】{}<>《》,，.。:：;；!?！？'"“”‘’、/\\]/g, '');
    if (!text) return '';

    const prefixes = ['已完成', '完成', '去完成', '前往', '进行', '开始', '继续', '执行', '请', '去'];
    let changed = true;
    while (changed && text.length > 1) {
        changed = false;
        for (const prefix of prefixes) {
            if (text.startsWith(prefix) && text.length > prefix.length + 1) {
                text = text.slice(prefix.length);
                changed = true;
            }
        }
    }

    if (text.endsWith('任务') && text.length > 2) {
        text = text.slice(0, -2);
    }
    return text;
};

const isTaskLikelyDuplicate = (left: Partial<Task> | null | undefined, right: Partial<Task> | null | undefined): boolean => {
    if (!left || !right) return false;
    const leftId = String(left.id || '').trim();
    const rightId = String(right.id || '').trim();
    if (leftId && rightId && leftId === rightId) return true;

    const leftTitle = normalizeTaskText(left.标题);
    const rightTitle = normalizeTaskText(right.标题);
    if (leftTitle && rightTitle) {
        if (leftTitle === rightTitle) return true;
        if (Math.min(leftTitle.length, rightTitle.length) >= 4 && (leftTitle.includes(rightTitle) || rightTitle.includes(leftTitle))) {
            return true;
        }
    }

    const leftDesc = normalizeTaskText(left.描述);
    const rightDesc = normalizeTaskText(right.描述);
    if (leftDesc && rightDesc) {
        if (leftDesc === rightDesc) return true;
        if (Math.min(leftDesc.length, rightDesc.length) >= 8 && (leftDesc.includes(rightDesc) || rightDesc.includes(leftDesc))) {
            return true;
        }
    }

    if (leftTitle && rightDesc && Math.min(leftTitle.length, rightDesc.length) >= 4 && (leftTitle.includes(rightDesc) || rightDesc.includes(leftTitle))) {
        return true;
    }
    if (rightTitle && leftDesc && Math.min(rightTitle.length, leftDesc.length) >= 4 && (rightTitle.includes(leftDesc) || leftDesc.includes(rightTitle))) {
        return true;
    }

    return false;
};

const mergeTaskLogs = (baseLogs?: any[], incomingLogs?: any[]) => {
    const merged: any[] = [];
    const seen = new Set<string>();
    const source = [
        ...(Array.isArray(baseLogs) ? baseLogs : []),
        ...(Array.isArray(incomingLogs) ? incomingLogs : [])
    ];

    source.forEach((entry) => {
        if (!entry || typeof entry !== 'object') return;
        const content = String((entry as any).内容 ?? '').trim();
        const timestamp = String((entry as any).时间戳 ?? '').trim() || '未知';
        if (!content) return;
        const key = `${timestamp}::${content}`;
        if (seen.has(key)) return;
        seen.add(key);
        merged.push({ ...(entry as any), 内容: content, 时间戳: timestamp });
    });

    return merged;
};

const getTaskStatusPriority = (status: Task['状态']) => {
    if (status === 'completed') return 3;
    if (status === 'failed') return 2;
    return 1;
};

const normalizeTaskRecord = (task: Partial<Task>, nowTime: string): Task => {
    const title = String(task.标题 || '').trim();
    const desc = String(task.描述 || '').trim();
    const safeTitle = title || (desc.length > 28 ? `${desc.slice(0, 28)}...` : desc) || '未命名任务';
    const safeDesc = desc || safeTitle;
    const safeStatus = normalizeTaskStatus(task.状态);
    return {
        id: String(task.id || '').trim() || generateLegacyId(),
        标题: safeTitle,
        描述: safeDesc,
        状态: safeStatus,
        奖励: String(task.奖励 || '').trim() || '待定',
        评级: normalizeTaskRank(task.评级, 'E'),
        接取时间: String(task.接取时间 || '').trim() || nowTime || '未知',
        结束时间: task.结束时间 ? String(task.结束时间) : undefined,
        截止时间: task.截止时间 ? String(task.截止时间) : undefined,
        日志: mergeTaskLogs(undefined, task.日志)
    };
};

const mergeTaskRecord = (baseTask: Task, incomingTask: Partial<Task>, nowTime: string): Task => {
    const normalizedIncoming = normalizeTaskRecord(incomingTask, nowTime);
    const baseStatus = normalizeTaskStatus(baseTask.状态);
    const nextStatus = normalizeTaskStatus(normalizedIncoming.状态);
    const status = getTaskStatusPriority(nextStatus) > getTaskStatusPriority(baseStatus) ? nextStatus : baseStatus;

    return {
        ...baseTask,
        ...normalizedIncoming,
        id: String(baseTask.id || normalizedIncoming.id || '').trim() || generateLegacyId(),
        标题: String(baseTask.标题 || normalizedIncoming.标题 || '').trim() || '未命名任务',
        描述: String(normalizedIncoming.描述 || baseTask.描述 || '').trim() || String(baseTask.标题 || normalizedIncoming.标题 || '任务').trim(),
        状态: status,
        奖励: String(normalizedIncoming.奖励 || baseTask.奖励 || '').trim() || '待定',
        评级: normalizeTaskRank(normalizedIncoming.评级, normalizeTaskRank(baseTask.评级, 'E')),
        接取时间: String(baseTask.接取时间 || normalizedIncoming.接取时间 || nowTime || '未知').trim() || '未知',
        结束时间: normalizedIncoming.结束时间 || baseTask.结束时间,
        截止时间: normalizedIncoming.截止时间 || baseTask.截止时间,
        日志: mergeTaskLogs(baseTask.日志, normalizedIncoming.日志)
    };
};

const dedupeTasks = (tasks: Task[] | undefined, nowTime: string): Task[] => {
    if (!Array.isArray(tasks) || tasks.length === 0) return [];

    const merged: Task[] = [];
    tasks.forEach((rawTask) => {
        if (!rawTask || typeof rawTask !== 'object') return;
        const normalizedTask = normalizeTaskRecord(rawTask, nowTime);
        const duplicateIndex = merged.findIndex((existingTask) => isTaskLikelyDuplicate(existingTask, normalizedTask));
        if (duplicateIndex >= 0) {
            merged[duplicateIndex] = mergeTaskRecord(merged[duplicateIndex], normalizedTask, nowTime);
            return;
        }
        merged.push(normalizedTask);
    });

    return merged;
};

const isSameLocation = (a?: unknown, b?: unknown): boolean => {
    const na = normalizeLocationName(a);
    const nb = normalizeLocationName(b);
    if (!na || !nb) return false;
    return na.includes(nb) || nb.includes(na);
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const createStorageSnapshot = (state: GameState): GameState => {
    const copy = structuredClone(state);

    if (copy.日志) {
        copy.日志 = copy.日志.map((l: any) => {
            const { snapshot, rawResponse, ...cleanLog } = l;
            return cleanLog as LogEntry;
        });
    }

    if (!copy.地图) copy.地图 = state.地图;
    if (!copy.战利品) copy.战利品 = [];
    if (!copy.记忆) copy.记忆 = { lastLogIndex: 0, instant: [], shortTerm: [], mediumTerm: [], longTerm: [] };

    return copy;
};

const isMemorySystemEmpty = (memory?: MemorySystem | null): boolean => {
    if (!memory) return true;
    const shortCount = Array.isArray(memory.shortTerm) ? memory.shortTerm.length : 0;
    const mediumCount = Array.isArray(memory.mediumTerm) ? memory.mediumTerm.length : 0;
    const longCount = Array.isArray(memory.longTerm) ? memory.longTerm.length : 0;
    return shortCount === 0 && mediumCount === 0 && longCount === 0;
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

const reconcileEquipmentWithInventory = (state: GameState): GameState => {
    const equipment = state?.角色?.装备;
    const inventory = Array.isArray(state?.背包) ? state.背包 : [];
    if (!equipment || inventory.length === 0) return state;

    const normalizedSlots: Record<string, string> = {};
    Object.entries(equipment).forEach(([slot, raw]) => {
        if (typeof raw !== 'string') return;
        const name = raw.trim();
        if (!name) return;
        normalizedSlots[slot] = name;
    });

    const reconciled = reconcileEquipmentNameByInventory(normalizedSlots, inventory);
    if (!reconciled.changed) return state;

    return {
        ...state,
        角色: {
            ...state.角色,
            装备: {
                ...equipment,
                ...reconciled.equipment
            }
        }
    };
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

    useEffect(() => {
        if (currentOptions.length > 0) return;
        const stateOptions = gameState?.可选行动列表;
        if (Array.isArray(stateOptions) && stateOptions.length > 0) {
            setCurrentOptions(stateOptions as ActionOption[]);
        }
    }, [gameState?.可选行动列表, currentOptions.length]);
    const [lastAIThinking, setLastAIThinking] = useState<string>('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [isStreaming, setIsStreaming] = useState(false);
    const [isPhoneProcessing, setIsPhoneProcessing] = useState(false);
    const [phoneProcessingThreadId, setPhoneProcessingThreadId] = useState<string | null>(null);
    const [phoneProcessingScope, setPhoneProcessingScope] = useState<'chat' | 'moment' | 'forum' | 'sync' | null>(null);
    const [draftInput, setDraftInput] = useState<string>('');
    const [snapshotState, setSnapshotState] = useState<GameState | null>(null);
    const [phoneNotifications, setPhoneNotifications] = useState<{ id: string; title: string; message: string }[]>([]);
    const [isMapUpdating, setIsMapUpdating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const microserviceQueueRef = useRef(createMicroserviceQueue());
    const silentUpdateInFlight = useRef(false);
    const lastWorldUpdateRef = useRef<number | null>(null);
    const lastWorldIntervalRef = useRef<number | null>(null);
    const lastNpcBrainEnqueueTurnRef = useRef<number>(0);
    const abortControllerRef = useRef<AbortController | null>(null);
    const phoneSummaryInFlight = useRef<Set<string>>(new Set());
    const npcMemorySummaryInFlight = useRef<Set<string>>(new Set());
    const npcTrackingSummaryInFlight = useRef(false);
    const forumAutoInFlightRef = useRef(false);
    const lastForumAutoTurnRef = useRef<number | null>(null);
    const forumPendingUserReplyQueueRef = useRef<Array<{
        replyId: string;
        postId: string;
        postTitle: string;
        boardName: string;
        replyContent: string;
        replyTime: string;
    }>>([]);
    const handleAIInteractionRef = useRef<((...args: any[]) => void) | null>(null);

    useEffect(() => {
        setGameState(prev => {
            if (!prev.手机) return prev;
            const before = JSON.stringify({
                dialog: prev.手机.对话,
                pending: prev.手机.待发送
            });
            const next = structuredClone(prev);
            ensurePhoneStateBase(next);
            const after = JSON.stringify({
                dialog: next.手机?.对话,
                pending: next.手机?.待发送
            });
            return before === after ? prev : next;
        });
    }, []);

    // Load persisted global system settings on mount
    useEffect(() => {
        loadGlobalSystemSettings<Record<string, any>>()
            .then(globalSettings => {
                if (!globalSettings) return;
                setGameState(prev => ({
                    ...prev,
                    系统设置: {
                        世界更新间隔回合: 3,
                        通知设置: { 新闻推送: true, 传闻更新: true, 私信通知: true, 论坛动态: true },
                        订阅源: [],
                        ...(prev.系统设置 || {}),
                        ...globalSettings
                    } as SystemSettings
                }));
            })
            .catch(err => {
                console.warn('Failed to load global system settings', err);
            });
    }, []);

    useEffect(() => {
        if (gameState.回合数 < 1) {
            return;
        }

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

        saveSlotToStorage(saveKey, saveData)
            .then(() => saveMemoryState(optimizedState.记忆, {
                saveKey,
                round: optimizedState.回合数,
                location: optimizedState.当前地点
            }))
            .catch((error) => {
                console.error('Auto-save failed', error);
            });
    }, [gameState.回合数, gameState.当前地点, gameState.角色.头像, gameState.角色.等级, gameState.社交]);

    useEffect(() => {
        saveMemoryState(gameState.记忆, {
            round: gameState.回合数,
            location: gameState.当前地点
        }).catch((error) => {
            console.warn('persist memory snapshot failed', error);
        });
    }, [gameState.记忆, gameState.回合数, gameState.当前地点]);

    useEffect(() => {
        const social = Array.isArray(gameState.社交) ? gameState.社交 : [];
        social.forEach((npc, index) => {
            if ((npc?.记忆?.length || 0) > 20) {
                void compressNpcMemoryIfNeeded(gameState, index);
            }
        });
        if ((gameState.世界?.NPC后台跟踪?.length || 0) > 20) {
            void compressNpcTrackingIfNeeded(gameState);
        }
    }, [
        gameState.社交,
        gameState.世界?.NPC后台跟踪,
        gameState.回合数,
        settings.aiConfig?.mode,
        settings.aiConfig?.services?.memory?.apiKey,
        settings.aiConfig?.unified?.apiKey
    ]);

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
        saveSlotToStorage(saveKey, saveData)
            .then(() => saveMemoryState(optimizedState.记忆, {
                saveKey,
                round: optimizedState.回合数,
                location: optimizedState.当前地点
            }))
            .then(() => {
                console.log(`Saved to ${saveKey}`);
            })
            .catch(() => {
                alert('保存失败：本地存储空间不足');
            });
    };

    const loadGame = (slotId: number | string) => {
        const targetKey = getSaveStorageKey(slotId);
        getManagedJson<any>(targetKey).then((parsed) => {
            if (!parsed) {
                return;
            }

            let state = parsed.data || parsed;
            Promise.all([
                getManagedJson<any>('danmachi_system_settings_global'),
                loadMemoryState(targetKey)
            ])
                .then(([globalSettings, memoryBackup]) => {
                    if (globalSettings) {
                        state = {
                            ...state,
                            系统设置: { ...(state.系统设置 || {}), ...globalSettings }
                        };
                    }
                    if (isMemorySystemEmpty(state.记忆) && memoryBackup) {
                        state = {
                            ...state,
                            记忆: memoryBackup
                        };
                    }
                    setGameState(ensureDerivedStats(state));
                })
                .catch(() => {
                    setGameState(ensureDerivedStats(state));
                });
        }).catch((error) => {
            console.error('Load failed', error);
        });
    };

    const updateStateByPath = (state: any, path: string, value: any, action: string): { success: boolean, error?: string } => {
        const currentPlayerName = resolvePlayerName(state?.角色?.姓名);
        const normalizedValue = replaceUserPlaceholdersDeep(value, currentPlayerName);
        const normalizedAction = String(action || '').trim().toLowerCase();
        const rawPath = String(path || '').trim();
        if (!rawPath) return { success: false, error: 'Empty path' };
        let cleanPath = rawPath.startsWith('gameState.') ? rawPath.replace('gameState.', '') : rawPath;
        cleanPath = cleanPath.replace(/^character\./, '角色.');
        cleanPath = cleanPath.replace(/^inventory\./, '背包.');
        cleanPath = cleanPath.replace(/^confidants(?=\.|\[|$)/, '社交');
        cleanPath = cleanPath.replace(/^social(?=\.|\[|$)/i, '社交');
        cleanPath = cleanPath.replace(/^time/, '游戏时间');
        cleanPath = cleanPath.replace(/^location/, '当前地点');
        const isSocialPath = /^社交(?=\.|\[|$)/.test(cleanPath);
        if (isSocialPath) {
            cleanPath = cleanPath.replace(/\.affinity$/i, '.好感度');
            cleanPath = cleanPath.replace(/\.favorability$/i, '.好感度');
            cleanPath = cleanPath.replace(/\.relationshipStatus$/i, '.关系状态');
            cleanPath = cleanPath.replace(/\.isPresent$/i, '.是否在场');
            cleanPath = cleanPath.replace(/\.hasContactInfo$/i, '.已交换联系方式');
            cleanPath = cleanPath.replace(/\.specialAttention$/i, '.特别关注');
            cleanPath = cleanPath.replace(/\.locationDetail$/i, '.位置详情');
            cleanPath = cleanPath.replace(/\.recentMemory$/i, '.记忆');
            cleanPath = cleanPath.replace(/\.memory$/i, '.记忆');
            cleanPath = cleanPath.replace(/\.memories$/i, '.记忆');
            const namedSocialRef = cleanPath.match(/^社交\[(?:"([^"]+)"|'([^']+)'|([^\]]+))\](.*)$/);
            if (namedSocialRef) {
                const rawRef = String(namedSocialRef[1] ?? namedSocialRef[2] ?? namedSocialRef[3] ?? '').trim();
                const suffix = String(namedSocialRef[4] || '');
                if (rawRef && /^\d+$/.test(rawRef)) {
                    cleanPath = `社交[${rawRef}]${suffix}`;
                } else if (rawRef) {
                    const socialList = Array.isArray(state?.社交) ? state.社交 : [];
                    const socialIndex = socialList.findIndex((npc: any) => {
                        const npcId = String(npc?.id ?? '').trim();
                        const npcName = String(npc?.姓名 ?? '').trim();
                        return rawRef === npcId || rawRef === npcName;
                    });
                    if (socialIndex < 0) {
                        return { success: false, error: `Social target not found: '${rawRef}' in '${cleanPath}'` };
                    }
                    cleanPath = `社交[${socialIndex}]${suffix}`;
                }
            }
        }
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
            if (normalizedAction === 'set') {
                if (lastKey === '记忆' && !Array.isArray(normalizedValue)) {
                    const memoryList = Array.isArray(current[lastKey]) ? current[lastKey] : [];
                    const normalizedEntry = typeof normalizedValue === 'string'
                        ? { 内容: replaceUserPlaceholders(normalizedValue, currentPlayerName), 时间戳: state?.游戏时间 || '未知' }
                        : (normalizedValue && typeof normalizedValue === 'object'
                            ? {
                                内容: replaceUserPlaceholders(String((normalizedValue as any).内容 ?? (normalizedValue as any).content ?? ''), currentPlayerName),
                                时间戳: String((normalizedValue as any).时间戳 ?? (normalizedValue as any).timestamp ?? state?.游戏时间 ?? '未知')
                            }
                            : null);
                    if (normalizedEntry && normalizedEntry.内容) {
                        current[lastKey] = [...memoryList, normalizedEntry];
                    } else {
                        current[lastKey] = memoryList;
                    }
                } else {
                    current[lastKey] = normalizedValue;
                }
            }
            else if (normalizedAction === 'add') {
                const oldVal = current[lastKey] || 0;
                if (typeof oldVal === 'number') current[lastKey] = oldVal + (typeof normalizedValue === 'number' ? normalizedValue : parseFloat(normalizedValue as any) || 0);
            } else if (normalizedAction === 'push') {
                if (!Array.isArray(current[lastKey])) {
                    if (current[lastKey] === undefined) current[lastKey] = [];
                    else return { success: false, error: `Target '${lastKey}' is not array` };
                }
                if (lastKey === '背包' || rawPath.includes('inventory') || lastKey === '公共战利品' || lastKey === '战利品') {
                    const newItem = normalizedValue as InventoryItem;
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
                } else if (lastKey === '记忆' && Array.isArray(normalizedValue)) {
                    const normalizedMemories = normalizedValue.map((entry: any) => {
                        if (!entry || typeof entry !== 'object') return entry;
                        return {
                            ...entry,
                            内容: replaceUserPlaceholders(String(entry.内容 ?? entry.content ?? ''), currentPlayerName)
                        };
                    });
                    current[lastKey].push(...normalizedMemories);
                } else if (lastKey === '社交' || rawPath.includes('社交') && !rawPath.includes('.')) {
                    // A-XXX FIX: Default 是否在场 to true for new NPCs via push so they appear in "周围的人"
                    const npcData = normalizedValue && typeof normalizedValue === 'object' ? normalizedValue : {};
                    const newNpc = {
                        记忆: [],
                        好感度: 0,
                        关系状态: '普通',
                        种族: '未知',
                        眷族: '无',
                        身份: '未知',
                        特别关注: false,
                        是否在场: true,
                        当前状态: '在场',
                        ...npcData
                    };
                    current[lastKey].push(newNpc);
                } else {
                    current[lastKey].push(normalizedValue);
                }
            } else if (normalizedAction === 'delete') {
               if (Array.isArray(current) && !isNaN(parseInt(lastKey))) current.splice(parseInt(lastKey), 1);
               else delete current[lastKey];
            }
            return { success: true };
        } catch (e: any) { return { success: false, error: e.message }; }
    };

    const extractExplorationMapPayload = (
        payload: any,
        fallbackLocationName: string
    ): { locationName: string; mapStructure: any } | null => {
        if (!payload || typeof payload !== 'object') return null;
        const nestedValue = payload.value && typeof payload.value === 'object' ? payload.value : null;
        const source = nestedValue || payload;
        const locationName = [
            source.LocationName,
            source.locationName,
            source.location,
            source.name,
            source.mapName,
            fallbackLocationName
        ].find((item) => typeof item === 'string' && item.trim()) || '';

        let mapStructure = source.MapStructureJSON
            ?? source.mapStructure
            ?? source.map_structure
            ?? source.MapStructure
            ?? source.structure
            ?? source.structure_json
            ?? source.mapStructureJSON;

        if (!mapStructure && (source.rooms || source.mapSize || source.doors || source.features)) {
            mapStructure = source;
        }

        if (!mapStructure) return null;
        return {
            locationName: String(locationName || '').trim(),
            mapStructure
        };
    };

    const resolvePreferredMapLocationName = (state: GameState): string => {
        const current = typeof state.当前地点 === 'string' ? state.当前地点.trim() : '';
        if (current) return current;
        const mid = (state.地图?.midLocations || []).find(loc => !!loc?.name)?.name;
        if (mid) return mid;
        return '当前区域';
    };

    const hasRenderableStructureForLocation = (state: GameState, locationName: unknown): boolean => {
        const midLocs = Array.isArray(state.地图?.midLocations) ? state.地图!.midLocations : [];
        const targets = midLocs.filter(loc => isSameLocation(locationName, loc?.name));
        if (targets.length === 0) return false;
        return targets.some(loc => !!parseMapStructure((loc as any)?.mapStructure ?? null));
    };

    const buildFallbackMapStructure = (locationName: string, width: number, height: number) => {
        const mapWidth = clamp(Math.round(width || 800), 600, 1800);
        const mapHeight = clamp(Math.round(height || 600), 420, 1400);
        const unit = Math.max(26, Math.round(mapWidth / 24));
        const room = (
            id: string,
            name: string,
            type: string,
            x: number,
            y: number,
            w: number,
            h: number,
            color: string,
            points?: { x: number; y: number }[]
        ) => ({
            id,
            name,
            type,
            shape: 'rectangular',
            x,
            y,
            width: w,
            height: h,
            color,
            points
        });

        const rooms = [
            room('room_entrance', '入口回廊', 'entrance', unit * 1, unit * 8, unit * 4, unit * 3, '#1f2d46'),
            room('room_guard', '警戒前厅', 'hall', unit * 5, unit * 7, unit * 5, unit * 4, '#243c5a'),
            room(
                'room_west',
                '侧廊',
                'corridor',
                unit * 10,
                unit * 7,
                unit * 2,
                unit * 9,
                '#0f2e5c',
                [
                    { x: unit * 10, y: unit * 7 + 3 },
                    { x: unit * 12 - 2, y: unit * 7 },
                    { x: unit * 12, y: unit * 16 - 3 },
                    { x: unit * 10 + 2, y: unit * 16 }
                ]
            ),
            room(
                'room_center',
                '主厅',
                'hall',
                unit * 12,
                unit * 6,
                unit * 7,
                unit * 6,
                '#274a68',
                [
                    { x: unit * 12 + 2, y: unit * 6 + 2 },
                    { x: unit * 19 - 1, y: unit * 6 },
                    { x: unit * 19, y: unit * 12 - 2 },
                    { x: unit * 12, y: unit * 12 }
                ]
            ),
            room('room_archive', '资料室', 'room', unit * 19, unit * 6, unit * 4, unit * 4, '#3d3b5f'),
            room('room_storage', '储藏区', 'room', unit * 19, unit * 10, unit * 4, unit * 4, '#4f4340'),
            room(
                'room_corridor',
                '下行走廊',
                'corridor',
                unit * 8,
                unit * 13,
                unit * 8,
                unit * 2,
                '#143449',
                [
                    { x: unit * 8 + 1, y: unit * 13 },
                    { x: unit * 16 - 1, y: unit * 13 + 1 },
                    { x: unit * 16, y: unit * 15 - 1 },
                    { x: unit * 8, y: unit * 15 }
                ]
            ),
            room('room_vault', '物资库', 'room', unit * 5, unit * 15, unit * 6, unit * 4, '#52463e'),
            room(
                'room_core',
                '核心区',
                'boss',
                unit * 13,
                unit * 15,
                unit * 8,
                unit * 4,
                '#5d4b3a',
                [
                    { x: unit * 13 + 2, y: unit * 15 + 1 },
                    { x: unit * 21 - 2, y: unit * 15 },
                    { x: unit * 21, y: unit * 19 - 2 },
                    { x: unit * 13, y: unit * 19 }
                ]
            )
        ];

        const door = (x: number, y: number, connects: string[], orientation: 'horizontal' | 'vertical' = 'vertical', type = 'door') => ({
            x,
            y,
            type,
            orientation,
            connects
        });

        const doors = [
            door(unit * 5, unit * 9, ['room_entrance', 'room_guard']),
            door(unit * 10, unit * 9, ['room_guard', 'room_west']),
            door(unit * 12, unit * 9, ['room_west', 'room_center']),
            door(unit * 19, unit * 8, ['room_center', 'room_archive']),
            door(unit * 19, unit * 12, ['room_center', 'room_storage']),
            door(unit * 14, unit * 13, ['room_center', 'room_corridor'], 'horizontal'),
            door(unit * 9, unit * 15, ['room_corridor', 'room_vault'], 'horizontal'),
            door(unit * 16, unit * 15, ['room_corridor', 'room_core'], 'horizontal')
        ];

        const features = [
            { x: unit * 14, y: unit * 8, type: 'cover', description: '翻倒石柱，提供半掩体' },
            { x: unit * 20, y: unit * 8, type: 'statue', description: '破损雕像' },
            { x: unit * 20, y: unit * 12, type: 'chest', description: '封存补给箱' },
            { x: unit * 16, y: unit * 17, type: 'altar', description: '核心祭坛' }
        ];

        return {
            mapName: locationName || '当前区域',
            mapSize: { width: mapWidth, height: mapHeight },
            rooms,
            doors,
            features
        };
    };

    const buildFallbackExplorationMapCommand = (state: GameState, locationNameHint?: string): TavernCommand => {
        const locationName = locationNameHint || resolvePreferredMapLocationName(state);
        const midLocs = Array.isArray(state.地图?.midLocations) ? state.地图!.midLocations : [];
        const target =
            midLocs.find(loc => isSameLocation(locationName, loc?.name))
            || midLocs[0]
            || null;
        const width = target?.area?.width ?? 800;
        const height = target?.area?.height ?? 600;
        return {
            command: 'upsert_exploration_map',
            value: {
                LocationName: target?.name || locationName || '当前区域',
                MapStructureJSON: buildFallbackMapStructure(target?.name || locationName || '当前区域', width, height)
            }
        } as TavernCommand;
    };

    const normalizeExplorationMapCommand = (cmd: TavernCommand, fallbackLocationName: string): TavernCommand => {
        const action = (cmd as any)?.action ?? (cmd as any)?.type ?? (cmd as any)?.command ?? (cmd as any)?.mode;
        if (action !== 'upsert_exploration_map') return cmd;
        const extracted = extractExplorationMapPayload((cmd as any)?.value ?? (cmd as any)?.payload ?? cmd, fallbackLocationName);
        if (!extracted) return cmd;
        return {
            ...(cmd as any),
            command: 'upsert_exploration_map',
            value: {
                LocationName: extracted.locationName || fallbackLocationName,
                MapStructureJSON: extracted.mapStructure
            }
        } as TavernCommand;
    };

    const handleUpsertExplorationMapStructure = (state: GameState, payload: any): { success: boolean; error?: string } => {
        if (!state.地图) {
            appendDebugLog({
                hid: 'H3',
                loc: 'hooks/useGameLogic.ts:handleUpsertExplorationMapStructure',
                msg: 'upsert_exploration_map: missing map in state',
                data: { hasPayload: !!payload }
            });
            return { success: false, error: 'GameState.地图 not initialized' };
        }
        const extracted = extractExplorationMapPayload(payload, typeof state.当前地点 === 'string' ? state.当前地点 : '');
        if (!extracted) {
            appendDebugLog({
                hid: 'H3',
                loc: 'hooks/useGameLogic.ts:handleUpsertExplorationMapStructure',
                msg: 'upsert_exploration_map: missing MapStructureJSON',
                data: { hasPayload: !!payload, locationName: payload?.LocationName }
            });
            return { success: false, error: 'Missing MapStructureJSON in payload' };
        }

        const payloadLocationName = extracted.locationName;
        const stateLocationName = typeof state.当前地点 === 'string' ? state.当前地点 : '';
        const candidateNames = Array.from(new Set([payloadLocationName, stateLocationName].filter(Boolean)));
        const locationName = candidateNames[0] || '';
        const debugBase = {
            locationName,
            payloadLocationName,
            stateLocationName,
            candidateNames,
            hasMapStructure: !!extracted?.mapStructure,
            mapStructureType: typeof extracted?.mapStructure
        };
        if (!locationName) {
            appendDebugLog({
                hid: 'H3',
                loc: 'hooks/useGameLogic.ts:handleUpsertExplorationMapStructure',
                msg: 'upsert_exploration_map: missing location name',
                data: { ...debugBase }
            });
            return { success: false, error: 'No location name provided or in state' };
        }

        let mapStructure = extracted.mapStructure;
        if (typeof mapStructure === 'string') {
            try {
                mapStructure = JSON.parse(mapStructure);
            } catch (e) {
                appendDebugLog({
                    hid: 'H3',
                    loc: 'hooks/useGameLogic.ts:handleUpsertExplorationMapStructure',
                    msg: 'upsert_exploration_map: invalid MapStructureJSON',
                    data: { ...debugBase }
                });
                return { success: false, error: 'MapStructureJSON is invalid JSON string' };
            }
        }

        const coerceNumber = (value: any, fallback: number) => {
            if (typeof value === 'number' && Number.isFinite(value)) return value;
            if (typeof value === 'string') {
                const parsed = parseFloat(value);
                if (Number.isFinite(parsed)) return parsed;
            }
            return fallback;
        };

        const pickFirst = (...values: any[]) => values.find(v => v !== undefined && v !== null);

        const toArray = (value: any): any[] => {
            if (Array.isArray(value)) return value;
            if (value && typeof value === 'object' && Array.isArray(value.list)) return value.list;
            return [];
        };

        const normalizeMapStructure = (raw: any, fallbackName: string) => {
            if (!raw || typeof raw !== 'object') return raw;
            const nameCandidate = pickFirst(raw.mapName, raw.name, raw.地图名, raw.LocationName);
            const mapName = typeof nameCandidate === 'string' && nameCandidate.trim()
                ? nameCandidate.trim()
                : fallbackName || 'Tactical Map';
            const rawSize = pickFirst(raw.mapSize, raw.size, raw.地图尺寸, {});
            const width = coerceNumber(pickFirst(rawSize.width, rawSize.w, rawSize.宽度), 800);
            const height = coerceNumber(pickFirst(rawSize.height, rawSize.h, rawSize.高度), 600);
            const rooms = toArray(pickFirst(raw.rooms, raw.Rooms, raw.房间))
                .filter((room: any) => room && typeof room === 'object')
                .map((room: any, idx: number) => {
                    const roomWidth = coerceNumber(pickFirst(room.width, room.w, room.宽度), 0);
                    const roomHeight = coerceNumber(pickFirst(room.height, room.h, room.高度), 0);
                    if (roomWidth <= 0 || roomHeight <= 0) return null;
                    return {
                        ...room,
                        id: String(pickFirst(room.id, room.roomId, `room_${idx + 1}`)),
                        name: String(pickFirst(room.name, room.label, room.名称, room.id, `Room ${idx + 1}`)),
                        x: coerceNumber(pickFirst(room.x, room.left, room.posX, room.左), 0),
                        y: coerceNumber(pickFirst(room.y, room.top, room.posY, room.上), 0),
                        width: roomWidth,
                        height: roomHeight
                    };
                })
                .filter(Boolean);
            const doors = toArray(pickFirst(raw.doors, raw.Doors, raw.门))
                .filter((door: any) => door && typeof door === 'object')
                .map((door: any) => ({
                    ...door,
                    x: coerceNumber(pickFirst(door.x, door.posX, door.左), 0),
                    y: coerceNumber(pickFirst(door.y, door.posY, door.上), 0),
                    connects: Array.isArray(door.connects) ? door.connects.map(String) : []
                }));
            const features = toArray(pickFirst(raw.features, raw.Features, raw.地物, raw.objects))
                .filter((feature: any) => feature && typeof feature === 'object')
                .map((feature: any) => ({
                    ...feature,
                    x: coerceNumber(pickFirst(feature.x, feature.posX, feature.左), 0),
                    y: coerceNumber(pickFirst(feature.y, feature.posY, feature.上), 0),
                    type: String(pickFirst(feature.type, feature.kind, feature.类型, 'feature'))
                }));
            return {
                ...raw,
                mapName,
                mapSize: { width, height },
                rooms,
                doors,
                features
            };
        };

        mapStructure = normalizeMapStructure(mapStructure, stateLocationName || payloadLocationName || locationName);
        appendDebugLog({
            hid: 'H3',
            loc: 'hooks/useGameLogic.ts:handleUpsertExplorationMapStructure',
            msg: 'upsert_exploration_map: normalized structure',
            data: {
                ...debugBase,
                mapName: mapStructure?.mapName,
                mapSize: mapStructure?.mapSize,
                roomCount: Array.isArray(mapStructure?.rooms) ? mapStructure.rooms.length : 0
            }
        });

        const midLocs = Array.isArray(state.地图.midLocations) ? state.地图.midLocations : [];
        const currentFloor = typeof state.当前楼层 === 'number' ? state.当前楼层 : 0;
        const matchByName = (
            name: string,
            list: { name?: string; floor?: number }[],
            floorHint?: number
        ) => {
            const isNameMatched = (itemName?: string) =>
                !!itemName && (itemName === name || name.includes(itemName) || itemName.includes(name));
            if (typeof floorHint === 'number') {
                const sameFloorIdx = list.findIndex(l => isNameMatched(l?.name) && (l?.floor ?? 0) === floorHint);
                if (sameFloorIdx !== -1) return sameFloorIdx;
            }
            return list.findIndex(l => isNameMatched(l?.name));
        };

        // 1. Search Mid Locations (single source of truth for tactical SVG map)
        let targetMidIndex = -1;
        let matchedName = '';
        for (const candidate of candidateNames) {
            const idx = matchByName(candidate, midLocs, currentFloor);
            if (idx !== -1) {
                targetMidIndex = idx;
                matchedName = candidate;
                break;
            }
        }

        if (targetMidIndex !== -1) {
            state.地图.midLocations[targetMidIndex].mapStructure = mapStructure;
            appendDebugLog({
                hid: 'H3',
                loc: 'hooks/useGameLogic.ts:handleUpsertExplorationMapStructure',
                msg: 'upsert_exploration_map: applied to mid location',
                data: { ...debugBase, target: 'mid', index: targetMidIndex, matchedName, floor: currentFloor }
            });
            return { success: true };
        }

        // 2. Fallback: Create a NEW Mid Location (no small hierarchy)
        const fallbackName = stateLocationName || payloadLocationName || locationName;
        const macroLocs = Array.isArray(state.地图.macroLocations) ? state.地图.macroLocations : [];
        const parentId = midLocs[0]?.parentId || macroLocs[0]?.id || 'macro_orario';
        const newId = `Loc_${Date.now()}`;

        const baseCoord = state.世界坐标 && Number.isFinite(state.世界坐标.x) && Number.isFinite(state.世界坐标.y)
            ? state.世界坐标
            : { x: 5000, y: 5000 };
        const newMidLoc: any = {
            id: newId,
            name: fallbackName || locationName,
            parentId: parentId,
            description: 'Tactical Map',
            coordinates: { x: baseCoord.x, y: baseCoord.y },
            floor: currentFloor,
            mapStructure: mapStructure,
            area: {
                shape: 'RECT',
                center: { x: baseCoord.x, y: baseCoord.y },
                width: mapStructure.mapSize?.width || 800,
                height: mapStructure.mapSize?.height || 600
            }
        };

        if (!state.地图.midLocations) state.地图.midLocations = [];
        state.地图.midLocations.push(newMidLoc);

        appendDebugLog({
            hid: 'H3',
            loc: 'hooks/useGameLogic.ts:handleUpsertExplorationMapStructure',
            msg: 'upsert_exploration_map: created fallback mid location',
            data: { ...debugBase, target: 'fallback-mid', parentId, newId, fallbackName, floor: currentFloor }
        });

        return { success: true };
    };

    const processTavernCommands = (state: GameState, commands: TavernCommand[]): { newState: GameState, logs: LogEntry[], hasError: boolean } => {
        let nextState = structuredClone(state);
        const systemLogs: LogEntry[] = [];
        let hasError = false;
        let systemLogSeq = 0;
        const nextSystemLogId = () => `sys-${Date.now()}-${(systemLogSeq++).toString(36)}`;
        const normalizeSocialCommandKey = (rawKey: unknown): string => {
            const key = String(rawKey ?? '').trim();
            if (!key) return '';
            let normalized = key.startsWith('gameState.') ? key.slice('gameState.'.length) : key;
            normalized = normalized.replace(/^social(?=\.|\[|$)/i, '社交');
            normalized = normalized.replace(/^confidants(?=\.|\[|$)/i, '社交');
            normalized = normalized.replace(/\.specialAttention$/i, '.特别关注');
            return normalized;
        };
        const isSpecialAttentionCommand = (rawKey: unknown): boolean => {
            const key = normalizeSocialCommandKey(rawKey);
            if (!key) return false;
            return /^社交(?:\[(?:\d+|\"[^\"]+\"|'[^']+'|[^\]]+)\]|\.\d+)?\.特别关注$/.test(key);
        };
        if (Array.isArray(commands)) {
            commands.forEach(cmd => {
                try {
                    const normalizedAction = String(
                        (cmd as any)?.action
                        ?? (cmd as any)?.type
                        ?? (cmd as any)?.command
                        ?? (cmd as any)?.mode
                        ?? ''
                    ).trim().toLowerCase();
                    const normalizedKeyRaw = (cmd as any)?.key ?? (cmd as any)?.path;
                    const normalizedKey = typeof normalizedKeyRaw === 'string' ? normalizedKeyRaw.trim() : normalizedKeyRaw;
                    const isSpecialAttentionMutation = isSpecialAttentionCommand(normalizedKey);
                    if (isSpecialAttentionMutation) {
                        return;
                    }
                    const actionWithoutKey = new Set([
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
                        'append_combat_resolution',
                        'append_log_summary',
                        'append_log_outline',
                        'set_action_options',
                        'upsert_npc',
                        'set_action_options',
                        'upsert_npc',
                        'upsert_inventory',
                        'upsert_exploration_map'
                    ]);
                    if (!normalizedAction || (!normalizedKey && !actionWithoutKey.has(normalizedAction))) {
                        const errorMsg = `指令错误：缺少 action/key 字段`;
                        console.warn('Command failed: missing action/key', cmd);
                        hasError = true;
                        systemLogs.push({
                            id: nextSystemLogId(),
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
                                    id: nextSystemLogId(),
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
                                    id: nextSystemLogId(),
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
                                    id: nextSystemLogId(),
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
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'refill_dice_pool':
                            result = handleRefillDicePool(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'roll_dice_check':
                            result = handleRollDiceCheck(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'set_action_economy':
                            result = handleSetActionEconomy(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'spend_action_resource':
                            result = handleSpendActionResource(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'resolve_attack_check':
                            result = handleResolveAttackCheck(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'resolve_saving_throw':
                            result = handleResolveSavingThrow(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'resolve_damage_roll':
                            result = handleResolveDamageRoll(nextState, (cmd as any)?.value, (msg) => {
                                systemLogs.push({
                                    id: nextSystemLogId(),
                                    sender: '系统',
                                    text: msg,
                                    timestamp: Date.now(),
                                    type: 'system' as const
                                });
                            });
                            handled = true;
                            break;
                        case 'append_combat_resolution':
                            result = handleAppendCombatResolution(nextState, (cmd as any)?.value);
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
                        case 'upsert_exploration_map':
                            result = handleUpsertExplorationMapStructure(nextState, (cmd as any)?.value);
                            handled = true;
                            break;
                    }

                    // B-002 FIX: Check validation results and log errors to system logs
                    if (result && !result.success && result.error) {
                        const errorMsg = `指令验证失败 [${normalizedAction}]: ${result.error}`;
                        console.warn(errorMsg);
                        hasError = true;
                        systemLogs.push({
                            id: nextSystemLogId(),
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
                            hasError = true;
                            systemLogs.push({
                                id: nextSystemLogId(),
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
                    hasError = true;
                    systemLogs.push({
                        id: nextSystemLogId(),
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
        nextState = reconcileEquipmentWithInventory(nextState);
        nextState.任务 = dedupeTasks(nextState.任务 as Task[] | undefined, nextState.游戏时间 || state.游戏时间 || '未知');
        nextState = ensureDerivedStats(nextState);
        return { newState: nextState, logs: systemLogs, hasError };
    };

    const applyCommandsWithTurnTransaction = (state: GameState, commands: TavernCommand[]) => {
        return applyTurnTransaction(state, commands, processTavernCommands);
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
        return mode === 'separate';
    };
    const shouldStripStoryPhoneWrites = () => isMicroserviceMode() && isPhoneApiConfigured(settings);
    const stripPhoneCommands = (commands: TavernCommand[] = []) => (
        Array.isArray(commands)
            ? commands.filter(cmd => !(typeof cmd?.key === 'string' && cmd.key.startsWith('gameState.手机')))
            : []
    );

    const isServiceConfigured = (serviceKey: string) => {
        try {
            const resolved = resolveServiceConfig(settings, serviceKey, { strictService: true });
            return !!resolved?.apiKey;
        } catch (e) {
            return false;
        }
    };

    const clampAffinity = (value: number) => Math.max(0, Math.min(100, value));

    const buildFallbackSummary = (lines: string[], maxLen: number = 180) => {
        const merged = lines
            .map(line => String(line || '').trim())
            .filter(Boolean)
            .join('；')
            .replace(/\s+/g, ' ')
            .trim();
        if (!merged) return '无关键变化。';
        return merged.length > maxLen ? `${merged.slice(0, maxLen)}...` : merged;
    };

    const summarizeLinesWithApi = async (lines: string[], sender: string) => {
        if (!Array.isArray(lines) || lines.length === 0) return '无关键变化。';
        const memConfig = resolveServiceConfig(settings, 'memory');
        if (!memConfig?.apiKey) {
            return buildFallbackSummary(lines);
        }
        try {
            const pseudoLogs = lines.map((line, idx) => ({
                id: `tmp-${idx}`,
                sender,
                text: line,
                timestamp: Date.now() + idx
            })) as any;
            const summary = await generateMemorySummary(pseudoLogs, 'S2M', settings);
            const text = String(summary || '').trim();
            return text || buildFallbackSummary(lines);
        } catch (error) {
            console.warn('[NPC Summary] memory api summarize failed, fallback to local summary', error);
            return buildFallbackSummary(lines);
        }
    };

    const extractInteractionNpcIndices = (
        state: GameState,
        playerInput: string,
        logs: { sender: string; text: string }[],
        commands: TavernCommand[]
    ): number[] => {
        const indices = new Set<number>();
        const social = Array.isArray(state.社交) ? state.社交 : [];
        const combinedTexts = [playerInput, ...(logs || []).map(l => `${l?.sender || ''}:${l?.text || ''}`)];

        social.forEach((npc, index) => {
            const name = String(npc?.姓名 || '').trim();
            if (!name) return;
            const mentionedInText = combinedTexts.some(text => typeof text === 'string' && text.includes(name));
            const speakerMatched = (logs || []).some(log => String(log?.sender || '').trim() === name);
            if (mentionedInText || speakerMatched) {
                indices.add(index);
            }
        });

        (commands || []).forEach(cmd => {
            const action = String((cmd as any)?.action ?? (cmd as any)?.type ?? (cmd as any)?.command ?? '').trim().toLowerCase();
            const key = String((cmd as any)?.key ?? (cmd as any)?.path ?? '').trim();
            const indexMatch = key.match(/^gameState\.社交(?:\[(\d+)\]|\.(\d+))/);
            if (indexMatch) {
                indices.add(Number(indexMatch[1] ?? indexMatch[2]));
            }
            if (action === 'upsert_npc') {
                const payload = Array.isArray((cmd as any)?.value) ? (cmd as any).value : [(cmd as any)?.value];
                payload.forEach((npc: any) => {
                    const name = String(npc?.姓名 || '').trim();
                    if (!name) return;
                    const idx = social.findIndex(row => String(row?.姓名 || '').trim() === name);
                    if (idx >= 0) indices.add(idx);
                });
            }
        });

        return Array.from(indices).filter(idx => Number.isFinite(idx) && idx >= 0 && idx < social.length);
    };

    const NEGATIVE_INTERACTION_KEYWORDS = ['威胁', '辱骂', '攻击', '欺骗', '背叛', '勒索', '恐吓', '仇恨', '杀', '讨厌', '滚开'];
    const POSITIVE_INTERACTION_KEYWORDS = ['谢谢', '感谢', '帮助', '合作', '支持', '关心', '鼓励', '道歉', '守护', '赞同', '送你', '信任'];

    const deriveInteractionAffinityDelta = (
        input: string,
        logs: { sender: string; text: string }[],
        npcName: string
    ): number => {
        const related = [
            input,
            ...(logs || [])
                .filter(log => log?.sender === npcName || String(log?.text || '').includes(npcName))
                .map(log => log?.text || '')
        ].join(' ');
        const text = related.toLowerCase();
        if (!text.trim()) return 1;
        if (NEGATIVE_INTERACTION_KEYWORDS.some(word => text.includes(word))) return -1;
        if (POSITIVE_INTERACTION_KEYWORDS.some(word => text.includes(word))) return 2;
        return 1;
    };

    const trimDialogueForMemory = (text: string, maxLength: number = 26) => {
        const normalized = String(text || '').replace(/\s+/g, ' ').trim();
        if (!normalized) return '';
        return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}…` : normalized;
    };

    const deriveInteractionTone = (text: string): 'positive' | 'negative' | 'neutral' => {
        const normalized = String(text || '').toLowerCase();
        if (!normalized.trim()) return 'neutral';
        if (NEGATIVE_INTERACTION_KEYWORDS.some(word => normalized.includes(word))) return 'negative';
        if (POSITIVE_INTERACTION_KEYWORDS.some(word => normalized.includes(word))) return 'positive';
        return 'neutral';
    };

    const buildInteractionMemoryContent = (
        npcName: string,
        input: string,
        logs: { sender: string; text: string }[],
        location: string,
        playerName: string,
        roundNumber: number
    ) => {
        const resolvedPlayerName = resolvePlayerName(playerName);
        const npcReply = (logs || [])
            .find(log => log?.sender === npcName && typeof log?.text === 'string')
            ?.text || '';
        const playerLine = (logs || [])
            .find(log => log?.sender === resolvedPlayerName && typeof log?.text === 'string')
            ?.text || input || '';

        const topic = trimDialogueForMemory(playerLine || npcReply || input || '普通交流', 30);
        const reaction = trimDialogueForMemory(npcReply || playerLine || '暂无明确回应', 30);
        const tone = deriveInteractionTone(`${playerLine} ${npcReply}`);
        const toneSummary = tone === 'positive'
            ? '更愿意继续信任与合作'
            : tone === 'negative'
                ? '保持谨慎并重新评估关系'
                : '维持观察，关系平稳推进';

        return `【NPC视角回忆·第${Math.max(1, roundNumber)}轮】我在${location || '当前地点'}与${resolvedPlayerName}互动，主题是“${topic}”。我当时的回应是“${reaction}”，这让我对${resolvedPlayerName}${toneSummary}。`;
    };

    const ensureNpcInteractionContinuity = (
        prevState: GameState,
        nextState: GameState,
        interactionNpcIndices: number[],
        input: string,
        logs: { sender: string; text: string }[]
    ): GameState => {
        if (!Array.isArray(interactionNpcIndices) || interactionNpcIndices.length === 0) return nextState;
        if (!Array.isArray(nextState.社交) || nextState.社交.length === 0) return nextState;
        if (!shouldUseNpcMemoryFallback(settings.aiConfig?.mode)) return nextState;
        const nextSocial = [...nextState.社交];
        let changed = false;

        interactionNpcIndices.forEach(index => {
            const npc = nextSocial[index];
            if (!npc) return;
            const prevNpc = prevState.社交?.[index];
            const prevMemoryLen = prevNpc?.记忆?.length ?? 0;
            const nextMemories = Array.isArray(npc.记忆) ? [...npc.记忆] : [];
            let memoryMutated = false;

            const roundNumber = prevMemoryLen + 1;
            const content = buildInteractionMemoryContent(
                npc.姓名,
                input,
                logs,
                nextState.当前地点 || prevState.当前地点 || '当前地点',
                nextState.角色?.姓名 || prevState.角色?.姓名 || '玩家',
                roundNumber
            );
            const timestamp = nextState.游戏时间 || prevState.游戏时间 || '未知';

            if (nextMemories.length <= prevMemoryLen) {
                const latest = nextMemories[nextMemories.length - 1];
                const duplicated = !!latest && latest.内容 === content && latest.时间戳 === timestamp;
                if (!duplicated) {
                    nextMemories.push({ 内容: content, 时间戳: timestamp });
                    memoryMutated = true;
                    changed = true;
                }
            } else {
                const latestIndex = nextMemories.length - 1;
                const latest = nextMemories[latestIndex];
                const hasNpcPerspectiveSummary = String(latest?.内容 || '').startsWith('【NPC视角回忆·第');
                if (!hasNpcPerspectiveSummary) {
                    const nextTimestamp = latest?.时间戳 || timestamp;
                    const duplicated = latest?.内容 === content && nextTimestamp === latest?.时间戳;
                    if (!duplicated) {
                        nextMemories[latestIndex] = { 内容: content, 时间戳: nextTimestamp };
                        memoryMutated = true;
                        changed = true;
                    }
                }
            }

            const prevAffinity = typeof prevNpc?.好感度 === 'number' ? prevNpc!.好感度 : 0;
            const currentAffinity = typeof npc.好感度 === 'number' ? npc.好感度 : prevAffinity;
            let targetAffinity = currentAffinity;
            if (currentAffinity === prevAffinity) {
                const delta = deriveInteractionAffinityDelta(input, logs, npc.姓名);
                targetAffinity = clampAffinity(currentAffinity + delta);
            }

            if (targetAffinity !== currentAffinity || memoryMutated) {
                nextSocial[index] = {
                    ...npc,
                    好感度: targetAffinity,
                    记忆: nextMemories
                };
                changed = true;
            }
        });

        return changed ? { ...nextState, 社交: nextSocial } : nextState;
    };

    const compressNpcMemoryIfNeeded = async (snapshot: GameState, npcIndex: number) => {
        const npc = snapshot.社交?.[npcIndex];
        if (!npc || !Array.isArray(npc.记忆) || npc.记忆.length <= 20) return;
        const npcKey = String(npc.id || npc.姓名 || npcIndex);
        if (npcMemorySummaryInFlight.current.has(npcKey)) return;
        npcMemorySummaryInFlight.current.add(npcKey);
        try {
            const memoryList = npc.记忆;
            const overflow = memoryList.slice(0, memoryList.length - 19);
            const summaryText = await summarizeLinesWithApi(
                overflow.map(item => item?.内容 || ''),
                npc.姓名 || 'NPC'
            );
            const summaryEntry = {
                内容: `【记忆归档】${summaryText}`,
                时间戳: snapshot.游戏时间 || overflow[overflow.length - 1]?.时间戳 || '未知'
            };
            setGameState(prev => {
                const current = prev.社交?.[npcIndex];
                if (!current || !Array.isArray(current.记忆) || current.记忆.length <= 20) return prev;
                const currentTail = current.记忆.slice(-19);
                const nextMemories = [summaryEntry, ...currentTail];
                const nextSocial = [...(prev.社交 || [])];
                nextSocial[npcIndex] = { ...current, 记忆: nextMemories };
                return { ...prev, 社交: nextSocial };
            });
        } finally {
            npcMemorySummaryInFlight.current.delete(npcKey);
        }
    };

    const compressNpcTrackingIfNeeded = async (snapshot: GameState) => {
        const tracking = snapshot.世界?.NPC后台跟踪;
        if (!Array.isArray(tracking) || tracking.length <= 20) return;
        if (npcTrackingSummaryInFlight.current) return;
        npcTrackingSummaryInFlight.current = true;
        try {
            const overflow = tracking.slice(0, tracking.length - 19);
            const summaryText = await summarizeLinesWithApi(
                overflow.map(item => `${item?.NPC || '未知'}:${item?.当前行动 || ''} ${item?.进度 || ''}`.trim()),
                'NPC后台跟踪'
            );
            const summaryRow = {
                NPC: '系统归档',
                当前行动: 'NPC后台跟踪摘要',
                位置: '归档',
                进度: summaryText,
                预计完成: snapshot.游戏时间 || '未知'
            };
            setGameState(prev => {
                const current = prev.世界?.NPC后台跟踪;
                if (!Array.isArray(current) || current.length <= 20) return prev;
                return {
                    ...prev,
                    世界: {
                        ...prev.世界,
                        NPC后台跟踪: [summaryRow, ...current.slice(-19)]
                    }
                };
            });
        } finally {
            npcTrackingSummaryInFlight.current = false;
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
        const socialBrief = (state.社交 || []).map((c, index) => ({
            索引: index,
            ID: c.id,
            姓名: c.姓名,
            是否在场: c.是否在场,
            位置详情: c.位置详情,
            坐标: c.坐标,
            好感度: c.好感度,
            关系状态: c.关系状态,
            是否队友: c.是否队友,
            特别关注: c.特别关注,
            近期记忆: c.记忆 && c.记忆.length > 0 ? c.记忆.slice(-3).map(m => m.内容) : []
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

    const getCommandActionAndKey = (cmd: any): { action: string; key: string } => ({
        action: String(cmd?.action ?? cmd?.type ?? cmd?.command ?? cmd?.mode ?? '').trim().toLowerCase(),
        key: String(cmd?.key ?? cmd?.path ?? '').trim()
    });

    type CommandSignals = {
        hasSocialMutation: boolean;
        hasPresenceMutation: boolean;
        hasTrackingMutation: boolean;
        hasLocationMutation: boolean;
    };

    const extractCommandSignals = (commands: any[]): CommandSignals => {
        const signals: CommandSignals = {
            hasSocialMutation: false,
            hasPresenceMutation: false,
            hasTrackingMutation: false,
            hasLocationMutation: false
        };
        if (!Array.isArray(commands) || commands.length === 0) return signals;
        for (const cmd of commands) {
            const { action, key } = getCommandActionAndKey(cmd);
            if (action === 'upsert_npc') {
                signals.hasSocialMutation = true;
                signals.hasPresenceMutation = true;
            }
            if (key) {
                if (/^gameState\.社交(?:\[\d+\]|\.\d+)?/.test(key)) {
                    signals.hasSocialMutation = true;
                }
                if (/^gameState\.社交(?:\[\d+\]|\.\d+)\.(是否在场|当前状态|位置详情|坐标)$/.test(key)) {
                    signals.hasPresenceMutation = true;
                }
                if (/^gameState\.(当前地点|世界坐标)(?:\.|$)/.test(key)) {
                    signals.hasLocationMutation = true;
                }
                if (key.includes('NPC后台跟踪')) {
                    signals.hasTrackingMutation = true;
                }
            }
        }
        return signals;
    };

    const extractStructuredActionOptions = (response: any): ActionOption[] => {
        if (!response || typeof response !== 'object') return [];
        const direct = Array.isArray(response.action_options) ? response.action_options : null;
        if (direct && direct.length > 0) return direct as ActionOption[];

        const candidates = [
            response?.可选行动列表,
            response?.战斗?.可选行动列表,
            response?.gameState?.可选行动列表,
            response?.state?.可选行动列表
        ];
        for (const candidate of candidates) {
            if (Array.isArray(candidate) && candidate.length > 0) {
                return candidate as ActionOption[];
            }
        }
        return [];
    };

    const asObject = (value: unknown): Record<string, any> | null => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
        return value as Record<string, any>;
    };

    const parseMaybeJson = (value: unknown): unknown => {
        if (typeof value !== 'string') return value;
        const text = value.trim();
        if (!text) return value;
        try {
            return JSON.parse(text);
        } catch {
            return value;
        }
    };

    const parseSheetRows = (sheetLike: unknown): Record<string, any>[] => {
        if (Array.isArray(sheetLike)) {
            return sheetLike
                .map((row) => asObject(row))
                .filter((row): row is Record<string, any> => !!row);
        }
        const sheet = asObject(sheetLike);
        if (!sheet) return [];

        const rowCollectionKeys = ['rows', 'value', 'data', 'records'];
        for (const key of rowCollectionKeys) {
            if (Array.isArray(sheet[key])) {
                return sheet[key]
                    .map((row: unknown) => asObject(row))
                    .filter((row: Record<string, any> | null): row is Record<string, any> => !!row);
            }
        }

        const content = Array.isArray(sheet.content) ? sheet.content : null;
        if (!content || content.length < 2 || !Array.isArray(content[0])) return [];

        const headers = (content[0] as any[]).map((cell) => typeof cell === 'string' ? cell.trim() : '');
        const rowObjects: Record<string, any>[] = [];

        for (const rawRow of content.slice(1)) {
            if (!Array.isArray(rawRow)) continue;
            const rowObject: Record<string, any> = {};
            let hasValue = false;
            rawRow.forEach((cell, colIndex) => {
                const header = headers[colIndex];
                if (!header) return;
                if (cell === null || cell === undefined || cell === '') return;
                rowObject[header] = cell;
                hasValue = true;
            });
            if (hasValue) rowObjects.push(rowObject);
        }

        return rowObjects;
    };

    const pickFirstSheetRow = (rows: Record<string, any>[]): Record<string, any> | null => {
        if (!Array.isArray(rows) || rows.length === 0) return null;
        for (const row of rows) {
            if (row && Object.keys(row).length > 0) return row;
        }
        return null;
    };

    const extractTemplateBattleMapRows = (response: any): Record<string, any>[] => {
        const candidates = [
            response?.sheet_COMBAT_BattleMap,
            response?.COMBAT_BattleMap,
            response?.战斗地图表,
            response?.战斗地图数据
        ];
        for (const candidate of candidates) {
            const rows = parseSheetRows(candidate);
            if (rows.length > 0) return rows;
        }
        return [];
    };

    const extractTemplateVisualPayload = (response: any): Record<string, any> | null => {
        const candidates = [
            response?.sheet_COMBAT_Map_Visuals,
            response?.COMBAT_Map_Visuals,
            response?.战斗地图绘制,
            response?.战斗视觉表
        ];

        for (const candidate of candidates) {
            const rows = parseSheetRows(candidate);
            const firstRow = pickFirstSheetRow(rows);
            if (!firstRow) continue;
            const payload = { ...firstRow };
            const parsedVisualJson = parseMaybeJson(payload.VisualJSON ?? payload.visualJSON ?? payload.visual_json);
            if (parsedVisualJson && typeof parsedVisualJson === 'object') {
                payload.VisualJSON = parsedVisualJson;
            }
            return payload;
        }

        return null;
    };

    const augmentCommandsWithStructuredCombatPayload = (
        response: any,
        rawCommands: TavernCommand[]
    ): TavernCommand[] => {
        const commands = Array.isArray(rawCommands) ? [...rawCommands] : [];
        if (!response || typeof response !== 'object') return commands;

        const existingActions = new Set(
            commands.map((cmd: any) =>
                String(cmd?.action ?? cmd?.type ?? cmd?.command ?? cmd?.mode ?? '')
                    .trim()
                    .toLowerCase()
            )
        );

        const combatCandidates = [
            response?.战斗,
            response?.gameState?.战斗,
            response?.state?.战斗
        ].filter((row: any) => row && typeof row === 'object');

        let visuals: any = parseMaybeJson(response?.战斗视觉);
        let battleMap: any = Array.isArray(response?.战斗地图) ? response.战斗地图 : null;

        for (const combat of combatCandidates) {
            if (!visuals && combat?.视觉) {
                visuals = parseMaybeJson(combat.视觉);
            }
            if (!battleMap && Array.isArray(combat?.地图)) {
                battleMap = combat.地图;
            }
            if (!visuals && combat?.战斗视觉) {
                visuals = parseMaybeJson(combat.战斗视觉);
            }
            if (!battleMap && Array.isArray(combat?.战斗地图)) {
                battleMap = combat.战斗地图;
            }
        }

        if ((!battleMap || battleMap.length === 0)) {
            const templateRows = extractTemplateBattleMapRows(response);
            if (templateRows.length > 0) {
                battleMap = templateRows;
            }
        }

        if (!visuals) {
            visuals = extractTemplateVisualPayload(response);
        }

        if (visuals && !existingActions.has('set_map_visuals')) {
            commands.push({ command: 'set_map_visuals', value: visuals } as TavernCommand);
        }
        if (Array.isArray(battleMap) && battleMap.length > 0 && !existingActions.has('upsert_battle_map_rows')) {
            commands.push({ command: 'upsert_battle_map_rows', value: battleMap } as TavernCommand);
        }
        return commands;
    };

    const applyStateServiceFallbacks = (
        prevState: GameState,
        nextState: GameState,
        commands: any[],
        stateSnapshot: GameState
    ): { state: GameState; appliedFallbacks: string[] } => {
        const appliedFallbacks: string[] = [];
        let patched = nextState;
        const allowNpcMemoryFallback = shouldUseNpcMemoryFallback(settings.aiConfig?.mode);

        // Fallback A: social leave without memory append
        const leaveByCommand = new Set<number>();
        const leaveByDiff = new Set<number>();
        const memoryPushIndices = new Set<number>();
        for (const cmd of commands) {
            const { action, key } = getCommandActionAndKey(cmd);
            const leaveMatch = key.match(/^gameState\.社交(?:\[(\d+)\]|\.(\d+))\.是否在场$/);
            if (leaveMatch && action === 'set' && cmd?.value === false) {
                leaveByCommand.add(Number(leaveMatch[1] ?? leaveMatch[2]));
            }
            const memMatch = key.match(/^gameState\.社交(?:\[(\d+)\]|\.(\d+))\.记忆$/);
            if (memMatch && action === 'push') {
                memoryPushIndices.add(Number(memMatch[1] ?? memMatch[2]));
            }
            if (action === 'upsert_npc' && cmd?.value?.姓名 && cmd?.value?.记忆新增 === true) {
                const idx = (patched.社交 || []).findIndex(npc => npc?.姓名 === cmd.value.姓名);
                if (idx >= 0) memoryPushIndices.add(idx);
            }
        }
        (patched.社交 || []).forEach((npc, idx) => {
            const prevPresent = prevState.社交?.[idx]?.是否在场;
            const nextPresent = npc?.是否在场;
            if (prevPresent !== false && nextPresent === false) {
                leaveByDiff.add(idx);
            }
        });

        const leaveIndices = new Set<number>([...leaveByCommand, ...leaveByDiff]);
        if (allowNpcMemoryFallback && leaveIndices.size > 0) {
            const social = Array.isArray(patched.社交) ? [...patched.社交] : [];
            let socialChanged = false;
            for (const idx of leaveIndices) {
                if (memoryPushIndices.has(idx)) continue;
                const npc = social[idx];
                if (!npc) continue;
                const baseMem = Array.isArray(npc.记忆) ? [...npc.记忆] : [];
                const beforeLen = prevState.社交?.[idx]?.记忆?.length ?? 0;
                if (baseMem.length > beforeLen) continue;
                const latestNpcLine = [...(stateSnapshot.日志 || [])]
                    .reverse()
                    .find(l => l?.sender === npc.姓名 && typeof l?.text === 'string');
                const content = latestNpcLine?.text
                    ? `告别互动：${latestNpcLine.text.slice(0, 48)}`
                    : `在${patched.当前地点 || prevState.当前地点 || '当前地点'}与${npc.姓名}结束互动并分开行动。`;
                const timestamp = patched.游戏时间 || prevState.游戏时间 || '未知';
                const last = baseMem[baseMem.length - 1];
                const duplicated = !!last && last.内容 === content && last.时间戳 === timestamp;
                if (!duplicated) {
                    baseMem.push({ 内容: content, 时间戳: timestamp });
                    social[idx] = { ...npc, 记忆: baseMem };
                    socialChanged = true;
                }
            }
            if (socialChanged) {
                patched = { ...patched, 社交: social };
                appliedFallbacks.push('social-memory');
            }
        }

        const taskTimeRef = patched.游戏时间 || prevState.游戏时间 || '未知';
        const normalizedPatchedTasks = dedupeTasks(Array.isArray(patched.任务) ? patched.任务 as Task[] : [], taskTimeRef);
        if (JSON.stringify(normalizedPatchedTasks) !== JSON.stringify(patched.任务 || [])) {
            patched = { ...patched, 任务: normalizedPatchedTasks };
            appliedFallbacks.push('task-dedupe');
        }

        // Fallback B: guide updated but no active task remains
        const hasActiveTask = Array.isArray(patched.任务) && patched.任务.some(t => t?.状态 === 'active');
        const guideTarget = patched.剧情?.引导?.当前目标?.trim();
        if (!hasActiveTask && guideTarget) {
            const tasks = Array.isArray(patched.任务) ? [...patched.任务] : [];
            const guideTemplate: Partial<Task> = { 标题: guideTarget, 描述: guideTarget, 状态: 'active' };
            const hasSameActive = tasks.some(t => t?.状态 === 'active' && isTaskLikelyDuplicate(t, guideTemplate));
            if (!hasSameActive) {
                const id = generateNextId('Tsk', tasks as any[]);
                tasks.push({
                    id,
                    标题: guideTarget.length > 28 ? `${guideTarget.slice(0, 28)}...` : guideTarget,
                    描述: guideTarget,
                    状态: 'active',
                    奖励: '待定',
                    评级: 'E',
                    接取时间: patched.游戏时间 || prevState.游戏时间 || '未知',
                    日志: [{
                        时间戳: patched.游戏时间 || prevState.游戏时间 || '未知',
                        内容: `根据剧情引导自动生成任务：${guideTarget}`
                    }]
                } as Task);
                patched = { ...patched, 任务: dedupeTasks(tasks, taskTimeRef) };
                appliedFallbacks.push('task-guide');
            }
        }

        return { state: patched, appliedFallbacks };
    };

    const enqueueMicroserviceTask = (serviceKey: string, input: string, stateSnapshot: GameState, priority: number) => {
        if (!isMicroserviceMode()) {
            pushDebugToast('MS', `${serviceKey} skip: mode`);
            return;
        }
        if (!isServiceConfigured(serviceKey)) {
            pushDebugToast('MS', `${serviceKey} skip: config`);
            return;
        }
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
                    const k = String(cmd?.key ?? cmd?.path ?? '').trim();
                    const action = String(cmd?.action ?? cmd?.type ?? cmd?.command ?? '').trim().toLowerCase();
                    if (serviceKey === 'npcSync') {
                        if (action === 'upsert_npc') {
                            const rows = Array.isArray(cmd?.value) ? cmd.value : [cmd?.value];
                            const allowedFields = new Set(['id', '姓名', '是否在场', '当前状态', '位置详情', '坐标', '所在位置']);
                            const hasUnsafePayload = rows.some((row: any) => {
                                if (!row || typeof row !== 'object') return true;
                                const keys = Object.keys(row);
                                if (keys.length === 0) return true;
                                return keys.some(key => !allowedFields.has(key));
                            });
                            if (hasUnsafePayload) return false;
                        }
                        if (k.includes('好感度') || k.includes('记忆') || k.includes('关系')) return false;
                    }
                    if (serviceKey === 'social' && (k.includes('世界') || k.includes('战斗') || k.includes('背包'))) return false;
                    if (serviceKey === 'world') {
                        if (action === 'upsert_npc') return false;
                        if (k.includes('好感度') || k.includes('角色') || k.includes('背包')) return false;
                    }
                    return true;
                });

                if (validCommands.length === 0) {
                     pushDebugToast('MS', `${serviceKey} filtered (0 valid)`);
                     return;
                }

                setGameState(prev => {
                    const before = {
                        location: prev.当前地点,
                        gameTime: prev.游戏时间,
                        task0: prev.任务?.[0]?.状态,
                        social0Memory: prev.社交?.[0]?.记忆?.length ?? 0,
                        social1Memory: prev.社交?.[1]?.记忆?.length ?? 0
                    };
                    const processed = applyCommandsWithTurnTransaction(prev, validCommands);
                    let next = processed.newState;
                    let appliedFallbacks: string[] = [];
                    if (serviceKey === 'state') {
                        const fallbackResult = applyStateServiceFallbacks(prev, next, validCommands, stateSnapshot);
                        next = fallbackResult.state;
                        appliedFallbacks = fallbackResult.appliedFallbacks;
                    }
                    const after = {
                        location: next.当前地点,
                        gameTime: next.游戏时间,
                        task0: next.任务?.[0]?.状态,
                        social0Memory: next.社交?.[0]?.记忆?.length ?? 0,
                        social1Memory: next.社交?.[1]?.记忆?.length ?? 0
                    };
                    if (processed.logs.length > 0) {
                        next.日志 = [...(next.日志 || []), ...processed.logs];
                    }
                    if (shouldDebugMicroservice()) {
                        console.warn('[DXC][MS APPLY]', serviceKey, {
                            commandKeys: validCommands.map((cmd: any) => cmd?.key || cmd?.path || cmd?.command || cmd?.action),
                            socialOps: validCommands
                                .filter((cmd: any) => typeof (cmd?.key || cmd?.path) === 'string' && String(cmd?.key || cmd?.path).includes('gameState.社交'))
                                .map((cmd: any) => ({ action: cmd?.action || cmd?.type, key: cmd?.key || cmd?.path, value: cmd?.value })),
                            appliedFallbacks,
                            before,
                            after,
                            systemLogCount: processed.logs.length,
                            systemLogs: processed.logs.slice(0, 6).map(l => l.text)
                        });
                    }
                    if (appliedFallbacks.length > 0) {
                        pushDebugToast('MS', `${serviceKey} fallback=${appliedFallbacks.join(',')}`);
                    }
                    return next;
                });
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

    const getAllPhoneThreads = (dialog: any): PhoneThread[] => {
        if (!dialog) return [];
        return [
            ...(Array.isArray(dialog.私聊) ? dialog.私聊 : []),
            ...(Array.isArray(dialog.群聊) ? dialog.群聊 : []),
            ...(Array.isArray(dialog.公共频道) ? dialog.公共频道 : [])
        ];
    };

    const generatePhoneThreadId = (dialog: any): string => {
        return generateNextId('Thr', getAllPhoneThreads(dialog));
    };

    const normalizePhoneThreadType = (value: unknown): 'private' | 'group' | 'public' => {
        const text = String(value || 'private').trim().toLowerCase();
        if (text === 'group') return 'group';
        if (text === 'public') return 'public';
        return 'private';
    };

    const normalizePhoneThreadTitle = (value: unknown): string => {
        return String(value || '')
            .replace(/[\u200B-\u200D\uFEFF]/g, '')
            .replace(/\u3000/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    };

    const upsertPhoneThread = (
        phone: any,
        threadType: 'private' | 'group' | 'public' | string,
        title: string,
        members?: string[],
        threadId?: string
    ) => {
        const normalizedType = normalizePhoneThreadType(threadType);
        const normalizedTitle = normalizePhoneThreadTitle(title) || '未知';
        const normalizedThreadId = String(threadId || '').trim();
        const dialog = phone.对话 || { 私聊: [], 群聊: [], 公共频道: [] };
        const list = normalizedType === 'private' ? dialog.私聊 : normalizedType === 'group' ? dialog.群聊 : dialog.公共频道;
        let thread = list.find((t: PhoneThread) => {
            const byId = normalizedThreadId && t.id === normalizedThreadId;
            const byTitle = normalizePhoneThreadTitle(t.标题).toLowerCase() === normalizedTitle.toLowerCase()
                && normalizePhoneThreadType(t.类型) === normalizedType;
            return !!byId || byTitle;
        });
        if (!thread) {
            thread = {
                id: normalizedThreadId || generatePhoneThreadId(dialog),
                类型: normalizedType,
                标题: normalizedTitle,
                成员: members && members.length > 0 ? members : [normalizedTitle],
                消息: [],
                未读: 0
            };
            if (normalizedType === 'private') dialog.私聊 = [...dialog.私聊, thread];
            else if (normalizedType === 'group') dialog.群聊 = [...dialog.群聊, thread];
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

    const PHONE_THREAD_MESSAGE_LIMIT = 120;

    const buildPhoneMessageFingerprint = (msg?: Partial<PhoneMessage>) => {
        if (!msg) return '';
        const sender = String(msg.发送者 || '').trim();
        const content = String(msg.内容 || '').trim();
        const image = String(msg.图片描述 || '').trim();
        const quote = String(msg.引用?.内容 || '').trim();
        const timestamp = String(msg.时间戳 || '').trim();
        return `${sender}|${content}|${image}|${quote}|${timestamp}`;
    };

    const mergeThreadMessages = (base: PhoneMessage[] = [], incoming: PhoneMessage[] = []) => {
        const merged = [
            ...(Array.isArray(base) ? base : []),
            ...(Array.isArray(incoming) ? incoming : [])
        ];
        const result: PhoneMessage[] = [];
        const idIndex = new Map<string, number>();
        const fingerprintIndex = new Map<string, number>();

        merged.forEach((raw) => {
            if (!raw) return;
            const message: PhoneMessage = { ...raw };
            const idKey = typeof message.id === 'string' ? message.id.trim() : '';
            const fingerprint = buildPhoneMessageFingerprint(message);
            const existingIndex = (idKey && idIndex.has(idKey))
                ? idIndex.get(idKey)
                : (fingerprint && fingerprintIndex.has(fingerprint) ? fingerprintIndex.get(fingerprint) : undefined);

            if (typeof existingIndex === 'number') {
                result[existingIndex] = { ...result[existingIndex], ...message };
                if (idKey) idIndex.set(idKey, existingIndex);
                if (fingerprint) fingerprintIndex.set(fingerprint, existingIndex);
                return;
            }

            const insertIndex = result.length;
            result.push(message);
            if (idKey) idIndex.set(idKey, insertIndex);
            if (fingerprint) fingerprintIndex.set(fingerprint, insertIndex);
        });

        return result.slice(-PHONE_THREAD_MESSAGE_LIMIT);
    };

    const enqueuePhoneMessages = (state: GameState, aiMessages: any[], playerName: string) => {
        if (!aiMessages || aiMessages.length === 0) return state;
        const nextState = ensurePhoneStateBase({ ...state, 手机: { ...state.手机 } });
        const phone = nextState.手机;
        if (!phone) return state;
        const pending = Array.isArray(phone.待发送) ? [...phone.待发送] : [];
        const nowTime = nextState.游戏时间;
        aiMessages.forEach(raw => {
            const threadTitle = normalizePhoneThreadTitle(raw.thread_title || raw.threadTitle || raw.title || raw.标题 || '未知') || '未知';
            const threadType = normalizePhoneThreadType(raw.thread_type || raw.threadType || raw.type || 'private');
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
                threadId: String(raw.thread_id || raw.threadId || '').trim(),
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
            const threadType = normalizePhoneThreadType(item.threadType);
            const threadTitle = normalizePhoneThreadTitle(item.threadTitle || payload.发送者 || item.threadId || '未知') || '未知';
            const thread = upsertPhoneThread(phone, threadType, threadTitle, [], item.threadId);
            const previousMessages = Array.isArray(thread.消息) ? thread.消息 : [];
            const mergedMessages = mergeThreadMessages(previousMessages, [payload]);
            const isNewMessage = mergedMessages.length > previousMessages.length;
            thread.消息 = mergedMessages;
            if (isNewMessage) {
                thread.未读 = (thread.未读 || 0) + 1;
                delivered.push(payload);
            }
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

    const DEBUG_SESSION_ID = 'DBG-map-update-wrong-panel-2026-02-07';
    const DEBUG_LOG_PATH = '.workflow/.debug/DBG-map-update-wrong-panel-2026-02-07/debug.log';
    const DEBUG_LOG_KEY = '__DXC_DEBUG_LOG';

    const shouldDebugProbe = () => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem('dxc_debug_ms') === '1';
    };

    const appendDebugLog = (payload: { hid: string; loc: string; msg: string; data?: any }) => {
        if (!shouldDebugProbe()) return;
        try {
            const entry = {
                sid: DEBUG_SESSION_ID,
                hid: payload.hid,
                loc: payload.loc,
                msg: payload.msg,
                data: { ...(payload.data || {}), debugLogPath: DEBUG_LOG_PATH },
                ts: Date.now()
            };
            const line = JSON.stringify(entry);
            if (typeof window !== 'undefined') {
                const existing = (window as any)[DEBUG_LOG_KEY] || '';
                (window as any)[DEBUG_LOG_KEY] = `${existing}${line}\n`;
            }
            if (typeof localStorage !== 'undefined') {
                const prev = localStorage.getItem(DEBUG_LOG_KEY) || '';
                localStorage.setItem(DEBUG_LOG_KEY, `${prev}${line}\n`);
            }
            console.info('[DXC-DBG]', line);
        } catch (_) {
            // ignore debug logging failures
        }
    };

    const shouldDebugMicroservice = () => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem('dxc_debug_ms') === '1';
    };

    const pushDebugToast = (title: string, message: string) => {
        if (!shouldDebugMicroservice()) return;
        if (typeof window !== 'undefined') {
            const w = window as any;
            if (!Array.isArray(w.__DXC_DEBUG_EVENTS)) w.__DXC_DEBUG_EVENTS = [];
            w.__DXC_DEBUG_EVENTS.push({ ts: Date.now(), title, message });
        }
        console.warn(`[DXC][DEBUG][${title}] ${message}`);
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
            const cfg = resolveServiceConfig(settings, serviceKey, { strictService: true });
            const runtime = resolveServiceConfig(settings, serviceKey);
            return {
                hasKey: !!cfg?.apiKey,
                provider: cfg?.provider,
                baseUrl: cfg?.baseUrl,
                modelId: cfg?.modelId,
                runtimeProvider: runtime?.provider,
                runtimeModelId: runtime?.modelId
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
                    state: summarizeConfig('state'),
                    memory: summarizeConfig('memory'),
                    social: summarizeConfig('social'),
                    npcSync: summarizeConfig('npcSync'),
                    npcBrain: summarizeConfig('npcBrain'),
                    phone: summarizeConfig('phone')
                }
            }),
            state: () => ({
                location: gameState.当前地点,
                gameTime: gameState.游戏时间,
                turn: gameState.回合数,
                task0: gameState.任务?.[0]?.状态,
                taskTitles: (gameState.任务 || []).map(t => `${t.id}:${t.标题}:${t.状态}`),
                socialNames: (gameState.社交 || []).map(c => c.姓名),
                social0Memory: gameState.社交?.[0]?.记忆?.length ?? 0,
                social1Memory: gameState.社交?.[1]?.记忆?.length ?? 0
            }),
            last: () => ({
                ms: (window as any).__DXC_MS_LAST,
                world: (window as any).__DXC_WORLD_LAST,
                debugEvents: (window as any).__DXC_DEBUG_EVENTS || [],
                msQueue: (window as any).__DXC_MSQ_STATE || {}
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
        const map = new Map(base.map(t => [t.id, {
            ...t,
            消息: mergeThreadMessages(t.消息 || [], [])
        }]));
        incoming.forEach(t => {
            const existing = map.get(t.id);
            if (!existing) {
                map.set(t.id, {
                    ...t,
                    消息: mergeThreadMessages(t.消息 || [], [])
                });
                return;
            }
            const mergedMessages = mergeThreadMessages(existing.消息 || [], t.消息 || []);
            map.set(t.id, {
                ...existing,
                ...t,
                消息: mergedMessages,
                未读: Math.max(existing.未读 || 0, t.未读 || 0)
            });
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
        const noisyPhoneMarkers = ['公会导航服务', '健康统计助手', '健康服务助手'];
        entries.forEach(text => {
            const line = String(text || '');
            if (!line.trim()) return;
            if (noisyPhoneMarkers.some(marker => line.includes(marker))) return;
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
            const hasPhoneUpdates = !!response.phone_updates;
            const hasMessages = Array.isArray(response.messages) && response.messages.length > 0;
            const getCommandKey = (cmd: any) => String(cmd?.key || cmd?.path || '');
            const commands = hasPhoneUpdates
                ? response.tavern_commands.filter(cmd => !getCommandKey(cmd).startsWith('gameState.手机'))
                : hasMessages
                    ? response.tavern_commands.filter(cmd => {
                        const key = getCommandKey(cmd);
                        if (!key.startsWith('gameState.手机')) return true;
                        // Keep forum writes so PHONE_POST/FORUM_AUTO can still land in 公共帖子.
                        if (key.startsWith('gameState.手机.公共帖子')) return true;
                        return false;
                    })
                    : response.tavern_commands;
            if (commands.length > 0) {
                nextState = applyCommandsWithTurnTransaction(nextState, commands).newState;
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

    const adjustPhoneResponseForChat = (
        response: PhoneAIResponse,
        anchor?: { threadId?: string; threadTitle?: string; threadType?: 'private' | 'group' | 'public' }
    ) => {
        if (!response || !Array.isArray(response.messages)) return response;
        const anchoredThreadId = String(anchor?.threadId || '').trim();
        const anchoredThreadTitle = normalizePhoneThreadTitle(anchor?.threadTitle || '');
        const anchoredThreadType = normalizePhoneThreadType(anchor?.threadType || 'private');
        const adjusted = response.messages.map(msg => {
            let nextMsg = msg;
            if (typeof msg?.delay_minutes === 'number'
                && msg.delay_minutes > 10
                && !msg.deliver_at_game_time
                && !msg.trigger) {
                nextMsg = { ...msg, delay_minutes: 8 };
            }
            if (anchoredThreadTitle) {
                nextMsg = {
                    ...nextMsg,
                    ...(anchoredThreadId ? { thread_id: anchoredThreadId, threadId: anchoredThreadId } : {}),
                    thread_title: anchoredThreadTitle,
                    threadTitle: anchoredThreadTitle,
                    thread_type: anchoredThreadType,
                    threadType: anchoredThreadType,
                    type: anchoredThreadType
                };
            }
            return nextMsg;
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
            const routingProfile = getAiRoutingProfile(settings);
            const useNarrativeOnlyPipeline = shouldUseNarrativeOnlyPipeline(settings, isServiceConfigured('state'));
            pushDebugToast(
                'MS ROUTE',
                `mode=${settings.aiConfig?.mode || 'unknown'} only=${useNarrativeOnlyPipeline ? 'Y' : 'N'} stateCfg=${isServiceConfigured('state') ? 'Y' : 'N'}`
            );
            const rawCommandsForService = augmentCommandsWithStructuredCombatPayload(
                aiResponse,
                Array.isArray(aiResponse.tavern_commands) ? aiResponse.tavern_commands : []
            );
            const rawCommandSignals = extractCommandSignals(rawCommandsForService);
            const storyCommandsForService = filterStoryCommands(rawCommandsForService, useNarrativeOnlyPipeline);

            const phoneSyncEnabled = !!aiResponse.phone_sync_plan && isPhoneApiConfigured(settings);
            const shouldStripPhoneWrites = phoneSyncEnabled || shouldStripStoryPhoneWrites();
            let filteredCommandsForService = shouldStripPhoneWrites
                ? stripPhoneCommands(storyCommandsForService)
                : storyCommandsForService;

            // A-011 FIX: In Microservice Mode, strip most World/Social writes to avoid clobbering.
            // Keep a narrow allowlist for NPC presence bootstrap from main narrative.
            if (isMicroserviceMode()) {
                filteredCommandsForService = filteredCommandsForService.filter(cmd => {
                    const k = String(cmd?.key || '');
                    const action = String((cmd as any)?.action ?? (cmd as any)?.type ?? (cmd as any)?.command ?? '').toLowerCase();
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
            const filteredCommandSignals = extractCommandSignals(filteredCommandsForService);

            const responseLogsForService = Array.isArray(aiResponse.logs) ? aiResponse.logs : [];
            const narrativeForService = aiResponse.narrative || '';
            const logsForService = responseLogsForService.length > 0
                ? responseLogsForService
                : (narrativeForService ? [{ sender: '旁白', text: narrativeForService }] : []);
            if (aiResponse.rawResponse) setLastAIResponse(aiResponse.rawResponse);
            const resolvedActionOptions = extractStructuredActionOptions(aiResponse);
            if (resolvedActionOptions.length > 0) setCurrentOptions(resolvedActionOptions);

            const responseId = generateLegacyId();
            const responseSnapshot = JSON.stringify(createStorageSnapshot(stateWithUserLog));
            const commands = filteredCommandsForService;
            let logs = responseLogsForService;
            const narrative = narrativeForService;
            const interactionNpcIndices = contextType === 'ACTION'
                ? extractInteractionNpcIndices(stateWithUserLog, input, logsForService, commands)
                : [];

            if (logs.length === 0 && !narrative && aiResponse.rawResponse) {
                logs = [{ sender: "system", text: `(数据解析异常，原始响应):\n${aiResponse.rawResponse}` }];
            }

            let { newState } = applyCommandsWithTurnTransaction(stateWithUserLog, commands);
            const wearAction = contextType === 'ACTION' ? classifyDurabilityAction(input) : null;
            if (wearAction) {
                newState = applyDurabilityWear(newState, wearAction);
            }
            if (contextType === 'ACTION' && interactionNpcIndices.length > 0) {
                newState = ensureNpcInteractionContinuity(
                    stateWithUserLog,
                    newState,
                    interactionNpcIndices,
                    input,
                    logsForService
                );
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

            newState = reconcileEquipmentWithInventory(newState);

            const newLogs: LogEntry[] = [];
            const aiLogGameTime = newState.游戏时间;

            if (aiResponse.shortTerm) {
                if (!newState.记忆.shortTerm) newState.记忆.shortTerm = [];
                newState.记忆.shortTerm.push({
                    content: aiResponse.shortTerm,
                    timestamp: aiLogGameTime,
                    turnIndex: turnIndex
                });
            } else {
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
            newState.回合数 = (stateWithUserLog.回合数 || 1) + 1;
            nextStateForPhoneSync = newState;
            setGameState(newState);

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
                const inputMentionsNpc = npcNames.some(name => input.includes(name));
                const locationChanged = baseState.当前地点 !== nextStateForPhoneSync.当前地点;
                const hasTracking = Array.isArray(nextStateForPhoneSync.世界?.NPC后台跟踪) && nextStateForPhoneSync.世界?.NPC后台跟踪.length > 0;
                const presenceChanged = (nextStateForPhoneSync.社交 || []).some((npc, idx) => {
                    const prevNpc = baseState.社交?.[idx];
                    return prevNpc?.是否在场 !== npc?.是否在场;
                });
                const socialChanged = (nextStateForPhoneSync.社交 || []).some((npc, idx) => {
                    const prevNpc = baseState.社交?.[idx];
                    const prevMem = prevNpc?.记忆?.length ?? 0;
                    const nextMem = npc?.记忆?.length ?? 0;
                    if (nextMem !== prevMem) return true;
                    return prevNpc?.好感度 !== npc?.好感度 || prevNpc?.关系状态 !== npc?.关系状态;
                });
                const hasNpcSignal = mentionedNpc
                    || inputMentionsNpc
                    || rawCommandSignals.hasSocialMutation
                    || filteredCommandSignals.hasSocialMutation
                    || rawCommandSignals.hasPresenceMutation
                    || filteredCommandSignals.hasPresenceMutation
                    || presenceChanged
                    || socialChanged
                    || interactionNpcIndices.length > 0;
                const shouldRunStateService = routingProfile.isMicroserviceMode
                    && contextType === 'ACTION'
                    && isServiceConfigured('state');
                const shouldRunNpcSyncService = isServiceConfigured('npcSync')
                    && (locationChanged || presenceChanged || rawCommandSignals.hasPresenceMutation || filteredCommandSignals.hasPresenceMutation);
                const currentTurn = nextStateForPhoneSync.回合数 || 0;
                const npcBrainCadenceDue = currentTurn - lastNpcBrainEnqueueTurnRef.current >= 2;
                const shouldRunNpcBrainService = isServiceConfigured('npcBrain')
                    && (hasNpcSignal || hasTracking || locationChanged || rawCommandSignals.hasTrackingMutation || npcBrainCadenceDue);
                const shouldRunSocialService = isServiceConfigured('social')
                    && hasNpcSignal;
                pushDebugToast(
                    'MS GATE',
                    `state=${shouldRunStateService ? 'Y' : 'N'} sync=${shouldRunNpcSyncService ? 'Y' : 'N'} social=${shouldRunSocialService ? 'Y' : 'N'} brain=${shouldRunNpcBrainService ? 'Y' : 'N'} npc=${mentionedNpc || inputMentionsNpc ? 'Y' : 'N'} track=${hasTracking ? 'Y' : 'N'} move=${locationChanged ? 'Y' : 'N'}`
                );
                if (shouldRunStateService) {
                    const stateInput = buildServiceInput('state', nextStateForPhoneSync, meta);
                    enqueueMicroserviceTask('state', stateInput, nextStateForPhoneSync, MICROSERVICE_PRIORITIES.state);
                }
                const socialInput = buildServiceInput('social', nextStateForPhoneSync, meta);
                const npcSyncInput = buildServiceInput('npcSync', nextStateForPhoneSync, meta);
                const npcBrainInput = buildServiceInput('npcBrain', nextStateForPhoneSync, meta);

                if (shouldRunNpcSyncService) {
                    enqueueMicroserviceTask('npcSync', npcSyncInput, nextStateForPhoneSync, MICROSERVICE_PRIORITIES.npcSync);
                }
                if (shouldRunSocialService) {
                    enqueueMicroserviceTask('social', socialInput, nextStateForPhoneSync, MICROSERVICE_PRIORITIES.social);
                }
                if (shouldRunNpcBrainService) {
                    enqueueMicroserviceTask('npcBrain', npcBrainInput, nextStateForPhoneSync, MICROSERVICE_PRIORITIES.npcBrain);
                    lastNpcBrainEnqueueTurnRef.current = currentTurn;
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
            const fallbackPlayerName = baseState.角色?.姓名 || 'Player';
            setGameState(prev => {
                const playerName = prev.角色?.姓名 || fallbackPlayerName;
                return applyPhoneResponseToState(prev, phoneResp, playerName);
            });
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
            const adjustedResp = adjustPhoneResponseForChat(phoneResp, {
                threadId: thread.id,
                threadTitle: thread.标题,
                threadType: thread.类型
            });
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
    const prepareForumStateForGeneration = (state: GameState): { state: GameState; cleared: boolean } => {
        const phone = state.手机;
        const posts = phone?.公共帖子?.帖子 || [];
        if (!phone || posts.length < 20) {
            return { state, cleared: false };
        }
        const nextState: GameState = {
            ...state,
            手机: {
                ...phone,
                公共帖子: {
                    ...(phone.公共帖子 || {}),
                    帖子: []
                }
            }
        };
        return { state: nextState, cleared: true };
    };
    const convertPublicMessagesToForumPosts = (messages: any[] | undefined, state: GameState): ForumPost[] => {
        if (!Array.isArray(messages) || messages.length === 0) return [];
        const now = Date.now();
        const timeLabel = state.游戏时间 || '未知';
        return messages.map((raw, index) => {
            const threadType = String(raw?.thread_type || raw?.threadType || raw?.type || '').toLowerCase();
            if (threadType !== 'public') return null;
            const content = String(raw?.content || raw?.内容 || '').trim();
            if (!content) return null;
            const sender = String(raw?.sender || raw?.发送者 || '匿名冒险者').trim() || '匿名冒险者';
            const title = String(raw?.title || raw?.标题 || raw?.thread_title || raw?.threadTitle || '')
                .trim() || content.slice(0, 20) || `论坛讨论${index + 1}`;
            const board = String(raw?.board_name || raw?.boardName || raw?.板块 || '热门').trim() || '热门';
            const tags = Array.isArray(raw?.tags)
                ? raw.tags
                : Array.isArray(raw?.话题标签)
                    ? raw.话题标签
                    : undefined;
            return {
                id: String(raw?.post_id || raw?.postId || `Forum_Auto_${now}_${index + 1}`),
                标题: title,
                内容: content,
                发布者: sender,
                头像: String(raw?.avatar || raw?.头像 || ''),
                时间戳: timeLabel,
                timestampValue: now + index,
                板块: board,
                点赞数: Number.isFinite(raw?.likes) ? Number(raw.likes) : (Number.isFinite(raw?.点赞数) ? Number(raw.点赞数) : 0),
                回复: [],
                话题标签: tags,
                图片描述: String(raw?.image_desc || raw?.图片描述 || '') || undefined
            } as ForumPost;
        }).filter((post): post is ForumPost => !!post);
    };
    const buildForumPendingReplyBlock = () => {
        const pending = forumPendingUserReplyQueueRef.current;
        if (!pending || pending.length === 0) return '';
        const lines = pending.slice(0, 8).map((item, idx) => (
            `${idx + 1}. 帖子《${item.postTitle}》[${item.boardName}] 用户回复：${item.replyContent}（时间：${item.replyTime}）`
        ));
        return ['[FORUM_PENDING_REPLIES]', ...lines].join('\n');
    };

    const handleReplyForumPost = async (payload: { postId: string; content: string }) => {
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
        let repliedState: GameState | null = null;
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
            repliedState = nextState;
            return nextState;
        });
        if (!repliedState) return;
        const targetPost = repliedState.手机?.公共帖子?.帖子?.find(post => post.id === postId);
        const targetTitle = targetPost?.标题 || '未知帖子';
        const targetBoard = targetPost?.板块 || '热门';
        forumPendingUserReplyQueueRef.current = [
            ...forumPendingUserReplyQueueRef.current.filter(item => item.replyId !== replyId),
            {
                replyId,
                postId,
                postTitle: targetTitle,
                boardName: targetBoard,
                replyContent: content,
                replyTime: repliedState.游戏时间 || '未知'
            }
        ].slice(-20);
        if (!isPhoneApiConfigured(settings)) return;
        try {
            setIsPhoneProcessing(true);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope('forum');
            const prompt = `[PHONE_POST] 我在公共论坛回复帖子：【${targetTitle}】（板块：${targetBoard}）回复内容：${content}`;
            const phoneResp = await generatePhoneResponse(prompt, repliedState, settings);
            if (!phoneResp.allowed) {
                return;
            }
            setGameState(prev => applyPhoneResponseToState(prev, phoneResp, prev.角色?.姓名 || 'Player'));
        } catch (error) {
            console.error('Forum reply follow-up generation failed', error);
        } finally {
            setIsPhoneProcessing(false);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope(null);
        }
    };
    const handleAutoForumGeneration = async (stateOverride?: GameState) => {
        const baseState = stateOverride || gameState;
        if (forumAutoInFlightRef.current || isProcessing || isPhoneProcessing) return;
        if (!isPhoneApiConfigured(settings) || !baseState.手机) return;
        forumAutoInFlightRef.current = true;
        try {
            setIsPhoneProcessing(true);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope('forum');
            const prepared = prepareForumStateForGeneration(baseState);
            const seedState = prepared.state;
            if (prepared.cleared) {
                setGameState(seedState);
            }
            const pendingReplyBlock = buildForumPendingReplyBlock();
            const prompt = [
                '[PHONE_POST]',
                '[FORUM_AUTO]',
                `当前回合：${seedState.回合数 || 0}`,
                prepared.cleared ? '论坛帖子达到20条，已清空旧帖，请生成新的公共论坛内容。' : '请生成新的公共论坛内容。',
                '论坛分组固定为：热门、冒险者、交易、求助、闲聊、吐槽。',
                '每次更新时：只更新任意3个分组；每个分组生成2-3个帖子；每个帖子必须包含3-4条模拟回复。',
                pendingReplyBlock
                    ? '若存在 [FORUM_PENDING_REPLIES]，必须在本轮输出中优先对这些用户回帖生成2-3条跟帖回应，再生成其他新帖。'
                    : '若不存在待优先回帖，则按分组规则正常生成。',
                pendingReplyBlock || '',
                '输出优先使用 phone_updates.公共帖子.帖子 或 tavern_commands 写入 gameState.手机.公共帖子.帖子；不要把论坛内容写到公共频道消息。'
            ].join('\n');
            const phoneResp = await generatePhoneResponse(prompt, seedState, settings);
            if (!phoneResp.allowed) {
                return;
            }
            const fallbackForumPosts = convertPublicMessagesToForumPosts(phoneResp.messages, seedState);
            const forumScopedResponse: PhoneAIResponse = {
                ...phoneResp,
                messages: Array.isArray(phoneResp.messages)
                    ? phoneResp.messages.filter(raw => String(raw?.thread_type || raw?.threadType || raw?.type || '').toLowerCase() !== 'public')
                    : phoneResp.messages
            };
            let fallbackApplied = false;
            let noForumOutput = false;
            setGameState(prev => {
                const normalizedBase = prepareForumStateForGeneration(prev).state;
                const beforeCount = normalizedBase.手机?.公共帖子?.帖子?.length || 0;
                let nextState = applyPhoneResponseToState(normalizedBase, forumScopedResponse, normalizedBase.角色?.姓名 || 'Player');
                const afterCount = nextState.手机?.公共帖子?.帖子?.length || 0;
                if (afterCount <= beforeCount) {
                    if (fallbackForumPosts.length > 0 && nextState.手机) {
                        const phone = nextState.手机;
                        const mergedPosts = [...(phone.公共帖子?.帖子 || []), ...fallbackForumPosts];
                        const dedupedPosts = mergedPosts.filter((post, idx, arr) => post?.id ? arr.findIndex(p => p?.id === post.id) === idx : true);
                        nextState = {
                            ...nextState,
                            手机: {
                                ...phone,
                                公共帖子: {
                                    ...(phone.公共帖子 || {}),
                                    帖子: dedupedPosts
                                }
                            }
                        };
                        fallbackApplied = true;
                    } else {
                        noForumOutput = true;
                    }
                }
                return nextState;
            });
            if (fallbackApplied) {
                pushPhoneNotification('论坛刷新兼容转换', 'AI返回公共频道消息，已转为论坛帖子。');
            }
            if (noForumOutput) {
                console.warn('Auto forum generation produced no forum posts', {
                    rawResponse: phoneResp.rawResponse,
                    repairNote: phoneResp.repairNote
                });
                pushPhoneNotification('论坛刷新未生成新帖', 'AI返回内容未包含论坛帖子，请检查 phone 服务输出格式。');
            } else if (forumPendingUserReplyQueueRef.current.length > 0) {
                forumPendingUserReplyQueueRef.current = [];
            }
        } catch (error) {
            console.error('Auto forum generation failed', error);
        } finally {
            setIsPhoneProcessing(false);
            setPhoneProcessingThreadId(null);
            setPhoneProcessingScope(null);
            forumAutoInFlightRef.current = false;
        }
    };
    const handleManualForumRefresh = () => {
        void handleAutoForumGeneration(gameState);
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
        const title = normalizePhoneThreadTitle(payload.title);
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
            const exists = bucket.some((t: PhoneThread) => {
                return normalizePhoneThreadType(t.类型) === normalizePhoneThreadType(payload.type)
                    && normalizePhoneThreadTitle(t.标题).toLowerCase() === title.toLowerCase();
            });
            if (exists) return prev;
            const newThread: PhoneThread = {
                id: generatePhoneThreadId(dialog),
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
    const handleWorldInfoUpdate = async (
        reason: string,
        stateOverride?: GameState,
        options?: { mapTargetLocationName?: string }
    ) => {
        // NOTE: World/Map updates run independently of main narrative (isProcessing).
        // Only skip if another world update is already in-flight.
        if (silentUpdateInFlight.current) {
            pushDebugToast('WORLD', 'skip: in-flight');
            return;
        }
        silentUpdateInFlight.current = true;
        setIsMapUpdating(true);
        const baseState = stateOverride || gameState;
        const input = reason ? `【系统】世界情报更新：${reason}` : '【系统】世界情报静默更新';
        const isMapRequest = /Tactical Map|Visual Layout|地图数据|战术地图/i.test(input);
        const requestedMapLocationName = options?.mapTargetLocationName || resolvePreferredMapLocationName(baseState);
        const runUpdate = async () => {
            pushDebugToast('WORLD', `update start: ${reason || 'silent'}`);
            try {
                const useWorldService = isMicroserviceMode()
                    && (settings.aiConfig?.mode === 'separate' || settings.aiConfig?.serviceOverridesEnabled?.world)
                    && !isMapRequest;
                appendDebugLog({
                    hid: 'H1',
                    loc: 'hooks/useGameLogic.ts:handleWorldInfoUpdate',
                    msg: 'world info update start',
                    data: {
                        reason,
                        input,
                        isMapRequest,
                        requestedMapLocationName,
                        useWorldService,
                        mode: settings.aiConfig?.mode,
                        isMicroservice: isMicroserviceMode()
                    }
                });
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
                const debugCommands = Array.isArray(aiResponse.tavern_commands) ? aiResponse.tavern_commands : [];
                const commandSummary = debugCommands.map(cmd => ({
                    action: (cmd as any)?.action ?? (cmd as any)?.type ?? (cmd as any)?.command,
                    key: (cmd as any)?.key ?? (cmd as any)?.path
                }));
                const hasMapCommand = debugCommands.some(cmd => {
                    const action = (cmd as any)?.action ?? (cmd as any)?.type ?? (cmd as any)?.command;
                    return action === 'upsert_exploration_map' || action === 'set_map_visuals';
                });
                appendDebugLog({
                    hid: 'H2',
                    loc: 'hooks/useGameLogic.ts:handleWorldInfoUpdate',
                    msg: 'world info update command summary',
                    data: {
                        count: debugCommands.length,
                        hasMapCommand,
                        rawResponseChars: typeof aiResponse.rawResponse === 'string' ? aiResponse.rawResponse.length : 0,
                        actions: commandSummary.slice(0, 12)
                    }
                });
                let nextStateForPhoneSync: GameState | null = null;
                setGameState(prev => {
                    const rawCommands = Array.isArray(aiResponse.tavern_commands) ? aiResponse.tavern_commands : [];
                    const phoneSyncEnabled = !!aiResponse.phone_sync_plan && isPhoneApiConfigured(settings);
                    const shouldStripPhoneWrites = phoneSyncEnabled || shouldStripStoryPhoneWrites();
                    let commands = shouldStripPhoneWrites
                        ? stripPhoneCommands(rawCommands)
                        : rawCommands;

                    if (isMapRequest) {
                        const locationHint = requestedMapLocationName || resolvePreferredMapLocationName(prev);
                        commands = commands.map((cmd) => normalizeExplorationMapCommand(cmd as TavernCommand, locationHint));
                        const hasUpsertMap = commands.some((cmd: any) => {
                            const action = cmd?.action ?? cmd?.type ?? cmd?.command ?? cmd?.mode;
                            return action === 'upsert_exploration_map';
                        });
                        if (!hasUpsertMap) {
                            const fallbackMapCmd = buildFallbackExplorationMapCommand(prev, locationHint);
                            commands = [...commands, fallbackMapCmd];
                            appendDebugLog({
                                hid: 'H2',
                                loc: 'hooks/useGameLogic.ts:handleWorldInfoUpdate',
                                msg: 'map request auto-injected fallback upsert_exploration_map',
                                data: {
                                    reason,
                                    locationHint
                                }
                            });
                        }
                    }

                    const { newState } = applyCommandsWithTurnTransaction(prev, commands);
                    let finalState = newState;

                    if (isMapRequest) {
                        const locationHint = requestedMapLocationName || resolvePreferredMapLocationName(finalState);
                        if (!hasRenderableStructureForLocation(finalState, locationHint)) {
                            const fallbackMapCmd = buildFallbackExplorationMapCommand(finalState, locationHint);
                            const fallbackResult = applyCommandsWithTurnTransaction(finalState, [fallbackMapCmd]);
                            finalState = fallbackResult.newState;
                            appendDebugLog({
                                hid: 'H2',
                                loc: 'hooks/useGameLogic.ts:handleWorldInfoUpdate',
                                msg: 'map structure missing after AI commands, fallback applied',
                                data: {
                                    reason,
                                    locationHint
                                }
                            });
                        }
                    }

                    finalState.处理中 = false;
                    nextStateForPhoneSync = finalState;
                    return finalState;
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
                setIsMapUpdating(false);
            }
        };
        if (isMicroserviceMode()) {
            microserviceQueueRef.current.enqueue(runUpdate, { priority: MICROSERVICE_PRIORITIES.world });
        } else {
            await runUpdate();
        }
    };
    const handleMarkThreadRead = useCallback((threadId: string) => {
        if (!threadId) return;
        setGameState(prev => {
            const phone = prev.手机;
            if (!phone) return prev;

            let hasChange = false;
            const updateThread = (thread: PhoneThread) => {
                if (thread.id !== threadId) return thread;

                const messages = Array.isArray(thread.消息) ? thread.消息 : [];
                const hasUnread = (thread.未读 || 0) > 0;
                const hasReceived = messages.some(message => message.状态 === 'received');
                if (!hasUnread && !hasReceived) return thread;

                hasChange = true;
                const nextMessages = messages.map(message => (
                    message.状态 === 'received' ? { ...message, 状态: 'read' } : message
                ));
                return { ...thread, 未读: 0, 消息: nextMessages };
            };

            const nextPrivate = (phone.对话?.私聊 || []).map(updateThread);
            const nextGroup = (phone.对话?.群聊 || []).map(updateThread);
            const nextPublic = (phone.对话?.公共频道 || []).map(updateThread);

            if (!hasChange) return prev;

            return {
                ...prev,
                手机: {
                    ...phone,
                    对话: {
                        私聊: nextPrivate,
                        群聊: nextGroup,
                        公共频道: nextPublic,
                    }
                }
            };
        });
    }, [setGameState]);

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

    const resolveForumAutoInterval = (systemSettings?: SystemSettings) => {
        const worldInterval = resolveWorldUpdateInterval(systemSettings);
        if (!worldInterval || worldInterval <= 0) return 0;
        return Math.max(1, worldInterval);
    };

    const handleSilentWorldUpdate = async (targetLocationName?: unknown) => {
        const explicitLocationName = typeof targetLocationName === 'string' ? targetLocationName : '';
        const locationName = explicitLocationName || resolvePreferredMapLocationName(gameState);
        const updateReason = `请求生成详细的战术地图数据(Tactical Map SVG Layout)，并返回 upsert_exploration_map 写入 ${locationName} 的 MapStructureJSON`;
        appendDebugLog({
            hid: 'H1',
            loc: 'hooks/useGameLogic.ts:handleSilentWorldUpdate',
            msg: 'silent world update trigger',
            data: {
                reason: updateReason,
                currentTurn: gameState.回合数,
                nextTurn: gameState.世界?.下次更新回合
            }
        });
        await handleWorldInfoUpdate(updateReason, gameState, { mapTargetLocationName: locationName });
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
        const systemSettings = gameState.系统设置 || settings.系统设置;
        const interval = resolveForumAutoInterval(systemSettings);
        const currentTurn = typeof gameState.回合数 === 'number' ? gameState.回合数 : 0;
        if (!interval || interval <= 0 || currentTurn <= 0) return;
        if (currentTurn % interval !== 0) return;
        if (lastForumAutoTurnRef.current === currentTurn) return;
        lastForumAutoTurnRef.current = currentTurn;
        void handleAutoForumGeneration(gameState);
    }, [
        gameState.回合数,
        gameState.系统设置?.世界更新间隔回合,
        gameState.系统设置?.更新频率,
        settings.系统设置?.世界更新间隔回合,
        settings.系统设置?.更新频率,
        settings.aiConfig?.mode,
        settings.aiConfig?.services?.phone?.apiKey,
        settings.aiConfig?.unified?.apiKey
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
                const dnd = payload?.__dnd;
                const dndHints: string[] = [];
                const formatSigned = (value: number) => (value >= 0 ? `+${value}` : `${value}`);
                if (dnd?.判定类型) dndHints.push(`检定:${dnd.判定类型}`);
                if (dnd?.主属性) {
                    const mod = Number(dnd.命中加值 ?? dnd.属性修正 ?? 0);
                    dndHints.push(`主属性:${dnd.主属性}${formatSigned(mod)}`);
                }
                if (Number.isFinite(dnd?.固定DC)) dndHints.push(`DC:${dnd.固定DC}`);
                if (dnd?.伤害骰) {
                    const bonus = Number(dnd.附加伤害 || 0);
                    dndHints.push(`伤害:${dnd.伤害骰}${bonus !== 0 ? formatSigned(bonus) : ''}`);
                }
                if (dnd?.推荐命令) dndHints.push(`推荐命令:${dnd.推荐命令}`);
                const hintText = dndHints.length > 0 ? `【DND参数 ${dndHints.join(' | ')}】` : '';
                const commandHint = dnd?.推荐命令
                    ? `请优先返回结构化命令 ${dnd.推荐命令} 并写入 gameState.战斗.判定事件。`
                    : '';
                input = `我发动${actionLabel}【${payload?.名称 || 'Unknown'}】${targetName ? `，目标${targetName}` : ""}。${hintText}${commandHint}`;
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
        const rawCommands = augmentCommandsWithStructuredCombatPayload(
            response,
            Array.isArray(response?.tavern_commands) ? response.tavern_commands : []
        );
        const phoneSyncEnabled = !!(response as any)?.phone_sync_plan && isPhoneApiConfigured(settings);
        const shouldStripPhoneWrites = phoneSyncEnabled || shouldStripStoryPhoneWrites();
        const commands = shouldStripPhoneWrites
            ? stripPhoneCommands(rawCommands)
            : rawCommands;
        let { newState } = applyCommandsWithTurnTransaction(state, commands);
        if ((state.回合数 || 1) <= 1) {
            newState = applyFamousIpFirstTurnEnrichment(newState).state;
        }
        newState = reconcileEquipmentWithInventory(newState);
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
        handleAIInteraction, stopInteraction, handlePlayerAction, handlePlayerInput, handleSendMessage, handleCreateMoment, handleCreatePublicPost, handleReplyForumPost, handleLikeForumPost, handleCreateThread, handleMarkThreadRead, handleSilentWorldUpdate, handleManualForumRefresh, handleWaitForPhoneReply, saveSettings, manualSave, loadGame, updateConfidant, updateMemory,
        handleReroll, handleEditLog, handleDeleteLog, handleEditUserLog, handleUpdateLogText, handleUserRewrite, handleDeleteTask,
        handleEditPhoneMessage, handleDeletePhoneMessage,
        phoneNotifications,
        isMapUpdating,
        error, setError
    };
};
