import { describe, it, expect } from 'vitest';
import { getAiRoutingProfile, validateAiSettings } from '../utils/aiRouting';
import { buildServicePrompt } from '../utils/aiServices';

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

describe('validateAiSettings', () => {
  it('requires state service config in narrativeOnly mode', () => {
    const errors = validateAiSettings({
      aiConfig: {
        mode: 'separate',
        storyWorkloadMode: 'narrativeOnly',
        services: { state: { apiKey: '' } }
      }
    } as any);
    expect(errors).toContain('state');
  });
});

describe('state service prompt', () => {
  it('includes state role rules', () => {
    const prompt = buildServicePrompt(
      'state',
      '[input]',
      { 当前日期: 'x' } as any,
      { promptModules: [] } as any
    );
    expect(prompt).toContain('当前地点');
    expect(prompt).toContain('战斗');
  });
});
