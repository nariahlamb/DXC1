import { describe, it, expect } from 'vitest';

describe('smoke', () => {
  it('vitest is wired', () => {
    expect(1).toBe(1);
  });

  it('ui baseline metrics defaults are numeric', () => {
    const baseline = {
      actionLatencyMs: 0,
      logsReadabilityScore: 0,
      crossEndConsistencyScore: 0
    };

    expect(typeof baseline.actionLatencyMs).toBe('number');
    expect(typeof baseline.logsReadabilityScore).toBe('number');
    expect(typeof baseline.crossEndConsistencyScore).toBe('number');
  });
});
