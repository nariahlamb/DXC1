import { describe, it, expect } from 'vitest';
import { filterStoryCommands, getAiRoutingProfile, shouldUseNarrativeOnlyPipeline, validateAiSettings } from '../utils/aiRouting';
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
    expect(profile.isMicroserviceMode).toBe(true);
    expect(profile.storyOnlyNarrative).toBe(true);
    expect(profile.stateServiceEnabled).toBe(true);
  });

  it('does not treat unified mode as microservice mode', () => {
    const profile = getAiRoutingProfile({
      ...base,
      aiConfig: {
        ...base.aiConfig,
        mode: 'unified'
      }
    } as any);
    expect(profile.isMicroserviceMode).toBe(false);
    expect(profile.storyOnlyNarrative).toBe(false);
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

describe('narrative-only routing helpers', () => {
  it('enables split pipeline only when state service is configured', () => {
    expect(shouldUseNarrativeOnlyPipeline(base as any, true)).toBe(true);
    expect(shouldUseNarrativeOnlyPipeline(base as any, false)).toBe(false);
  });

  it('keeps only social-presence commands in narrative-only pipeline', () => {
    const commands = [
      { action: 'set', key: 'gameState.当前地点', value: '公会大厅' },
      { action: 'push', key: 'gameState.社交', value: { id: 'Char_Hestia', 姓名: '赫斯缇雅' } },
      { action: 'set', key: 'gameState.社交[0].是否在场', value: true },
      { action: 'set', key: 'gameState.社交[0].位置详情', value: '欧拉丽南大街' },
      { action: 'set', key: 'gameState.社交[0].好感度', value: 10 },
      { action: 'upsert_npc', key: 'gameState.社交', value: [{ id: 'Char_Ais', 姓名: '艾丝' }] }
    ] as any;

    expect(filterStoryCommands(commands, true)).toEqual([
      commands[1],
      commands[2],
      commands[3],
      commands[5]
    ]);
    expect(filterStoryCommands(commands, false)).toEqual(commands);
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
