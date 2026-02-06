import { AppSettings, AIResponse, GameState, LogEntry, PhoneAIResponse } from "../types";
import { P_MEM_M2L, P_MEM_S2M } from "../prompts";
import { dispatchAIRequest, resolveServiceConfig } from "./aiDispatch";
import { assembleFullPrompt, assemblePhonePrompt } from "./aiPrompt";
import { extractThinkingBlocks, mergeThinkingSegments } from "./aiThinking";
import { parseAIResponseText } from "./aiJson";

const isDoneMarkerOnlyResponse = (rawText: string) => {
    const normalized = (rawText || '').trim();
    if (!normalized) return false;
    const lines = normalized
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);
    if (lines.length === 0) return false;
    return lines.every(line => /^(data:\s*)?\[done\]$/i.test(line));
};

export const generateMemorySummary = async (
    logsToSummarize: LogEntry[],
    type: 'S2M' | 'M2L',
    settings: AppSettings
): Promise<string> => {
    const promptTemplate = type === 'S2M' ? P_MEM_S2M : P_MEM_M2L;
    const content = logsToSummarize.map(l => {
        if ((l as any).text) return `[${l.sender}]: ${(l as any).text}`;
        if ((l as any).content) return (l as any).content;
        return "";
    }).join('\n');

    try {
        const raw = await dispatchAIRequest(
            resolveServiceConfig(settings, 'memory'),
            "你是一个专业的记录员。请根据以下要求进行总结。",
            `${promptTemplate}\n\n【待总结内容】:\n${content}`,
            undefined,
            { responseFormat: 'text' }
        );
        try {
            const parsed = JSON.parse(raw);
            return parsed.summary || parsed.content || raw;
        } catch {
            return raw;
        }
    } catch (e) {
        console.error("Summary Failed", e);
        return "总结失败。";
    }
};

export const generateDungeonMasterResponse = async (
    input: string,
    gameState: GameState,
    settings: AppSettings,
    exitsStr: string,
    commandsOverride: string[],
    signal?: AbortSignal,
    onStream?: (chunk: string) => void
): Promise<AIResponse> => {
    const systemPrompt = assembleFullPrompt(input, gameState, settings, commandsOverride);
    const userContent = `Player Input: "${input}"\nPlease respond in JSON format as defined in system prompt.`;

    let rawText = "";
    try {
        const storyConfig = resolveServiceConfig(settings, 'story');
        const streamCallback = settings.enableStreaming ? onStream : undefined;
        rawText = await dispatchAIRequest(
            storyConfig,
            systemPrompt,
            userContent,
            streamCallback,
            { responseFormat: 'json', signal }
        );

        // Some OpenAI-compatible gateways may occasionally return only "data: [DONE]".
        // Retry once without stream callback to fetch full JSON payload.
        if (isDoneMarkerOnlyResponse(rawText)) {
            rawText = await dispatchAIRequest(
                storyConfig,
                systemPrompt,
                userContent,
                undefined,
                { responseFormat: 'json', signal }
            );
        }

        if (!rawText || !rawText.trim() || isDoneMarkerOnlyResponse(rawText)) throw new Error("AI returned empty response.");

        const extractedThinking = extractThinkingBlocks(rawText).thinking;
        const parsedResult = parseAIResponseText(rawText);
        if (parsedResult.response) {
            const parsed = parsedResult.response as AIResponse;
            const parsedThinking = mergeThinkingSegments(parsed);
            return {
                ...parsed,
                rawResponse: rawText,
                thinking: parsedThinking || extractedThinking,
                ...(parsedResult.repairNote ? { repairNote: parsedResult.repairNote } : {})
            };
        }

        console.error("AI JSON Parse Error", parsedResult.error);
        return {
            tavern_commands: [],
            logs: [{
                sender: "system",
                text: `JSON解析失败: ${parsedResult.error || "未知错误"}\n请在“原文”中修正后重试。\n\n【原始AI消息】\n${rawText}`
            }],
            shortTerm: "Error occurred.",
            rawResponse: rawText,
            thinking: extractedThinking
        };
    } catch (error: any) {
        if (error?.name === 'AbortError' || /abort/i.test(error?.message || '')) {
            throw error;
        }
        console.error("AI Generation Error", error);
        const rawBlock = rawText ? `\n\n【原始AI消息】\n${rawText}` : "";
        return {
            tavern_commands: [],
            logs: [{ sender: "system", text: `系统错误: ${error.message}${rawBlock}` }],
            shortTerm: "Error occurred.",
            rawResponse: rawText || error.message
        };
    }
};

export const generatePhoneResponse = async (
    input: string,
    gameState: GameState,
    settings: AppSettings,
    signal?: AbortSignal
): Promise<PhoneAIResponse> => {
    const systemPrompt = assemblePhonePrompt(input, gameState, settings);
    const userContent = `Phone Input: "${input}"\n请仅输出JSON。`;
    const phoneConfig = resolveServiceConfig(settings, 'phone');
    const storyConfig = !phoneConfig?.apiKey ? resolveServiceConfig(settings, 'story') : null;
    const config = storyConfig?.apiKey ? storyConfig : phoneConfig;

    let rawText = "";
    try {
        rawText = await dispatchAIRequest(
            config,
            systemPrompt,
            userContent,
            undefined,
            { responseFormat: 'json', signal }
        );
        if (!rawText || !rawText.trim()) throw new Error("AI returned empty response.");
        const extractedThinking = extractThinkingBlocks(rawText).thinking;
        const parsedResult = parseAIResponseText(rawText);
        if (parsedResult.response) {
            const parsed = parsedResult.response as unknown as PhoneAIResponse;
            const parsedThinking = mergeThinkingSegments(parsed as any);
            return {
                allowed: parsed.allowed ?? true,
                ...parsed,
                rawResponse: rawText,
                thinking: parsedThinking || extractedThinking,
                ...(parsedResult.repairNote ? { repairNote: parsedResult.repairNote } : {})
            };
        }
        return {
            allowed: false,
            blocked_reason: `JSON解析失败: ${parsedResult.error || "未知错误"}`,
            rawResponse: rawText
        };
    } catch (error: any) {
        if (error?.name === 'AbortError' || /abort/i.test(error?.message || '')) throw error;
        const rawBlock = rawText ? `\n\n【原始AI消息】\n${rawText}` : "";
        return {
            allowed: false,
            blocked_reason: `系统错误: ${error.message}${rawBlock}`,
            rawResponse: rawText || error.message
        };
    }
};

export const generateWorldInfoResponse = async (
    input: string,
    gameState: GameState,
    settings: AppSettings,
    signal?: AbortSignal,
    onStream?: (chunk: string) => void
): Promise<AIResponse> => {
    const systemPrompt = assembleFullPrompt(input, gameState, settings, []);
    const userContent = `World Update Input: "${input}"\n请仅输出JSON。`;
    const config = resolveServiceConfig(settings, 'world');

    let rawText = "";
    try {
        rawText = await dispatchAIRequest(
            config,
            systemPrompt,
            userContent,
            onStream,
            { responseFormat: 'json', signal }
        );
        if (!rawText || !rawText.trim()) throw new Error("AI returned empty response.");
        const extractedThinking = extractThinkingBlocks(rawText).thinking;
        const parsedResult = parseAIResponseText(rawText);
        if (parsedResult.response) {
            const parsed = parsedResult.response as AIResponse;
            const parsedThinking = mergeThinkingSegments(parsed);
            return {
                ...parsed,
                rawResponse: rawText,
                thinking: parsedThinking || extractedThinking,
                ...(parsedResult.repairNote ? { repairNote: parsedResult.repairNote } : {})
            };
        }
        return {
            tavern_commands: [],
            logs: [{ sender: "system", text: `JSON解析失败: ${parsedResult.error || "未知错误"}` }],
            shortTerm: "Error occurred.",
            rawResponse: rawText,
            thinking: extractedThinking
        };
    } catch (error: any) {
        if (error?.name === 'AbortError' || /abort/i.test(error?.message || '')) throw error;
        const rawBlock = rawText ? `\n\n【原始AI消息】\n${rawText}` : "";
        return {
            tavern_commands: [],
            logs: [{ sender: "system", text: `系统错误: ${error.message}${rawBlock}` }],
            shortTerm: "Error occurred.",
            rawResponse: rawText || error.message
        };
    }
};
