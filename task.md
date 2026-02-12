# DXC 表格驱动全面重构 Task 清单

目标：将 DXC 从“`GameState` 变量主导 + 表格投影”重构为“表格主导 + 各模块映射”，且不保留旧存档兼容层。

## 优先级定义
- `P0`：不做会持续返工/继续出现双轨数据。
- `P1`：核心体验与主流程。
- `P2`：增强能力。
- `P3`：优化与治理。

## 可继续表格化项（按重要度排序）
| 排名 | 领域 | 建议表名 | 优先级 |
|---|---|---|---|
| 1 | 命令与状态写入统一 | `SYS_CommandAudit`, `SYS_TransactionAudit`, `SYS_ValidationIssue` | P0 |
| 2 | 经济流水落地为一等表 | `ECON_Ledger` | P0 |
| 3 | 手机通信核心 | `PHONE_Device`, `PHONE_Contacts`, `PHONE_Threads`, `PHONE_Messages`, `PHONE_Pending` | P1 |
| 4 | 论坛/公共内容 | `FORUM_Boards`, `FORUM_Posts`, `FORUM_Replies`, `PHONE_Moments` | P1 |
| 5 | 世界动态 | `WORLD_News`, `WORLD_Rumors`, `WORLD_NpcTracking`, `WORLD_Denatus`, `WORLD_WarGame` | P1 |
| 6 | 剧情与契约 | `STORY_Mainline`, `STORY_Triggers`, `STORY_Milestones`, `CONTRACT_Registry` | P1 |
| 7 | 地图与地点元数据 | `MAP_SurfaceLocations`, `MAP_DungeonLayers`, `MAP_MacroLocations`, `MAP_MidLocations` | P2 |
| 8 | NPC 关系/记忆细分 | `NPC_RelationshipEvents`, `NPC_LocationTrace`, `NPC_InteractionLog` | P2 |
| 9 | 任务扩展追踪 | `QUEST_Objectives`, `QUEST_ProgressLog` | P2 |
| 10 | 规则库治理 | `SYS_SheetSchemaVersion`, `SYS_MappingRegistry` | P3 |

## 分解 Task

### P0 基线（先切断双轨根因）
| ID | 优先级 | 任务 | 关键文件 | 依赖 | 验收标准 |
|---|---|---|---|---|---|
| TBL-001 | P0 | 定义“表格为 SSOT”与域映射注册（模块->sheet->主键） | `types/taverndb.ts`, `utils/taverndb/sheetRegistry.ts`, `docs/plans/*` | 无 | 映射表可枚举所有核心域且可被代码读取 |
| TBL-002 | P0 | 增加 `TableStore`（行级 CRUD + 索引）替代散落写入 | `utils/taverndb/tableStore.ts`(new), `types/gamestate.ts` | TBL-001 | 支持 upsert/delete/select，单测通过 |
| TBL-003 | P0 | `processTavernCommands` 改为“仅表格 action 写业务数据” | `hooks/useGameLogic.ts`, `types/ai.ts` | TBL-002 | 业务路径不再走 `set/add/push/delete` |
| TBL-004 | P0 | 对 `updateStateByPath` 上保护阀（只允许 UI 临时字段） | `hooks/useGameLogic.ts` | TBL-003 | 业务字段 path 写入会报错并入系统日志 |
| TBL-005 | P0 | 命令协议收口：移除/弃用通用 path action | `types/ai.ts`, prompt 相关文件 | TBL-004 | AI 输出 action 仅来自白名单表格命令 |
| TBL-006 | P0 | 事务层升级：基于 sheet patch 的原子提交 | `utils/taverndb/turnTransaction.ts` | TBL-002 | 批次失败整批回滚，审计日志可追踪 |
| TBL-007 | P0 | 新增 `ECON_Ledger` 到 registry + 投影 + UI | `utils/taverndb/sheetRegistry.ts`, `utils/taverndb/tableProjection.ts`, `components/game/modals/MemoryModal.tsx` | TBL-001 | Memory 面板可直接查看流水表，不靠旁路字段 |
| TBL-008 | P0 | 经济写入统一走 ledger command，不再隐式 diff 注入 | `utils/state/economicLedger.ts`, `hooks/useGameLogic.ts` | TBL-007 | 所有资金变化都存在显式 ledger 命令来源 |
| TBL-009 | P0 | 旧记忆压缩链停用或降级为只读（不再主导检索） | `hooks/gameLogic/memorySummary.ts`, `utils/aiContext.ts` | TBL-003 | 主检索仅走表格召回，旧 memory 可选回退 |
| TBL-010 | P0 | 为现有 20 表补全“写入 handler”而非仅投影 | `hooks/gameLogic/extendedCommands.ts`, `utils/contracts.ts` | TBL-003 | 每张核心表至少有一个可写 action |

### P1 主流程（手机/论坛/世界/剧情）
| ID | 优先级 | 任务 | 关键文件 | 依赖 | 验收标准 |
|---|---|---|---|---|---|
| TBL-011 | P1 | 手机设备/联系人/线程/消息/待发送五表注册 | `utils/taverndb/sheetRegistry.ts`, `types/taverndb.ts` | TBL-001 | 新表可在 Memory 面板出现 |
| TBL-012 | P1 | 手机五表命令 handler（upsert/set/append） | `hooks/gameLogic/extendedCommands.ts`, `utils/contracts.ts` | TBL-011 | 手机流程不再依赖深层 path 写入 |
| TBL-013 | P1 | 手机 UI 改为读表渲染 | `components/game/**/phone*`, `utils/aiContext.ts` | TBL-012 | 手机 UI 与表数据一致，回合后可复现 |
| TBL-014 | P1 | 论坛三表 + Moments 表注册与写入 | `sheetRegistry`, `extendedCommands`, `contracts` | TBL-011 | 论坛帖子/回复全链路入表 |
| TBL-015 | P1 | 世界动态五表注册与写入 | `sheetRegistry`, `extendedCommands`, `types/world.ts` | TBL-001 | 新闻/传闻/神会/战争游戏可独立检索 |
| TBL-016 | P1 | 剧情与契约四表注册与写入 | `sheetRegistry`, `extendedCommands`, `types/story.ts` | TBL-001 | 主线状态/触发器/里程碑/契约均可表驱动 |
| TBL-017 | P1 | AI Context 模块按“表配置”装载（而非硬编码字段） | `utils/aiContext.ts`, `utils/aiPrompt.ts` | TBL-015, TBL-016 | 模式切换可控制召回源与 topK |
| TBL-018 | P1 | MemoryModal 升级成“表驱动交互入口”（过滤、跳转、编辑入口） | `components/game/modals/MemoryModal.tsx` | TBL-010 | 可从表定位到模块对象并执行更新 |
| TBL-019 | P1 | 添加 `SYS_MappingRegistry` 可视化（字段映射字典） | `sheetRegistry`, `MemoryModal` | TBL-001 | 任意字段可追溯来源与落点 |
| TBL-020 | P1 | 全链路回归测试（日志 AM、事务、经济、手机） | `tests/memory/*`, `tests/taverndb/*`, `tests/state/*` | TBL-013~019 | `npm test` 全绿，关键场景通过 |

### P2 增强（并发填表 + 深化域模型）
| ID | 优先级 | 任务 | 关键文件 | 依赖 | 验收标准 |
|---|---|---|---|---|---|
| TBL-021 | P2 | 地图元数据四表落地（surface/dungeon/macro/mid） | `sheetRegistry`, `tableProjection`, map 相关 hooks | TBL-001 | 地图结构与场景切换可表驱动 |
| TBL-022 | P2 | NPC 关系事件/轨迹/互动日志三表 | `sheetRegistry`, `extendedCommands` | TBL-010 | NPC 关系变化可审计、可检索 |
| TBL-023 | P2 | 任务目标/进度日志子表 | `sheetRegistry`, `extendedCommands` | TBL-016 | 任务细粒度更新不再塞入文本字段 |
| TBL-024 | P2 | 并发填表基础：sheet 版本号 + optimistic check | `tableStore`, `turnTransaction` | TBL-006 | 冲突时拒绝提交并返回冲突信息 |
| TBL-025 | P2 | 并发填表增强：row/cell lock + AM special lock | `tableStore`, `MemoryModal` | TBL-024 | 锁定字段不会被自动更新覆盖 |
| TBL-026 | P2 | 并发执行模型：并发生成 patch，串行 commit | `useGameLogic`, command pipeline | TBL-024 | 并发生成不破坏一致性 |
| TBL-027 | P2 | 质量报告表：配对率/未知槽位/冲突率 | `SYS_ValidationIssue`, UI 报告面板 | TBL-025 | 可查看近 N 回合质量指标 |
| TBL-028 | P2 | 检索质量优化：分表权重、模式化召回策略 | `utils/memory/tavernTableRetriever.ts`, `utils/aiContext.ts` | TBL-017 | Action/Phone/Narrative 命中更稳定 |

### P3 治理与性能
| ID | 优先级 | 任务 | 关键文件 | 依赖 | 验收标准 |
|---|---|---|---|---|---|
| TBL-029 | P3 | 清理旧字段冗余（保留最小运行必需） | `types/gamestate.ts`, 各模块读写点 | TBL-020 | 代码不再双写同一业务事实 |
| TBL-030 | P3 | 文档化：表驱动架构规范 + 命令规范 + 错误码 | `docs/plans/*`, `docs/architecture/*` | TBL-029 | 新人可按文档独立扩展新表 |
| TBL-031 | P3 | 性能优化：大表分页、增量投影、缓存失效策略 | `tableProjection`, `MemoryModal` | TBL-018 | 大回合历史下 UI 与检索可用 |
| TBL-032 | P3 | Devtools：表 diff 与事务回放 | `components/game/modals/*`, `tableStore` | TBL-006 | 可重放单回合写入过程 |

## 推荐执行顺序
1. 先做 `TBL-001` ~ `TBL-006`（先切断双轨根因）。
2. 再做 `TBL-007` ~ `TBL-010`（把已有 20 表做成“可写可查可验”）。
3. 然后做 `TBL-011` ~ `TBL-020`（手机/论坛/世界/剧情四大块）。
4. 最后推进 `TBL-021+`（并发、治理、性能）。

## 当前落地状态（2026-02-12）
- `[x]` TBL-001: 映射注册与核心表枚举已落地（`sheetRegistry` + `SYS_MappingRegistry` 投影）。
- `[x]` TBL-002: `TableStore` 已支持行级 CRUD + 版本元数据 + 冲突报告。
- `[x]` TBL-003: 主命令链路以表格命令为主，扩展命令统一入 `processTavernCommands`。
- `[x]` TBL-004: `updateStateByPath` 已加业务字段保护阀（仅保留 UI 临时路径）。
- `[x]` TBL-005: 命令协议已收口（叙事路由不再接收 legacy path action；运行时关闭 legacy rewrite 桥接并记录阻断日志；Prompt 组装阶段对 `set/add/push/delete gameState.*` 示例执行白名单化净化）。
- `[x]` TBL-006: `turnTransaction` 已支持原子回滚 + sheet patch 提交审计。
- `[x]` TBL-007: `ECON_Ledger` 已接入 registry + projection + 面板可见。
- `[x]` TBL-008: 经济写入已通过 `append_econ_ledger/apply_econ_delta` 统一。
- `[x]` TBL-009: 记忆主检索已切至表格召回，旧链路不再主导检索。
- `[x]` TBL-010: 核心表写入 handler 已闭环（`handleUpsertSheetRows/handleDeleteSheetRows` 覆盖核心表，通用 shadow-store 分支保障未特化表可写；回归测试已覆盖）。
- `[x]` TBL-011: 手机五表注册完成（`PHONE_Device/Contacts/Threads/Messages/Pending` 已入 registry+mapping）。
- `[x]` TBL-012: 手机五表写入 handler 已闭环（`PHONE_Device/Contacts/Threads/Messages/Pending` 的 upsert/delete 已由表命令驱动，含线程/消息删除联动与待发送队列同步）。
- `[x]` TBL-013: 手机 UI / PHONE_CONTEXT 已完成纯表读取（`GameInterface` 与 `useGameLogic` 的 phone projection 取消 legacy merge；`phone_updates/messages/pending delivery/thread summaries` 全链路改为 `PHONE_*` 表写入后再投影，回合推进可复现）。
- `[x]` TBL-014: 论坛三表 + Moments 已落地（`FORUM_Boards/FORUM_Posts/FORUM_Replies/PHONE_Moments` 完成注册 + 投影 + sheet upsert/delete 回写 + 旧路径映射桥接）。
- `[x]` TBL-015: 世界动态五表已落地（`WORLD_News/WORLD_Rumors/WORLD_NpcTracking/WORLD_Denatus/WORLD_WarGame` 完成注册 + 投影 + sheet upsert/delete 回写）。
- `[x]` TBL-016: 剧情与契约四表已落地（`STORY_Mainline/STORY_Triggers/STORY_Milestones/CONTRACT_Registry` 完成注册 + 投影 + sheet upsert/delete 回写）。
- `[x]` TBL-024: 并发基础已落地（sheet optimistic version check + 冲突阻断）。
- `[x]` TBL-025: row/cell lock 与 AM special lock 已闭环（运行时冲突阻断 + MemoryModal 展示 + 交互式行/字段手动锁管理，`am-special` 保持只读保护）。
- `[x]` TBL-026: 已落地“异步分批生成 + 串行提交”模型（memory 微服务批处理）。
- `[x]` TBL-026.1: memory 填表升级为“分表并发生成（LOG_Summary / LOG_Outline）+ 串行提交”，并支持 `targetSheet` 子任务约束。
- `[x]` TBL-027: 质量报告表首版已落地（`SYS_ValidationIssue` 输出 AM配对率 / UNKNOWN_SLOTS / 冲突率）。
- `[x]` TBL-005 补充修复：`SYS_GlobalState` 主键改为 `当前回合` 并强制按回合合并；主叙事表格命令仅在对应微服务已配置时才剥离，避免时间/地点/NPC丢更新。
- `[x]` TBL-026.2: 修复多 API 模式严格路由（`separate` 强制服务配置生效），并补齐 memory “分表并发结果配对守卫 + 串行提交前排序”；同时兼容 `upsert_sheet_rows` 的数组/legacy-key 异常载荷，避免 `expected object, received array` 及时间/地点写入丢失。
- `[x]` TBL-026.3: 进一步修复分表并发命令识别：`memory/story` 过滤与服务守卫可解析数组/嵌套 `upsert_sheet_rows`（避免命令被误丢弃导致慢/不填）；AM 编码分配改为严格顺序递增（仅接受“正好下一号”的外部索引，防止 AM1→AM4 跳号）。
