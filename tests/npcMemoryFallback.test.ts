import { describe, it, expect } from 'vitest';
import { shouldUseNpcMemoryFallback } from '../utils/npcMemoryFallback';

describe('shouldUseNpcMemoryFallback', () => {
  it('disables fallback in separate (multi-AI) mode', () => {
    expect(shouldUseNpcMemoryFallback('separate')).toBe(false);
  });

  it('keeps fallback in unified mode', () => {
    expect(shouldUseNpcMemoryFallback('unified')).toBe(true);
  });

  it('defaults to fallback when mode is missing', () => {
    expect(shouldUseNpcMemoryFallback(undefined)).toBe(true);
  });
});
