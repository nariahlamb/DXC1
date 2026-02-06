import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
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
});
