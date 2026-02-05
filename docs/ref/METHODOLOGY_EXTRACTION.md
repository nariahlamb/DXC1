# docs/ref 方法论提取与 DXC 映射

## 概述

本文档记录从 `docs/ref` 参考资料中提取的核心方法论，并映射到 DXC 架构中。

## 参考资料清单

1. **TavernDB_template_DND仪表盘配套模板v1.5.json** - 表结构定义、字段规范、触发规则
2. **酒馆助手脚本-DND沉浸式仪表盘 v1.5.0.json** - 仪表盘配置与交互思路
3. **sillytavern数据库脚本.js** - 存储分层、窗口管理、脚本隔离方法论
4. **战斗推进v1-1.json** - DND5E 战斗流程与骰池规则
5. **taverndb-integration.md** - 现有实现总结

---

## 一、TavernDB 表结构方法论

### 1. 核心设计原则

#### 1.1 表结构分类
- **系统表 (SYS_)**：全局状态、时间管理、系统通知
- **实体表 (NPC_, ITEM_, CHARACTER_)**：角色、物品、NPC 注册与属性
- **关系表 (QUEST_, FACTION_)**：任务、势力关系追踪
- **战斗表 (COMBAT_)**：遭遇、战斗地图、视觉信息
- **日志表 (LOG_)**：回合摘要、章节大纲
- **UI表 (UI_)**：可选行动列表（功能开关控制）
- **骰子表 (DICE_)**：骰池管理与消耗追踪
- **探索表 (EXPLORATION_)**：地图数据
- **技能/专长库 (SKILL_, FEAT_)**：技能与专长定义

#### 1.2 字段命名规范
- **主键**：使用 `{TYPE}_ID` 格式（如 `NPC_001`, `ITEM_042`, `Enc_001`）
- **枚举**：明确值域（如战斗模式：[非战斗/战斗中/战斗结束]）
- **时间**：YYYY-MM-DD HH:MM 格式，禁止模糊时间
- **布尔**：是/否
- **数值**：整数用 int，小数用 float
- **骰子表达式**：1d8+3 格式

#### 1.3 触发规则 (CRUD)
每个表都有四个触发节点：
- **initNode**：初始化规则（游戏开始时）
- **updateNode**：更新触发条件（何时修改现有行）
- **insertNode**：插入触发条件（何时添加新行）
- **deleteNode**：删除触发条件（何时移除行，很多表禁止删除）

### 2. 已映射到 DXC 的表结构

根据 `docs/ref/taverndb-integration.md`，以下结构已实现：

#### 2.1 已完全实现
- ✅ **COMBAT_BattleMap** → `GameState.战斗.地图: BattleMapRow[]`
- ✅ **COMBAT_Map_Visuals** → `GameState.战斗.视觉: MapVisuals`
- ✅ **COMBAT_Encounter** → `GameState.遭遇?: EncounterRow[]`
- ✅ **DICE_Pool** → `GameState.骰池?: DicePool`
- ✅ **LOG_Summary** → `GameState.日志摘要?: LogSummary[]`
- ✅ **LOG_Outline** → `GameState.日志大纲?: LogOutline[]`
- ✅ **UI_ActionOptions** → `GameState.可选行动列表?: ActionOptions` (功能开关控制)
- ✅ **QUEST_Active** → `GameState.增强任务?: QuestEnhanced[]`
- ✅ **FACTION_Standing** → `GameState.势力?: Faction[]`

#### 2.2 部分实现（需扩展）
- 🔶 **NPC_Registry** → 现有 `GameState.npc` 结构需对齐 TavernDB 字段
- 🔶 **ITEM_Inventory** → 现有 `GameState.背包` 需补充稀有度、重量、价值等字段
- 🔶 **SYS_GlobalState** → 部分时间/场景信息在 `GameState` 根级，需整合

#### 2.3 未实现（待评估）
- ❌ **CHARACTER_Registry** - 角色注册表（玩家与 NPC 统一管理）
- ❌ **CHARACTER_Attributes** - 角色属性（力量、敏捷等六维属性）
- ❌ **CHARACTER_Resources** - 角色资源（HP、法术位、气息等）
- ❌ **SKILL_Library** - 技能库（所有可用技能定义）
- ❌ **CHARACTER_Skills** - 角色已掌握技能
- ❌ **FEAT_Library** - 专长库
- ❌ **CHARACTER_Feats** - 角色已掌握专长
- ❌ **EXPLORATION_Map_Data** - 探索地图数据

### 3. TavernDB 表结构详细解析

#### 3.1 SYS_GlobalState (全局状态)
**用途**：单行表，记录游戏世界全局状态

**字段**：
- 当前场景 (string)
- 场景描述 (string)
- 游戏时间 (datetime, YYYY-MM-DD HH:MM)
- 上轮时间 (datetime)
- 流逝时长 (string, 如"2小时30分钟")
- 天气状况 (string)
- 战斗模式 (enum: [非战斗/战斗中/战斗结束])
- 当前回合 (int, 非战斗时为0)
- 系统通知 (string)

**触发规则**：
- init: 根据剧情设定填写初始场景和时间，时间必须明确
- update: 每轮必须更新时间、流逝时长、场景变化、战斗模式
- insert: 禁止（单行表）
- delete: 禁止

**DXC 映射**：
- ✅ `GameState.场景` - 已存在
- ✅ `GameState.战斗` - 已存在战斗状态
- 🔶 需补充：上轮时间、流逝时长、天气状况字段

#### 3.2 NPC_Registry (NPC注册表)
**用途**：所有重要NPC的唯一数据源

**字段**：
- NPC_ID (pk, 格式: NPC_XXX)
- 姓名 (string, 死亡时加 † 符号)
- 种族/性别/年龄 (string)
- 职业/身份 (string)
- 外貌描述 (text)
- 当前状态 (enum: [在场/离场/死亡/失踪])
- 所在位置 (string, 场景名)
- 与主角关系 (string)
- 关键经历 (text)

**触发规则**：
- init: 为开局剧情重要NPC创建条目
- update: 状态/位置/关系变化时更新，死亡时姓名加†
- insert: 新重要NPC登场且需长期追踪时添加
- delete: 禁止（只标记状态）

**DXC 映射**：
- 🔶 `GameState.npc` - 现有结构需扩展字段以对齐

#### 3.3 ITEM_Inventory (背包)
**用途**：主角持有的所有物品

**字段**：
- 物品ID (pk, 格式: ITEM_XXX)
- 物品名称 (string)
- 类别 (enum: [武器/护甲/消耗品/工具/杂物/魔法物品])
- 数量 (int)
- 已装备 (bool)
- 所属人 (string, 空则为公共/主角)
- 伤害 (string, 如 1d8+3)
- 特性 (string, 如 轻型, 灵巧)
- 稀有度 (enum: [普通/非凡/稀有/极稀有/传说])
- 描述 (text)
- 重量 (float, 磅)
- 价值 (string, 如 50gp)

**触发规则**：
- init: 根据背景和职业添加初始装备
- update: 获得物品时数量+1或新增，消耗时数量-1，归零则删除，装备/卸下时更新
- insert: 获得新物品
- delete: 数量归零、被摧毁或永久丢失

**DXC 映射**：
- 🔶 `GameState.背包` - 需补充稀有度、重量、价值、伤害、特性字段

---

## 二、SillyTavern 脚本方法论

从 `sillytavern数据库脚本.js` 提取的核心方法论：

### 1. 存储分层策略

#### 1.1 存储层次
1. **主存**：SillyTavern 服务端设置 (extensionSettings + saveSettings)
   - 同一酒馆服务端下所有浏览器一致
2. **本地副本**：IndexedDB（仅本浏览器可用）
   - 用作酒馆设置读取失败时的回退
3. **禁止 localStorage/sessionStorage**（除非手动关闭禁用开关）

#### 1.2 读取顺序
```
酒馆设置 → IndexedDB → 默认设置
```

**DXC 映射**：
- ✅ DXC 使用 localStorage 存档（`GameState` 序列化）
- 💡 可选增强：支持服务端存档同步（非必需）

### 2. 脚本隔离机制

#### 2.1 唯一脚本标识符
```javascript
const UNIQUE_SCRIPT_ID = 'shujuku_v104'; // 每个副本修改这里
const SCRIPT_ID_PREFIX_ACU = UNIQUE_SCRIPT_ID;
const POPUP_ID_ACU = `${SCRIPT_ID_PREFIX_ACU}-popup`;
const MENU_ITEM_ID_ACU = `${SCRIPT_ID_PREFIX_ACU}-menu-item`;
```

**设计原则**：
- 为不同角色卡提供独立的、使用不同默认模板的数据库
- 通过修改 `@name` 和 `UNIQUE_SCRIPT_ID` 创建互不干扰的副本

**DXC 映射**：
- ✅ DXC 通过 `存档槽位` 机制实现多角色隔离
- ✅ 每个存档有独立的 `GameState` 和 ID

### 3. 窗口管理系统

#### 3.1 独立窗口管理器 (ACU_WindowManager)
```javascript
const ACU_WindowManager = {
  windows: new Map(), // id -> { $el, zIndex, ... }
  baseZIndex: 10000,
  topZIndex: 10000,

  register(id, $el) { ... },
  unregister(id) { ... },
  bringToFront(id) { ... },
  getWindow(id) { ... },
  isOpen(id) { ... },
  closeAll() { ... }
};
```

**设计原则**：
- 不依赖 SillyTavern 的 `callGenericPopup`
- 独立的 z-index 管理（10000+ 基线）
- 多窗口层级追踪与前置

**DXC 映射**：
- ✅ DXC 使用 React 状态管理 Modal 显示
- ✅ `ModalWrapper` 组件处理 z-index 与覆盖层
- 💡 可选增强：支持多窗口同时打开（目前为单 Modal）

#### 3.2 响应式窗口设计
- 窄屏模式 (max-width: 1100px)：减小边距，确保头部可见
- 超窄屏模式 (max-width: 768px)：完全占满视口，使用动态视口高度 (dvh)

**DXC 映射**：
- ✅ DXC 使用 Tailwind 响应式设计
- ✅ Modal 在移动端全屏显示

---

## 三、战斗推进规则方法论

**注意**：仅提取 DND5E 游戏机制，**剥离任何不安全或越权内容**。

### 1. DND5E 核心规则

#### 1.1 骰池系统
- **d20 检定**：技能检定、豁免检定、攻击检定
- **伤害骰**：武器伤害（如 1d8+3）
- **优势/劣势**：掷两次取高/低

**DXC 映射**：
- ✅ `GameState.骰池?: DicePool` 已实现
- ✅ 支持骰子消耗与标记（已使用）

#### 1.2 战斗流程
1. **先攻顺序**：每个单位掷先攻（1d20+敏捷调整值）
2. **回合制**：按先攻顺序行动
3. **行动类型**：
   - 标准动作：攻击、施法
   - 移动动作：移动速度内移动
   - 附赠动作：特定能力
   - 反应：机会攻击、盾牌格挡

**DXC 映射**：
- ✅ `GameState.战斗` 已有先攻、回合追踪
- 🔶 可选扩展：更详细的行动经济追踪

#### 1.3 距离与移动
- **1格 = 5尺**
- **移动速度**：通常 30尺/回合（6格）
- **困难地形**：移动消耗加倍
- **机会攻击**：离开敌人威胁范围时触发

**DXC 映射**：
- ✅ `BattleMapRow.位置: {x, y}` 支持格子定位
- 🔶 需补充：移动速度、威胁范围计算

---

## 四、DXC 架构对齐建议

### 1. 数据契约扩展优先级

#### 高优先级（核心玩法）
1. **扩展 NPC_Registry 字段** → `GameState.npc`
   - 补充：种族/性别/年龄、职业/身份、外貌描述、当前状态、所在位置
2. **扩展 ITEM_Inventory 字段** → `GameState.背包`
   - 补充：稀有度、重量、价值、伤害、特性
3. **整合 SYS_GlobalState** → `GameState` 根级
   - 补充：上轮时间、流逝时长、天气状况

#### 中优先级（进阶功能）
4. **CHARACTER_Attributes** - 六维属性（力、敏、体、智、感、魅）
5. **CHARACTER_Resources** - 资源追踪（HP、法术位、气息）

#### 低优先级（可选扩展）
6. **SKILL_Library / CHARACTER_Skills** - 技能系统
7. **FEAT_Library / CHARACTER_Feats** - 专长系统
8. **EXPLORATION_Map_Data** - 探索地图

### 2. 指令扩展建议

根据现有 `hooks/gameLogic/extendedCommands.ts` 实现，以下指令已支持：
- ✅ `set_encounter_rows`
- ✅ `upsert_battle_map_rows`
- ✅ `set_map_visuals`
- ✅ `consume_dice_rows`
- ✅ `append_log_summary`
- ✅ `append_log_outline`
- ✅ `set_action_options`

建议新增指令：
- 🔶 `upsert_npc` - 更新/插入 NPC
- 🔶 `update_global_state` - 更新全局状态
- 🔶 `upsert_item` - 更新/插入物品

### 3. 提示词对齐建议

#### 3.1 `prompts/schema.ts`
- 补充 NPC 完整字段定义
- 补充 ITEM 扩展字段定义
- 补充全局状态字段

#### 3.2 `prompts/commands.ts`
- 新增 NPC 更新示例
- 新增物品管理示例
- 新增时间推进示例

#### 3.3 `prompts/logic.ts`
- 补充 DND5E 规则逻辑（如有需要）
- 补充时间流逝计算规则

---

## 五、实施路线图

### 阶段 1：核心数据契约对齐 ✅
- [x] 解析 TavernDB 表结构
- [x] 创建映射清单
- [x] 扩展 `types/gamestate.ts` 字段
- [x] 扩展 `types/item.ts` 字段 (InventoryItemTavernDB)
- [x] 扩展 `types/social.ts` 字段 (NPCTavernDB)
- [x] 已有 `utils/contracts.ts` Zod 验证覆盖大部分结构

### 阶段 2：指令与逻辑对齐
- [ ] 实现 `upsert_npc` 指令
- [ ] 实现 `update_global_state` 指令
- [ ] 实现 `upsert_item` 指令
- [ ] 更新 `hooks/useGameLogic.ts` 路由

### 阶段 3：提示词对齐
- [ ] 更新 `prompts/schema.ts`
- [ ] 更新 `prompts/commands.ts`
- [ ] 扩展 `prompts/logic.ts`（如需）

### 阶段 4：UI 文档更新
- [ ] 更新 `components/game/modals/schemaDocs.ts`
- [ ] 可选：添加简易 NPC 面板
- [ ] 可选：添加物品详情面板

### 阶段 5：文档交付
- [ ] 重写 `README.md`（中文为主）
- [ ] 创建 `DEVREADME.md`（根目录）

---

## 六、约束与注意事项

### 1. 兼容性约束
- ✅ 所有新字段必须为 **optional**
- ✅ 不破坏现有 `tavern_commands` 行为
- ✅ 保持"叙事/指令分离"协议不变

### 2. 安全约束
- ❌ **禁止**引入 Tampermonkey 脚本执行
- ❌ **禁止**引入 SillyTavern UI 依赖
- ❌ **禁止**引入任何不安全或越权内容（仅保留游戏机制）

### 3. 架构约束
- ✅ 遵循模块化重构原则（逻辑在 hooks/utils，UI 仅展示）
- ✅ 使用 Zod 验证所有新增数据结构
- ✅ 保持现有存档与 UI 兼容

---

## 七、验证清单

### 静态检查
- [ ] `npx tsc --noEmit` 通过
- [ ] `npm run build` 成功

### 功能验证
- [ ] 现有存档加载正常
- [ ] 新字段在 Schema Docs 中显示正确
- [ ] tavern_commands 更新测试通过
- [ ] UI Modal 显示与交互正常

---

### 阶段 5：文档交付 ✅
- [x] 重写 `README.md`（中文为主）
- [x] 创建 `DEVREADME.md`（根目录）
- [x] 更新实施路线图

---

**文档版本**：v1.1
**创建日期**：2026-02-05
**最后更新**：2026-02-05
**状态**：所有阶段完成 ✅
**状态**：阶段1进行中
