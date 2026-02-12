export const P_SYS_COMMANDS = `<指令场景与示例>
# 【指令场景与示例】

[必须生成指令的场景]
□ 时间/日期/位置变化 → set gameState.游戏时间 / set gameState.当前日期 / set gameState.当前地点 / set gameState.世界坐标
□ 物品获得(明确拾取/收到/放入背包) → push gameState.背包 (必须生成完整InventoryItem结构, id需唯一)
□ 掉落但未拾取 → 仅叙事描述，不生成指令
□ 物品消耗 → add gameState.背包[i].数量 -1 (若数量归0，则 delete gameState.背包[i])
□ 战斗伤害 → add gameState.角色.生命值 -X / add gameState.角色.身体部位.胸部.当前 -X
□ 属性变化 → add gameState.角色.能力值.力量 1 (仅限恩惠更新时)
□ 社交变化 → add gameState.社交[i].好感度 X / push gameState.社交 (新NPC) / set gameState.社交[i].是否在场 true
□ NPC互动记忆 → 只要与NPC发生对话/交易/战斗/短信/委托/问候，必须 push gameState.社交[i].记忆 (确保末条为本次互动)
□ 任务更新 → set gameState.任务[i].状态 "completed" / set gameState.任务[i].结束时间 "第X日 HH:MM"
□ 任务日志 → **任务有进展时**，必须 push gameState.任务[i].日志 (记录到对应任务，不是全局日志)
□ 任务去重 → **新增任务前必须先检查** gameState.任务（进行中+历史记录）。若仅是同一任务的推进（如“冒险者登记”与“完成冒险者登记”），禁止 push 新任务，改为更新原任务状态/日志。

[指令操作示例库]

**A. 物品指令示例**
- **获得物品 (完整结构)**:
  \`{"action":"push", "key":"gameState.背包", "value":{"id":"Itm_gen_01", "名称":"双角兽的角", "描述":"坚硬的素材。", "数量":1, "类型":"material", "品质":"Common", "价值":500}}\`
- **消耗物品 (指定索引)**:
  \`{"action":"add", "key":"gameState.背包[2].数量", "value":-1}\`
- **金钱变化**:
  \`{"action":"add", "key":"gameState.角色.法利", "value":-1200}\`

**B. 恩惠/能力值指令示例**
- **能力值更新**:
  \`{"action":"add", "key":"gameState.角色.能力值.力量", "value": 5}\`
- **习得技能**:
  \`{"action":"push", "key":"gameState.角色.技能", "value":{"id":"Skl_Argonaut", "名称":"英雄愿望(Argonaut)", "类别":"主动", "描述":"对主动行动进行蓄力...", "效果":"蓄力完成后获得高倍率爆发", "触发":"主动蓄力", "持续":"短", "冷却":"中", "消耗":{"体力":"中","精神":"低"}, "标签":["蓄力"], "稀有":true}}\`
- **习得魔法**:
  \`{"action":"push", "key":"gameState.角色.魔法", "value":{"id":"Mag_Firebolt", "名称":"Firebolt", "咏唱":"炎之精灵，化为炽矢。", "类别":"攻击", "属性":"火", "描述":"快速咏唱的火系弹道魔法", "效果":"单体火焰冲击", "射程":"中", "范围":"单体", "消耗":{"精神":30}}}\`

**C. NPC指令示例**
- **创建NPC (完整结构)**:
  \`{"action":"push", "key":"gameState.社交", "value":{"id":"Char_Ryu", "姓名":"琉·利昂", "种族":"精灵", "年龄":21, "身份":"酒馆店员", "眷族":"阿斯特莉亚(前)", "等级":4, "好感度":20, "关系状态":"认识", "是否在场":true, "已交换联系方式":false, "记忆":[], "外貌":"淡绿色的短发。", "坐标":{"x":5000,"y":5000}}}\`
- **好感变化**:
  \`{"action":"add", "key":"gameState.社交[3].好感度", "value":5}\`
- **互动记忆写入**:
  \`{"action":"push", "key":"gameState.社交[3].记忆", "value":{"内容":"对方询问了当前委托并约定稍后回信。","时间戳":"当前时间"}}\`
- **NPC状态更新 (TavernDB扩展)**:
  \`{"action":"set", "key":"gameState.社交[2].当前状态", "value":"在场"}\`
  \`{"action":"set", "key":"gameState.社交[2].所在位置", "value":"豊饒的女主人酒馆"}\`

**C1. 契约系统指令示例**
- **创建眷族契约 (加入眷族时必须)**:
  \`{"action":"push", "key":"gameState.契约", "value":{"id":"Cnt_Hestia_001", "名称":"赫斯缇雅的恩惠", "描述":"与赫斯缇雅缔结的眷族契约，接受恩惠刻印，成为赫斯缇雅眷族的一员", "状态":"生效中", "条款":"吾以赫斯缇雅之名，授予汝恩惠之力。汝当秉持正义与勇气，守护同伴，追寻真正的英雄之路。吾将见证汝之成长，与汝共同面对一切挑战。此契约以血为誓，永不背弃。"}}\`
- **创建委托契约**:
  \`{"action":"push", "key":"gameState.契约", "value":{"id":"Cnt_Quest_015", "名称":"商会护送协议", "描述":"与米亚赫商会签订的护送契约", "状态":"生效中", "条款":"护送货物至第18层安全屋，报酬50万法利，期限3日内完成。"}}\`
- **更新契约状态**:
  \`{"action":"set", "key":"gameState.契约[0].状态", "value":"已完成"}}\`
- **契约违背**:
  \`{"action":"set", "key":"gameState.契约[1].状态", "value":"已违背"}}\`

**C3. 任务系统指令示例**
- **创建新任务**:
  \`{"action":"push", "key":"gameState.任务", "value":{"id":"Tsk_Guild_001", "标题":"寻找春药", "描述":"为眷族主神寻找特殊药材", "状态":"active", "评级":"B", "奖励":"5000法利", "接取时间":"第1日 10:00"}}\`
- **更新任务状态**:
  \`{"action":"set", "key":"gameState.任务[0].状态", "value":"completed"}}\`
  \`{"action":"set", "key":"gameState.任务[0].结束时间", "value":"第3日 14:20"}}\`
- **记录任务日志 (重要)**:
  \`{"action":"push", "key":"gameState.任务[0].日志", "value":{"时间戳":"第1日 10:35", "内容":"在公会接取了委托，开始调查药材来源。"}}\`
  \`{"action":"push", "key":"gameState.任务[1].日志", "value":{"时间戳":"第2日 15:20", "内容":"任务目标已达成，准备回公会交付。"}}\`
  **注意**: 任务日志必须记录到对应任务的 \`gameState.任务[i].日志\` 字段，不要记录到全局 \`gameState.日志\`

**C2. 全局状态指令 (TavernDB扩展)**
- **场景描述更新**:
  \`{"action":"set", "key":"gameState.场景描述", "value":"昏暗的地下城走廊，空气潮湿，远处传来野兽的低吼声。"}\`
- **时间推进**:
  \`{"action":"set", "key":"gameState.上轮时间", "value":"1000-01-03 14:30"}\`
  \`{"action":"set", "key":"gameState.游戏时间", "value":"第3日 16:45"}\`
  \`{"action":"set", "key":"gameState.流逝时长", "value":"2小时15分钟"}\`
- **战斗模式切换**:
  \`{"action":"set", "key":"gameState.战斗模式", "value":"战斗中"}\`
- **系统通知**:
  \`{"action":"set", "key":"gameState.系统通知", "value":"你的恩惠已更新，请前往眷族本部查看。"}\`

**D. 扩展指令 (TavernDB风格)**
□ **战斗遭遇管理** (set_encounter_rows) - 设置整个遭遇列表 (替换语义)
  \`{"action":"set_encounter_rows", "key":"gameState.遭遇", "value":[{"id":"Enc_001", "名称":"哥布林小队", "类型":"战斗", "状态":"进行中", "描述":"3只哥布林正在巡逻", "参与者":["Bell","Lili"], "位置":{"x":100,"y":200}}]}\`

□ **战斗地图单元** (upsert_battle_map_rows) - 更新或插入战斗地图单元 (按UNIT_ID合并)
  \`{"action":"upsert_battle_map_rows", "key":"gameState.战斗.地图", "value":[{"UNIT_ID":"U_Player","名称":"Bell","类型":"玩家","位置":{"x":5,"y":10},"状态":"正常","生命值":{"当前":150,"最大":150},"图标":"🗡️"}]}\`
  - 单位格=5尺 (战斗网格单位)
  - 相同UNIT_ID会合并更新，新UNIT_ID会插入
  - 兼容参考模板的 legacy 行：\`{"单位名称":"Bell","类型":"Token","坐标":{"x":5,"y":10},"大小":{"w":1,"h":1},"Token":"adventurer:Bell"}\`（系统会转为标准 UNIT_ID 行）
  - 若使用 legacy 行，务必包含至少一条 Config 尺寸信息（例如 \`{"单位名称":"Map_Config","类型":"Config","坐标":{"w":20,"h":20}}\`）

□ **地图视觉信息** (set_map_visuals) - 设置战斗地图的视觉描述
  \`{"action":"set_map_visuals", "key":"gameState.战斗.视觉", "value":{"地图尺寸":{"宽度":20,"高度":15},"地形描述":"石质走廊，墙壁潮湿","光照":"昏暗","天气":"雾气弥漫"}}\`
  - 兼容 COMBAT_Map_Visuals 语义：\`{"SceneName":"地城回廊","VisualJSON":{"dimensions":{"width":20,"height":20},"ground":"stone","terrain_objects":[{"type":"pillar","x":8,"y":9,"w":1,"h":1}]},"GridSize":"20x20"}\`
  - 光照请使用 明亮/昏暗/黑暗（其他描述会被归一为“其他”）

□ **探索地图结构** (upsert_exploration_map) - 以 MapStructureJSON 驱动 MID 的 SVG 地图
  \`{"command":"upsert_exploration_map","value":{"LocationName":"公会本部一层大厅","MapStructureJSON":{"mapName":"公会本部一层大厅","mapSize":{"width":980,"height":620},"rooms":[{"id":"hall_entry","name":"入口大厅","type":"entrance","x":40,"y":60,"width":260,"height":140},{"id":"hall_main","name":"主大厅","type":"hall","x":320,"y":60,"width":420,"height":220},{"id":"corridor_east","name":"东侧走廊","type":"corridor","x":760,"y":80,"width":120,"height":80}],"doors":[{"x":300,"y":130,"type":"door","orientation":"vertical","connects":["hall_entry","hall_main"]},{"x":750,"y":120,"type":"open","orientation":"vertical","connects":["hall_main","corridor_east"]}],"features":[{"x":500,"y":180,"type":"statue","description":"女神雕像"},{"x":840,"y":140,"type":"chest","description":"补给箱"}]}}}\`
  - MapStructureJSON 必须是对象，不要字符串化
  - 建议同时提供 MapStructureJSON.LastUpdated（ISO 时间）用于地图版本追踪
  - 地图命名与功能区划必须遵循地错（DanMachi）语义，不得混入其他IP
  - rooms/doors/features 缺失会导致 SVG 无法正确渲染

□ **先攻设置** (set_initiative) - 设置战斗先攻与行动顺序
  \`{"action":"set_initiative", "key":"gameState.战斗", "value":{"initiative_order":["U_Player","U_Goblin_01"],"current_actor":"U_Player","unit_names":{"U_Player":"Bell","U_Goblin_01":"哥布林"}}}\`

□ **骰池消耗** (consume_dice_rows) - 消耗骰池中的骰子 (按id或数量)
  - 按id消耗: \`{"action":"consume_dice_rows", "key":"gameState.骰池", "value":{"ids":["Die_001","Die_002"]}}\`
  - 按数量消耗: \`{"action":"consume_dice_rows", "key":"gameState.骰池", "value":{"count":3}}\`
  - 被消耗的骰子会标记为"已使用"并从池中移除

□ **骰池补充** (refill_dice_pool) - 批量补充标准骰池
  - \`{"action":"refill_dice_pool", "value":{"count":5,"类型":["d4","d6","d8","d10","d12","d20","d100"],"用途":"战斗预备"}}\`
  - count 表示批次数，每批会按类型列表生成一组骰子

□ **DND检定** (roll_dice_check) - 执行掷骰检定并写入判定事件
  - \`{"action":"roll_dice_check", "value":{"行动者":"Bell","动作":"察觉检定","目标":"可疑脚印","DC":15,"属性调整":2,"熟练加值":2,"优势":true,"骰子类型":"d20","消耗骰池":true,"标签":["skill_check"]}}\`
  - 支持字段：优势/劣势、表达式(如 \`2d6+3\`)、属性/熟练/额外加值
  - 成功后会写入 \`gameState.战斗.判定事件\`

□ **行动经济初始化** (set_action_economy) - 设置回合资源池
  - \`{"action":"set_action_economy","value":{"回合":12,"当前行动者":"U_Player","资源":[{"单位ID":"U_Player","动作":1,"附赠":1,"反应":1,"移动":30}]}}\`

□ **行动资源消耗** (spend_action_resource) - 消耗动作/附赠/反应/移动
  - \`{"action":"spend_action_resource","value":{"单位ID":"U_Player","资源":"动作","消耗":1,"原因":"进行近战攻击"}}\`

□ **攻击检定** (resolve_attack_check) - 命中判定并可附带伤害结算
  - \`{"action":"resolve_attack_check","value":{"行动者":"Bell","目标":"哥布林","动作":"长剑斩击","命中DC":14,"命中加值":5,"优势":false,"伤害表达式":"1d8","伤害加值":3,"目标UNIT_ID":"U_Goblin_01","消耗骰池":true}}\`

□ **豁免检定** (resolve_saving_throw) - d20豁免对抗并可附带伤害
  - \`{"action":"resolve_saving_throw","value":{"行动者":"哥布林","来源":"火焰术","动作":"敏捷豁免","豁免类型":"DEX","DC":15,"豁免加值":2,"失败伤害表达式":"2d6","成功伤害表达式":"1d6","目标UNIT_ID":"U_Goblin_01"}}\`

□ **纯伤害掷骰** (resolve_damage_roll) - 仅结算伤害并更新目标HP
  - \`{"action":"resolve_damage_roll","value":{"行动者":"Bell","目标":"哥布林","动作":"偷袭附伤","伤害表达式":"2d6","伤害加值":0,"目标UNIT_ID":"U_Goblin_01"}}\`

□ **日志摘要** (append_log_summary) - 追加回合摘要
  \`{"action":"append_log_summary", "key":"gameState.日志摘要", "value":{"回合":15,"时间":"第3日 14:30","摘要":"Bell在地下城第7层遭遇哥布林，战斗中习得新技能","关键事件":["战斗开始","技能觉醒"]}}\`

□ **日志大纲** (append_log_outline) - 追加章节大纲
  \`{"action":"append_log_outline", "key":"gameState.日志大纲", "value":{"章节":"第一卷","标题":"冒险者的起点","开始回合":1,"结束回合":20,"事件列表":["初次进入地下城","遇见赫斯缇雅","加入眷族"]}}\`

□ **可选行动列表** (set_action_options) - 设置当前可选行动 (需启用enableActionOptions设置)
  \`{"action":"set_action_options", "key":"gameState.可选行动列表", "value":[{"id":"Act_001","名称":"全力一击","描述":"蓄力后全力攻击敌人","类型":"攻击","消耗":{"体力":30},"条件":"需要蓄力至少1回合","优先级":1}]}\`

□ **NPC更新/插入** (upsert_npc) - 批量更新或创建NPC (按id合并)
  \`{"action":"upsert_npc", "key":"gameState.社交", "value":[{"id":"Char_Ryu", "当前状态":"在场", "所在位置":"丰饶的女主人", "职业身份":"酒馆店员"}]}\`
  - 支持部分更新 (TavernDB风格)，只需提供id和变更字段

□ **物品更新/插入** (upsert_inventory) - 批量更新或获得物品 (按id或名称合并)
  \`{"action":"upsert_inventory", "key":"gameState.背包", "value":[{"名称":"回复药", "数量":3, "所属人":"Bell", "价值单位":"法利"}]}\`
  - 若id缺失，则尝试按名称匹配；若无匹配则创建新物品

[扩展指令注意事项]
- 所有扩展指令都会经过Zod验证，格式错误会被忽略并记录警告
- set_encounter_rows/upsert_battle_map_rows/set_map_visuals 仅在战斗场景使用
- upsert_exploration_map 用于探索场景的 MID 地图 SVG 结构更新（优先于 canvas），且应按地错（DanMachi）地点语义补全
- consume_dice_rows 返回被消耗的骰子列表
- refill_dice_pool 用于预生成标准骰池；roll_dice_check 会将结果写入 判定事件
- resolve_attack_check/resolve_saving_throw/resolve_damage_roll 会写入结构化判定流水，可同步更新目标HP
- append_log_summary/append_log_outline 用于回合后总结和章节记录
- set_action_options 需要检查系统设置中的enableActionOptions标志
</指令场景与示例>`;
