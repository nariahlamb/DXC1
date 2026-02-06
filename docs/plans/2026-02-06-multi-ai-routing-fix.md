# Multi-AI Routing Split Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 把主叙事AI的工作负载拆分出去，让多AI模式下叙事与状态更新真正分流。

**Architecture:** 新增“叙事仅输出”管线与“状态微服务”管线：主叙事AI只产出 logs/shortTerm/action_options；通用状态更新由新 service `state` 生成 tavern_commands，和现有 world/social/npc/phone 一起并行。通过纯函数路由配置确保多AI模式可控、可测试。

**Tech Stack:** React + TypeScript, Vite, microservice queue, AI routing (`utils/aiDispatch.ts`, `utils/aiServices.ts`, `hooks/useGameLogic.ts`).

---

### Task 1: 明确多AI路由的纯函数与配置开关

**Files:**
- Modify: `types/ai.ts`
- Modify: `utils/aiDispatch.ts`
- Create: `utils/aiRouting.ts`
- Test: `tests/aiRouting.test.ts`

**Step 1: Write the failing test**

```ts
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
  writingConfig: { enableWordCountRequirement: false, requiredWordCount: 0, enableNarrativePerspective: false, narrativePerspective: 'third' }
};

describe('getAiRoutingProfile', () => {
  it('enables narrative-only pipeline when configured', () => {
    const profile = getAiRoutingProfile(base as any);
    expect(profile.storyOnlyNarrative).toBe(true);
    expect(profile.stateServiceEnabled).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: FAIL with module not found / function missing

**Step 3: Write minimal implementation**

```ts
export type StoryWorkloadMode = 'combined' | 'narrativeOnly';

export const getAiRoutingProfile = (settings: AppSettings) => {
  const mode = settings.aiConfig?.mode;
  const storyWorkloadMode = settings.aiConfig?.storyWorkloadMode ?? 'combined';
  return {
    isMicroserviceMode: mode === 'separate' || mode === 'unified',
    storyOnlyNarrative: mode === 'separate' && storyWorkloadMode === 'narrativeOnly',
    stateServiceEnabled: mode === 'separate'
  };
};
```

**Step 4: Run test to verify it passes**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add tests/aiRouting.test.ts utils/aiRouting.ts types/ai.ts

git commit -m "Fix AI: add routing profile for multi-AI"
```

---

### Task 2: 扩展 AI 配置支持 state service 与叙事管线

**Files:**
- Modify: `types/ai.ts`
- Modify: `components/game/modals/settings` (locate AI Services UI)

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { validateAiSettings } from '../utils/aiRouting';

describe('validateAiSettings', () => {
  it('requires state service config in narrativeOnly mode', () => {
    const errors = validateAiSettings({ aiConfig: { mode: 'separate', storyWorkloadMode: 'narrativeOnly', services: { state: { apiKey: '' } } } } as any);
    expect(errors).toContain('state');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: FAIL

**Step 3: Write minimal implementation**

- 在 `types/ai.ts` 增加:
  - `storyWorkloadMode?: 'combined' | 'narrativeOnly'`
  - `services.state: AIEndpointConfig`
- 在设置 UI 增加:
  - `Story Workload` 下拉选项（Combined / Narrative Only）
  - `State Service` 配置区块（provider, baseUrl, apiKey, modelId）

**Step 4: Run test to verify it passes**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add types/ai.ts components/game/modals/settings

git commit -m "Fix AI: expose state service + workload mode"
```

---

### Task 3: 新增 state service 角色与上下文

**Files:**
- Modify: `utils/aiServices.ts`
- Modify: `prompts/` (add `svc_state_service` module if needed)

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { buildServicePrompt } from '../utils/aiServices';

describe('state service prompt', () => {
  it('includes state role rules', () => {
    const prompt = buildServicePrompt('state', '[input]', { 当前日期: 'x' } as any, { promptModules: [] } as any);
    expect(prompt).toContain('状态更新');
    expect(prompt).toContain('tavern_commands');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: FAIL

**Step 3: Write minimal implementation**

- 在 `SERVICE_ROLE_RULES` 新增 `state` 规则：
  - 允许更新 `gameState.当前地点/游戏时间/任务/背包/战斗/剧情` 等通用状态
  - 禁止输出叙事文本
- 在 `buildServiceContext` 增加 `state` 分支，提供必要字段：`角色/任务/剧情/战斗/背包/社交简表`
- 如需独立提示词，新增 `svc_state_service` prompt 模块并接入 `resolveServicePrompt`

**Step 4: Run test to verify it passes**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add utils/aiServices.ts prompts/

git commit -m "Fix AI: add state service role/prompt"
```

---

### Task 4: 在交互管线中启用“叙事仅输出 + state service 指令”

**Files:**
- Modify: `hooks/useGameLogic.ts`
- Modify: `utils/aiGenerate.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { filterStoryCommands } from '../utils/aiRouting';

describe('filterStoryCommands', () => {
  it('drops story tavern_commands in narrativeOnly mode', () => {
    const result = filterStoryCommands([{ action: 'set', key: 'gameState.当前地点', value: 'x' }], true);
    expect(result).toEqual([]);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: FAIL

**Step 3: Write minimal implementation**

- 在 `handleAIInteraction`:
  - 读取 `getAiRoutingProfile(settings)`
  - 若 `storyOnlyNarrative`，则丢弃 `aiResponse.tavern_commands`
  - 生成 `state` service input 并 `enqueueMicroserviceTask('state', ...)`
- 在 `generateDungeonMasterResponse`:
  - 增加可选标志 `narrativeOnly`，将 prompt 中对 `tavern_commands` 的要求禁用

**Step 4: Run test to verify it passes**

Run: `npm test -- --run tests/aiRouting.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add hooks/useGameLogic.ts utils/aiGenerate.ts utils/aiRouting.ts

git commit -m "Fix AI: split narrative and state command pipeline"
```

---

### Task 5: 运行构建验证与记录

**Files:**
- Modify: `docs/fixes/contact-list-auto-exchange-fix.md` (记录修复说明)

**Step 1: Run build**

Run: `npm run build`
Expected: PASS

**Step 2: Update fix doc**

- 记录多AI路由拆分的原因、行为变化与回滚方式

**Step 3: Commit**

```bash
git add docs/fixes/contact-list-auto-exchange-fix.md

git commit -m "Fix Docs: document multi-AI routing split"
```

---

**Execution Handoff**

Plan complete and saved to `docs/plans/2026-02-06-multi-ai-routing-fix.md`. Two execution options:

1. Subagent-Driven (this session) - I dispatch fresh subagent per task, review between tasks, fast iteration
2. Parallel Session (separate) - Open new session with executing-plans, batch execution with checkpoints

Which approach?
