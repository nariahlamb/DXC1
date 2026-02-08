import { Dispatch, SetStateAction, useState, useEffect, useRef } from 'react';
import { AppSettings, GameState, LogEntry, MemoryEntry } from '../../types';
import { DEFAULT_MEMORY_CONFIG, generateMemorySummary } from '../../utils/ai';
import { appendMemorySummaryRecord, saveMemoryState } from '../../utils/storage/storageAdapter';

export type MemorySummaryPhase = 'preview' | 'processing' | 'result';
export type MemorySummaryType = 'S2M' | 'M2L';

export interface MemorySummaryState {
    phase: MemorySummaryPhase;
    type: MemorySummaryType;
    entries: MemoryEntry[] | string[];
    summary?: string;
    sourceCount?: number;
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

interface MemorySummarySnapshot {
    type: MemorySummaryType;
    entries: MemoryEntry[] | string[];
    sourceCount: number;
}

export const useMemorySummaryManager = ({ settings, setGameState, onResumePendingInteraction, clearDraftInput }: UseMemorySummaryManagerOptions): MemorySummaryManagerReturn => {
    const [memorySummaryState, setMemorySummaryState] = useState<MemorySummaryState | null>(null);
    const [pendingInteraction, setPendingInteraction] = useState<PendingInteraction | null>(null);
    const inFlightKeysRef = useRef<Set<string>>(new Set());

    const normalize = (summaryText: string) => summaryText?.trim() || '';
    const getSourceCount = (state: MemorySummaryState) => Math.max(0, state.sourceCount ?? state.entries?.length ?? 0);
    const toSnapshot = (state: MemorySummaryState): MemorySummarySnapshot => ({
        type: state.type,
        entries: [...state.entries],
        sourceCount: getSourceCount(state)
    });
    const getProcessingKey = (state: MemorySummaryState | null): string | null => {
        if (!state || state.phase !== 'processing' || state.summary) return null;
        return `${state.type}:${getSourceCount(state)}:${state.entries?.length ?? 0}`;
    };

    const getMemorySummaryRequest = (currentState: GameState, currentSettings: AppSettings = settings): MemorySummaryState | null => {
        const config = currentSettings.memoryConfig || DEFAULT_MEMORY_CONFIG;
        const shortTermLimit = config.shortTermLimit || 0;
        const mediumTermLimit = config.mediumTermLimit || 0;

        if (shortTermLimit > 0 && currentState.记忆.shortTerm.length >= shortTermLimit) {
            // Auto-trigger S2M summary in background (phase: 'processing')
            const entries = [...currentState.记忆.shortTerm];
            return { phase: 'processing', type: 'S2M', entries, sourceCount: entries.length };
        }
        if (mediumTermLimit > 0 && currentState.记忆.mediumTerm.length >= mediumTermLimit) {
             // Auto-trigger M2L summary in background (phase: 'processing')
            const entries = [...currentState.记忆.mediumTerm];
            return { phase: 'processing', type: 'M2L', entries, sourceCount: entries.length };
        }
        return null;
    };

    // New effect to handle auto-processing
    useEffect(() => {
        const state = memorySummaryState;
        const processingKey = getProcessingKey(state);
        if (!state || !processingKey) return;
        if (inFlightKeysRef.current.has(processingKey)) return;

        const snapshot = toSnapshot(state);
        inFlightKeysRef.current.add(processingKey);
        void confirmMemorySummary(snapshot, processingKey);
    }, [memorySummaryState?.phase, memorySummaryState?.type, memorySummaryState?.sourceCount, memorySummaryState?.entries?.length, memorySummaryState?.summary]);

    const confirmMemorySummary = async (snapshotArg?: MemorySummarySnapshot, processingKeyArg?: string) => {
        // Allow processing phase to start directly
        if (!memorySummaryState || (memorySummaryState.phase !== 'preview' && memorySummaryState.phase !== 'processing')) return;

        const snapshot = snapshotArg ?? toSnapshot(memorySummaryState);

        if (memorySummaryState.phase === 'preview') {
            setMemorySummaryState({ ...memorySummaryState, phase: 'processing' });
        }

        try {
            let fakeLogs: LogEntry[] = [];
            if (snapshot.type === 'S2M') {
                fakeLogs = (snapshot.entries as MemoryEntry[]).map(m => ({
                    text: m.content,
                    sender: 'Memory',
                    id: '',
                    timestamp: 0
                } as LogEntry));
            } else {
                fakeLogs = (snapshot.entries as string[]).map(text => ({
                    text,
                    sender: 'Memory',
                    id: '',
                    timestamp: 0
                } as LogEntry));
            }

            const summaryText = await generateMemorySummary(fakeLogs, snapshot.type, settings);
            const normalizedSummary = normalize(summaryText);
            applyMemorySummary(normalizedSummary, snapshot);
        } catch (e) {
            console.error("Memory summary failed", e);
            setMemorySummaryState(null);
        } finally {
            if (processingKeyArg) {
                inFlightKeysRef.current.delete(processingKeyArg);
            }
        }
    };

    const applyMemorySummary = (summaryText: string, snapshotArg?: MemorySummarySnapshot) => {
        const snapshot = snapshotArg ?? (memorySummaryState ? toSnapshot(memorySummaryState) : null);
        if (!snapshot) return;
        const currentType = snapshot.type;
        const sourceCount = snapshot.sourceCount;

        const finalSummary = normalize(summaryText);

        let nextState: GameState | null = null;
        setGameState(prev => {
            const nextMemory = { ...prev.记忆 };
            if (currentType === 'S2M') {
                const existing = Array.isArray(nextMemory.shortTerm) ? nextMemory.shortTerm : [];
                nextMemory.shortTerm = existing.slice(sourceCount);
                nextMemory.mediumTerm = [...nextMemory.mediumTerm, finalSummary];
            } else {
                const existing = Array.isArray(nextMemory.mediumTerm) ? nextMemory.mediumTerm : [];
                nextMemory.mediumTerm = existing.slice(sourceCount);
                nextMemory.longTerm = [...nextMemory.longTerm, finalSummary];
            }
            nextState = { ...prev, 记忆: nextMemory };
            return nextState;
        });

        if (!nextState) return;

        saveMemoryState(nextState.记忆, {
            round: nextState.回合数,
            location: nextState.当前地点
        }).catch((error) => {
            console.warn('memory snapshot persist failed', error);
        });

        appendMemorySummaryRecord({
            type: currentType,
            summary: finalSummary,
            sourceCount,
            timestamp: new Date().toISOString(),
            round: nextState.回合数,
            location: nextState.当前地点
        }).catch((error) => {
            console.warn('memory summary record persist failed', error);
        });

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
        inFlightKeysRef.current.clear();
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
