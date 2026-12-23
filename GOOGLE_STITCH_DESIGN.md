# SquadBreak Multiplayer — Google Stitch Design & Layout Specification

Use this file directly in **Google Stitch** (`stitch.withgoogle.com`) to generate high-fidelity, consistent desktop (`1440×900`) and mobile landscape (`844×390`) layouts for **SquadBreak Multiplayer**.

---

## How to Use This File in Google Stitch
1. **Start a New Project in Stitch** (Desktop Web `1440×900`, Dark Mode).
2. **Paste Section 1 (Global Design System)** into your first prompt or Stitch Design System/Context instructions so colors, typography, borders, and card proportions stay locked across every screen.
3. **Generate Screens One by One** by copying any screen prompt from **Section 2**.
4. **Export**: Export generated screens to **Figma** or **HTML/Tailwind CSS** for rapid iteration.

---

## 1. Global Design System (Paste Into Stitch Project Context)

### Brand Identity & Visual Direction
- **Product**: **SquadBreak Multiplayer** — Competitive tactical football (soccer) card-drafting & live auction multiplayer game (2–5 players).
- **Theme**: **Midnight Stadium Broadcast** — Deep midnight navy surfaces, electric royal blue interactive chrome, crimson match-day highlights, and championship metallic gold for Legends, Coins, and primary CTAs.
- **Density**: High-craft sports broadcast HUD. Crisp 1px–1.5px borders, subtle inner highlights, zero clutter, zero redundant subtitles, strict alignment, zero clipping or horizontal scroll.

### Color Palette
| Role | Hex / Gradient | Usage |
| :--- | :--- | :--- |
| Canvas Base | `#02081E` → `#041033` | Full-viewport stadium backdrop & arena background |
| Elevated Panel | `#041033` | Modals, bottom confirmation docks, outer frames |
| Surface Card | `linear-gradient(135deg, #0B2A70 0%, #071D52 50%, #051238 100%)` | Left/right HUD panels, sidebar cards |
| Input / Deep Inset | `#041133` / `#051438` | Search inputs, selects, recessed card trays |
| Primary Blue Accent | `#2563EB` / `#3B82F6` / `#93C5FD` | Panel borders, position chips, secondary icons |
| Crimson Action | `linear-gradient(90deg, #C8102E 0%, #E11D38 50%, #B91C1C 100%)` | Active player tab, Pass/Danger actions, Hot Player header |
| Gold Championship | `linear-gradient(180deg, #FEF08A 0%, #FACC15 50%, #EAB308 100%)` | Primary CTAs (`START BID`, `CONFIRM TRADE`, `KICKOFF`), Coins, Legend Trade header |
| Gold Header Bar | `linear-gradient(90deg, #8A5A06 0%, #C9970F 50%, #8A5A06 100%)` | Legend Trade modal header |
| Dark Amber Surface | `#3A2A06` (border `#EAB308` or `#F59E0B`) | Live status pill, Hot Teammate badge, Trade Rule banner |
| Text Primary / Muted | `#FFFFFF` / `#E0F2FE` / `#93C5FD` / `#FDE047` | Headings, body copy, metadata, gold numeric callouts |

### Typography
- **Display / Headers / Player Names**: `Outfit` (weights `700`, `800`, `900`, tight tracking).
- **UI Body / Labels / Dropdowns**: `Plus Jakarta Sans` (weights `600`, `700`).
- **Numbers / Timers / Coins / Badges**: `JetBrains Mono` (weights `700`, `800`, tabular numerals).

### Component Proportions & Card Rules
- **Player Trading Card**: Strict `5:7` aspect ratio. Collectible shield/frame with player portrait, rating/points badge, club/nation crest, position tag, and uppercase nameplate.
- **Power Card**: Strict `2:3` (or matched to Player Card size in live Arena). Ornate collectible frame with internal top header (`POWER CARD`), bespoke emblem artwork per power (e.g., *Clubside* golden crown & laurel chalice, *Countrymen* national crest, *Euro Glory*, *Rising Sun*), and bold bottom title plate inside the frame. Zero extra overflow text outside the card.
- **Buttons**:
  - `sm`: `32px` height, `rounded-xl` (`12px`).
  - `md`: `40px` height, `rounded-xl` (`12px`).
  - `lg`: `46px–48px` height, `rounded-xl` (`12px`).
  - Single-line `nowrap` labels with clear icon + text alignment.
- **Corner Radii**: `16px` (`rounded-2xl`) for modals and main rails; `12px` (`rounded-xl`) for buttons, inputs, and inner cards; `8px` (`rounded-lg`) for compact badges.

---

## 2. Screen-by-Screen Stitch Prompts

---

### Screen 1: Home Hub (SquadBreak Multiplayer)
**Viewport**: `1440×900` (Locked single-screen viewport, zero vertical scroll)

```text
Design the Home Hub screen for "SquadBreak Multiplayer", a tactical football card-drafting and live auction game, at 1440x900 dark mode over a subtle moody floodlit stadium background (#02081E with radial vignette).

TOP HEADER (single row, 60px height):
- Left: SquadBreak crest logo + bold Outfit wordmark: "Squad" (white) "B" (#38BDF8) "reak" (#EF4444) + uppercase JetBrains Mono tag "MULTIPLAYER" (#FDE047).
- Right: Compact frosted navy pill bar (#051438/75, border #3B82F6/30) containing 4 compact buttons:
  1. Manager Profile chip (Award icon, "Sujit", "Lv.12" badge, "4,850 XP" in #FDE047)
  2. "Rulebook" chip (amber tint)
  3. "Settings" chip (sky tint)
  4. "Fullscreen" ghost icon button

CENTER STAGE (max-width 1024px, centered vertically & horizontally, 2 equal-width cards with 20px gap):
- Left Card — "Create Room" (border 2px #3B82F6/80, dark navy #051438, rounded-2xl):
  - Top 65%: Dramatic stadium match-room artwork with smooth bottom dark gradient scrim.
  - Bottom footer: Gold kicker "Mystery & Auction · Invite Code & Link", bold white Outfit title "Create Room", right-aligned crimson square arrow button (#E11D38).
- Right Card — "Join Room" (border 2px #E11D38/70, vertical gradient #071844 to #030B22, rounded-2xl, padding 24px):
  - Header: Sky/gold icon kicker "JOIN FRIENDS LIVE", bold white title "Join Room", 2-line helper text explaining 6-character code or invite link.
  - Inline Form: Dark navy monospace input (#020A22, placeholder "Room Code (e.g. X7K9M2) or Invite Link") + Gold CTA button "Join Room →".
  - Bottom Divider Section: "RECENT ROOMS" label in #FDE047 with a 2-column grid of 2 compact rejoin cards (room name, 6-char code, manager name, gold "Rejoin" text).
```

---

### Screen 2: Multiplayer Room Setup & Private Lobby
**Viewport**: `1440×900` (Scrollable 2-column body with pinned header and pinned bottom action bar)

```text
Design the Multiplayer Room Setup & Lobby screen for "SquadBreak Multiplayer" at 1440x900 using the Midnight Stadium Broadcast theme (#02081E canvas, #051438 panels, #2563EB borders, #E11D38 crimson, #FACC15 gold).

TOP HEADER (56px):
- Left: "Back" button + "Create / Private Room" title + live room code pill "ROOM: X7K9M2" with Copy Code and Copy Link icon buttons.
- Right: Connection status wifi icon, Rulebook button, Settings button.

MAIN 2-COLUMN LAYOUT (12-column grid, 20px gap):
- Left Column (7 cols) — Match Configuration Panel:
  - Game Mode Toggle (2 large selectable visual cards side-by-side):
    1. "Auction Mode" (selected: gold border #FACC15, gold gavel emblem, subtitle "Live bidding · 1,000+ Coin Budget · Open Discard")
    2. "Mystery Card Mode" (crimson shield "?" emblem, subtitle "Blind deck draws · Tactical swaps · Power cards")
  - League Selector Grid: Clean selectable league chips (Premier League [active blue #2563EB], La Liga, Serie A, Bundesliga, Ligue 1, Champions League, World Legends).
  - Auction Budget & Rules Strip (when Auction Mode active): Starting budget preset buttons (1000C, 1500C, 2000C) + compact rarity minimum bid summary row (Bronze 30C · Silver 60C · Gold 100C · Elite 150C).
- Right Column (5 cols) — Manager Seats Roster (2–5 Players):
  - Header: "SQUAD LOBBY (3 / 5)" + "Add AI Bot" secondary button.
  - 5 stacked seat rows:
    - Seat 1: Host crown badge, avatar initials "SU", "Sujit (Host)", emerald "READY" pill.
    - Seat 2: "Atlas", emerald "READY" pill.
    - Seat 3: "Vortex", amber "WAITING" pill.
    - Seats 4–5: Dashed open slot ("Share invite code or add bot").

PINNED BOTTOM FOOTER BAR (64px, #041033, top border #3B82F6/50):
- Left: Room summary string ("Premier League · Auction Mode · 3 Managers").
- Right: "Toggle Ready" secondary button + large Gold primary CTA button "START MATCH ▶".
```

---

### Screen 3: Formation Draw & Reveal Stage
**Viewport**: `1440×900` (Full-viewport broadcast reveal stage)

```text
Design the Formation Reveal screen for "SquadBreak Multiplayer" at 1440x900 over a darkened midnight stadium backdrop (#020A24).

TOP BROADCAST HEADER (centered):
- Thin horizontal blue hairline rules flanking gold monospace kicker: "PREMIER LEAGUE • AUCTION MODE".
- Massive bold white Outfit display title: "FORMATION".

CENTER STAGE (split horizontal showcase card, centered):
- Left Side: Collectible 5:7 Formation Card tilted slightly with metallic blue/gold glow displaying "4-3-3" in huge Outfit 900 typography and a 4-pill position count strip: "1 GK · 4 DEF · 3 MID · 3 ATT".
- Right Side: Crisp isometric-feel top-down dark navy tactical football pitch panel (#051438 with subtle #3B82F6 pitch lines) displaying 11 glowing circular formation nodes positioned in 4-3-3 rows:
  - ATT row (3 nodes): Coral/Pink (#FF5A79)
  - MID row (3 nodes): Mint Emerald (#2EE8B5)
  - DEF row (4 nodes): Sky Blue (#38BDF8)
  - GK node (1 node): Gold (#FACC15)

BOTTOM ACTION BAR (centered):
- Large championship Gold CTA button (#FEF08A → #EAB308, dark brown text #3A2304): "KICKOFF ▶".
```

---

### Screen 4: Auction Mode — Live Game Arena (Desktop `1440×900`)
**Viewport**: `1440×900` (Zero scroll, exact 3-column 16% / 57% / 27% layout with 12px outer padding & 10px gutters)

```text
Design the Live Auction Mode Game Arena for "SquadBreak Multiplayer" at 1440x900. Strict single-screen dashboard with zero page scrolling, deep midnight navy background (#041033 to #02081E), 12px outer margin, 10px gutters.

1. TOP HUD BAR (40px height, gradient #071844 → #09215E → #071844, border #2563EB/60):
- Left: Square icon emblem + "Auction Mode" (white Outfit 800) + "/ Premier League" (#FF3B5C) + Room Code badge "SB-7KQ2".
- Center: Dark amber live status pill (#3A2A06, border #F59E0B/75) with gavel icon, "LIVE BID · YOUR TURN" (#FEF3C7), and countdown "(00:07)" (#FCD34D).
- Right: Coin balance pill (#0A225A, border #EAB308/75, gold coin icon + "1,250 Coins" in #FDE047 JetBrains Mono 800), Wifi icon button, Menu hamburger button.

2. PARTICIPANT TABS ROW (30px height, 4 equal-width columns, 10px gap):
- Tab 1 (Active/You): Crimson gradient (#C8102E → #E11D38, border #FB7185) — "SUJIT (YOU) · 1,250C".
- Tabs 2–4 (Opponents): Royal navy gradient (#09215D → #081C50, border #2563EB/65) — "ATLAS · 980C", "VORTEX · 1,410C", "NOVA · 1,120C".

3. MAIN 3-COLUMN ARENA GRID (flex height filling remaining ~796px, 16% / 57% / 27% widths):
- LEFT RAIL (16% width, stacked panels, 6px gap):
  a) Squad Points Card (108px height, crimson border #E11D38/70): Huge "72" points readout, clean single focus (with shield emblem top-right).
  b) Objectives Panel (176px height, blue header "OBJECTIVES · REQUIRED 1/2"): Progress bars for "85+ Squad Points (72/85)" and "3+ Hot Teammates (2/3)", plus bottom bonus row "4+ TM +10P · 5+ +20P".
  c) Hot Player Panel (crimson header "HOT PLAYER"): Displays featured Hot Player 5:7 card cleanly centered.
  d) Power Cards Dock (flush with squad, no wasted space): 2–3 collectible Power Cards (matching regular player card proportions) with ornate gold/royal frames and internal card header + name (e.g. "CLUBSIDE", "COUNTRYMEN").

- CENTER STAGE (57% width):
  - Full-height tactical pitch panel with subtle glowing green/navy pitch markings, center circle, and penalty boxes.
  - 11 Player Card slots arranged in 4-3-3 rows (3 ATT, 3 MID, 4 DEF, 1 GK). Filled slots display 5:7 Player Trading Cards with club crest, portrait, position, and name; empty slots show dashed blue tactical frames ("EMPTY MID").
  - Compact bottom action dock inside center column: "Pick a Player" primary blue/gold trigger button + "Open Discard (3)" counter button.

- RIGHT RAIL (27% width, Live Auction Block):
  - Top: Live Bidding Card Showcase ("ON THE BLOCK") displaying the active 5:7 Player Card being bid on, current highest bid in large #FDE047 JetBrains Mono ("180 COINS"), highest bidder name ("ATLAS"), and live 10s countdown progress bar.
  - Middle: Bid Controls — Quick raise buttons ("+10", "+25", "+50", "+100"), large Gold primary CTA "PLACE BID (190C)", and Crimson secondary button "PASS".
  - Bottom: Compact Live Auction Feed (3–4 clean monospace rows showing recent bids/wins) + Quick Discard Pool preview.
```

---

### Screen 5: Pick a Player Modal (Auction Market Pool)
**Viewport**: `1440×900` (Centered XL overlay modal over dimmed arena backdrop)

```text
Design the "Pick a Player to Start Bidding" modal overlay for "SquadBreak Multiplayer" at 1440x900 (modal width ~1360px, height ~836px, rounded-2xl, border 2px #3B82F6/85, vertical navy gradient #0A2563 → #041033).

1. CLEAN SINGLE-LINE HEADER (72px height, gradient #071844 → #09215E → #071844, bottom border #3B82F6/50):
- Left: Square navy gavel icon box + crisp bold white Outfit title "Pick a Player to Start Bidding" (NO subtitle beneath the title).
- Right: Gold-bordered coin balance pill (#0A225A, border #EAB308/75, gold coin icon + "1,250 Coins" in #FDE047, no extra "Balance" word) + square close "X" button (#0A225A, border #3B82F6/60).

2. FILTER ROW 1 — SEARCH BAR (single horizontal row, 10px gap):
- Flex-1 search input (#041133, border #2563EB/65, search icon left, "/" keyboard badge right, placeholder "Search player, club, nation, or position...").
- "Hot Teammates" toggle pill button (flame icon, #061844).
- "Reset" icon button.
(Strictly NO live match count pill and NO "Can Afford" button.)

3. FILTER ROW 2 — POSITION, RANK & SELECTS (single horizontal row):
- Position segmented pill group (#041133): "ALL" (active #2563EB), "GK", "DEF", "MID", "ATT".
- Rank segmented pill group (#041133): "RANK" (active #E11D38), "Bronze", "Silver", "Gold", "Elite".
- 4 equal-width dropdown selects (#041133, border #2563EB/55): "All Clubs", "All Nations", "Any Min Bid", "Bid: Low to High".

4. VIRTUALIZED CARD GRID CONTAINER (flex-1 recessed dark box #020B24/88, rounded-2xl, border #2563EB/45):
- 6-column grid of 5:7 collectible Player Trading Cards.
- Each card tile has a bottom compact gold price strip ("🪙 120 MIN").
- One selected card highlighted with glowing gold border (#FACC15), 2px ring, and top-right gold checkmark circle badge.

5. BOTTOM START-BID CONFIRMATION BAR (rounded-2xl, #041033, top amber accent border):
- Left (single crisp horizontal line, NO club/nation subtitle line): Solid blue position badge ("ATT", #2563EB) + bold uppercase white player name ("BUKAYO SAKA") + dark amber pill badge ("HOT TEAMMATE", #3A2A06, border #F59E0B, text #FEF08A).
- Right: Gold CTA button with gavel icon — "START BID (120 COINS)".
```

---

### Screen 6: Legend Trade Modal (Power Card Exchange)
**Viewport**: `1440×900` (Centered XL gold-accented modal over dimmed arena backdrop)

```text
Design the "Legend Trade · Clubside" modal overlay for "SquadBreak Multiplayer" at 1440x900 (modal width ~1360px, height ~836px, rounded-2xl, border 2px #EAB308/85, navy body #0A2563 → #041033).

1. GOLD MODAL HEADER (72px height, linear gradient #8A5A06 → #C9970F → #8A5A06):
- Left: Dark amber square crown icon box (#3A2A06, border #FDE047, icon #FDE047) + bold white Outfit title "Legend Trade · Clubside" (NO subtitle beneath the title).
- Right: Dark amber counter pill (#3A2A06, border #FDE047, text #FEF08A: "Legends: 12 Left") + royal blue square close "X" button (#0A2563, border #3B82F6).

2. TRADE RULE SUMMARY BANNER (40px height, single full-width bar):
- Dark amber surface (#3A2A06/55, border #EAB308/70, rounded-xl).
- Left-aligned yellow swap icon + single clean rule line in #FEF08A: "Rule: Clubside needs 3+ club teammates · once per club per match · the other 2 stay · outgoing player goes to Open Discard".
- Strictly NO right-side coin cost or eligible player count badges.

3. FILTER ROW 1 — SEARCH BAR:
- Flex-1 search input (#041133, placeholder "Search Legend, club, nation, or position...", "/" hint) + "Hot Teammates" toggle button + "Reset" button. (No live count pill.)

4. FILTER ROW 2 — POSITION & SELECTS:
- Position count pills: "ALL (12)" [active #2563EB], "GK (2)", "DEF (3)", "MID (4)", "ATT (3)".
- 3 equal-width selects: "All Clubs", "All Nations", "Highest OVR".

5. GOLD LEGEND GALLERY GRID (flex-1 dark tray #020B24/88, rounded-2xl):
- 6-column grid of collectible 5:7 Legend Player Cards with gold card frames.
- Each tile shows a bottom strip "10P LEGEND". Selected Legend has gold ring + top-right gold check badge.

6. BOTTOM TRADE CONFIRMATION DOCK (rounded-2xl, #041033, border #EAB308/60):
- Left: Outgoing mini player card (48px wide) + yellow swap arrows icon + Incoming mini Legend card (48px wide) + single-line bold uppercase swap readout: "VALVERDE →" (white) "ZINEDINE ZIDANE" (#FDE047). (No position chip, no "+PTS Return" pill, no club/nation subtitle.)
- Right: Outgoing Player Select dropdown (#051438, border #3B82F6/60, user icon, "VALVERDE · Real Madrid (MID · 5P)") + Gold CTA button "CONFIRM TRADE" (with swap arrows icon). No redundant Close button in footer.
```

---

### Screen 7: Post-Match Results & Inspect Squads Overlay
**Viewport**: `1440×900` (Fullscreen results overlay frame `min(1560px, 96%)`)

```text
Design the Post-Match Results & Inspect Pitch overlay for "SquadBreak Multiplayer" at 1440x900 using the Midnight Stadium Broadcast design system.

LAYOUT:
- Left Sidebar (260px width, #041033, right border #3B82F6/40):
  - Championship Victory Banner ("VICTORY · #1 PLACE" in gold gradient text) + final score "104 PTS".
  - Vertical Leaderboard list of all 4 managers ranked 1–4 with trophy/medal icons, manager name, coin remainder, and total squad points. Clicking any manager inspects their final pitch.
- Main Stage (flex-1, Inspect Pitch view):
  - Top Compact Header: Inspected manager name ("SUJIT'S FINAL XI") + clean Points Box displaying ONLY the total points ("104 POINTS" — zero clutter or breakdown text).
  - Tactical Pitch: All 11 final 5:7 Player Trading Cards cleanly laid out in formation + Power Cards row beside the squad (each Power Card shows only its ornate header & name inside the card frame, with zero extra pop-out text).
- Pinned Bottom Action Bar:
  - Left: Match XP earned summary ("+250 XP · Level 12").
  - Right: "Return to Lobby" secondary button + Gold CTA "PLAY REMATCH".
```

---

### Screen 8: Mobile Landscape Compact Arena (`844×390`)
**Viewport**: `844×390` (Landscape mobile, zero vertical/horizontal scroll)

```text
Design the Mobile Landscape responsive layout (844x390) of the "SquadBreak Multiplayer" Auction Mode Game Arena.
- Compact 34px Top HUD bar (title, live timer pill, coin balance, menu).
- Compact 24px 4-tab Participant strip.
- Scaled 3-column 16% / 57% / 27% arena maintaining full visibility of all 11 player cards on the pitch, Squad Points + Objectives + Power Cards on the left rail, and Live Bid card + Raise/Pass buttons on the right rail with comfortable 42px touch targets and zero overlapping labels.
```
