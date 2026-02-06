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
