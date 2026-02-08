# DXC Developer Documentation

> **开发者文档 · 架构、数据契约与工作流程**

本文档面向开发者，详细说明 DXC 的技术架构、数据契约、指令流水线以及开发最佳实践。

---

## 🆕 本次开发更新（2026-02-08）

### 微服务职责与调度修复（主叙事 / state / social / npcSync / npcBrain）
- 修复 `unified` 被误识别为微服务模式的问题，现仅 `separate` 触发微服务调度。
- 修复服务配置判定误回落到 `unified` 的问题：新增 `strictService` 解析，微服务执行仅使用对应 service 配置，不再“看起来有配置、实际走统一接口”。
- 重构微服务门控为“信号驱动”：结合 `输入命中`、`叙事命中`、`命令信号`、`前后状态差异` 判断是否触发 `social / npcSync / npcBrain`，避免“主叙事全干”或“后台全空”。
- 增加 `npcBrain` 轮次节流（每 2 回合至少一次，且有信号即时触发），并调整优先级为 `state -> npcSync -> social -> npcBrain`。
- 强化服务职责过滤：阻断 `npcSync/world` 越权写入（如不应由其修改好感、记忆、角色/背包等）。

### 状态服务稳定性修复
- 命令标准化增强：`action/key/path` 统一 `trim + normalize`，减少格式噪声导致的静默失败。
- `state` 服务增加本地 fallback：离场未补记忆时自动补 `社交记忆`；引导目标更新且无 active 任务时自动补任务。

### React Key 冲突修复
- 线程 key 冲突（`Thr001`）修复：
  - 线程 ID 改为跨 `私聊/群聊/公共频道` 全局唯一生成。
  - 启动时自动归一化旧存档重复线程 ID。
  - 合并通讯列表 key 改为 `type:id` 组合键。
- 系统日志 key 冲突（`sys-时间戳`）修复：
  - 系统日志 ID 改为 `sys-${Date.now()}-${seq}` 唯一序列。
  - 日志渲染层补充组合 key 兜底，兼容历史重复数据。

### 本轮验证
- `npm test -- --run tests/aiRouting.test.ts tests/aiDispatch.test.ts` ✅
- `npm run build` ✅

### 待续（下次会话可直接接）
- 用真实游戏回合复测门控命中分布（观察 `MS GATE`：`state/sync/social/brain`）。
- 重点回归：NPC 记忆增长、好感度补全、任务链衔接、世界更新与手机线程同步。

## 🆕 本次开发更新（2026-02-06）

### Issue 工作流执行结果
- 已完成 discovery `DSC-20260206-134100` 对应 8 条 issue 的计划、绑定、执行与收敛。
- issue 队列已清空，核心修复已进入 `main`。

### 关键实现变更
- `hooks/gameLogic/memorySummary.ts`
  - 调整为 snapshot-based apply，避免异步回写覆盖新状态。
  - 增加 in-flight 去重保护，减少并发重复处理。
- `hooks/useGameLogic.ts`
  - 增加 world update Promise rejection 的捕获与容错。
  - 自动存档依赖补充 `gameState.角色.等级`，修复特定升级场景未触发保存的问题。
- `components/CharacterCreation.tsx`
  - 移除 `@ts-ignore` 与 `as any`，对角色创建路径进行显式类型收敛。

### 测试与验证补充
- 新增/增强测试：
  - `tests/useMemorySummaryManager.test.tsx`
  - `tests/useGameLogic.legacy-save.test.tsx`
  - `components/game/modals/SettingsModal.test.tsx`
- 已执行验证命令：
  - `npm test -- tests/useMemorySummaryManager.test.tsx`
  - `npm test -- tests/useGameLogic.legacy-save.test.tsx`
  - `npm test -- components/game/modals/SettingsModal.test.tsx`
  - `npm run build`
- 结果：测试与构建通过（Vite chunk size warning 仍存在，属提示级别）。

### 🔧 增量修复（本会话）
- `components/ui/ModalWrapper.tsx`
  - 提升通用弹窗层级为 `z-[120]`，修复右侧模块打开时被顶部栏遮挡。
- `hooks/gameLogic/state.ts`、`hooks/useGameLogic.ts`
  - 对 `是否在场` 与 `当前状态` 增加双向归一化与同步写入，兼容旧/新字段来源。
- `components/game/modals/social/ContactsView.tsx`、`components/game/modals/SocialPhoneModal.tsx`
  - “周围的人”与联系人有效性判定兼容 `是否在场 === true` 或 `当前状态 === '在场'`。
- `hooks/useGameLogic.ts`
  - 在 `narrativeOnly` 微服务流程中放行必要社交指令：`push gameState.社交`、`upsert_npc`，以及在场/位置字段更新，避免新增 NPC 被错误过滤。
- `utils/ipCharacterEnrichment.ts`
  - 新增首轮交互 IP 资料补全：优先用当前配置 AI 提取著名角色的服装/常用物品/武器，并回填 `角色` 与 `背包`；失败时走静态兜底与缓存。
- `utils/aiGenerate.ts`
  - 增加流式 `data: [DONE]` 空响应检测与一次性重试，避免“仅系统补全日志、正文缺失”。

---

## 📐 架构概览

### 核心设计原则

## ✅ 完成内容（TavernDB 重构）
- **Schema 扩展**：NPC / Inventory / BattleMap / MapVisuals / Dice / LogSummary / LogOutline / ActionOptions 全量对齐 TavernDB，可选字段保持兼容。
- **扩展指令处理器**：`set_encounter_rows`, `upsert_battle_map_rows`, `set_map_visuals`, `consume_dice_rows`, `append_log_summary`, `append_log_outline`, `set_action_options`, `upsert_npc`, `upsert_inventory` 已落地并走 Zod 校验。
- **GameState & 类型**：同步新增字段到 `GameState` 及各子类型（可选字段，不破坏存档）。
- **AI 上下文**：叙事端注入 `日志摘要` / `日志大纲`，引导 Gemini 生成更稳健的回合/章节结构。
- **提示词文档**：`prompts/commands.ts` 与 `prompts/schema.ts` 已更新示例与字段说明。
- **SchemaDocs UI**：`components/game/modals/schemaDocs.ts` 展示最新字段与示例。
- **CombatPanel 视觉**：地图视觉（尺寸/地形/光照/天气）已接线到战斗面板。

## ✅ 战斗/DND/地图可视化补完（2026-02）
- CombatPanel 与 CenterPanel 已展示骰池、可选行动、遭遇、日志摘要/大纲
- 战斗地图缺失提示；先攻已接入 BattleTimeline
- ActionOptions 支持结构化对象，enableActionOptions 默认开启
- prompts 强制 set_initiative，commands/schema/logic 已更新
- 验证：进入战斗检查地图/先攻面板；运行 `npx tsc --noEmit`

1. **叙事/指令严格分离**
   - AI 输出必须包含 `logs`（叙事）和 `tavern_commands`（状态更新）
   - 两者互不干扰，确保剧情流畅与数据一致性

2. **模块化提示词工程**
   - 提示词按功能拆分（system/world/logic/story/commands/schema）
   - 易于维护、测试和版本控制

3. **类型安全优先**
   - TypeScript + Zod 双重验证
   - 所有状态变更经过运行时验证

4. **可扩展性**
   - 支持 TavernDB 风格扩展（可选字段）
   - 新增功能不破坏现有存档

---

## 🏗️ 模块边界

### 1. `prompts/` - AI 核心逻辑层

**职责**：定义 AI 的"思维模型"

| 文件 | 职责 | 修改影响 |
|------|------|----------|
| `system.ts` | 系统身份、输出格式、核心约束 | 全局AI行为 |
| `world_values.ts` | 世界观、地点、神明、物品库 | 背景设定 |
| `logic.ts` | 判定规则、战斗机制、公式 | 游戏平衡 |
| `story.ts` | 写作风格、叙事准则、格式化 | 剧情质量 |
| `commands.ts` | 指令示例库、使用场景 | AI指令生成准确度 |
| `schema.ts` | 数据结构完整定义 | AI理解游戏状态 |

**关键约束**：
- ⚠️ 修改这里会直接改变 AI 行为
- 🔗 `schema.ts` 必须与 `types/*` 保持同步
- 📝 `commands.ts` 的示例会直接影响 AI 指令生成质量

---

### 2. `types/` - 数据契约层

**职责**：定义游戏状态的 TypeScript 类型

| 文件 | 职责 | 核心类型 |
|------|------|----------|
| `gamestate.ts` | 游戏全局状态 | `GameState`, `SaveSlot` |
| `character.ts` | 角色属性与成长 | `CharacterStats`, `Skill` |
| `combat.ts` | 战斗系统 | `CombatState`, `BattleMapRow` |
| `item.ts` | 物品系统 | `InventoryItem` |
| `social.ts` | NPC与社交 | `Confidant`, `PhoneState` |
| `extended.ts` | TavernDB扩展 | `EncounterRow`, `DicePool`, `Faction` |

**TavernDB 扩展字段**：
```typescript
// 所有扩展字段均为可选，带 ? 标记
interface GameState {
  // ... 核心字段 ...

  // TavernDB 扩展（可选）
  遭遇?: EncounterRow[];
  骰池?: DicePool;
  日志摘要?: LogSummary[];
  场景描述?: string;
  战斗模式?: '非战斗' | '战斗中' | '战斗结束';
}
```

---

### 3. `utils/` - 数据验证与服务层

| 文件 | 职责 |
|------|------|
| `contracts.ts` | Zod 验证 Schema |
| `ai.ts` | AI 服务集成（Gemini/Claude/OpenAI） |
| `aiDispatch.ts` | AI 请求分发逻辑 |
| `aiJson.ts` | JSON 解析与修复 |
| `dataMapper.ts` | 数据格式转换 |

**Zod 验证流程**：
```typescript
// 1. 定义 Schema (utils/contracts.ts)
export const BattleMapRowSchema = z.object({
  UNIT_ID: z.string(),
  名称: z.string(),
  // ...
});

// 2. 在指令处理中验证 (hooks/gameLogic/extendedCommands.ts)
const result = BattleMapRowSchema.array().safeParse(value);
if (!result.success) {
  console.warn('[Validation Failed]', result.error);
  return { success: false, error: result.error.message };
}
```

---

### 4. `hooks/` - 状态管理与指令路由

**核心文件**：`useGameLogic.ts`

**职责**：
- 管理全局 `GameState`
- 处理 AI 响应并分发指令
- 协调各子系统（战斗、社交、背包、手机）

**指令处理流程**：
```
AI Response
    ↓
JSON Parse (aiJson.ts)
    ↓
Extract tavern_commands
    ↓
processTavernCommands() ──┐
                          │
    ┌─────────────────────┘
    ↓
Extended Actions? (set_encounter_rows, upsert_battle_map_rows...)
    │
    ├─ YES → extendedCommands.ts 处理
    │
    └─ NO → updateStateByPath() 处理 (legacy path-based)
```

**扩展指令处理器**：`hooks/gameLogic/extendedCommands.ts`
```typescript
export function handleUpsertBattleMapRows(
  state: GameState,
  value: any
): { success: boolean; error?: string } {
  // 1. Zod 验证
  const result = BattleMapRowSchema.array().safeParse(value);
  if (!result.success) return { success: false, error: result.error.message };

  // 2. 业务逻辑（按 UNIT_ID 合并）
  const existing = state.战斗?.地图 || [];
  const updated = result.data.reduce((acc, row) => {
    const idx = acc.findIndex(r => r.UNIT_ID === row.UNIT_ID);
    if (idx >= 0) acc[idx] = { ...acc[idx], ...row }; // 合并
    else acc.push(row); // 插入
    return acc;
  }, [...existing]);

  // 3. 更新状态
  state.战斗!.地图 = updated;
  return { success: true };
}
```

---

## 📋 数据契约映射清单

### TavernDB 表结构 vs DXC GameState

| TavernDB 表 | DXC 字段 | 实现状态 | 说明 |
|-------------|----------|----------|------|
| **SYS_GlobalState** | `gameState.*` | 🔶 部分实现 | 已有游戏时间/场景，新增场景描述/上轮时间/流逝时长/战斗模式/系统通知 |
| **NPC_Registry** | `gameState.社交: Confidant[]` | 🔶 部分实现 | 已有基础字段，新增当前状态/所在位置/与主角关系/职业身份/关键经历 |
| **ITEM_Inventory** | `gameState.背包: InventoryItem[]` | 🔶 部分实现 | 已有大部分字段，新增所属人/伤害/特性/价值单位 |
| **QUEST_Active** | `gameState.增强任务: QuestEnhanced[]` | ✅ 已实现 | TavernDB 扩展字段 |
| **FACTION_Standing** | `gameState.势力: Faction[]` | ✅ 已实现 | TavernDB 扩展字段 |
| **COMBAT_Encounter** | `gameState.遭遇: EncounterRow[]` | ✅ 已实现 | TavernDB 扩展字段 |
| **COMBAT_BattleMap** | `gameState.战斗.地图: BattleMapRow[]` | ✅ 已实现 | 支持 UNIT_ID 合并 |
| **COMBAT_Map_Visuals** | `gameState.战斗.视觉: MapVisuals` | ✅ 已实现 | 地图尺寸/地形/光照/天气 |
| **DICE_Pool** | `gameState.骰池: DicePool` | ✅ 已实现 | 支持骰子消耗 |
| **LOG_Summary** | `gameState.日志摘要: LogSummary[]` | ✅ 已实现 | 回合摘要 |
| **LOG_Outline** | `gameState.日志大纲: LogOutline[]` | ✅ 已实现 | 章节大纲 |
| **UI_ActionOptions** | `gameState.可选行动列表: ActionOptions` | ✅ 已实现 | 功能开关控制 |
| **CHARACTER_Registry** | - | ❌ 未实现 | 角色注册表（可选扩展） |
| **CHARACTER_Attributes** | - | ❌ 未实现 | 六维属性（可选扩展） |
| **CHARACTER_Resources** | - | ❌ 未实现 | 资源追踪（可选扩展） |
| **SKILL_Library** | - | ❌ 未实现 | 技能库（可选扩展） |
| **FEAT_Library** | - | ❌ 未实现 | 专长库（可选扩展） |
| **EXPLORATION_Map_Data** | - | ❌ 未实现 | 探索地图（可选扩展） |

### 字段对齐详情

#### 全局状态 (SYS_GlobalState → gameState.*)
```typescript
interface GameState {
  // 已有字段
  游戏时间: string;
  当前日期: string;
  当前地点: string;
  天气: string;

  // TavernDB 扩展字段 (新增)
  场景描述?: string; // 环境描述（光线、氛围、危险度）
  上轮时间?: string; // YYYY-MM-DD HH:MM
  流逝时长?: string; // 如 "2小时30分钟"
  战斗模式?: '非战斗' | '战斗中' | '战斗结束';
  系统通知?: string;
}
```

#### NPC (NPC_Registry → gameState.社交[i])
```typescript
interface Confidant {
  // 已有字段
  id: string;
  姓名: string;
  种族: string;
  年龄?: number;
  身份: string;
  好感度: number;

  // TavernDB 扩展字段 (新增)
  当前状态?: '在场' | '离场' | '死亡' | '失踪';
  所在位置?: string; // 场景名
  与主角关系?: string; // 关系描述
  职业身份?: string;
  种族性别年龄?: string;
  关键经历?: string;
}
```

#### 物品 (ITEM_Inventory → gameState.背包[i])
```typescript
interface InventoryItem {
  // 已有字段
  id: string;
  名称: string;
  数量: number;
  价值?: number; // 数值
  重量?: number; // 磅

  // TavernDB 扩展字段 (新增)
  所属人?: string; // 持有者姓名
  伤害?: string; // 如 "1d8+3"
  特性?: string; // 如 "轻型, 灵巧"
  价值单位?: string; // 如 "gp", "sp", "cp"
}
```

---

## 🔄 指令流水线

### 1. AI 输出格式

```json
{
  "thinking_pre": "决策前思考...",
  "logs": [
    "你挥动短剑，砍中了哥布林的肩膀。",
    "哥布林发出尖叫，血液飞溅而出。"
  ],
  "tavern_commands": [
    {"action": "set", "key": "gameState.战斗.敌人[0].生命值", "value": 25}
  ],
  "think_post": "决策后反思..."
}
```

### 2. 指令类型

#### Legacy 指令（路径式）
```json
{"action": "set", "key": "gameState.角色.生命值", "value": 150}
{"action": "add", "key": "gameState.角色.法利", "value": -500}
{"action": "push", "key": "gameState.背包", "value": {...}}
{"action": "delete", "key": "gameState.背包[2]"}
```

#### Extended 指令（TavernDB 风格）
```json
{"action": "set_encounter_rows", "key": "gameState.遭遇", "value": [...]}
{"action": "upsert_battle_map_rows", "key": "gameState.战斗.地图", "value": [...]}
{"action": "set_map_visuals", "key": "gameState.战斗.视觉", "value": {...}}
{"action": "consume_dice_rows", "key": "gameState.骰池", "value": {"ids": [...]}}
{"action": "append_log_summary", "key": "gameState.日志摘要", "value": {...}}
```

### 3. 处理优先级

```
processTavernCommands()
    ↓
检查 action 类型
    ↓
    ├─ Extended Action (set_encounter_rows, upsert_*, ...)
    │      ↓
    │  extendedCommands.ts 处理（Zod 验证 + 业务逻辑）
    │
    └─ Legacy Action (set, add, push, delete)
           ↓
       updateStateByPath() 处理（路径解析 + 状态变更）
```

---

## 🛠️ 开发工作流

### 添加新的扩展指令

**场景**：需要新增一个 `upsert_npc` 指令来更新/插入 NPC

#### Step 1: 定义类型 (`types/social.ts`)
```typescript
export interface NPCTavernDB extends Confidant {
  当前状态?: '在场' | '离场' | '死亡' | '失踪';
  所在位置?: string;
  与主角关系?: string;
  // ...
}
```

#### Step 2: 添加 Zod 验证 (`utils/contracts.ts`)
```typescript
export const NPCTavernDBSchema = ConfidantSchema.extend({
  当前状态: z.enum(['在场', '离场', '死亡', '失踪']).optional(),
  所在位置: z.string().optional(),
  与主角关系: z.string().optional(),
});

export type NPCTavernDB = z.infer<typeof NPCTavernDBSchema>;
```

#### Step 3: 实现处理器 (`hooks/gameLogic/extendedCommands.ts`)
```typescript
export function handleUpsertNPC(
  state: GameState,
  value: any
): { success: boolean; error?: string } {
  const result = NPCTavernDBSchema.array().safeParse(value);
  if (!result.success) {
    console.warn('[UpsertNPC] Validation failed', result.error);
    return { success: false, error: result.error.message };
  }

  const npcs = state.社交 || [];
  result.data.forEach(npc => {
    const idx = npcs.findIndex(n => n.id === npc.id);
    if (idx >= 0) {
      npcs[idx] = { ...npcs[idx], ...npc }; // 合并
    } else {
      npcs.push(npc as Confidant); // 插入
    }
  });

  state.社交 = npcs;
  return { success: true };
}
```

#### Step 4: 注册路由 (`hooks/useGameLogic.ts`)
```typescript
// 在 processTavernCommands() 中添加
switch (action) {
  // ... 其他 case ...
  case 'upsert_npc':
    return handleUpsertNPC(newState, value);
  // ...
}
```

#### Step 5: 更新提示词

**`prompts/commands.ts`**：
```typescript
□ **NPC更新** (upsert_npc) - 更新或插入NPC (按id合并)
  \`{"action":"upsert_npc", "key":"gameState.社交", "value":[{"id":"Char_Ryu","姓名":"琉·利昂","当前状态":"在场","所在位置":"豊饒的女主人酒馆"}]}\`
```

**`prompts/schema.ts`**：
```typescript
### 15.9 NPC扩展字段 (gameState.社交[i])
- \`gameState.社交[i].当前状态\`: Enum (可选) - ["在场", "离场", "死亡", "失踪"]
- \`gameState.社交[i].所在位置\`: String (可选) - 当前所在的场景名
```

#### Step 6: 更新 UI 文档 (`components/game/modals/schemaDocs.ts`)
```typescript
{
  title: "25. NPC扩展字段 (NPC Extensions)",
  path: "gameState.社交[i] (TavernDB扩展字段)",
  desc: "NPC的TavernDB扩展字段...",
  structure: {
    "当前状态": "'在场'|'离场'|'死亡'|'失踪'?",
    // ...
  }
}
```

---

## 🧭 后续计划
- **集成回归**：完整跑一轮 tavern_commands → GameState → UI 渲染链路的手动/脚本化 QA（含战斗、背包、社交、日志）。
- **类型告警**：清理现有与本次变更无关的 TypeScript 报错/警告，保持基线为零告警。
- **验证加强**：为扩展指令（含骰池/行动选项）补充运行时/单元级验证用例，确保 Zod 契约与处理逻辑一致。
- **UI 补全**：如需可视化操作，考虑为行动选项与骰池添加前端控件/调试面板，提升可用性。

## 🧪 测试策略

### 静态检查
```bash
# TypeScript 类型检查
npx tsc --noEmit

# 构建检查
npm run build
```

### 运行时验证
- 所有 `tavern_commands` 通过 Zod 验证
- 验证失败会在控制台输出警告，但不会中断游戏

### 手动测试流程
1. 修改代码后刷新页面
2. 在游戏内触发相关指令（如进入战斗、获得物品）
3. 打开开发者工具查看 Console 警告
4. 检查 `gameState` 是否正确更新（React DevTools）

---

## ⚠️ 注意事项

### 兼容性约束
- ✅ 所有新字段必须为 **optional**（带 `?` 标记）
- ✅ 不破坏现有 `tavern_commands` 行为
- ✅ 保持"叙事/指令分离"协议不变

### 安全约束
- ❌ **禁止**引入 Tampermonkey 脚本执行
- ❌ **禁止**引入 SillyTavern UI 依赖
- ❌ **禁止**引入任何不安全或越权内容（仅保留游戏机制）

### 架构约束
- ✅ 遵循模块化重构原则（逻辑在 hooks/utils，UI 仅展示）
- ✅ 使用 Zod 验证所有新增数据结构
- ✅ 保持现有存档与 UI 兼容

---

## 📚 参考资源

### 核心文档
- **TavernDB 方法论**：`docs/ref/METHODOLOGY_EXTRACTION.md`
- **现有实现总结**：`docs/ref/taverndb-integration.md`
- **模块文档**：各目录下的 `CLAUDE.md`

### 外部参考
- **TavernDB 模板**：`docs/ref/TavernDB_template_DND仪表盘配套模板v1.5.json`
- **SillyTavern 脚本**：`docs/ref/sillytavern数据库脚本.js`（仅参考存储策略，不引入 UI）
- **战斗推进规则**：`docs/ref/战斗推进v1-1.json`（仅保留 DND5E 游戏机制）

---

## 🚀 贡献指南

### 提交前检查
- [ ] TypeScript 类型检查通过 (`npx tsc --noEmit`)
- [ ] 构建成功 (`npm run build`)
- [ ] 新增字段已添加 Zod 验证
- [ ] 提示词文档已更新 (`prompts/commands.ts` + `prompts/schema.ts`)
- [ ] UI 文档已更新 (`components/game/modals/schemaDocs.ts`)
- [ ] 手动测试通过（现有存档加载正常，新功能生效）

### Commit 规范
```bash
feat: 新增 NPC 扩展字段支持
fix: 修复战斗地图单元合并逻辑
docs: 更新 Schema 文档
refactor: 重构指令路由逻辑
test: 添加 Zod 验证测试
```

---

**Happy Coding!** 🚀
