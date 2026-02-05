# Functional Debug Sweep Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在不涉及 UI/UX 美化的前提下，针对功能层面并发排查与修复：状态/数据一致性、AI 指令管线、核心玩法逻辑。

**Architecture:** 三条并发泳道独立推进（A 状态/数据、B 指令管线、C 玩法逻辑），统一使用缺陷记录格式与回归清单。每个问题必须可复现、可验证、可回归。

**Tech Stack:** Vite + React + TypeScript, Zod, hooks/gameLogic, utils/ai* 管线, TavernDB 扩展。

---

## Scope & Non-Goals

- Scope: GameState/Schema 对齐、指令解析与分发、物品/战斗核心逻辑、运行时稳定性。
- Non-Goals: UI/UX 样式、布局、动画、文案润色（除非阻塞功能验证）。

---

## Parallel Swimlanes (并发泳道)

- Lane A: 状态/数据一致性
- Lane B: AI/指令管线
- Lane C: 核心玩法逻辑

---

### Task 1: Shared Preflight Snapshot (所有泳道先做)

**Files:**
- Read: `types/gamestate.ts`
- Read: `utils/contracts.ts`
- Read: `hooks/useGameLogic.ts`
- Read: `utils/aiJson.ts`

**Step 1: Run typecheck baseline**

Run: `npx tsc --noEmit`
Expected: 0 errors (否则记录为 P1/P0)。

**Step 2: Capture build baseline (optional)**

Run: `npm run build`
Expected: build success; warnings recorded.

**Step 3: Record baseline**

记录当前错误列表、影响模块、是否阻塞后续验证。

---

## Lane A — 状态/数据一致性

### Task 2: GameState ↔ Schema Alignment Matrix

**Files:**
- Read: `types/gamestate.ts`
- Read: `types/extended.ts`
- Read: `utils/contracts.ts`
- Read: `prompts/schema.ts`
- Read: `components/game/modals/schemaDocs.ts`

**Step 1:** 列出 `GameState` 的核心字段与 TavernDB 扩展字段（含 optional）。

**Step 2:** 对照 `prompts/schema.ts` 与 `schemaDocs.ts` 的字段路径，标记缺失/多余/命名不一致。

**Step 3:** 对照 `utils/contracts.ts` 的 Zod Schema，标记与 TS 类型不一致的字段。

**Step 4:** 在 Issue Log 记录所有不一致条目，并标注是否影响 AI 输出或运行时。

### Task 3: TavernDB 扩展字段校验与合并路径

**Files:**
- Read: `utils/contracts.ts`
- Read: `hooks/gameLogic/extendedCommands.ts`
- Read: `types/extended.ts`
- Read: `types/combat.ts`

**Step 1:** 核对 `EncounterRow/DicePool/ActionOptions/LogSummary/LogOutline` 的 Schema 是否与 TS 类型一致。

**Step 2:** 核对每个扩展指令是否调用 `validateSchema` 并遵循“部分更新/按 id 合并”的逻辑。

**Step 3:** 人工构造最小样例指令（含缺字段/多字段/错误类型）验证“只告警不崩溃”。

**Step 4:** 记录任何 schema/merge 逻辑导致的数据丢失或污染。

### Task 4: updateStateByPath 路径规范化与容错

**Files:**
- Read: `hooks/useGameLogic.ts`

**Step 1:** 检查 `updateStateByPath` 的路径映射规则（character/inventory/confidants/time/location）。

**Step 2:** 设计 5 条边界路径指令（中间对象缺失、数组索引、中文/英文别名混用）。

**Step 3:** 验证返回错误是否被捕获、是否阻断流程、是否有明确日志。

**Step 4:** Issue Log 记录“路径错误但静默失败”的场景（P1）。

---

## Lane B — AI/指令管线

### Task 5: AI JSON 解析与修复策略验证

**Files:**
- Read: `utils/aiJson.ts`
- Read: `utils/aiGenerate.ts`
- Read: `utils/aiServices.ts`

**Step 1:** 准备 3 份故意损坏的 JSON（缺括号、尾逗号、夹杂叙事文本）。

**Step 2:** 走 `parseAIResponseText` 解析链路，确认 `repairNote` 是否正确回传。

**Step 3:** 验证解析失败时 `logs` 会产生 system 级错误且 `tavern_commands` 为空。

**Step 4:** 记录“修复成功但字段缺失”的边界行为。

### Task 6: Command Normalization & Dispatch

**Files:**
- Read: `hooks/useGameLogic.ts`
- Read: `hooks/gameLogic/extendedCommands.ts`
- Read: `utils/contracts.ts`

**Step 1:** 验证 action/key 的归一化逻辑（action/type/command + key/path）。

**Step 2:** 构造缺 action/key 的指令，确认会告警但不崩溃。

**Step 3:** 验证“扩展指令不匹配”时是否正确回落到 `updateStateByPath`。

**Step 4:** 记录任何“指令被吞掉但无日志”的场景（P1）。

### Task 7: Microservice 命令队列（仅当启用）

**Files:**
- Read: `hooks/useGameLogic.ts`
- Read: `utils/aiServices.ts`
- Read: `utils/aiDispatch.ts`

**Step 1:** 验证 `enqueueMicroserviceTask` 是否在非微服务模式正确短路。

**Step 2:** 验证 `setDebugLast` 保存 `tavern_commands/rawResponse/repairNote`。

**Step 3:** 记录“空返回/空命令”对主流程的影响。

---

## Lane C — 核心玩法逻辑

### Task 8: 物品指令队列 → 预览状态一致性

**Files:**
- Read: `components/GameInterface.tsx`
- Read: `hooks/gameLogic/commandQueue.ts`
- Read: `utils/previewState.ts`
- Read: `utils/itemUtils.ts`
- Read: `types/item.ts`

**Step 1:** 验证 Equip/Unequip/Use 指令的 `itemId/itemName` 追踪策略。

**Step 2:** 用“无 id / 名称重复 / 数量为 1”样例验证预览状态是否正确更新。

**Step 3:** 验证 `getDefaultEquipSlot` 对武器/防具的默认槽位是否一致。

**Step 4:** Issue Log 记录“预览正确但真实状态不同步”的案例。

### Task 9: 物品类型与分类归一化

**Files:**
- Read: `utils/itemUtils.ts`
- Read: `types/item.ts`

**Step 1:** 核对 `getItemCategory` 与 `ensureTypeTag` 的中文/英文映射覆盖面。

**Step 2:** 检查“未知类型”是否被错误归类（当前 fallback 为 loot）。

**Step 3:** 记录“类型映射导致装备/消耗品行为错误”的案例。

### Task 10: 战斗状态流转与数据归一化

**Files:**
- Read: `hooks/useGameLogic.ts`
- Read: `hooks/gameLogic/state.ts`
- Read: `types/combat.ts`
- Read: `adapters/combatAdapter.ts`

**Step 1:** 验证 `战斗.是否战斗中` 从 true→false 时清理逻辑是否完整。

**Step 2:** 验证 `normalizeCombatState` 对 null/单对象/数组三种输入的兼容性。

**Step 3:** 记录“战斗结束后敌方/战斗记录残留”的问题。

---

## Shared Regression Checklist (所有泳道合并后执行)

1. 新开局 → 基础状态齐全（GameState 核心字段存在，未出现 undefined）。
2. 指令队列：装备/卸下/使用物品后，背包数量与装备槽位一致。
3. AI JSON 解析失败时：不崩溃、提示清晰、tavern_commands 为空。
4. 战斗开始/结束：敌方、战斗记录、战斗视觉字段状态正确。
5. 运行 `npx tsc --noEmit` 确保无新增类型错误。

---

## Issue Log Template

| ID | Lane | Severity | Symptom | Repro Steps | Expected | Actual | Suspected File | Regression Check |
|----|------|----------|---------|------------|----------|--------|----------------|------------------|

Severity:
- P0: 崩溃/数据丢失
- P1: 逻辑错误/状态污染
- P2: 次要逻辑偏差
