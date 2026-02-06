import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGameLogic } from '../hooks/useGameLogic';
import { createNewGameState } from '../utils/dataMapper';

const buildLegacyState = () => {
  const state = createNewGameState('Tester', '男', 'Human');
  // 模拟旧存档：删除记忆字段
  delete (state as any).记忆;
  return state as any;
};

describe('useGameLogic legacy save', () => {
  it('does not crash when memory field is missing', () => {
    expect(() => {
      renderHook(() => useGameLogic(buildLegacyState()));
    }).not.toThrow();
  });

  it('auto-saves when turn >= 1', async () => {
    const state = createNewGameState('Tester', '男', 'Human');
    state.回合数 = 1;
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    renderHook(() => useGameLogic(state));
    await act(async () => {
      await Promise.resolve();
    });
    expect(setItemSpy).toHaveBeenCalledWith(
      expect.stringContaining('danmachi_save_auto_1'),
      expect.any(String)
    );
    setItemSpy.mockRestore();
  });
});
