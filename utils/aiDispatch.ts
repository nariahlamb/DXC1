import { GoogleGenAI } from "@google/genai";
import { AIEndpointConfig, AppSettings } from "../types";

// Cache Gemini instance to avoid re-instantiation overhead
let cachedGemini: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export interface AIRequestOptions {
    responseFormat?: 'json' | 'text';
    signal?: AbortSignal | null;
}

export interface ResolveServiceConfigOptions {
    strictService?: boolean;
}

export const resolveServiceConfig = (
    settings: AppSettings,
    serviceKey: string,
    options: ResolveServiceConfigOptions = {}
): AIEndpointConfig => {
    const aiConfig = settings.aiConfig;
    if (!aiConfig) {
        return { provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com', apiKey: '', modelId: 'gemini-3-flash-preview' };
    }
    const overridesEnabled = aiConfig.useServiceOverrides ?? aiConfig.mode === 'separate';
    const overrideFlags = aiConfig.serviceOverridesEnabled || {};
    const serviceEnabled = (overrideFlags as any)?.[serviceKey] ?? (aiConfig.mode === 'separate');
    const service = (aiConfig.services as any)?.[serviceKey] as AIEndpointConfig | undefined;

    if (overridesEnabled && serviceEnabled) {
        if (service && service.apiKey) return service as AIEndpointConfig;
        if (options.strictService) {
            return {
                ...(service || aiConfig.unified),
                apiKey: ''
            } as AIEndpointConfig;
        }
    }
    if (options.strictService) {
        return {
            ...(service || aiConfig.unified),
            apiKey: ''
        } as AIEndpointConfig;
    }
    return aiConfig.unified;
};

const createThrottledEmitter = (
    onStream?: (chunk: string) => void,
    opts: { intervalMs?: number; minChars?: number } = {}
) => {
    const intervalMs = opts.intervalMs ?? 80;
    const minChars = opts.minChars ?? 128;
    let lastEmit = 0;
    let pending = '';
    let lastLength = 0;

    const emit = (fullText: string) => {
        if (!onStream) return;
        const addition = fullText.slice(lastLength);
        if (addition) pending += addition;
        const now = Date.now();
        const shouldEmit = (now - lastEmit) >= intervalMs || pending.length >= minChars;
        if (shouldEmit) {
            onStream(fullText);
            pending = '';
            lastEmit = now;
            lastLength = fullText.length;
        }
    };

    const flush = (fullText: string) => {
        if (!onStream) return;
        const addition = fullText.slice(lastLength);
        if (addition) pending += addition;
        if (pending.length > 0 || fullText.length !== lastLength) {
            onStream(fullText);
            pending = '';
            lastEmit = Date.now();
            lastLength = fullText.length;
        }
    };

    return { emit, flush };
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
        // Use cached instance if API key matches
        if (!cachedGemini || cachedApiKey !== config.apiKey) {
            cachedGemini = new GoogleGenAI({ apiKey: config.apiKey });
            cachedApiKey = config.apiKey;
        }
        const ai = cachedGemini;
        const modelId = config.modelId || 'gemini-2.0-flash-exp'; // Updated to valid model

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
            const emitter = createThrottledEmitter(onStream, { intervalMs: 80, minChars: 128 });
            for await (const chunk of responseStream) {
                const text = chunk.text;
                if (text) {
                    fullText += text;
                    emitter.emit(fullText);
                }
            }
            emitter.flush(fullText);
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

            if (response.status === 429) {
                throw new Error("Rate Limit Exceeded (429). Please try again later.");
            }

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
            const emitter = createThrottledEmitter(onStream, { intervalMs: 80, minChars: 128 });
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
                            emitter.emit(fullText);
                        } catch (e) {}
                    }
                }
            }
            emitter.flush(fullText);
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
