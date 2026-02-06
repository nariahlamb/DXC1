import { describe, it, expect } from 'vitest';
import { getAiRoutingProfile } from '../utils/aiRouting';

const base = {
  aiConfig: {
    mode: 'separate',
    unified: { provider: 'openai', baseUrl: '', apiKey: 'u', modelId: 'm' },
    services: {
      story: { provider: 'openai', baseUrl: '', apiKey: 's', modelId: 'm' },
      memory: { provider: 'openai', baseUrl: '', apiKey: 'm', modelId: 'm' },
      social: { provider: 'openai', baseUrl: '', apiKey: 's', modelId: 'm' },
      world: { provider: 'openai', baseUrl: '', apiKey: 'w', modelId: 'm' },
      npcSync: { provider: 'openai', baseUrl: '', apiKey: 'n', modelId: 'm' },
      npcBrain: { provider: 'openai', baseUrl: '', apiKey: 'b', modelId: 'm' },
      phone: { provider: 'openai', baseUrl: '', apiKey: 'p', modelId: 'm' },
      state: { provider: 'openai', baseUrl: '', apiKey: 't', modelId: 'm' }
    },
    storyWorkloadMode: 'narrativeOnly'
  },
  promptModules: [],
  memoryConfig: { instantLimit: 0, shortTermLimit: 0, mediumTermLimit: 0, longTermLimit: 0 },
  contextConfig: { modules: [] },
  writingConfig: {
    enableWordCountRequirement: false,
    requiredWordCount: 0,
    enableNarrativePerspective: false,
    narrativePerspective: 'third'
  }
};

describe('getAiRoutingProfile', () => {
  it('enables narrative-only pipeline when configured', () => {
    const profile = getAiRoutingProfile(base as any);
    expect(profile.storyOnlyNarrative).toBe(true);
    expect(profile.stateServiceEnabled).toBe(true);
  });
});
