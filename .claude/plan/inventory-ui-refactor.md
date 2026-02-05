# 背包界面重构计划（Inventory UI Refactor）

目标：修复物品名称过长被截断、减少空白浪费、提升直观性；所有 UI 文本改为简体中文，保持 DanMachi/Hestia Blue 视觉风格。

## 背景与现状
- Desktop 背包模态：`components/game/modals/InventoryModal.tsx`
  - 名称使用 `truncate` 单行，卡片高度固定 `h-24`，左侧图标区 `w-20` 较宽，信息区 `p-2.5` 垂直空间占用高。
  - 详情面板存在英文标签（Statistics、Attack/Defense/Recovery、Value、Durability、Magic Sword、Effect、Equip/Unequip/Use Item、Inventory Empty）。
- 移动版：`components/mobile/MobileInventoryView.tsx`（未全文展开，但已知名称 `truncate`、网格卡片 min-h≈120px、底部 Sheet 详情）。
- 类型：`types/item.ts`（字段中文：名称、描述、数量、品质/稀有度、攻击力、防御力、恢复量、耐久等）。
- 视觉：Hestia Blue + glassmorphism + 稀有度颜色由 `getRarityConfig` 提供。

## 设计原则
1) 名称可读：允许多行（最多 2 行）或省略号+悬浮提示；中文优先显示完整名称。
2) 空间优化：压缩左右留白、降低卡片最小高度、提升网格密度；但保持可点击区足够大。
3) 信息层级：名称 > 品质/类型 > 数量/等级 > 主属性/耐久。
4) 全中文：所有静态文案中文化，与现有主题一致。

## 实施步骤
1. **抽象/复用卡片样式（轻度重构）**
   - 在 `InventoryModal.tsx` 内局部复用：提炼卡片布局常量（图标区宽度、padding、line-clamp）以便同步到移动版。
   - 如需单独组件，可先在本文件内内联小组件（避免跨文件大改）。

2. **桌面卡片信息区调整**（`InventoryModal.tsx`）
   - 左侧图标区由 `w-20` 收紧至 `w-16`，保留稀有度竖条。
   - 名称：`truncate` → `line-clamp-2`，字体 `text-sm`，行高 `leading-tight`；超长提供 `title={item.名称}`。
   - 副信息行：品质/类型/等级需求，保持紧凑 `text-[10px]`，减少 `gap`。
   - 底部统计：若有主属性，用行内紧凑徽章；无主属性时描述摘要改为 `line-clamp-2`，字体稍大于 10px；耐久条保留。
   - 卡片最小高度改为自适应（移除 `h-24`，如需下限使用 `min-h-[88px]`）。
   - 网格列：提升密度 `md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`。

3. **详情面板中文化与排版**（`InventoryModal.tsx`）
   - 标题/分节：Statistics→“属性”，Durability→“耐久度”，Magic Sword→“魔剑技”，Effect→“特效”，Value→“估值”，Attack/Defense/Recovery 统一中文短标签（攻/防/回复）。
   - 按钮：Equip→“装备”，Unequip→“卸下”，Use Item→“使用道具”，空状态 “Inventory Empty”→“背包为空”。
   - 描述占位：无描述时提示“暂无描述”。
   - 保持稀有度/类型徽章样式，确保中文显示。

4. **移动版卡片与详情**（`components/mobile/MobileInventoryView.tsx`）
   - 名称 `truncate` → `line-clamp-2`，`title` 提示。
   - 卡片 min-h 下降到 ~100px；信息区 padding 收紧，数量/类型行保持紧凑。
   - 详情 bottom sheet 中的英文标签（品质、类型、魔剑/特效/耐久等）改中文，与桌面一致。

5. **一致性清理**（可选但建议）
   - `components/game/modals/LootVaultModal.tsx`、`EquipmentModal.tsx` 的名称展示若有 `truncate`，改为 `line-clamp-2` + `title`，中文标签对齐。

6. **测试与验收**
   - 桌面：不同宽度下网格列数、长名称显示、选中状态、装备/消耗操作仍可用。
   - 移动：长名称两行显示可见，滚动流畅，详情底部弹层中文文案正确。
   - 视觉：稀有度颜色、Hestia Blue 玻璃风保持；对比度不低于现状。

## 关键文件与修改点
- `components/game/modals/InventoryModal.tsx`
  - 卡片布局（宽度、高度、line-clamp、padding、网格列数）
  - 详情面板文案中文化、按钮中文化
- `components/mobile/MobileInventoryView.tsx`
  - 卡片名称 line-clamp、padding/min-h、数量/类型行
  - 详情底部弹层中文文案
- （可选）`components/game/modals/LootVaultModal.tsx`, `components/game/modals/EquipmentModal.tsx`
  - 名称溢出处理、中文标签一致性

## 风险与缓解
- **布局抖动**：多行名称导致卡片高度不齐 → 使用 `line-clamp-2` + `gap` 控制，最小高度下限。
- **可读性**：字体过小 → 仅在副信息行使用 10px，正文保持 12-14px。
- **样式回归**：网格列调整可能影响小屏 → 保持移动 `grid-cols-2`，仅提升桌面列数。

## 外部模型会话
- Codex：未成功（provider/model 未配置，需修复后可重跑）
- Gemini 设计分析会话：`SESSION_ID: 2f0553e3-8b73-4308-b2f3-c3f5ca04d4c3`
