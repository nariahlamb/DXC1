# Mobile UI Alignment & Usability Optimization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Align mobile UI entry points and responsiveness with desktop while improving mobile usability (safe areas, viewport height, touch targets).

**Architecture:** Keep the existing dual-layout approach (desktop panels vs mobile shell). Wire mobile-only views where they exist, normalize breakpoints to avoid md-width mismatch, and update CSS classes for safe-area and viewport height handling.

**Tech Stack:** React 19, TypeScript, Tailwind CSS 4, Vite.

---

### Task 1: Normalize layout breakpoint and routing switch

**Files:**
- Modify: `E:/github/Aha-Loop/DXC/components/GameInterface.tsx:299-457`

**Step 1: Write the failing test**

No automated UI test framework is present. Add a manual checklist entry in this plan and validate visually after changes.

**Step 2: Run test to verify it fails**

Manual check (pre-change expected to fail):
- On tablet-width (md), desktop layout is used but left/right panels still in mobile widths (misaligned).

**Step 3: Write minimal implementation**

Change layout switch from `md` to `lg`:
- Desktop container: `hidden lg:flex`
- Mobile container: `lg:hidden`

**Step 4: Run test to verify it passes**

Manual check:
- At md width, mobile shell is used; desktop layout only at lg+.

**Step 5: Commit**

```bash
git add components/GameInterface.tsx
git commit -m "fix: align layout breakpoint for mobile shell"
```

---

### Task 2: Wire MobileMapView into mobile entry points

**Files:**
- Modify: `E:/github/Aha-Loop/DXC/components/GameInterface.tsx:419-455`
- Modify: `E:/github/Aha-Loop/DXC/components/mobile/MobileMenuOverlay.tsx:115-140`

**Step 1: Write the failing test**

Manual check:
- On mobile, opening “地图” uses desktop MapModal instead of MobileMapView.

**Step 2: Run test to verify it fails**

Manual check on mobile width: Map opens as modal, not full mobile map view.

**Step 3: Write minimal implementation**

- Add a new mobile tab id: `MAP` and render `<MobileMapView ...>` when active.
- Update `MobileBottomNav` or `MobileMenuOverlay` to route Map to the new `MAP` tab instead of opening MapModal.

**Step 4: Run test to verify it passes**

Manual check:
- On mobile, Map opens as MobileMapView with tabs for MAP/QUESTS/STORY.

**Step 5: Commit**

```bash
git add components/GameInterface.tsx components/mobile/MobileMenuOverlay.tsx
git commit -m "feat: use mobile map view in mobile shell"
```

---

### Task 3: Wire MobileInventoryView into mobile entry points

**Files:**
- Modify: `E:/github/Aha-Loop/DXC/components/GameInterface.tsx:419-455`
- Modify: `E:/github/Aha-Loop/DXC/components/mobile/MobileMenuOverlay.tsx:115-140`
- (Optional) Modify: `E:/github/Aha-Loop/DXC/components/mobile/MobileBottomNav.tsx:36-43`

**Step 1: Write the failing test**

Manual check:
- On mobile, no path to inventory view.

**Step 2: Run test to verify it fails**

Manual check on mobile width: no inventory entry.

**Step 3: Write minimal implementation**

- Add a new mobile tab id: `INVENTORY` and render `<MobileInventoryView ...>`.
- Add a “背包” menu entry in `MobileMenuOverlay` to set that tab.
- (Optional) Add a bottom-nav shortcut if desired; keep to menu-only for minimal change.

**Step 4: Run test to verify it passes**

Manual check:
- On mobile, “背包” opens MobileInventoryView.

**Step 5: Commit**

```bash
git add components/GameInterface.tsx components/mobile/MobileMenuOverlay.tsx components/mobile/MobileBottomNav.tsx
git commit -m "feat: add mobile inventory entry"
```

---

### Task 4: Add safe-area padding and improve touch target sizing

**Files:**
- Modify: `E:/github/Aha-Loop/DXC/components/mobile/MobileTopNav.tsx:63-115`
- Modify: `E:/github/Aha-Loop/DXC/components/mobile/MobileBottomNav.tsx:36-43`

**Step 1: Write the failing test**

Manual check:
- On notch devices, top bar content overlaps status bar.
- Touch targets are ~14px icons with small hit area.

**Step 2: Run test to verify it fails**

Manual check on iOS notch / Android cutout: top bar overlaps.

**Step 3: Write minimal implementation**

- Add `pt-[env(safe-area-inset-top)]` to top bar container and increase height to keep content centered.
- Ensure bottom nav uses `pb-[env(safe-area-inset-bottom)]` if `pb-safe` is not defined.
- Wrap icon buttons with `h-8 w-8` (or similar) to increase hit area without changing visuals.

**Step 4: Run test to verify it passes**

Manual check:
- Top bar is pushed below status bar; buttons easier to tap.

**Step 5: Commit**

```bash
git add components/mobile/MobileTopNav.tsx components/mobile/MobileBottomNav.tsx
git commit -m "fix: improve mobile safe-area and touch targets"
```

---

### Task 5: Fix mobile viewport height usage

**Files:**
- Modify: `E:/github/Aha-Loop/DXC/components/Home.tsx:135-139`
- Modify: `E:/github/Aha-Loop/DXC/components/CharacterCreation.tsx:78-94`

**Step 1: Write the failing test**

Manual check:
- On iOS Safari, address bar collapsing causes layout jump or clipping due to `h-screen`.

**Step 2: Run test to verify it fails**

Manual check: Scroll/rotate triggers jump.

**Step 3: Write minimal implementation**

- Replace `h-screen` with `min-h-[100dvh]` (or `h-[100svh]`) on mobile containers.

**Step 4: Run test to verify it passes**

Manual check:
- Layout remains stable on scroll/rotation.

**Step 5: Commit**

```bash
git add components/Home.tsx components/CharacterCreation.tsx
git commit -m "fix: use dynamic viewport units on mobile"
```

---

### Task 6: Reduce fixed min-height in phone modal for small screens

**Files:**
- Modify: `E:/github/Aha-Loop/DXC/components/game/modals/SocialPhoneModal.tsx:468`

**Step 1: Write the failing test**

Manual check:
- On small phones, `min-h-[600px]` forces overflow/cutoff.

**Step 2: Run test to verify it fails**

Manual check on small viewport: modal overflows.

**Step 3: Write minimal implementation**

- Replace `min-h-[600px]` with `min-h-[min(600px,100dvh)]` or remove and rely on container flex.

**Step 4: Run test to verify it passes**

Manual check:
- Modal fits small screens without clipping.

**Step 5: Commit**

```bash
git add components/game/modals/SocialPhoneModal.tsx
git commit -m "fix: reduce mobile phone modal min-height"
```

---

### Task 7: Manual regression checklist

**Files:**
- None

**Step 1: Run visual checks**

Checklist:
- Mobile map opens in MobileMapView and supports map/quests/story tabs.
- Mobile inventory opens in MobileInventoryView.
- Top nav respects safe area; bottom nav not obscured by home indicator.
- md width uses mobile shell; lg+ uses desktop layout.
- Home and character creation screens do not jump with address bar.
- Phone modal fits on small screens.

**Step 2: Commit**

No commit (documentation-only).

---

## Execution Handoff

Plan complete and saved to `docs/plans/2026-02-03-mobile-ui-align-optimization.md`. Two execution options:

1. **Subagent-Driven (this session)** - I dispatch fresh subagent per task, review between tasks, fast iteration

2. **Parallel Session (separate)** - Open new session with executing-plans, batch execution with checkpoints

Which approach?
