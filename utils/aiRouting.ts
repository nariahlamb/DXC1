import type { AppSettings } from '../types';

export const getAiRoutingProfile = (settings: AppSettings) => {
  const mode = settings.aiConfig?.mode;
  const storyWorkloadMode = settings.aiConfig?.storyWorkloadMode ?? 'combined';
  return {
    isMicroserviceMode: mode === 'separate' || mode === 'unified',
    storyOnlyNarrative: mode === 'separate' && storyWorkloadMode === 'narrativeOnly',
    stateServiceEnabled: mode === 'separate'
  };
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
