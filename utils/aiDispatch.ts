import { GoogleGenAI } from "@google/genai";
import { AIEndpointConfig, AppSettings } from "../types";

export interface AIRequestOptions {
    responseFormat?: 'json' | 'text';
    signal?: AbortSignal | null;
}

export const resolveServiceConfig = (settings: AppSettings, serviceKey: string): AIEndpointConfig => {
    const aiConfig = settings.aiConfig;
    if (!aiConfig) return { provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com', apiKey: '', modelId: 'gemini-3-flash-preview' };
    const overridesEnabled = aiConfig.useServiceOverrides ?? aiConfig.mode === 'separate';
    const overrideFlags = aiConfig.serviceOverridesEnabled || {};
    const serviceEnabled = (overrideFlags as any)?.[serviceKey] ?? (aiConfig.mode === 'separate');

    if (overridesEnabled && serviceEnabled) {
        const service = (aiConfig.services as any)?.[serviceKey];
        if (service && service.apiKey) return service as AIEndpointConfig;
    }
    return aiConfig.unified;
};

export const dispatchAIRequest = async (
    config: AIEndpointConfig,
    systemPrompt: string,
    userContent: string,
    onStream?: (chunk: string) => void,
    options: AIRequestOptions = {}
): Promise<string> => {
    if (!config.apiKey) throw new Error(`Missing API Key for ${config.provider}`);
    const responseFormat = options.responseFormat ?? (config.forceJsonOutput ? 'json' : 'text');
    const forceJson = responseFormat === 'json' || (config.forceJsonOutput && responseFormat !== 'text');
    const signal = options.signal ?? undefined;

    if (config.provider === 'gemini') {
        const ai = new GoogleGenAI({ apiKey: config.apiKey });
        const modelId = config.modelId || 'gemini-3-flash-preview';

        try {
            const requestPayload: any = {
                model: modelId,
                contents: [
                    { role: 'user', parts: [{ text: systemPrompt + "\n\n" + userContent }] }
                ]
            };
            const requestConfig: any = {};
            if (forceJson) requestConfig.responseMimeType = "application/json";
            if (signal) requestConfig.abortSignal = signal;
            if (Object.keys(requestConfig).length > 0) requestPayload.config = requestConfig;
            const responseStream = await ai.models.generateContentStream(requestPayload);

            let fullText = "";
            for await (const chunk of responseStream) {
                const text = chunk.text;
                if (text) {
                    fullText += text;
                    if (onStream) onStream(fullText);
                }
            }
            if (!fullText) return "{}";
            return fullText;
        } catch (e: any) {
            throw new Error(`Gemini Error: ${e.message}`);
        }
    } else if (config.provider === 'openai' || config.provider === 'deepseek' || config.provider === 'custom') {
        let baseUrl = config.baseUrl;
        if (config.provider === 'deepseek') baseUrl = 'https://api.deepseek.com/v1';
        else if (config.provider === 'openai') baseUrl = 'https://api.openai.com/v1';
        baseUrl = baseUrl.replace(/\/$/, "");
        const model = config.modelId || (config.provider === 'deepseek' ? 'deepseek-chat' : 'gpt-4o-mini');

        try {
            const useStream = typeof onStream === 'function';
            const response = await fetch(`${baseUrl}/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${config.apiKey}` },
                ...(signal ? { signal } : {}),
                body: JSON.stringify({
                    model: model,
                    messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userContent }],
                    stream: useStream,
                    ...(forceJson ? { response_format: { type: "json_object" } } : {})
                })
            });
            if (!response.ok) {
                const err = await response.text();
                throw new Error(`API Error ${response.status}: ${err}`);
            }
            if (!useStream) {
                const data = await response.json();
                const content = data?.choices?.[0]?.message?.content;
                if (typeof content === 'string' && content.trim()) return content.trim();
                throw new Error(`Invalid response format: ${JSON.stringify(data)}`);
            }
            if (!response.body) throw new Error("No response body");
            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let fullText = "";
            let buffer = "";
            let rawBody = "";
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                rawBody += chunk;
                buffer += chunk;
                const lines = buffer.split('\n');
                buffer = lines.pop() || "";
                for (const line of lines) {
                    const trimmed = line.trim();
                    if (trimmed.startsWith('data: ') && trimmed !== 'data: [DONE]') {
                        try {
                            const data = JSON.parse(trimmed.slice(6));
                            const content = data.choices[0]?.delta?.content || "";
                            fullText += content;
                            if (onStream) onStream(fullText);
                        } catch (e) {}
                    }
                }
            }
            if (!fullText) {
                const candidate = rawBody.trim();
                if (candidate) {
                    try {
                        const parsed = JSON.parse(candidate);
                        const content = parsed?.choices?.[0]?.message?.content;
                        if (typeof content === 'string' && content.trim()) return content.trim();
                    } catch {}
                    return candidate;
                }
                return "{}";
            }
            return fullText;
        } catch (e: any) {
            throw new Error(`${config.provider} Error: ${e.message}`);
        }
    }
    throw new Error(`Unknown provider`);
};
