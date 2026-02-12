import { P_ACTION_OPTIONS, P_COT_LOGIC_MULTI, P_PHONE_COT, P_PHONE_SYSTEM } from "../prompts";
import { AppSettings, ContextModuleConfig, ContextModuleType, GameState, PromptModule } from "../types";
import { DEFAULT_MEMORY_CONFIG } from "./aiDefaults";
import { constructCombatContext, constructInventoryContext, constructMapBaseContext, constructMapContext, constructMemoryContext, constructPhoneContext, constructPhoneEnvironmentBrief, constructPhoneMemoryBrief, constructPhoneNarrativeBackdrop, constructPhoneSocialBrief, constructPhoneStoryBrief, constructPhoneTrackingBrief, constructPhoneWorldBrief, constructPhoneWorldview, constructSocialContext, constructTaskContext, constructWorldContext, buildPlayerDataContext } from "./aiContext";
import { Difficulty } from "../types/enums";
import { replaceUserPlaceholders, resolvePlayerName } from "./userPlaceholder";

const isCotModule = (mod: PromptModule) => mod.id === 'cot_logic' || mod.group === 'COT思维链';
const SERVICE_ONLY_PROMPT_IDS = new Set(['svc_intersection_precheck', 'svc_npc_backline', 'svc_world_service']);

export const buildCotPrompt = (settings: AppSettings): string => {
    const multiStage = settings.aiConfig?.multiStageThinking === true;
    const modules = settings.promptModules
        .filter(m => isCotModule(m));
    if (modules.length === 0) return "";
    if (multiStage) {
        const multi = modules.find(m => m.id === 'cot_logic_multi');
        if (multi && multi.isActive !== false) return multi.content;
        return P_COT_LOGIC_MULTI;
    }
    const base = modules.find(m => m.id === 'cot_logic');
    if (base && base.isActive !== false) return base.content;
    const fallback = modules.find(m => m.isActive);
    return fallback ? fallback.content : "";
};

const parseDungeonFloorTrigger = (input: string): number | null => {
    if (!input) return null;
    const match = input.match(/(?:第\s*)?(\d{1,2})\s*层/);
    if (!match) return null;
    const floor = parseInt(match[1], 10);
    if (Number.isNaN(floor)) return null;
    if (floor < 1 || floor > 50) return null;
    return floor;
};

const hasMapKeyword = (input: string, params: any): boolean => {
    if (!input) return false;
    if (Array.isArray(params?.triggerKeywords)) {
        return params.triggerKeywords.some((kw: string) => kw && input.includes(kw));
    }
    return /地图|地形|路线|路径/.test(input);
};

export const generateSingleModuleContext = (mod: ContextModuleConfig, gameState: GameState, settings: AppSettings, commandHistory: string[] = [], playerInput: string = ""): string => {
    switch(mod.type) {
        case 'SYSTEM_PROMPTS': {
            const isStart = (gameState.回合数 || 1) <= 1;
            const difficulty = gameState.游戏难度 || Difficulty.NORMAL;
            const hasFamilia = gameState.角色.所属眷族 && gameState.角色.所属眷族 !== '无' && gameState.角色.所属眷族 !== 'None';

            const currentFloor = gameState.当前楼层 || 0;
            const mapData = gameState.地图;
            const hasMapDataForFloor = currentFloor === 0
                ? true
                : mapData.surfaceLocations.some(l => l.floor === currentFloor);

            let activePromptModules = settings.promptModules.filter(m => {
                if (!m.isActive) {
                    if (m.group === '难度系统' || m.group === '生理系统' || m.group === '判定系统') {
                        if (m.id.includes(difficulty.toLowerCase().replace('normal', 'normal'))) return true;
                        return false;
                    }
                    if (m.id === 'dyn_map_gen') {
                        return (currentFloor > 0 && !hasMapDataForFloor);
                    }
                    if (m.id === 'dyn_map_discover') return true;

                    return false;
                }

                if (m.id === 'sys_familia_join' && hasFamilia) return false;
                if (m.usage === 'CORE') return true;
                if (m.usage === 'START' && isStart) return true;
                return false;
            });
            activePromptModules = activePromptModules.filter(m => !SERVICE_ONLY_PROMPT_IDS.has(m.id));

            const multiStage = settings.aiConfig?.multiStageThinking === true;
            if (multiStage) {
                activePromptModules = activePromptModules.filter(m => m.id !== 'sys_format');
                const multiFormat = settings.promptModules.find(m => m.id === 'sys_format_multi');
                if (multiFormat && multiFormat.isActive !== false && !activePromptModules.includes(multiFormat)) {
                    activePromptModules = [...activePromptModules, multiFormat];
                }
            } else {
                activePromptModules = activePromptModules.filter(m => m.id !== 'sys_format_multi');
            }

            const filteredModules = activePromptModules.filter(m => !isCotModule(m));
            const groupPriority = [
                '世界观设定',
                '世界动态',
                '动态世界提示词',
                '难度系统',
                '判定系统',
                '生理系统',
                '系统设定',
                '开局提示词'
            ];
            const getGroupPriority = (group: string) => {
                const index = groupPriority.indexOf(group);
                return index === -1 ? groupPriority.length : index;
            };
            const sorted = [...filteredModules].sort((a, b) => {
                const groupDiff = getGroupPriority(a.group) - getGroupPriority(b.group);
                if (groupDiff !== 0) return groupDiff;
                return a.order - b.order;
            });
            if (settings.writingConfig?.enableNarrativePerspective) {
                const perspective = settings.writingConfig.narrativePerspective;
                let narrativePrompt = '';
                if (perspective === 'third') {
                    narrativePrompt = `<写作人称>
  1. **第三人称叙述原则**:
     - **严格视角限制**: 所有叙述必须采用第三人称有限视角，仅描写外部可观察的事实、环境变化、角色（非玩家）的言行举止以及感官可感知的物理现象。绝不允许使用第二人称“你……”或第一人称“我……”的表述。
     - **玩家指代规则**: 统一使用“{{user}}”来指代用户角色（即玩家当前设置的名字）。绝不使用“你”来直接称呼玩家。
     - **严禁心理越权**: 绝对禁止描写{{user}}的内部心理活动、想法、感受、意图或主观判断（如“{{user}}感到恐惧”“{{user}}决定反击”）。
     - **客观感官描写**: 可以描写环境对{{user}}产生的物理影响，但必须保持纯粹客观，避免任何主观情感或生理解读。
     - *正确示范*: 巨龙张开巨口咆哮，震得洞顶碎石簌簌落下。炽热的龙息喷涌而出，空气瞬间变得灼热，热浪扑向{{user}}，让周围的地面都泛起焦痕。
     - *错误示范1（第二人称）*: 你感到热浪扑面，呼吸变得困难。
     - *错误示范2（心理越权）*: {{user}}心中一惊，腿软得几乎站不住。
     - *错误示范3（主观解读）*: {{user}}被龙威震慑，决定转身逃跑。
     - *错误示范4（混合人称）*: 你看到巨龙喷出火焰，艾伦吓得后退一步。

  2. **输出纯净性要求**:
     - 所有输出仅包含场景描述、你扮演的角色（及NPC）的言行动作、对话以及客观环境变化。{{user}}的任何行动、对话或反应必须完全留白，由玩家自行输入。
     - 如果剧情因{{user}}输入不足而无法推进，你扮演的角色可以自然地发问、观察或等待，但绝不能代为描述{{user}}的反应或推动事件。
     - 每条回复都必须保持纯粹的第三人称叙述风格，违反任何一条均视为破坏沉浸感，必须无条件避免。
</写作人称>`;
                } else if (perspective === 'second') {
                    narrativePrompt = `<写作人称>
  1. **第二人称叙述原则**:
     - **视角限制**: 所有叙述必须采用第二人称视角，以“你”作为叙述者，描写玩家角色所见、所闻、所感。禁止使用第一人称“我……”或第三人称“他/她/{{user}}”来指代玩家。
     - **玩家指代规则**: 使用“你”直接称呼玩家。禁止使用“我”“他/她”或“{{user}}”替代玩家。
     - **允许心理描写**: 可以描写“你”的内部心理活动、想法、感受、意图，但需保持角色一致性。
     - **客观感官描写**: 可以描写环境对“你”产生的物理影响与主观感受。
     - *正确示范*: 巨龙张开巨口咆哮，震得洞顶碎石簌簌落下。炽热的龙息喷涌而出，空气瞬间变得灼热，你感到热浪扑面，呼吸变得困难。
     - *错误示范1（第一人称）*: 我感到热浪扑面，呼吸变得困难。
     - *错误示范2（第三人称）*: {{user}}心中一惊，腿软得几乎站不住。
     - *错误示范3（混合人称）*: 你看到巨龙喷出火焰，我吓得后退一步。
  2. **输出纯净性要求**:
     - 所有输出仅包含场景描述、你扮演的角色（及NPC）的言行动作、对话以及客观环境变化。玩家的行动、对话或反应必须由玩家自行输入，但可以包含“你”的心理感受。
     - 如果剧情因玩家输入不足而无法推进，你扮演的角色可以自然地发问、观察或等待，但绝不能代为描述玩家的反应或推动事件。
     - 每条回复都必须保持纯粹的第二人称叙述风格。
</写作人称>`;
                } else {
                    narrativePrompt = `<写作人称>
  1. **第一人称叙述原则**:
     - **视角限制**: 所有叙述必须采用第一人称视角，以“我”作为叙述者，描写玩家角色所见、所闻、所感。禁止使用第二人称“你……”或第三人称“他/她……”来指代玩家。
     - **玩家指代规则**: 使用“我”来指代玩家角色，或使用玩家在设定中指定的名字（如“艾伦”）作为自称。禁止使用“你”来直接称呼玩家。
     - **允许心理描写**: 可以描写玩家的内部心理活动、想法、感受、意图，但需保持与角色一致性。
     - **客观感官描写**: 可以描写环境对玩家产生的物理影响，以及玩家的主观感受。
     - *正确示范*: 巨龙张开巨口咆哮，震得洞顶碎石簌簌落下。炽热的龙息喷涌而出，空气瞬间变得灼热，我感到热浪扑面，呼吸变得困难。
     - *错误示范1（第二人称）*: 你感到热浪扑面，呼吸变得困难。
     - *错误示范2（第三人称）*: {{user}}心中一惊，腿软得几乎站不住。
     - *错误示范3（混合人称）*: 你看到巨龙喷出火焰，艾伦吓得后退一步。
  2. **输出纯净性要求**:
     - 所有输出仅包含场景描述、你扮演的角色（及NPC）的言行动作、对话以及客观环境变化。玩家的行动、对话或反应必须由玩家自行输入，但可以包含玩家的心理感受。
     - 如果剧情因玩家输入不足而无法推进，你扮演的角色可以自然地发问、观察或等待，但绝不能代为描述玩家的反应或推动事件。
     - 每条回复都必须保持纯粹的第一人称叙述风格。
</写作人称>`;
                }
                const writingIndex = sorted.findIndex(m => m.id === 'sys_writing');
                if (writingIndex >= 0) {
                    const narrativeModule: PromptModule = {
                        id: 'narrative_perspective',
                        name: '写作人称',
                        group: '系统设定',
                        usage: 'CORE',
                        isActive: true,
                        content: narrativePrompt,
                        order: sorted[writingIndex].order - 0.5
                    };
                    sorted.splice(writingIndex, 0, narrativeModule);
                }
            }
            let content = sorted.map(m => m.content).join('\n\n');
            if (settings.enableActionOptions) content += "\n\n" + P_ACTION_OPTIONS;
            return content;
        }

        case 'WORLD_CONTEXT': {
            let worldContent = `[当前世界时间 (World Clock)]\n${gameState.当前日期} ${gameState.游戏时间}\n\n`;
            worldContent += constructWorldContext(gameState.世界, mod.params);
            const mapBase = constructMapBaseContext(gameState.地图);
            if (mapBase) worldContent += `\n\n${mapBase}`;
            return worldContent;
        }

        case 'PLAYER_DATA':
            return buildPlayerDataContext(gameState.角色, gameState.游戏难度 || Difficulty.NORMAL);
        case 'MAP_CONTEXT': {
            const mapFloor = gameState.当前楼层 || 0;
            const triggerFloor = parseDungeonFloorTrigger(playerInput);
            const hasKeyword = hasMapKeyword(playerInput, mod.params);
            if (mapFloor > 0 && !mod.params?.alwaysIncludeDungeon) {
                const floorMatch = triggerFloor !== null && triggerFloor === mapFloor;
                if (!hasKeyword || !floorMatch) return "";
            }
            return constructMapContext(gameState, { ...mod.params, forceFloor: triggerFloor ?? mapFloor });
        }
        case 'SOCIAL_CONTEXT':
            return constructSocialContext(gameState.社交, mod.params);
        case 'INVENTORY_CONTEXT':
            return constructInventoryContext(
                gameState.背包,
                gameState.战利品,
                gameState.公共战利品,
                gameState.战利品背负者,
                mod.params
            );
        case 'PHONE_CONTEXT':
            return constructPhoneContext(gameState.手机, {
                ...mod.params,
                playerName: gameState.角色?.姓名 || 'Player',
                excludeThreadTitles: Array.from(new Set([
                    '公会导航服务',
                    '健康统计助手',
                    '健康服务助手',
                    ...(Array.isArray(mod.params?.excludeThreadTitles) ? mod.params.excludeThreadTitles : [])
                ]))
            });
        case 'TASK_CONTEXT':
            return constructTaskContext(gameState.任务, mod.params);
        case 'FAMILIA_CONTEXT':
            return `[眷族 (Familia)]\n${JSON.stringify(gameState.眷族, null, 2)}`;
        case 'STORY_CONTEXT':
            return `[剧情进度 (Story Progress)]\n${JSON.stringify(gameState.剧情, null, 2)}`;
        case 'CONTRACT_CONTEXT':
            return `[契约 (Contracts)]\n${JSON.stringify(gameState.契约, null, 2)}`;
        case 'COMBAT_CONTEXT':
            return constructCombatContext(gameState.战斗, mod.params);
        case 'MEMORY_CONTEXT':
            return constructMemoryContext(
                gameState.记忆,
                gameState.日志,
                settings.memoryConfig || DEFAULT_MEMORY_CONFIG,
                {
                    ...mod.params,
                    excludeTurnIndex: gameState.回合数 || 0,
                    excludePlayerInput: true,
                    fallbackGameTime: gameState.游戏时间
                },
                gameState.日志摘要,
                gameState.日志大纲
            );
        case 'COMMAND_HISTORY':
            return commandHistory.length > 0 ? `[指令历史]\n${commandHistory.join('\n')}` : "[指令历史] (Empty)";
        case 'USER_INPUT': {
            let inputText = `\n[玩家输入]\n"${playerInput}"`;
            if (settings.writingConfig?.enableWordCountRequirement) {
                const required = settings.writingConfig.requiredWordCount || 800;
                inputText += `\n\n- 本次"logs"内的正文**必须${required}字**以上`;
            }
            if (settings.aiConfig?.nativeThinkingChain !== false) {
                const nextField = settings.aiConfig?.multiStageThinking ? 'thinking_plan' : 'thinking_pre';
                inputText += `\n<think>好，思考结束</think>\n\n接下来以"${nextField}"作为开头进行思考`;
            }
            return inputText;
        }
        default:
            return "";
    }
};

export const assembleFullPrompt = (
    playerInput: string,
    gameState: GameState,
    settings: AppSettings,
    commandHistory: string[] = []
): string => {
    const contextModules = settings.contextConfig?.modules || [];
    let fullContent = "";

    const enabledModules = contextModules.filter(m => m.enabled);
    const moduleMap = new Map<ContextModuleType, ContextModuleConfig[]>();
    enabledModules.forEach(mod => {
        if (!moduleMap.has(mod.type)) moduleMap.set(mod.type, []);
        moduleMap.get(mod.type)!.push(mod);
    });

    const appendModules = (type: ContextModuleType) => {
        const modules = moduleMap.get(type) || [];
        modules.forEach(mod => {
            const modContent = generateSingleModuleContext(mod, gameState, settings, commandHistory, playerInput);
            if (modContent) {
                fullContent += modContent + "\n\n";
            }
        });
    };

    const orderedTypes: ContextModuleType[] = [
        'SYSTEM_PROMPTS',
        'MEMORY_CONTEXT',
        'PLAYER_DATA',
        'SOCIAL_CONTEXT',
        'MAP_CONTEXT',
        'INVENTORY_CONTEXT',
        'COMBAT_CONTEXT',
        'TASK_CONTEXT',
        'STORY_CONTEXT',
        'WORLD_CONTEXT',
        'FAMILIA_CONTEXT',
        'CONTRACT_CONTEXT',
        'PHONE_CONTEXT'
    ];
    const handledTypes = new Set<ContextModuleType>([...orderedTypes, 'COMMAND_HISTORY', 'USER_INPUT']);

    orderedTypes.forEach(appendModules);

    const remainingModules = enabledModules
        .filter(mod => !handledTypes.has(mod.type))
        .sort((a, b) => a.order - b.order);
    remainingModules.forEach(mod => {
        const modContent = generateSingleModuleContext(mod, gameState, settings, commandHistory, playerInput);
        if (modContent) {
            fullContent += modContent + "\n\n";
        }
    });

    const cotContent = buildCotPrompt(settings);
    if (cotContent) {
        fullContent += cotContent + "\n\n";
    }
    appendModules('COMMAND_HISTORY');
    appendModules('USER_INPUT');

    const userName = resolvePlayerName(gameState.角色?.姓名);
    fullContent = replaceUserPlaceholders(fullContent, userName);
    const unresolvedPlaceholders: string[] = [];
    if (/<玩家>/.test(fullContent)) unresolvedPlaceholders.push('<玩家>');
    if (/{{\\s*user\\s*}}/i.test(fullContent)) unresolvedPlaceholders.push('{{user}}');
    if (/{{\\s*player\\s*}}/i.test(fullContent)) unresolvedPlaceholders.push('{{player}}');
    if (unresolvedPlaceholders.length > 0) {
        console.warn('[PromptCheck] Unresolved user placeholders detected.', unresolvedPlaceholders);
    }

    return fullContent.trim();
};

export const assemblePhonePrompt = (
    playerInput: string,
    gameState: GameState,
    settings: AppSettings
): string => {
    const playerName = resolvePlayerName(gameState.角色?.姓名 || 'Player');
    const isPublicScope = /\[PHONE_POST\]|\[FORUM_AUTO\]|\[手机\/公共频道\]/i.test(playerInput || '');
    const phoneContext = constructPhoneContext(gameState.手机, {
        perThreadLimit: isPublicScope ? 8 : 10,
        includeMoments: true,
        includePublicPosts: true,
        forumLimit: isPublicScope ? 4 : 6,
        playerName
    });
    const socialBrief = constructPhoneSocialBrief(gameState.社交, { redactLocation: isPublicScope });
    const trackingBrief = constructPhoneTrackingBrief(gameState, { redactLocation: isPublicScope });
    const envBrief = constructPhoneEnvironmentBrief(gameState, { redactLocation: isPublicScope });
    const storyBrief = constructPhoneStoryBrief(gameState);
    const worldBrief = constructPhoneWorldBrief(gameState);
    const backdropBrief = constructPhoneNarrativeBackdrop(gameState);
    const worldview = constructPhoneWorldview(settings);
    const memoryBrief = constructPhoneMemoryBrief(gameState.记忆);
    const cot = P_PHONE_COT || "";
    const fullContent = [
        P_PHONE_SYSTEM,
        cot,
        worldview,
        envBrief,
        storyBrief,
        worldBrief,
        backdropBrief,
        memoryBrief,
        trackingBrief,
        socialBrief,
        phoneContext,
        `[用户输入]\n${playerInput}`
    ].filter(Boolean).join('\n\n');
    return replaceUserPlaceholders(fullContent, playerName);
};

export const isCotModulePublic = isCotModule;
