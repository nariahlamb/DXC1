# 移动端 UI/UX 适配与修复计划

## 1. 任务概述
**目标**：全方位检查并修复 DXC 项目在移动端的 UI/UX 问题，确保布局适配、交互流畅、视觉一致。
**核心策略**：双模式布局 (Dual-Mode) + 移动端优先模态 (Mobile-First Modals)。

## 2. 实施计划

### Phase 1: 基础设施与模态重构 (高优先级)
**目标**：解决最严重的弹窗体验问题和全局样式基建。

1.  **全局样式与断点检查**
    -   [ ] 检查 `tailwind.config.js` 断点配置，确认移动端基准 (默认 `< 768px`)。
    -   [x] 确保 `index.html` viewport 设置正确 (`interactive-widget=resizes-content`)。

2.  **重构 `BaseModal` (核心)**
    -   [ ] 修改 `components/ui/base/BaseModal.tsx`。
    -   [ ] 引入移动端检测 (通过 CSS `md:hidden` 或 JS Hook)。
    -   [ ] **移动端行为**：强制全屏 (`fixed inset-0`) 或底部抽屉样式。
    -   [ ] **样式调整**：移除移动端的圆角 (`rounded-none`)，调整 padding，确保关闭按钮易触达。
    -   [ ] **层级管理**：确保 Modal z-index 高于 `MobileBottomNav`。

3.  **键盘防遮挡优化**
    -   [x] 优化 `components/game/CenterPanel.tsx` 和 `GameInput.tsx`。
    -   [x] 使用 `dvh` (Dynamic Viewport Height) 确保布局适应软键盘。
    -   [x] 验证输入框聚焦时，日志区域是否能自动滚动到底部。

### Phase 2: 核心面板适配
**目标**：提升主要游戏界面的可读性和操作性。

4.  **适配 `LeftPanel` (角色状态)**
    -   [ ] 针对移动端优化 `components/game/LeftPanel.tsx`。
    -   [ ] 增大字号：将 `text-[10px]` 调整为 `text-xs` (12px) 或 `text-sm`。
    -   [ ] 增加行高和间距，防止误触。
    -   [ ] 考虑在移动端隐藏次要信息，或使用折叠面板。

5.  **适配 `CenterPanel` (游戏主控)**
    -   [x] 调整日志区域字号：移动端使用 larger font (e.g., 15px/16px) 并添加 break-words 防止溢出。
    -   [ ] 优化 `GameInput` 发送按钮尺寸 (>44px)。
    -   [x] 优化快捷指令栏 (`QuickActions`) 的触摸滑动体验 (添加 max-w-full)。

### Phase 3: 交互细节与视觉一致性
**目标**：打磨细节，提升 "Native App" 质感。

6.  **按钮与触控反馈**
    -   [ ] 检查所有 `Button` 组件 (`BaseButton`, `GameButton`)。
    -   [ ] 添加 `active` 状态反馈 (如 `active:scale-95`, `active:bg-opacity-80`)。
    -   [ ] 确保所有交互元素最小点击区域为 44x44px。

7.  **视觉降级与优化**
    -   [ ] 检查 `backdrop-blur` 使用。
    -   [ ] 在移动端/低性能模式下，使用高不透明度纯色背景替代重度模糊，提升滚动帧率。

8.  **移动端专用组件检查**
    -   [ ] `MobileTopNav` & `MobileBottomNav`: 检查安全区适配 (`safe-area-inset`)。
    -   [ ] `MobileMapView`: 检查手势冲突（地图拖拽 vs 页面滚动）。
    -   [ ] `MobileInventoryView`: 检查列表项高度和操作便捷性。

## 3. 关键文件清单

| 模块 | 文件路径 | 修改重点 |
|------|----------|----------|
| **Modals Core** | `components/ui/base/BaseModal.tsx` | 核心改造：移动端全屏/抽屉逻辑 |
| **Modal Wrapper** | `components/ui/ModalWrapper.tsx` | 布局容器适配 |
| **Global Config** | `tailwind.config.js` | 确认断点与颜色安全区 |
| **Global Layout** | `App.tsx`, `index.html` | 视口高度 (dvh) 与 Meta 标签 |
| **Game Layout** | `components/game/CenterPanel.tsx` | 输入框防遮挡，日志区域自适应 |
| **Game Layout** | `components/game/LeftPanel.tsx` | 字体大小 (text-xs/sm)，行高增加 |
| **Game Input** | `components/game/center/GameInput.tsx` | 按钮触控区域优化 |
| **UI Components** | `components/ui/base/BaseButton.tsx` | Active 状态反馈 |
| **Mobile Nav** | `components/mobile/MobileTopNav.tsx` | 安全区适配 |
| **Mobile Nav** | `components/mobile/MobileBottomNav.tsx` | 安全区适配 |
| **Mobile Views** | `components/mobile/MobileInventoryView.tsx` | 列表项高度优化 |
| **Mobile Overlay** | `components/mobile/MobileMenuOverlay.tsx` | 遮罩层与点击穿透处理 |

## 4. SESSION_ID
- **Codex**: `019c30cb-6074-7150-b69c-06f73a68c23b`
- **Gemini**: `ed1146f7-fdd2-4dda-9418-aeb2da6cc17d`
