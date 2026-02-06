import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMemorySummaryManager } from '../hooks/gameLogic/memorySummary';
import { createNewGameState } from '../utils/dataMapper';
import { DEFAULT_SETTINGS } from '../hooks/useGameLogic';

const deferred = () => {
  let resolve: (value: string) => void = () => {};
  const promise = new Promise<string>(r => {
    resolve = r;
  });
  return { promise, resolve };
};

vi.mock('../utils/ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/ai')>();
  return {
    ...actual,
    generateMemorySummary: vi.fn()
  };
});

const { generateMemorySummary } = await import('../utils/ai');

describe('useMemorySummaryManager async state', () => {
  it('applies summary using the snapshot state, not the latest mutation', async () => {
    const d = deferred();
    (generateMemorySummary as any).mockReturnValueOnce(d.promise).mockResolvedValueOnce('M2L');

    const { result } = renderHook(() => {
      const [state, setState] = React.useState(createNewGameState('T', '男', 'Human'));
      const mgr = useMemorySummaryManager({
        settings: DEFAULT_SETTINGS,
        setGameState: setState,
        onResumePendingInteraction: () => {},
        clearDraftInput: () => {}
      });
      return { state, setState, ...mgr };
    });

    act(() => {
      result.current.setMemorySummaryState({
        phase: 'processing',
        type: 'S2M',
        entries: [{ content: 'a', timestamp: 't', turnIndex: 1 }],
        sourceCount: 1
      });
    });

    // 在 summary 返回前，模拟 UI/逻辑将 state 改为 M2L
    act(() => {
      result.current.setMemorySummaryState({
        phase: 'processing',
        type: 'M2L',
        entries: ['b'],
        sourceCount: 1
      });
    });

    await act(async () => {
      d.resolve('SUMMARY');
      await d.promise;
      await Promise.resolve();
    });

    // 预期：S2M 仍能按启动快照写入 mediumTerm
    expect(result.current.state.记忆.mediumTerm).toContain('SUMMARY');
  });

  it('clears summary state when generateMemorySummary rejects', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    (generateMemorySummary as any).mockRejectedValueOnce(new Error('boom'));

    const { result } = renderHook(() => {
      const [state, setState] = React.useState(createNewGameState('T', '男', 'Human'));
      const mgr = useMemorySummaryManager({
        settings: DEFAULT_SETTINGS,
        setGameState: setState,
        onResumePendingInteraction: () => {},
        clearDraftInput: () => {}
      });
      return { state, setState, ...mgr };
    });

    act(() => {
      result.current.setMemorySummaryState({
        phase: 'processing',
        type: 'S2M',
        entries: [{ content: 'a', timestamp: 't', turnIndex: 1 }],
        sourceCount: 1
      });
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.memorySummaryState).toBeNull();
    spy.mockRestore();
  });
});
