import { AppSettings, GameState } from "../types";
import { P_NPC_BACKLINE, P_WORLD_SERVICE, P_LOOT_SYSTEM, P_NPC_MEMORY } from "../prompts";
import { extractServiceCommands } from "./aiJson";
import { dispatchAIRequest, resolveServiceConfig } from "./aiDispatch";
import { replaceUserPlaceholders, resolvePlayerName } from "./userPlaceholder";

export const SERVICE_BASE_PROMPT = [
    '你是后台微服务AI，只负责结构化状态更新。',
    '输出要求：只允许输出单一JSON对象，且仅包含 tavern_commands 数组。',
    '禁止输出 logs、shortTerm、thinking、narrative、phone_sync_plan 或任何叙事文本。',
    '若无更新，返回 {"tavern_commands": []}。',
    '常规命令允许 set/add/push/delete，路径必须以 gameState. 开头。',
    '扩展命令允许使用 command/type/action 字段；世界地图场景可使用 upsert_exploration_map。'
].join('\n');

export const SERVICE_ROLE_RULES: Record<string, string> = {
    social: '职责：社交互动补全（好感度、关系状态、NPC记忆补漏）。重要：更新NPC记忆时必须使用 push 指令追加新条目(InteractionMemory对象)，严禁使用 set 指令覆盖原有记忆列表。',
    npcSync: '职责：NPC在场与坐标同步（是否在场、坐标、位置详情）。禁止修改好感度与记忆。',
    npcBrain: '职责：NPC行动决策与后台跟踪（gameState.世界.NPC后台跟踪）。禁止直接推动主剧情。',
    world: '职责：世界动态更新（头条新闻、传闻、神会、世界事件、下次更新回合）+ 探索地图结构（upsert_exploration_map）。',
    memory: '职责：记忆总结与归档（短转中/中转长）。',
    phone: '职责：智能终端消息与通知生成。',
    state: '职责：通用状态更新（必须同步更新当前地点/游戏时间/任务/背包/战利品/战斗/剧情等）。若Thinking中地点变更，必须输出 gameState.当前地点 更新指令。若输出社交离场(是否在场=false)，必须同时 push 对应 NPC 记忆。更新社交数据时优先使用 upsert_npc（按姓名）或严格使用上下文提供的索引，不得猜测索引。若将任务置为 completed 且当前无 active 任务，必须新增至少一个 active 任务与剧情引导保持一致。禁止输出叙事文本。战利品必须优先放入 gameState.公共战利品。',
    story: '职责：主叙事（仅供参考，微服务不应调用）。'
};

const resolveServicePrompt = (serviceKey: string, settings: AppSettings): string => {
    const modules = settings.promptModules || [];
    if (serviceKey === 'npcBrain') {
        const mod = modules.find(m => m.id === 'svc_npc_backline');
        if (mod) return mod.isActive === false ? '' : (mod.content || P_NPC_BACKLINE);
        return P_NPC_BACKLINE;
    }
    if (serviceKey === 'social') {
        const mod = modules.find(m => m.id === 'dyn_npc_mem');
        if (mod) return mod.isActive === false ? '' : (mod.content || P_NPC_MEMORY);
        return P_NPC_MEMORY;
    }
    if (serviceKey === 'world') {
        const mod = modules.find(m => m.id === 'svc_world_service');
        if (mod) return mod.isActive === false ? '' : (mod.content || P_WORLD_SERVICE);
        return P_WORLD_SERVICE;
    }
    if (serviceKey === 'state') {
        const mod = modules.find(m => m.id === 'sys_loot');
        if (mod) return mod.isActive === false ? '' : (mod.content || P_LOOT_SYSTEM);
        return P_LOOT_SYSTEM;
    }
    return '';
};

export const buildServiceContext = (serviceKey: string, gameState: GameState) => {
    const base = {
        当前日期: gameState.当前日期,
        游戏时间: gameState.游戏时间,
        当前地点: gameState.当前地点,
        当前楼层: gameState.当前楼层,
        世界坐标: gameState.世界坐标
    };
    const socialBrief = (gameState.社交 || []).map((c, index) => ({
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
    if (serviceKey === 'npcSync') {
        return {
            ...base,
            社交: socialBrief.map(c => ({
                索引: c.索引,
                ID: c.ID,
                姓名: c.姓名,
                是否在场: c.是否在场,
                当前状态: (gameState.社交?.[c.索引] as any)?.当前状态,
                位置详情: c.位置详情,
                坐标: c.坐标
            }))
        };
    }
    if (serviceKey === 'npcBrain') {
        const fullTracking = gameState.世界?.NPC后台跟踪 || [];
        // Limit to last 20 entries to prevent context bloat
        const recentTracking = fullTracking.slice(-20);
        return {
            ...base,
            社交: socialBrief,
            NPC后台跟踪: recentTracking,
            任务: gameState.任务 || [],
            剧情: gameState.剧情 || {}
        };
    }
    if (serviceKey === 'state') {
        return {
            ...base,
            角色: gameState.角色 || {},
            任务: gameState.任务 || [],
            剧情: gameState.剧情 || {},
            战斗: gameState.战斗 || {},
            背包: gameState.背包 || [],
            公共战利品: gameState.公共战利品 || [],
            战利品: gameState.战利品 || [],
            战利品背负者: gameState.战利品背负者 || '',
            社交: socialBrief
        };
    }
    if (serviceKey === 'social') {
        return {
            ...base,
            社交: socialBrief,
            任务: gameState.任务 || [],
            剧情: gameState.剧情 || {}
        };
    }
    if (serviceKey === 'world') {
        const mapData = gameState.地图;
        const mapPayload = mapData ? {
            config: mapData.config,
            macroLocations: (mapData.macroLocations || []).map(loc => ({
                id: loc.id,
                name: loc.name,
                coordinates: loc.coordinates,
                area: loc.area,
                size: loc.size,
                floor: loc.floor
            })),
            midLocations: (mapData.midLocations || []).map(loc => ({
                id: loc.id,
                name: loc.name,
                parentId: loc.parentId,
                coordinates: loc.coordinates,
                area: loc.area,
                size: loc.size,
                floor: loc.floor,
                mapStructure: loc.mapStructure
            })),
            smallLocations: (mapData.smallLocations || []).map(loc => ({
                id: loc.id,
                name: loc.name,
                parentId: loc.parentId,
                coordinates: loc.coordinates,
                area: loc.area,
                floor: loc.floor,
                mapStructure: loc.mapStructure
            }))
        } : undefined;
        return {
            ...base,
            世界: gameState.世界 || {},
            地图: mapPayload
        };
    }
    if (serviceKey === 'memory') {
        return {
            ...base,
            记忆: gameState.记忆 || {}
        };
    }
    if (serviceKey === 'phone') {
        return {
            ...base,
            手机: gameState.手机 || {}
        };
    }
    return base;
};

export const buildServicePrompt = (serviceKey: string, input: string, gameState: GameState, settings: AppSettings): string => {
    const roleRule = SERVICE_ROLE_RULES[serviceKey] || '职责：通用后台任务。';
    const context = buildServiceContext(serviceKey, gameState);
    const playerName = resolvePlayerName(gameState.角色?.姓名 || 'Player');
    const servicePrompt = replaceUserPlaceholders(resolveServicePrompt(serviceKey, settings), playerName);
    // Only include essential world modules for services, or even better, NONE if they don't need it.
    // Services mostly need context (where am I, who is here) rather than lore (history of Orario).
    // Let's include only 'System' (Data Struct) and maybe 'World Foundation' if strictly needed.
    // Actually, simply removing the massive join is safer.
    // If specific services need specific lore, we should inject only that.

    // For now, let's limit to just the system/data structure if available, or empty.
    // The SERVICE_BASE_PROMPT already defines the output format.
    // We'll keep it empty to save context, relying on 'context' object.
    const worldview = '';

    const prompt = [
        SERVICE_BASE_PROMPT,
        `服务标识: ${serviceKey}`,
        roleRule,
        servicePrompt,
        worldview,
        `[上下文]\n${JSON.stringify(context, null, 2)}`,
        `[服务输入]\n${input}`
    ].filter(Boolean).join('\n\n');
    return replaceUserPlaceholders(prompt, playerName);
};

export const generateServiceCommands = async (
    serviceKey: string,
    input: string,
    gameState: GameState,
    settings: AppSettings,
    signal?: AbortSignal | null
): Promise<{ tavern_commands: any[]; rawResponse: string; repairNote?: string }> => {
    const systemPrompt = buildServicePrompt(serviceKey, input, gameState, settings);
    const userContent = `Service Input: ${input}`;
    const config = resolveServiceConfig(settings, serviceKey, { strictService: true });
    if (!config?.apiKey) {
        return { tavern_commands: [], rawResponse: '' };
    }
    const rawText = await dispatchAIRequest(
        config,
        systemPrompt,
        userContent,
        undefined,
        { responseFormat: 'json', signal }
    );
    if (!rawText || !rawText.trim()) {
        return { tavern_commands: [], rawResponse: rawText || '' };
    }
    return extractServiceCommands(rawText);
};
