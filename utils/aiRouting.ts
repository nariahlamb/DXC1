import type { AppSettings, TavernCommand } from '../types';

export type AiRoutingProfile = {
  isMicroserviceMode: boolean;
  storyOnlyNarrative: boolean;
  stateServiceEnabled: boolean;
};

export const getAiRoutingProfile = (settings: AppSettings): AiRoutingProfile => {
  const mode = settings.aiConfig?.mode;
  const storyWorkloadMode = settings.aiConfig?.storyWorkloadMode ?? 'combined';
  return {
    isMicroserviceMode: mode === 'separate',
    storyOnlyNarrative: mode === 'separate' && storyWorkloadMode === 'narrativeOnly',
    stateServiceEnabled: mode === 'separate'
  };
};

export const shouldUseNarrativeOnlyPipeline = (
  settings: AppSettings,
  isStateServiceConfigured: boolean
) => {
  const profile = getAiRoutingProfile(settings);
  return profile.storyOnlyNarrative && profile.stateServiceEnabled && isStateServiceConfigured;
};

export const filterStoryCommands = (
  commands: TavernCommand[],
  useNarrativeOnlyPipeline: boolean
): TavernCommand[] => {
  if (!useNarrativeOnlyPipeline) return commands;
  return (Array.isArray(commands) ? commands : []).filter((cmd: any) => {
    const action = String(cmd?.action ?? cmd?.type ?? cmd?.command ?? '').trim().toLowerCase();
    const key = String(cmd?.key ?? cmd?.path ?? '').trim();

    if (action === 'upsert_npc') return true;

    const isSocialRootPush = action === 'push' && (key === 'gameState.社交' || key === 'gameState.社交[]');
    if (isSocialRootPush) return true;

    const isPresenceFieldSet = action === 'set'
      && /^gameState\.社交(?:\[\d+\]|\.\d+)\.(是否在场|当前状态|位置详情|坐标|所在位置)$/.test(key);
    if (isPresenceFieldSet) return true;

    return false;
  });
};

export const validateAiSettings = (settings: AppSettings) => {
  const errors: string[] = [];
  const aiConfig = settings.aiConfig;
  if (!aiConfig) return errors;
  if (aiConfig.mode === 'separate' && aiConfig.storyWorkloadMode === 'narrativeOnly') {
    const stateConfig = (aiConfig.services as any)?.state;
    if (!stateConfig?.apiKey) errors.push('state');
  }
  return errors;
};
