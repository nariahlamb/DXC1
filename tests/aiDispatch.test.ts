import { describe, expect, it } from 'vitest';
import { resolveServiceConfig } from '../utils/aiDispatch';

const makeSettings = (mode: 'unified' | 'separate', serviceApiKey = 'svc-key') => ({
  aiConfig: {
    mode,
    useServiceOverrides: mode === 'separate',
    unified: { provider: 'openai', baseUrl: 'https://u', apiKey: 'unified-key', modelId: 'u-model' },
    services: {
      story: { provider: 'openai', baseUrl: 'https://s', apiKey: 'story-key', modelId: 's-model' },
      memory: { provider: 'openai', baseUrl: 'https://m', apiKey: serviceApiKey, modelId: 'm-model' },
      social: { provider: 'openai', baseUrl: 'https://so', apiKey: serviceApiKey, modelId: 'so-model' },
      world: { provider: 'openai', baseUrl: 'https://w', apiKey: serviceApiKey, modelId: 'w-model' },
      npcSync: { provider: 'openai', baseUrl: 'https://n', apiKey: serviceApiKey, modelId: 'n-model' },
      npcBrain: { provider: 'openai', baseUrl: 'https://b', apiKey: serviceApiKey, modelId: 'b-model' },
      phone: { provider: 'openai', baseUrl: 'https://p', apiKey: serviceApiKey, modelId: 'p-model' },
      state: { provider: 'openai', baseUrl: 'https://t', apiKey: serviceApiKey, modelId: 't-model' }
    },
    serviceOverridesEnabled: {
      story: mode === 'separate',
      memory: mode === 'separate',
      social: mode === 'separate',
      world: mode === 'separate',
      npcSync: mode === 'separate',
      npcBrain: mode === 'separate',
      phone: mode === 'separate',
      state: mode === 'separate'
    }
  }
});

describe('resolveServiceConfig strict mode', () => {
  it('does not fallback to unified when strictService=true and service key missing', () => {
    const cfg = resolveServiceConfig(makeSettings('separate', '') as any, 'state', { strictService: true });
    expect(cfg.apiKey).toBe('');
  });

  it('falls back to unified when strictService=false', () => {
    const cfg = resolveServiceConfig(makeSettings('separate', '') as any, 'state');
    expect(cfg.apiKey).toBe('unified-key');
  });

  it('keeps unified mode non-service in strict mode', () => {
    const cfg = resolveServiceConfig(makeSettings('unified') as any, 'state', { strictService: true });
    expect(cfg.apiKey).toBe('');
  });
});

