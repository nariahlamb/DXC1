import { AIResponse } from "../types";

export const extractJsonFromFence = (rawText: string): string | null => {
    const match = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
    return match ? match[1].trim() : null;
};

export const extractFirstJsonObject = (rawText: string): string | null => {
    const start = rawText.indexOf('{');
    if (start === -1) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < rawText.length; i++) {
        const ch = rawText[i];
        if (escaped) {
            escaped = false;
            continue;
        }
        if (ch === '\\') {
            if (inString) escaped = true;
            continue;
        }
        if (ch === '"') {
            inString = !inString;
            continue;
        }
        if (!inString) {
            if (ch === '{') depth += 1;
            if (ch === '}') {
                depth -= 1;
                if (depth === 0) return rawText.slice(start, i + 1);
            }
        }
    }
    return null;
};

export const balanceJsonBraces = (rawText: string): { text: string; changed: boolean } => {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = 0; i < rawText.length; i++) {
        const ch = rawText[i];
        if (escaped) {
            escaped = false;
            continue;
        }
        if (ch === '\\') {
            if (inString) escaped = true;
            continue;
        }
        if (ch === '"') {
            inString = !inString;
            continue;
        }
        if (!inString) {
            if (ch === '{') depth += 1;
            if (ch === '}') depth = Math.max(0, depth - 1);
        }
    }
    if (depth <= 0) return { text: rawText, changed: false };
    return { text: rawText + '}'.repeat(depth), changed: true };
};

export const removeTrailingCommas = (rawText: string): { text: string; changed: boolean } => {
    const repaired = rawText.replace(/,\s*([}\]])/g, '$1');
    return { text: repaired, changed: repaired !== rawText };
};

export const parseAIResponseText = (
    rawText: string
): { response?: AIResponse; repaired: boolean; repairNote?: string; error?: string } => {
    const cleaned = rawText.trim();
    const candidates: { text: string; note?: string }[] = [];

    const fenced = extractJsonFromFence(cleaned);
    if (fenced) candidates.push({ text: fenced, note: "已移除代码块包裹" });

    const firstObject = extractFirstJsonObject(cleaned);
    if (firstObject && firstObject !== cleaned) {
        candidates.push({ text: firstObject, note: "已截断JSON之外内容" });
    }

    if (candidates.length === 0) candidates.push({ text: cleaned });

    let lastError: any = null;
    for (const candidate of candidates) {
        try {
            const parsed = JSON.parse(candidate.text);
            return {
                response: parsed as AIResponse,
                repaired: !!candidate.note,
                repairNote: candidate.note
            };
        } catch (err: any) {
            lastError = err;
        }
    }

    const baseCandidate = candidates[0]?.text ?? cleaned;
    const repairNotes: string[] = [];

    const trimmed = baseCandidate.trim();
    let repairedText = trimmed;

    const commaRepair = removeTrailingCommas(repairedText);
    repairedText = commaRepair.text;
    if (commaRepair.changed) repairNotes.push("已移除尾随逗号");

    const braceRepair = balanceJsonBraces(repairedText);
    repairedText = braceRepair.text;
    if (braceRepair.changed) repairNotes.push("已补齐缺失括号");

    try {
        const parsed = JSON.parse(repairedText);
        const note = repairNotes.length > 0 ? repairNotes.join("，") : "已自动修复JSON结构";
        return { response: parsed as AIResponse, repaired: true, repairNote: note };
    } catch (err: any) {
        return { repaired: false, error: lastError?.message || err?.message || "JSON解析失败" };
    }
};

export const extractServiceCommands = (rawText: string): { tavern_commands: any[]; rawResponse: string; repairNote?: string } => {
    const parsed = parseAIResponseText(rawText);
    const response = parsed.response as any;

    if (response && Array.isArray(response.tavern_commands)) {
        return {
            tavern_commands: response.tavern_commands,
            rawResponse: rawText,
            ...(parsed.repairNote ? { repairNote: parsed.repairNote } : {})
        };
    }

    // Fallback: Regex search for tavern_commands array if main parse failed
    // This helps when AI outputs multiple JSON blocks (e.g. Thinking + Result)
    try {
        const match = rawText.match(/"tavern_commands"\s*:\s*(\[[^\]]*\])/);
        if (match) {
            // Need to handle potential nested brackets in command content (though rare for simple commands)
            // Ideally we'd use a bracket balancer, but for now try the simple regex match
            // or extract the substring and try to parse it.
            const candidates = rawText.split('"tavern_commands"');
            if (candidates.length > 1) {
                const potentialJson = '{ "tavern_commands"' + candidates[1];
                const balanced = balanceJsonBraces(potentialJson);
                const fallbackParsed = JSON.parse(balanced.text);
                if (Array.isArray(fallbackParsed.tavern_commands)) {
                    return {
                        tavern_commands: fallbackParsed.tavern_commands,
                        rawResponse: rawText,
                        repairNote: "Regex/Fallback Reconstruction"
                    };
                }
            }
        }
    } catch (e) {
        // Fallback failed, return empty
    }

    return {
        tavern_commands: [],
        rawResponse: rawText,
        ...(parsed.repairNote ? { repairNote: parsed.repairNote } : {})
    };
};
