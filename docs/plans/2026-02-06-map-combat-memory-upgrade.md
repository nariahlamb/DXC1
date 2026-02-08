# 地图/战斗判定/记忆存储 升级实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 让 DXC 在 UI 层明显体现“地图动态绘制、战斗判定可视化、记忆数据库化分层”，并与 `docs/ref` 参考方法论对齐。

**Architecture:** 保持现有 `AI -> tavern_commands -> processTavernCommands -> GameState -> UI` 主链不变，新增统一的地图视图模型、战斗结算展示层、存储适配层（IndexedDB + localStorage fallback）。优先做“可见变化”（地图与战斗 UI），再做“可持续能力”（记忆与存储分层）。

**Tech Stack:** React + TypeScript + Vite + Vitest + Zod + IndexedDB API

---

## 0. 当前基线（已实现 vs 缺口）

### 已实现
- 日常地图三层结构（macro/mid/small + layout）已可渲染：`components/game/modals/MapModal.tsx`
- 战斗地图与卡片双模式、先攻轨道、骰池列表已存在：`components/combat/BattleStage.tsx`, `components/game/CombatPanel.tsx`
- TavernDB 扩展指令路由与校验已接入：`hooks/useGameLogic.ts`, `hooks/gameLogic/extendedCommands.ts`, `utils/contracts.ts`
- 记忆 S->M / M->L 总结链路已实现：`hooks/gameLogic/memorySummary.ts`

### 主要缺口
- 日常地图与战斗地图是“功能可用”，但视觉与交互层未形成统一体验（中/小视图联动不足，移动端地图仍偏简化）。
- 骰子/判定是“结果展示”，缺少“过程可视化”（命中、抗性、伤害拆解、行动结算流水）。
- 记忆与存档仍以 `localStorage` 为主，尚未采用数据库脚本式分层存储。

---

## 1. 目标拆分（按优先级）

1. **P0 地图可见升级**：中视图/小视图/战斗视图体验统一，AI 动态绘图效果可见。
2. **P0 战斗判定可见升级**：骰池与战斗结算从“静态列表”升级为“可追踪流程”。
3. **P1 记忆存储升级**：引入数据库分层存储与迁移机制，保障容量与可维护性。
4. **P1 规范收口**：命令命名、schema、文档与测试同步。

---

## 2. 实施任务清单（Decision-Complete）

### Task 1: 建立地图统一视图模型（Daily/Combat 桥接）

**Files:**
- Create: `utils/mapViewModel.ts`
- Modify: `components/game/modals/MapModal.tsx`
- Modify: `components/mobile/MobileMapView.tsx`
- Modify: `components/combat/BattleStage.tsx`
- Modify: `types/world.ts`

**Step 1: 定义统一 MapViewModel 类型**
- 抽象 `WorldMapData` + `BattleMapRow/MapVisuals` 到统一输入，包含：层级、锚点、渲染模式、坐标系信息。

**Step 2: MapModal 接入 ViewModel**
- 把 `macro/mid/small` 切换与 `layout` 渲染入口迁移为 ViewModel 驱动，减少分支散落。

**Step 3: MobileMapView 接入同一模型**
- 移动端不再用“简化占位逻辑”，与 PC 保持同一数据路径。

**Step 4: BattleStage 接入坐标桥接**
- 支持将战斗坐标映射到统一地图锚点（后续为日常/战斗切换做准备）。

**Step 5: 验证**
- Run: `npm run build`
- Expected: 构建通过，地图相关组件类型无新增错误。

---

### Task 2: 实现“世界模拟 AI -> 地图绘制”闭环增强

**Files:**
- Modify: `prompts/world.ts`
- Modify: `prompts/commands.ts`
- Modify: `prompts/schema.ts`
- Modify: `utils/contracts.ts`
- Modify: `hooks/useGameLogic.ts`

**Step 1: 收紧地图指令协议**
- 在 `schema/commands` 明确 map-delta 输出结构（新增点、更新点、层级关联）。

**Step 2: 增加地图命令校验**
- 在 `utils/contracts.ts` 增加对应 Zod schema，保证 `macro/mid/small/layout` 结构完整。

**Step 3: 在 useGameLogic 中增加 map-delta 处理入口**
- 将地图变更指令在 `processTavernCommands` 中做显式分支与错误日志。

**Step 4: 回归现有动态绘制提示词**
- 对齐 `P_DYN_MAP` 与 `P_MAP_DISCOVERY`，避免 AI 产出不兼容数据。

**Step 5: 验证**
- Run: `npm run test -- --runInBand`
- Run: `npm run build`
- Expected: 指令校验相关测试通过；构建通过。

---

### Task 3: 地图 UI 视觉升级（中视图/小视图/战斗）

**Files:**
- Modify: `components/game/map/LocalMapSVG.tsx`
- Modify: `components/game/map/hooks/useMapRender.ts`
- Modify: `utils/mapCanvas.ts`
- Modify: `components/combat/map/TacticalGrid.tsx`
- Modify: `components/combat/map/MapEntityToken.tsx`

**Step 1: 小地图布局可视元素增强**
- 为 `LocalMapSVG` 增加区域语义层（房间类型、入口高亮、NPC/玩家层级标识）。

**Step 2: 中视图渲染增强**
- 在 `mapCanvas` 加入“关键点标签优先级 + 视野内裁剪 + 层级样式”。

**Step 3: 战斗视图视觉一致性**
- TacticalGrid 与日常地图统一网格语义、色彩规则与状态叠层。

**Step 4: Token 状态强化**
- `MapEntityToken` 增加状态角标（受伤/倒地/死亡/隐身/控制）。

**Step 5: 验证**
- 手测：打开地图（macro->mid->small）与战斗面板，确认视觉一致。
- Run: `npm run build`

---

### Task 4: 骰子与战斗判定 UI 流水化

**Files:**
- Create: `components/combat/CombatResolutionPanel.tsx`
- Modify: `components/game/CombatPanel.tsx`
- Modify: `components/combat/BattleTimeline.tsx`
- Modify: `hooks/gameLogic/extendedCommands.ts`
- Modify: `types/extended.ts`

**Step 1: 扩展判定数据结构**
- 为结算 UI 增加 `rollEvents` / `resolutionEvents` 结构（最小字段：来源、检定类型、骰值、修正、结果）。

**Step 2: 扩展命令处理**
- 在 `extendedCommands` 中允许写入/追加判定事件（不破坏现有命令）。

**Step 3: 新建 CombatResolutionPanel**
- 显示命中检定、伤害计算、抗性/减伤、最终 HP 变化。

**Step 4: 接入 CombatPanel + Timeline**
- `BattleTimeline` 增加“当前行动者 + 最近判定事件”可视条。

**Step 5: 验证**
- Run: `npm run test`
- Run: `npm run build`
- Expected: 战斗面板出现新的判定模块且不影响旧流程。

---

### Task 5: 记忆存储分层（数据库脚本思路）

**Files:**
- Create: `utils/storage/storageAdapter.ts`
- Create: `utils/storage/indexedDbStore.ts`
- Create: `utils/storage/localStore.ts`
- Modify: `hooks/useGameLogic.ts`
- Modify: `hooks/useAppSettings.ts`
- Modify: `components/game/modals/SettingsModal.tsx`

**Step 1: 定义 StorageAdapter 接口**
- 分仓：`settings` / `saves` / `memory` / `mapSnapshots`。

**Step 2: 实现 IndexedDB 主存储 + localStorage fallback**
- 失败自动降级，保证可运行。

**Step 3: 接管 useGameLogic 的 save/load**
- 迁移 `manualSave/loadGame/autoSave` 读写入口。

**Step 4: 接管 memorySummary 结果持久化**
- S->M/M->L 的结果落入 memory 仓，支持恢复。

**Step 5: 存储维护 UI 对齐**
- Settings 存储统计适配新后端（local + idb 汇总）。

**Step 6: 验证**
- 手测：刷新后存档/记忆保留。
- Run: `npm run build`

---

### Task 6: 数据迁移与兼容策略

**Files:**
- Create: `utils/storage/migrations/v1LocalToIdb.ts`
- Modify: `hooks/useGameLogic.ts`
- Modify: `components/Home.tsx`

**Step 1: 实现一次性迁移脚本**
- 首次启动扫描 `danmachi_save_*` 与 settings key，迁移后打版本标记。

**Step 2: 兼容读取策略**
- 若 IDB 无数据则回退 local；若都存在优先 IDB（按 timestamp）。

**Step 3: 安全回滚**
- 迁移失败不删除 local 数据。

**Step 4: 验证**
- 构造旧数据快照，验证迁移后可继续开局与读档。

---

### Task 7: 测试补齐（最小但关键）

**Files:**
- Create: `tests/map/mapViewModel.test.ts`
- Create: `tests/commands/mapDeltaCommands.test.ts`
- Create: `tests/combat/combatResolutionPanel.test.tsx`
- Create: `tests/storage/storageAdapter.test.ts`

**Step 1: MapViewModel 测试**
- 覆盖层级切换、坐标映射、空数据回退。

**Step 2: map-delta 命令测试**
- 覆盖合法输入、缺字段、非法层级关联。

**Step 3: 战斗判定 UI 测试**
- 覆盖判定事件渲染与空态行为。

**Step 4: 存储适配器测试**
- 覆盖主存储失败时 fallback。

**Step 5: 验证**
- Run: `npm run test`
- Run: `npm run build`

---

### Task 8: 文档与验收交付

**Files:**
- Modify: `DEVREADME.md`
- Modify: `README.md`
- Create: `docs/ref/REF_ASSET_GUARDRAIL.md`

**Step 1: 写入数据流图**
- `world simulation -> commands -> state -> UI`。

**Step 2: 写入安全边界**
- 明确 `docs/ref/战斗推进v1-1.json` 仅可抽取规则，不可复用越权 prompt。

**Step 3: 写入用户可见变化说明**
- 地图、战斗判定、记忆存储升级项一览。

**Step 4: 最终验证**
- Run: `npm run test`
- Run: `npm run build`

---

## 3. 里程碑与验收标准

### Milestone A（地图）
- 日常 `macro/mid/small` 与战斗地图体验一致，移动端不再是简化占位。

### Milestone B（战斗）
- 玩家能看到“骰值 -> 修正 -> 命中/伤害 -> 结果”的完整链路。

### Milestone C（记忆）
- 记忆/存档读写默认走 IDB，localStorage 仅 fallback。

### 全局 Done Definition
- `npm run test` 通过。
- `npm run build` 通过。
- 无破坏现有 `tavern_commands` 的兼容性回归。

---

## 4. 风险与回避

1. **风险：AI 地图输出结构漂移**
- 回避：强 schema + 命令校验 + fallback。

2. **风险：移动端地图性能下降**
- 回避：按缩放等级降采样，限制标签密度。

3. **风险：存储迁移导致旧档丢失**
- 回避：双写窗口 + 回滚开关 + 迁移失败不删旧数据。

---

## 5. 建议提交粒度（执行阶段）

1. `feat(map): unify map view model across daily/combat`
2. `feat(map): add AI map-delta contract and validation`
3. `feat(combat): add combat resolution timeline panel`
4. `feat(storage): introduce indexeddb adapter with fallback`
5. `test: add map/combat/storage regression coverage`
6. `docs: update map combat memory architecture and guardrails`

