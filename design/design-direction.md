# Design Direction — Brass Alchemist (`alchemy-ricochet`)

## 1. Core Verb & Visual Identity
- **Verb:** Aim an engraved antique brass cannon across a candlelit forest-emerald velvet pinball board, launch glowing alchemical glass orbs, and trigger one mid-flight **Nudge Pulse** per shot to chain-shatter every Crimson Philosopher Core and catch rebounding orbs in the gliding Golden Crucible.
- **Rejected Habit Version:** No neon-on-black vector circles, no SaaS glassmorphic overlays, no emoji HUD badges, and no tiny 5-column mobile stage buttons.

## 2. Single-Anchor Art Pipeline & Material Cohesion
- **Master Anchor (`art/bg-alchemist-desk.jpg`):** Top-down painterly gouache & espresso-ink Victorian alchemist's desk in warm top-left candlelight, framing an uncluttered deep forest-emerald velvet baize board inside a hand-engraved brushed-brass rail with rivets.
- **Derived Diegetic UI (`art/ui-btn-brass.png`, `ui-btn-crimson.png`, `ui-parchment-panel.png`):** All derived via single-anchor `i2i` (`media.edit_image`, `transparentBackground: true`) from the approved desk anchor so metal speculars, parchment grain, and ink weight match 100%, mounted strictly on CSS `::before` layers for crisp EN/KO live text (`word-break: keep-all`).

## 3. Three-Tier Value Separation & Colorblind / Grayscale Readability
- **Playfield Ground (Deep Forest-Emerald Baize, `L* ~22–28`):** Quiet low-contrast felt so active elements pop effortlessly (`ΔL* >= 35`).
- **Player Orbs (Luminous Pearl-Gold Quicksilver Glass):** Bright core specular + dark soft drop shadow + golden comet trail.
- **Six Distinct Peg Silhouettes & Interior Symbols (Readable in 360px Grayscale):**
  - **Emerald Elixir Peg:** Small smooth circular cabochon.
  - **Crimson Philosopher Core (Goal):** Large luminous **8-point Ruby Diamond/Octagon** with bright inner 4-point star rune.
  - **Brass Bumper Gear:** **Spiked 8-tooth rotating mechanical gear** with metallic rivets.
  - **Volatile Bomb Vial:** **Round alchemical flask** with flickering golden fuse spark and `×` blast rune.
  - **Arcane Split Prism:** **Faceted upward crystal triangle** with twin split-beam chevrons.
  - **Armored Lead Lock (2-Hit):** **Heavy hexagonal iron shield** with bolted cross-bar that cracks visibly after hit 1.

## 4. Responsive Composition (1440×900 Desktop & 390×844 Mobile)
- **Desktop (`1440×900`):** Full 16:9 candlelit alchemist desk with the emerald baize table centered inside the painted brass rail, compact brass ledger strip on the top-left, and spacious parchment overlays for Title / 3-Card Relic Draft / Result Receipt.
- **Mobile (`390×844`):** Clean portrait framing zooming gently into the central brass-framed emerald table, compact top HUD with zero overlap, thumb-friendly drag-to-aim + dedicated `>=48px` `FIRE / NUDGE` brass plaque button at bottom, and vertical stacked 3-Card Relic Draft (`>=56px` tall cards).
