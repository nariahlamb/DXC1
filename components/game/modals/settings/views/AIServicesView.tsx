import React, { useState } from 'react';
import type { AppSettings, GlobalAISettings } from '../../../../../types';
import { AIConfigForm } from '../ui/AIConfigForm';

type AIServiceKey = 'story' | 'memory' | 'social' | 'world' | 'npcSync' | 'npcBrain' | 'phone' | 'state';

const SERVICE_TAB_LABELS: Record<AIServiceKey, string> = {
  story: '主叙事',
  memory: '记忆总结',
  social: '社交互动',
  world: '世界模拟',
  npcSync: 'NPC数据同步',
  npcBrain: 'NPC行动决策',
  phone: '智能终端',
  state: '状态更新'
};

type AIServicesViewProps = {
  formData: AppSettings;
  setFormData: React.Dispatch<React.SetStateAction<AppSettings>>;
  onSave?: (nextAiConfig: GlobalAISettings) => void;
};

export const AIServicesView: React.FC<AIServicesViewProps> = ({ formData, setFormData, onSave }) => {
  const [activeService, setActiveService] = useState<AIServiceKey>('story');
  const aiConfig = formData.aiConfig;
  const mode = aiConfig.mode ?? 'unified';
  const storyWorkloadMode = aiConfig.storyWorkloadMode ?? 'combined';

  const updateConfig = (next: GlobalAISettings) => {
    setFormData(prev => ({ ...prev, aiConfig: next }));
    onSave?.(next);
  };

  const setMode = (mode: 'unified' | 'separate') => {
    const enableOverrides = mode === 'separate';
    updateConfig({
      ...aiConfig,
      mode,
      useServiceOverrides: enableOverrides,
      serviceOverridesEnabled: {
        ...(aiConfig.serviceOverridesEnabled || {}),
        story: enableOverrides,
        memory: enableOverrides,
        social: enableOverrides,
        world: enableOverrides,
        npcSync: enableOverrides,
        npcBrain: enableOverrides,
        phone: enableOverrides,
        state: enableOverrides
      }
    });
  };

  const setStoryWorkloadMode = (next: 'combined' | 'narrativeOnly') => {
    updateConfig({ ...aiConfig, storyWorkloadMode: next });
  };

  const updateUnified = (nextConfig: GlobalAISettings['unified']) => {
    updateConfig({ ...aiConfig, unified: nextConfig });
  };

  const updateService = (key: AIServiceKey, nextConfig: GlobalAISettings['unified']) => {
    updateConfig({
      ...aiConfig,
      services: {
        ...aiConfig.services,
        [key]: nextConfig
      }
    });
  };

  return (
    <div className="flex flex-col h-full animate-in slide-in-from-right-8 duration-300 relative">
      <div className="flex flex-col h-full gap-3 overflow-hidden">
        <div className="flex gap-2 overflow-x-auto custom-scrollbar shrink-0 pb-1">
          <button
            onClick={() => setMode('unified')}
            className={`px-4 py-1.5 text-xs font-medium rounded-full whitespace-nowrap transition-colors border ${mode === 'unified' ? 'bg-zinc-100 text-black border-zinc-100' : 'bg-transparent text-zinc-500 border-zinc-700'}`}
          >
            单接口模式
          </button>
          <button
            onClick={() => setMode('separate')}
            className={`px-4 py-1.5 text-xs font-medium rounded-full whitespace-nowrap transition-colors border ${mode === 'separate' ? 'bg-zinc-100 text-black border-zinc-100' : 'bg-transparent text-zinc-500 border-zinc-700'}`}
          >
            微服务模式
          </button>
        </div>

        <div className="flex-1 bg-zinc-900 rounded-3xl border border-white/5 overflow-y-auto custom-scrollbar shadow-inner p-4 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-4">
          <p className="text-[10px] text-zinc-500 mb-4 leading-relaxed">
            {mode === 'unified'
              ? '所有请求（剧情、NPC、世界模拟）均使用同一个大模型接口。'
              : '主叙事使用核心接口，其他模块可指定独立的低成本或高性能模型。'}
          </p>

          {mode === 'unified' ? (
            <AIConfigForm
              label="统一接口配置"
              config={aiConfig.unified}
              onChange={updateUnified}
            />
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-[10px] text-zinc-500">主叙事负载</div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setStoryWorkloadMode('combined')}
                    className={`px-3 py-1 text-[10px] font-medium rounded-full whitespace-nowrap transition-colors border ${storyWorkloadMode === 'combined' ? 'bg-zinc-100 text-black border-zinc-100' : 'bg-transparent text-zinc-500 border-zinc-700'}`}
                  >
                    叙事+指令
                  </button>
                  <button
                    onClick={() => setStoryWorkloadMode('narrativeOnly')}
                    className={`px-3 py-1 text-[10px] font-medium rounded-full whitespace-nowrap transition-colors border ${storyWorkloadMode === 'narrativeOnly' ? 'bg-zinc-100 text-black border-zinc-100' : 'bg-transparent text-zinc-500 border-zinc-700'}`}
                  >
                    仅叙事
                  </button>
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto custom-scrollbar pb-1">
                {(Object.keys(SERVICE_TAB_LABELS) as AIServiceKey[]).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveService(tab)}
                    className={`px-3 py-1 text-[10px] font-medium rounded-full whitespace-nowrap transition-colors border ${activeService === tab ? 'bg-red-500 text-white border-red-500' : 'bg-transparent text-zinc-500 border-zinc-700'}`}
                  >
                    {SERVICE_TAB_LABELS[tab]}
                  </button>
                ))}
              </div>

              <AIConfigForm
                label={SERVICE_TAB_LABELS[activeService]}
                config={aiConfig.services?.[activeService] || aiConfig.unified}
                onChange={(next) => updateService(activeService, next)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
