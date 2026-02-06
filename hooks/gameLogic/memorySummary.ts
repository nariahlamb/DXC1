import { Dispatch, SetStateAction, useState, useEffect } from 'react';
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
            // Auto-trigger S2M summary in background (phase: 'processing')
            return { phase: 'processing', type: 'S2M', entries: [...currentState.记忆.shortTerm] };
        }
        if (mediumTermLimit > 0 && currentState.记忆.mediumTerm.length >= mediumTermLimit) {
             // Auto-trigger M2L summary in background (phase: 'processing')
            return { phase: 'processing', type: 'M2L', entries: [...currentState.记忆.mediumTerm] };
        }
        return null;
    };

    // New effect to handle auto-processing
    useEffect(() => {
        if (memorySummaryState?.phase === 'processing' && !memorySummaryState.summary) {
            confirmMemorySummary();
        }
    }, [memorySummaryState?.phase]);

    const confirmMemorySummary = async () => {
        // Allow processing phase to start directly
        if (!memorySummaryState || (memorySummaryState.phase !== 'preview' && memorySummaryState.phase !== 'processing')) return;

        if (memorySummaryState.phase === 'preview') {
             setMemorySummaryState({ ...memorySummaryState, phase: 'processing' });
        }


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

            // Auto-apply immediately for background processing
            // We can't call applyMemorySummary directly here easily because of state closure staleness potential,
            // but since we are inside an async function in the hook, we can try.
            // Better to update state to a new 'auto_complete' phase or just call the applicator.

            // Let's call the applicator logic directly to finish the cycle.
            applyMemorySummary(normalizedSummary);

        } catch (e) {
            console.error("Memory summary failed", e);
            // On failure, revert to null to stop blocking, or show error?
            // For background, we should probably log and abort to avoid interrupting user.
            setMemorySummaryState(null);
        }
    };

    const applyMemorySummary = (summaryText: string) => {
        // Remove check for memorySummaryState to allow direct call from confirmMemorySummary
        // if (!memorySummaryState) return;
        // Actually we need memorySummaryState for type (S2M/M2L).
        // It is available in closure if called from confirmMemorySummary?
        // No, confirmMemorySummary is async, state might have changed?
        // But we are in a hook, 'memorySummaryState' variable is from render scope.
        // If we use the ref or the state from when confirmMemorySummary started...

        // Let's use the local 'state' variable captured in confirmMemorySummary if possible,
        // or just trust the flow.

        // RE-READ: confirmMemorySummary uses 'memorySummaryState' from closure.
        const currentType = memorySummaryState?.type;
        if (!currentType) return;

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
