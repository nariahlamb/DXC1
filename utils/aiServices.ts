import { AppSettings, GameState } from "../types";
import type { AppSettings, GameState } from "../types";
import { P_NPC_BACKLINE, P_WORLD_SERVICE } from "../prompts";
import { extractServiceCommands } from "./aiJson";
import { dispatchAIRequest, resolveServiceConfig } from "./aiDispatch";

export const SERVICE_BASE_PROMPT = [
    '你是后台微服务AI，只负责结构化状态更新。',
    '输出要求：只允许输出单一JSON对象，且仅包含 tavern_commands 数组。',
    '禁止输出 logs、shortTerm、thinking、narrative、phone_sync_plan 或任何叙事文本。',
    '若无更新，返回 {"tavern_commands": []}。',
    '命令仅允许 set/add/push/delete，路径必须以 gameState. 开头。'
].join('\n');

export const SERVICE_ROLE_RULES: Record<string, string> = {
    social: '职责：社交互动补全（好感度、关系状态、NPC记忆补漏）。禁止修改世界事件与战斗数值。',
    npcSync: '职责：NPC在场与坐标同步（是否在场、坐标、位置详情）。禁止修改好感度与记忆。',
    npcBrain: '职责：NPC行动决策与后台跟踪（gameState.世界.NPC后台跟踪）。禁止直接推动主剧情。',
    world: '职责：世界动态更新（头条新闻、传闻、神会、世界事件、下次更新回合）。',
    memory: '职责：记忆总结与归档（短转中/中转长）。',
    phone: '职责：智能终端消息与通知生成。',
    state: '职责：通用状态更新（当前地点/游戏时间/任务/背包/战斗/剧情等）。禁止输出叙事文本。',
    story: '职责：主叙事（仅供参考，微服务不应调用）。'
};

const resolveServicePrompt = (serviceKey: string, settings: AppSettings): string => {
    const modules = settings.promptModules || [];
    if (serviceKey === 'npcBrain') {
        const mod = modules.find(m => m.id === 'svc_npc_backline');
        if (mod) return mod.isActive === false ? '' : (mod.content || P_NPC_BACKLINE);
        return P_NPC_BACKLINE;
    }
    if (serviceKey === 'world') {
        const mod = modules.find(m => m.id === 'svc_world_service');
        if (mod) return mod.isActive === false ? '' : (mod.content || P_WORLD_SERVICE);
        return P_WORLD_SERVICE;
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
    const socialBrief = (gameState.社交 || []).map(c => ({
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
    if (serviceKey === 'npcSync') {
        return {
            ...base,
            社交: socialBrief.map(c => ({
                姓名: c.姓名,
                是否在场: c.是否在场,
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
        return {
            ...base,
            世界: gameState.世界 || {}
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
    const servicePrompt = resolveServicePrompt(serviceKey, settings);
    // Only include essential world modules for services, or even better, NONE if they don't need it.
    // Services mostly need context (where am I, who is here) rather than lore (history of Orario).
    // Let's include only 'System' (Data Struct) and maybe 'World Foundation' if strictly needed.
    // Actually, simply removing the massive join is safer.
    // If specific services need specific lore, we should inject only that.

    // For now, let's limit to just the system/data structure if available, or empty.
    // The SERVICE_BASE_PROMPT already defines the output format.
    // We'll keep it empty to save context, relying on 'context' object.
    const worldview = '';

    return [
        SERVICE_BASE_PROMPT,
        `服务标识: ${serviceKey}`,
        roleRule,
        servicePrompt,
        worldview,
        `[上下文]\n${JSON.stringify(context, null, 2)}`,
        `[服务输入]\n${input}`
    ].filter(Boolean).join('\n\n');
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
    const config = resolveServiceConfig(settings, serviceKey);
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
