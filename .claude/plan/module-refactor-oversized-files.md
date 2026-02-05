# 📋 实施计划：大型模块拆分与模块化重构

**目标**：将当前超大/上帝文件拆分为职责清晰、易维护的模块，降低耦合、减小回归风险，并保持现有对外 API/props 兼容。

**来源与会话**：
- Codex 分析会话: `019c2af4-60b6-7870-89ba-60c488936b79`
- Gemini 分析会话: `79caafc7-c9b0-4dbd-8aa0-e431474bc03f`

## 现状热点（行数/职责）
- `hooks/useGameLogic.ts` ~2300 行：状态初始化、AI 交互、命令队列、微服务、Phone/World/Memory/存档等全部耦合。
- `utils/ai.ts` ~1580 行：prompt 组装、上下文模块、JSON 修复、服务请求、思维抽取、响应解析。
- `components/GameInterface.tsx` ~635 行：桌面/移动布局 + 20+ modals + 业务 glue。
- `components/game/CenterPanel.tsx` ~666 行：日志渲染、工具条、战斗切换、头像上传、输入耦合。
- `components/game/center/GameInput.tsx` ~166 行：输入框 + 指令队列 UI。
- `utils/itemUtils.ts` ~139 行：聚焦、暂不拆。

## 约束
- 不改变对外 API/props/返回值形状（保持编译/运行兼容）。
- 拆分优先“抽取+重导出”而非大改调用端。
- 每步后可单独编译验证；尽量最小行为漂移。

## 总体策略（推荐路线 Option A + 轻量 UI 解耦）
1) 先拆纯工具（`utils/ai.ts`），通过 Facade 重导出，最小化调用变更。
2) 再拆逻辑核心（`useGameLogic.ts`）为领域子 hook，主 hook 仅编排。
3) 最后拆 UI 组合文件（`GameInterface`/`CenterPanel`/`GameInput`），先抽独立子组件与管理器。

## 详细步骤
### Phase 1：拆 `utils/ai.ts` → Facade
- 新文件（放 `utils/` 顶层，避免与 `ai.ts` 路径冲突）：
  - `aiDefaults.ts`：`DEFAULT_PROMPT_MODULES`、`DEFAULT_MEMORY_CONFIG`
  - `aiThinking.ts`：思维抽取/合并 (`extractThinkingBlocks`/`mergeThinkingSegments`/`normalizeThinkingField`)
  - `aiJson.ts`：`parseAIResponseText` 及 JSON 修复/提取/补括号、`extractServiceCommands`
  - `aiContext.ts`：各类 context 构造器（social/map/task/world/phone/combat/memory/inventory 等）
  - `aiPrompt.ts`：`generateSingleModuleContext`、`assembleFullPrompt`、`assemblePhonePrompt`
  - `aiDispatch.ts`：`resolveServiceConfig`、`dispatchAIRequest`
  - `aiServices.ts`：`SERVICE_BASE_PROMPT`、`SERVICE_ROLE_RULES`、`buildServiceContext`/`buildServicePrompt`/`generateServiceCommands`
  - `aiGenerate.ts`：`generateMemorySummary`、`generateDungeonMasterResponse`、`generatePhoneResponse`、`generateWorldInfoResponse`
- `utils/ai.ts` 变为 Facade：仅 `export *` 这些新模块，保留原默认导出/命名导出接口。
- 风险缓解：每搬一块即编译；注意避免 `aiGenerate` 反向依赖 `aiPrompt` 形成循环。

### Phase 2：拆 `hooks/useGameLogic.ts` → 领域子 hook
- 新目录：`hooks/gameLogic/`
- 拆分建议：
  - `state.ts`：初始化/迁移/派生属性（`ensureDerivedStats` 等）
  - `settings.ts`：默认设置合并、本地存储读写
  - `commandQueue.ts`：`addToQueue/removeFromQueue/consume` 及去重/冲突规则
  - `memorySummary.ts`：记忆摘要申请/确认/应用，调用 `generateMemorySummary`
  - `aiInteraction.ts`：核心 AI 流程（流式、tavern_commands、phone_sync_plan 入队、AbortController）
  - `phone.ts`：Phone 消息/帖子/线程、`handleWaitForPhoneReply` 等
  - `world.ts`：`handleWorldInfoUpdate`/`handleSilentWorldUpdate` + 微服务队列
  - `combat.ts`：`handlePlayerAction`、耐久/行动文本
  - `logs.ts`：日志编辑/删除/用户重写
  - `saves.ts`：保存/读取（manual/auto）
  - （可选）`microservices.ts`：队列封装与优先级
- `useGameLogic` 最终形态：编排器，聚合子 hook 返回，保持原返回字段名/结构。
- 风险缓解：保留原 effect 依赖；子模块通过注入接口协作，避免交叉 import。

### Phase 3：拆 UI 组合文件
#### 3.1 `components/GameInterface.tsx`
- 新目录 `components/game/interface/`（命名避免冲突）。
- 新组件：
  - `useGameInterfaceController.ts`：viewMode/activeModal/mobileTab/handlers。
  - `DesktopLayout.tsx` & `MobileLayout.tsx`：布局与导航壳。
  - `GameModals.tsx`：集中渲染全部 modals（接受 `activeModal` 与 handler 映射）。
  - （可选）`inventoryActions.ts`：装备/使用/卸下队列 glue。
- 原文件保留为入口：拉取 `useGameLogic`，调用 controller，拼装 Desktop/Mobile + GameModals。

#### 3.2 `components/game/CenterPanel.tsx`
- 新组件/Hook：
  - `useLogViewport.ts`：滚动、turn 跳转、streaming 视窗。
  - `LogToolsMenu.tsx`：搜索/跳转/回到底部。
  - `QuickActionsBar.tsx`：横向 action options（将内联样式移出）。
  - `TurnDivider.tsx`、`TurnThinking.tsx`：内联子组件外提。
  - `CombatShortcut.tsx`（可选）：切换战斗 UI。
  - `useAvatarUpload.ts`：压缩上传封装。
- `CenterPanel` 只负责组合。

#### 3.3 `components/game/center/GameInput.tsx`
- 新组件：
  - `CommandQueueBar.tsx`：指令队列 chips + remove。
  - （可选）`InputBar.tsx`：输入框 + 提交/停止/重掷。
  - （可选）`useDesktopAutofocus.ts`：封装桌面自动聚焦。

### Phase 4：验收与后续
- 导入路径检查：确认 `utils/ai` Facade 导出完整；`useGameLogic` 返回字段未变。
- 可选：为 `aiJson`/`aiThinking` 补最小单测或脚本；跑 `npm run build`/`npx tsc --noEmit`。

## 迁移顺序（推荐最小风险）
1) `utils/ai.ts` 拆分（先 `aiJson`+`aiThinking`，再 `aiPrompt`/`aiDispatch`，最后 `aiGenerate`）。
2) `useGameLogic`：先抽纯 helper（state/queue/settings），再拆 AI/Phone/World 领域，最后主 hook 编排瘦身。
3) UI：
   - 抽 `GameModals.tsx`（低风险最大减重）。
   - 抽 `TurnDivider`/`TurnThinking`/`QuickActionsBar`/`LogToolsMenu`。
   - 抽 `CommandQueueBar`，精简 `GameInput`。
4) （可选）再考虑引入 Context/Provider 以减少 props drilling；先确保拆分后性能可接受。

## 风险与缓解
- 循环依赖：保持 `aiGenerate` 只依赖 `aiPrompt/aiDispatch/aiJson`；子 hook 间通过接口而非直接 import。
- Hook 依赖数组：搬迁 effect 时保持依赖不变；必要时加入 ESLint/ts 检查。
- 行为漂移：确保 prompt 拼接顺序、模块启用逻辑、phone/world enqueue 时机未改。

## 验收清单
- [ ] `npm run build` 或 `npx tsc --noEmit` 通过
- [ ] 关键交互手测：发送指令、流式输出、Phone 回复、World 更新、战斗动作
- [ ] UI：桌面/移动布局与 modals 正常打开；日志滚动/跳转/搜索正常；指令队列显示/可移除

## 执行提示
- 执行命令：
```
/ccg:execute .claude/plan/module-refactor-oversized-files.md
```
- 复用会话：
  - CODEX_SESSION: `019c2af4-60b6-7870-89ba-60c488936b79`
  - GEMINI_SESSION: `79caafc7-c9b0-4dbd-8aa0-e431474bc03f`
