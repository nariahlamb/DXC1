# BATTLE_DND_MAP_UI_SUMMARY

## 1) 概述
- 战斗 UI 现于 CombatPanel 与 CenterPanel 同时展示骰池、结构化可选行动、遭遇信息与日志摘要/大纲，统一视图便于玩家快速决策。

## 2) 范围
- 先攻时间线、战斗阶段提示（含地图缺失提醒）。
- 行动选项的结构化渲染与默认启用开关。
- prompts 指令/模式更新（set_initiative 强制输出），对应 commands/schema/logic 同步。

## 3) 关键变更
- BattleTimeline 显示先攻顺序；BattleStage 在缺失地图时提示玩家/DM。
- CombatPanel 与 CenterPanel 展示：骰池、可选行动（名称/描述/类型/消耗）、遭遇、日志摘要/大纲。
- ActionOptions 支持结构化对象（名称/描述/类型/消耗），`enableActionOptions` 默认开启。
- prompts 侧强制 AI 输出 `set_initiative`；`commands/schema/logic` 已对齐。

## 4) 影响文件
- components/game/CombatPanel.tsx
- components/combat/BattleStage.tsx
- components/game/CenterPanel.tsx
- components/GameInterface.tsx
- types/ai.ts
- hooks/useGameLogic.ts
- hooks/useAppSettings.ts
- prompts/logic.ts
- prompts/commands.ts
- prompts/schema.ts

## 5) 验证步骤
- 进入战斗流程时，AI 响应需包含：`set_map_visuals`、`upsert_battle_map_rows`、`set_initiative`。
- 确认 UI 同时显示骰池、结构化行动选项、遭遇、日志摘要/大纲；BattleStage 在无地图时出现提示；BattleTimeline 展示先攻。
- 运行：`npx tsc --noEmit`（确保无新增类型错误）。

## 6) 已知限制
- 需 AI 实际输出地图与先攻数据才可见对应展示。
- 骰池当前仅只读展示。
- 行动选项尚未绑定具体执行逻辑，仅回填输入供后续处理。
