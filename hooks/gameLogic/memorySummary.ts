import { Dispatch, SetStateAction, useState } from 'react';
import { AppSettings, GameState, LogEntry, MemoryEntry } from '../../types';
import { DEFAULT_MEMORY_CONFIG, generateMemorySummary } from '../../utils/ai';

export type MemorySummaryPhase = 'preview' | 'processing' | 'result';
export type MemorySummaryType = 'S2M' | 'M2L';

export interface MemorySummaryState {
    phase: MemorySummaryPhase;
    type: MemorySummaryType;
    entries: MemoryEntry[] | string[];
    summary?: string;
}

export interface PendingInteraction {
    input: string;
    contextType: 'ACTION' | 'PHONE';
    commandsOverride?: string[];
    stateOverride?: GameState;
    logInputOverride?: string;
}

interface UseMemorySummaryManagerOptions {
    settings: AppSettings;
    setGameState: Dispatch<SetStateAction<GameState>>;
    onResumePendingInteraction: (pending: PendingInteraction, nextState: GameState) => void;
    clearDraftInput?: () => void;
}

interface MemorySummaryManagerReturn {
    memorySummaryState: MemorySummaryState | null;
    setMemorySummaryState: Dispatch<SetStateAction<MemorySummaryState | null>>;
    pendingInteraction: PendingInteraction | null;
    setPendingInteraction: Dispatch<SetStateAction<PendingInteraction | null>>;
    getMemorySummaryRequest: (currentState: GameState, currentSettings?: AppSettings) => MemorySummaryState | null;
    confirmMemorySummary: () => Promise<void>;
    applyMemorySummary: (summaryText: string) => void;
    cancelMemorySummary: () => void;
}

export const useMemorySummaryManager = ({ settings, setGameState, onResumePendingInteraction, clearDraftInput }: UseMemorySummaryManagerOptions): MemorySummaryManagerReturn => {
    const [memorySummaryState, setMemorySummaryState] = useState<MemorySummaryState | null>(null);
    const [pendingInteraction, setPendingInteraction] = useState<PendingInteraction | null>(null);

    const normalize = (summaryText: string) => summaryText?.trim() || '';

    const getMemorySummaryRequest = (currentState: GameState, currentSettings: AppSettings = settings): MemorySummaryState | null => {
        const config = currentSettings.memoryConfig || DEFAULT_MEMORY_CONFIG;
        const shortTermLimit = config.shortTermLimit || 0;
        const mediumTermLimit = config.mediumTermLimit || 0;

        if (shortTermLimit > 0 && currentState.记忆.shortTerm.length >= shortTermLimit) {
            return { phase: 'preview', type: 'S2M', entries: [...currentState.记忆.shortTerm] };
        }
        if (mediumTermLimit > 0 && currentState.记忆.mediumTerm.length >= mediumTermLimit) {
            return { phase: 'preview', type: 'M2L', entries: [...currentState.记忆.mediumTerm] };
        }
        return null;
    };

    const confirmMemorySummary = async () => {
        if (!memorySummaryState || memorySummaryState.phase !== 'preview') return;
        setMemorySummaryState({ ...memorySummaryState, phase: 'processing' });

        try {
            let fakeLogs: LogEntry[] = [];
            if (memorySummaryState.type === 'S2M') {
                fakeLogs = (memorySummaryState.entries as MemoryEntry[]).map(m => ({
                    text: m.content,
                    sender: 'Memory',
                    id: '',
                    timestamp: 0
                } as LogEntry));
            } else {
                fakeLogs = (memorySummaryState.entries as string[]).map(text => ({
                    text,
                    sender: 'Memory',
                    id: '',
                    timestamp: 0
                } as LogEntry));
            }

            const summaryText = await generateMemorySummary(fakeLogs, memorySummaryState.type, settings);
            const normalizedSummary = normalize(summaryText);
            setMemorySummaryState({ ...memorySummaryState, phase: 'result', summary: normalizedSummary });
        } catch (e) {
            setMemorySummaryState({ ...memorySummaryState, phase: 'result', summary: '总结失败，请重试或手动编辑。' });
        }
    };

    const applyMemorySummary = (summaryText: string) => {
        if (!memorySummaryState) return;
        const finalSummary = normalize(summaryText);

        let nextState: GameState | null = null;
        setGameState(prev => {
            const nextMemory = { ...prev.记忆 };
            if (memorySummaryState.type === 'S2M') {
                nextMemory.shortTerm = [];
                nextMemory.mediumTerm = [...nextMemory.mediumTerm, finalSummary];
            } else {
                nextMemory.mediumTerm = [];
                nextMemory.longTerm = [...nextMemory.longTerm, finalSummary];
            }
            nextState = { ...prev, 记忆: nextMemory };
            return nextState;
        });

        if (!nextState) return;

        const followup = getMemorySummaryRequest(nextState);
        if (followup) {
            setMemorySummaryState(followup);
            return;
        }

        setMemorySummaryState(null);
        const pending = pendingInteraction;
        setPendingInteraction(null);
        if (clearDraftInput) clearDraftInput();
        if (pending) {
            onResumePendingInteraction(pending, nextState);
        }
    };

    const cancelMemorySummary = () => {
        setMemorySummaryState(null);
        setPendingInteraction(null);
    };

    return {
        memorySummaryState,
        setMemorySummaryState,
        pendingInteraction,
        setPendingInteraction,
        getMemorySummaryRequest,
        confirmMemorySummary,
        applyMemorySummary,
        cancelMemorySummary,
    };
};
