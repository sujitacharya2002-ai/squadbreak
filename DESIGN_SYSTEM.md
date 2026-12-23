# SquadBreak Design System

Single source of truth for layout, responsive sizing, tokens, reusable UI primitives, and screen shells across desktop, tablet, and mobile viewports.

---

## 1. Design Tokens (`src/index.css`)

All visual tokens live inside `@theme` and `:root` in `src/index.css`. Do **not** create a `tailwind.config.*` file or install external UI/CSS libraries.

### Palette & Surfaces
| Token | Value | Usage |
| --- | --- | --- |
| `--color-bg-base` | `#02081e` | Deep midnight stadium canvas |
| `--color-bg-elevated` | `#041033` | Modals, outer rails, floating overlays |
| `--color-surface-card` | `#051438` | Primary surface panels & boxes |
| `--color-surface-raised` | `#081f56` | Hovered/active controls, secondary cards |
| `--color-brand-blue` / `bright` / `soft` | `#2563eb` / `#3b82f6` / `#93c5fd` | Primary interactive chrome & borders |
| `--color-brand-red` / `bright` / `soft` | `#c8102e` / `#e11d38` / `#fda4af` | Action highlights, pass/danger & SquadBreak crimson |
| `--color-brand-gold` / `soft` | `#fde047` / `#fef08a` | Special cards, winners, highlights |
| `--color-brand-emerald` | `#10b981` | Active/locked-in ready states |

### Typography
- **Display**: `--font-display` (`"Outfit"`) — headers, card names, score callouts.
- **Body**: `--font-sans` (`"Plus Jakarta Sans"`) — UI labels, descriptions, lists.
- **Telemetry / Numbers**: `--font-mono` (`"JetBrains Mono"`) paired with `.tabular-nums` on timers, coin counts, bid amounts, and tables.

### Sizing, Chrome & Card Tokens
- **Chrome**: `--sb-header-h` (`44px..56px`), `--sb-participant-bar-h` (`26px..34px`).
- **Buttons**: `--sb-btn-h-sm` (`32px`), `--sb-btn-h-md` (`40px`), `--sb-btn-h-lg` (`48px`), expanded automatically to `--sb-control-h: 42px` on coarse touch devices.
- **Cards**: `--sb-player-card-ratio: 5 / 7`, `--sb-power-card-ratio: 2 / 3`, `--sb-card-min-w`, `--sb-power-card-w`.
- **Spacing**: `--sb-gutter`, `--sb-panel-pad`, `--sb-page-px`, `--sb-page-py`, and mobile safe-area insets (`--sb-safe-*`).

### Z-Index Layers
| Tier | Token | Value | Purpose |
| --- | --- | --- | --- |
| Viewport / Canvas | `--z-viewport` / `--z-fullscreen` | `40` / `50` | `GameViewport` & fullscreen overlays |
| Base Modal | `--sb-z-modal` | `70` | Standard dialogs (`Modal size=... zLayer="base"`) |
| Overlay | `--sb-z-overlay` | `80` | Secondary overlays (`zLayer="overlay"`) |
| Priority | `--sb-z-priority` | `90` | Critical confirmations / Rulebook / Settings (`zLayer="priority"`) |
| Portal Root | `--sb-z-portal` | `95` | `GameViewport` scoped portal container |
| Tooltip | `--sb-z-tooltip` | `100` | Floating hints above all modals |

---

## 2. Reusable UI Primitives (`src/components/ui`)

Import primitives from `src/components/ui`:

- **`Button` & `IconButton`**: Variants `primary | secondary | gold | ghost | danger | chip`; sizes `sm | md | lg | full`. Enforces single-line whitespace-nowrap labels, accessible focus-visible rings, and minimum hit heights.
- **`AppHeader`**: 3-slot non-wrapping bar (`left`, `center`, `right`) anchored to `--sb-header-h` with consistent spacing and subtle backdrop blur.
- **`Tabs`**: `variant="segmented" | "underline" | "sidebar"` with proper `role="tablist"`, `role="tab"`, and `aria-selected` bindings.
- **`Modal`**: Automatically portals into `useGameCanvasPortalTarget()` so modals work both inside standalone menus and inside scaled `GameViewport` arenas. Supports `size="sm" | "md" | "lg" | "xl" | "full"`, `zLayer="base" | "overlay" | "priority"`, `Escape` & backdrop dismissal, sticky header/footer, scrollable body, and optional stadium backdrop.
- **`Panel` & `PanelHeader`**: Standardized card/container chrome with `tone="default" | "highlight" | "danger" | "gold"` and consistent `--radius-panel` framing.
- **`SearchBar`**: Unified search input with clear button and optional adjacent filter controls.
- **`PlayerCard` & `PowerCard`**: Thin responsive wrappers over `PlayerTradingCard` and `SpecPowerTradingCard` / `PowerTradingCard` enforcing aspect ratios (`5:7` and `2:3`).
- **`CardGrid`**: Responsive CSS Grid (`repeat(auto-fill, minmax(var(--sb-card-min-w), 1fr))`) with token gutters.

---

## 3. Page Layout Shells (`src/components/layouts`)

Import shells from `src/components/layouts`:

- **`AppShell`**: Top-level page wrapper combining `StadiumBackdropLayer`, safe-area padding, optional `AppHeader`, and `locked` vs `scrollable` body flow.
- **`SetupLayout`**: Setup & Multiplayer Lobby grid (`1` col portrait -> `2` col desktop) with scrollable main body and pinned bottom action bar.
- **`ArenaLayout`**: Live gameplay shell supporting TopBar, ParticipantBar, 3-column or workspace pitch stage, and floating notification slot while respecting `GameViewport`.
- **`ResultsLayout`**: Post-match results overlay frame (`min(1560px, 96%)`, responsive `dvh` height) with desktop sidebar / mobile compact top tabs, scrollable stage, and pinned action bar.
