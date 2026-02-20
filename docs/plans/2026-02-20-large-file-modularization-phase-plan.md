# DXC 超大文件治理与模块化重构 Phase 计划（2026-02-20）

## 1. 背景与目标
- 背景：当前仓库存在超大参考文件与多处千行以上核心源码，导致检索慢、阅读成本高、变更风险高。
- 目标：先降低检索噪音，再按业务边界推进模块化重构，最终把核心改动控制在“可回归、可分批上线”的节奏。

## 2. 基线快照（本次扫描）

### 2.1 全仓大文件（节选）
- `docs/ref/sillytavern数据库脚本.js`（1.11 MB，20082 行）
- `docs/ref/酒馆助手脚本-DND沉浸式仪表盘 v1.9.0.json`（0.823 MB）
- `hooks/gameLogic/useGameLogicCore.ts`（0.432 MB，8728 行）
- `hooks/gameLogic/commands/allHandlers.ts`（0.204 MB，4503 行）
- `components/game/modals/SocialPhoneModal.tsx`（1617 行）
- `components/game/modals/SettingsModal.tsx`（1396 行）
- `utils/taverndb/tableProjection.ts`（1431 行）
- `utils/aiContext.ts`（1141 行）

### 2.2 优先重构清单（第一批）
1. `hooks/gameLogic/useGameLogicCore.ts`
2. `hooks/gameLogic/commands/allHandlers.ts`
3. `utils/taverndb/tableProjection.ts`
4. `utils/aiContext.ts`
5. `components/game/modals/SocialPhoneModal.tsx`
6. `components/game/modals/SettingsModal.tsx`

## 3. Phase 总览

| Phase | 主题 | 预估 | 依赖 |
|---|---|---|---|
| Phase 0 | 检索提速与噪音隔离 | 0.5d | 无 |
| Phase 1 | `useGameLogicCore` 主流程拆分 | 2-3d | Phase 0 |
| Phase 2 | `allHandlers` 领域化拆分 | 2-3d | Phase 1 |
| Phase 3 | `tableProjection` + `aiContext` 拆分 | 2-3d | Phase 2 |
| Phase 4 | Phone/Settings UI 模块化 | 2d | Phase 1 |
| Phase 5 | 第二批千行文件收口 | 1-2d | Phase 3,4 |
| Phase 6 | 全链路回归与性能验收 | 1d | Phase 5 |

## 4. 详细分解

## Phase 0：检索提速与噪音隔离
**目标**
- 降低日常检索被大体积参考文件污染的概率。
- 建立可重复的检索性能基线。

**关联代码/文件**
- `.gitignore`
- `.rgignore`（计划新增）
- `docs/ref/sillytavern数据库脚本.js`
- `docs/ref/酒馆助手脚本-DND沉浸式仪表盘 v1.9.0.json`
- `.tmp/`
- `.workflow/`

**交付物**
- 新增 `.rgignore`，默认排除纯参考大文件目录与临时目录。
- 基线记录：`rg --files`、关键关键词检索耗时（3 组样本）。

**验收标准**
- 日常检索命中以源码为主，参考资料默认不干扰。
- 同机同命令下，检索耗时较基线改善（目标 >= 30%，按样本中位数）。

---

## Phase 1：`useGameLogicCore.ts` 主流程拆分
**目标**
- 将“状态管理、AI 交互、手机流程、存档设置”解耦为子模块。
- 保持外部 Hook API 基本不变，先做内部重组。

**关联代码/文件**
- `hooks/gameLogic/useGameLogicCore.ts`
- `hooks/gameLogic/commandQueue.ts`
- `hooks/gameLogic/settings.ts`
- `hooks/gameLogic/state.ts`
- `hooks/gameLogic/time.ts`
- `hooks/gameLogic/microservice/commandGuard.ts`
- `hooks/gameLogic/microservice/inputBuilder.ts`
- `hooks/gameLogic/microservice/serviceRunner.ts`
- `utils/ai.ts`
- `utils/aiRouting.ts`
- `utils/storage/storageAdapter.ts`

**建议拆分产物**
- `hooks/gameLogic/core/defaults.ts`
- `hooks/gameLogic/core/useAiInteraction.ts`
- `hooks/gameLogic/core/usePhoneActions.ts`
- `hooks/gameLogic/core/usePlayerInput.ts`
- `hooks/gameLogic/core/usePersistence.ts`
- `hooks/gameLogic/core/useGameLogicState.ts`

**验收标准**
- `useGameLogicCore.ts` 只保留装配与导出，行数显著下降（目标 < 2500 行）。
- 现有入口调用方不需要大改（类型签名兼容）。

---

## Phase 2：`allHandlers.ts` 领域化拆分
**目标**
- 解决单文件承载“战斗/记忆/社交/手机/世界/任务/表行重建”的职责混杂问题。
- 与现有 `combatHandlers.ts`、`socialHandlers.ts`、`storageHandlers.ts` 对齐成真正的分域实现。

**关联代码/文件**
- `hooks/gameLogic/commands/allHandlers.ts`
- `hooks/gameLogic/commands/combatHandlers.ts`
- `hooks/gameLogic/commands/socialHandlers.ts`
- `hooks/gameLogic/commands/storageHandlers.ts`
- `hooks/gameLogic/commands/index.ts`
- `utils/taverndb/sheetRegistry.ts`

**建议拆分产物**
- `hooks/gameLogic/commands/domains/combat.ts`
- `hooks/gameLogic/commands/domains/memory.ts`
- `hooks/gameLogic/commands/domains/phoneForum.ts`
- `hooks/gameLogic/commands/domains/worldStoryQuest.ts`
- `hooks/gameLogic/commands/domains/npcInventory.ts`
- `hooks/gameLogic/commands/domains/sheetUpsertDelete.ts`
- `hooks/gameLogic/commands/rebuild/rebuildDispatch.ts`

**验收标准**
- `allHandlers.ts` 转为聚合入口（目标 < 1200 行）。
- 分域文件边界清晰，新增 Sheet 不再需要修改超长 `switch` 链。

---

## Phase 3：`tableProjection.ts` 与 `aiContext.ts` 拆分
**目标**
- 拆开“标准化、筛选、聚合、输出格式化、缓存”多重职责。
- 保证 memory/table retrieval 行为不回退。

**关联代码/文件**
- `utils/taverndb/tableProjection.ts`
- `utils/aiContext.ts`
- `utils/aiPrompt.ts`
- `utils/memory/memoryIndexProjection.ts`
- `utils/memory/memoryRetriever.ts`
- `utils/memory/tavernTableRetriever.ts`

**建议拆分产物**
- `utils/taverndb/projection/builders/*.ts`（按领域 builder）
- `utils/taverndb/projection/normalizers/*.ts`
- `utils/taverndb/projection/selectors/*.ts`
- `utils/aiContext/contextBuilders/*.ts`
- `utils/aiContext/memoryContextCache.ts`
- `utils/aiContext/retrievalOptions.ts`

**验收标准**
- `tableProjection.ts` 与 `aiContext.ts` 成为薄门面。
- `tests/memory/memoryContextCache.test.ts` 等关键测试保持通过。

---

## Phase 4：Phone/Settings UI 模块化
**目标**
- 将超大 Modal 拆分为容器层 + 视图层 + 状态逻辑 Hook。
- 降低 UI 变更时的回归半径。

**关联代码/文件**
- `components/game/modals/SocialPhoneModal.tsx`
- `components/game/modals/SettingsModal.tsx`
- `components/game/modals/social/CommsHubView.tsx`
- `components/game/modals/social/ContactsView.tsx`
- `components/game/modals/settings/SettingsAIServices.tsx`
- `components/game/modals/settings/SettingsContext.tsx`
- `components/game/views/SocialView.tsx`

**建议拆分产物**
- `components/game/modals/social/SocialPhoneShell.tsx`
- `components/game/modals/social/hooks/useSocialPhoneState.ts`
- `components/game/modals/social/views/*.tsx`
- `components/game/modals/settings/SettingsShell.tsx`
- `components/game/modals/settings/hooks/useSettingsForm.ts`
- `components/game/modals/settings/views/*.tsx`

**验收标准**
- `SocialPhoneModal.tsx`、`SettingsModal.tsx` 各自降到可维护体量（目标 < 700 行）。
- UI 行为与现状一致，核心交互不回归。

---

## Phase 5：第二批千行文件收口
**目标**
- 处理第一批完成后仍高复杂度的中大型文件。

**关联代码/文件**
- `components/game/CenterPanel.tsx`
- `components/game/modals/MemoryModal.tsx`
- `components/game/views/SocialView.tsx`
- `components/game/CombatPanel.tsx`
- `components/GameInterface.tsx`

**交付物**
- 统一容器/视图拆分模式。
- 关键组件共享逻辑沉淀到 `hooks/` 或 `utils/`。

**验收标准**
- 上述文件大多降到 < 600-800 行区间。
- 页面刷新、切换、交互性能无明显下降。

---

## Phase 6：全链路回归与性能验收
**目标**
- 确保重构后的功能等价与检索效率改进可证据化。

**关联代码/命令**
- `npm test`
- `npx tsc --noEmit`
- `npm run build`
- `rg --files`
- `rg --line-number "关键词" hooks components utils`

**验收标准**
- 测试、构建、类型检查全部通过。
- 检索耗时相较 Phase 0 基线达到预期改善。
- 重构范围内无高优先级回归缺陷。

## 5. 执行策略与提交建议
- 每个 Phase 独立分支与独立 PR，避免超大变更包。
- 每个 Phase 至少包含：目标、变更清单、验证证据、回滚点。
- 建议提交前缀：
  - `refactor: Phase X <简述>`
  - `chore: Phase 0 检索噪音治理`

## 6. 风险与应对
- 风险：核心 Hook/命令分发重构易引入隐式行为变化。
- 应对：优先做“门面不变、内部迁移”；每 Phase 都跑最小回归。
- 风险：UI 拆分引发状态同步问题。
- 应对：先抽离 state hook，再拆视图组件，保持 props 单向流。

## 7. 里程碑建议
- M1（Phase 0-1 完成）：检索明显提速，主流程可读性提升。
- M2（Phase 2-3 完成）：命令与上下文核心层完成领域化。
- M3（Phase 4-6 完成）：UI 模块化收口并完成全链路验收。
