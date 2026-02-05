# DXC UI/UX 全局统一提升计划 (The "Frosted Fluid" Initiative)

## 0. 核心愿景
打造一个**沉浸式、现代化、具有呼吸感**的开放世界RPG界面。
视觉语言：**磨砂流体 (Frosted Fluid)**。
核心关键词：`去边框化`、`光影层级`、`动态模糊`、`丝滑交互`。

---

## 1. 视觉系统规范 (Visual System)

### 1.1 色彩体系 (Color Palette)
我们将统一现有的 `Astral`, `Yorha`, `Dungeon` 色板，建立语义化映射。

*   **背景层 (Backgrounds)**
    *   `bg-layer-base`: `#050508` (深渊黑，用于底层背景)
    *   `bg-layer-overlay`: `rgba(16, 42, 67, 0.6)` (星界蓝-半透，用于HUD背景)
    *   `bg-layer-glass`: `rgba(255, 255, 255, 0.03)` + `backdrop-blur-xl` (磨砂玻璃，用于弹窗)
    *   `bg-layer-floating`: `rgba(30, 30, 40, 0.9)` (高遮罩，用于Tooltip/下拉菜单)

*   **功能色 (Functional)**
    *   `text-primary`: `#f0f4f8` (主文本，高亮)
    *   `text-secondary`: `#94a3b8` (次要文本，说明)
    *   `text-muted`: `#475569` (不可用/装饰性文本)
    *   `accent-gold`: `#fbbf24` (传说/关键交互，流光效果)
    *   `accent-blue`: `#38bdf8` (魔法/科技/选中状态)
    *   `accent-red`: `#f43f5e` (危险/生命值/错误)
    *   `accent-green`: `#10b981` (安全/成功/增益)

### 1.2 质感与光影 (Texture & Lighting)
*   **磨砂玻璃 (Frosted Glass)**: 统一使用 `backdrop-blur-md` (12px) 到 `backdrop-blur-xl` (24px)。
*   **噪点 (Noise)**: 在所有深色背景叠加 3% 透明度的动态噪点，消除纯色的廉价感。
*   **光晕 (Glow)**: 关键元素（如选中的按钮）周围添加 `box-shadow` 扩散光晕，而非简单的边框变色。

### 1.3 排版 (Typography)
*   **标题**: `Cinzel` (衬线体，史诗感)，用于页面标题、BOSS名字。
*   **正文**: `Noto Serif SC` (衬线体，阅读舒适)，用于剧情、物品描述。
*   **UI/数据**: `Inter` 或 `Rajdhani` (无衬线，清晰)，用于属性数值、设置菜单。

---

## 2. 组件架构标准化 (Component Architecture)

### 2.1 通用弹窗 (Universal Modal)
废弃各处散落的 Modal 实现，构建统一的 `<BaseModal />`。
*   **特性**:
    *   统一的 `AnimatePresence` 入场/出场动画 (Scale 95%->100%, Opacity 0->1)。
    *   统一的背景遮罩 (Black/60% + Blur 4px)。
    *   支持 `size` 预设 (Small, Medium, FullScreen, SidePanel)。
    *   内置 `Esc` 关闭和点击遮罩关闭逻辑。
    *   统一的 Header 样式（无边框，仅文字+光效）。

### 2.2 交互元件 (Interactive Elements)
*   **Button**:
    *   `variant="solid"`: 填充色，用于主要操作。
    *   `variant="glass"`: 磨砂玻璃，用于次要操作。
    *   `variant="ghost"`: 仅文字+Hover光效，用于低频操作。
    *   **微交互**: 点击时 `scale(0.98)`，Hover时光标变为“精制手套”或特定图标。
*   **Tooltip**:
    *   实现智能定位（自动判断屏幕边缘）。
    *   支持富文本（颜色代码、图标嵌入）。
    *   物品对比功能（按住 Shift 显示对比）。

### 2.3 数据展示 (Data Display)
*   **ItemCard**: 统一物品展示卡片，包含稀有度边框流光。
*   **PropertyBar**: 属性条（HP/MP/EXP），使用斜切角设计 (clip-path)，带动态流光填充。

---

## 3. 界面模块改造计划 (View Specific Overhaul)

### 3.1 HUD (主界面)
*   **目标**: 极致的沉浸感，非战斗状态隐藏次要信息。
*   **改造**:
    *   左上角状态栏：重构为精简模式，战斗时自动展开详细数值。
    *   右下角日志：增加渐变遮罩，顶部消息透明度渐变，防止文字堆叠遮挡视野。
    *   功能菜单：折叠进“系统球”或汉堡菜单，不要直接平铺一排图标。

### 3.2 系统/设置菜单 (System/Settings)
*   **布局**: 采用 **左侧导航+右侧内容** 的二分栏布局。
*   **交互**: 切换Tab时，右侧内容区带有轻微的 `Slide + Fade` 动画。
*   **内容**:
    *   增加“界面缩放”滑块。
    *   增加“画质/性能”预设切换。

### 3.3 角色与背包 (Character & Inventory)
*   **布局**: 采用 **3D展示/立绘(左) + 数据面板(右)** 布局。
*   **背包**:
    *   网格化物品栏，选中物品时在右侧显示大图和详细Lore。
    *   分类标签使用“书签”样式或顶部胶囊切换。

---

## 4. 交互流程优化 (UX Improvements)

*   **快捷键响应**: 全局注册快捷键 (I:背包, C:角色, M:地图, Esc:返回/设置)。
*   **无缝切换**: 打开菜单时，游戏世界不应完全暂停（如果是多人/联网），而是进入“慢动作”或背景模糊状态。
*   **加载反馈**: 任何超过 200ms 的操作都应显示加载态（Loading Spinner 或 骨架屏）。
*   **错误处理**: 使用 Toast（顶部通知条）代替 `alert()`，样式需符合游戏风格。

---

## 5. 执行路线图 (Roadmap)

1.  **Phase 1: 基础建设** (当前)
    *   [ ] 完善 `tailwind.config.js` 引入语义化颜色。
    *   [ ] 封装 `<BaseModal />` 和 `<Button />` 组件。
    *   [ ] 建立全局 `SoundManager` (预留接口，暂不实现音频)。

2.  **Phase 2: 核心界面重构**
    *   [ ] 重写 `SettingsModal`，作为新UI的试验田。
    *   [ ] 重写 `TopNav` 和 `BottomBanner` (HUD)。

3.  **Phase 3: 复杂系统迁移**
    *   [ ] 迁移 `InventoryModal` 到新设计。
    *   [ ] 迁移 `CharacterView` 到新设计。

4.  **Phase 4: 全局打磨**
    *   [ ] 统一所有 Tooltip。
    *   [ ] 调整动画曲线。
    *   [ ] 可用性测试（字体大小、点击热区检查）。
