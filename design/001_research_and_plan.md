# P-Gate Research Record & Build Plan — Brass Alchemist (`alchemy-ricochet`)

- **Work Class:** C3 (Brand-new studio-quality flagship game slice: single-anchor painterly art + deterministic 60Hz ricochet-roguelite physics + musical WebAudio engine + world-grounded diegetic UI + MAGA `--ship` verification)
- **Write Scope:** `/Users/jun/Developer/opengame/examples/alchemy-ricochet/**` ONLY (zero modifications to existing examples, CLI, or tracked repo files)
- **Target Profile:** `phaser4` (2D Web, Canvas2D hardware-accelerated 60Hz + Vite + TypeScript, <=5 MB initial download budget, 1440x900 desktop & 390x844 mobile portrait)

---

## 1. Research Gate Record (`RESEARCH-GATE-01`, standard — 2 parallel read-only lanes)

### Lanes
1. **Concept & Stack Options (`thr_78d04182be344854ab66aa93c76a5d17`, `antigravity/gemini-4-neon`):** Compared Option A (2.5D i2i diorama), Option B (Stylized 3D Toy), and Option C (Tactile Pinball/Billiards/Pachinko Combo-Chain Roguelite Arcade). Recommended **Option C** for highest replayability/retention, lowest art-drift risk, natural 390px + 1440px framing, and highest craft-per-MB.
2. **Quality Anti-Patterns & Counter-Evidence (`thr_72572d7979514edbbd88c4fef6428489`, `codex/gpt-6.1-terra`):** Audited `examples/wobble-express`, `cheese-dash`, `push-it-cat`, `dont-nod-off`, and `references/14, 16, 17`. Flagged 3D primitive+GLB material dissonance (`wobble-express/starter/src/game/assets.ts:38,80,262`), mere speed-up repetition (`wobble-express/starter/src/game/sim.ts:280,595`), 5-column tiny mobile buttons (`cheese-dash/starter/index.html:60,303,479`), and mandatory tick-synced anticipation + hitstop + audio + pose/flash (`references/17:324,353`).

### Alternatives Compared
| Option | Cost / Risk | Visual & Fun Outcome | Decision |
|---|---|---|---|
| **A. 2.5D Multi-Pose Diorama** | Med (`i2i` pose drift + alpha matte cleanup; overlaps `push-it-cat` & `dont-nod-off`) | Strong 10s visual gag, plateaus without heavy scripting | Rejected (overlaps 2 existing demos) |
| **B. Stylized 3D Toy (Three.js + GLBs)** | High (primitive actor ban, GLB theme limits, 390px framing friction, 600KB+ runtime) | Risk of primitive-vs-PBR visual dissonance seen in `wobble-express` | Rejected |
| **C. Tactile Ricochet Roguelite (`Brass Alchemist`)** | Low (pure 2D circle/segment physics, single-anchor painted desk/board/UI, ~2.5 MB total) | Highest craft-per-MB, zero sprite pose drift, Balatro x Peggle x Pinball chain-combo depth + Relic draft | **Selected** |

### Decisions Changed by Research
- **Before:** Initially considered another 3D runner/balance toy.
- **After:** Switched to **2D/2.5D Painted Alchemist Pinball-Peggle Roguelite** (`phaser4` profile, custom Canvas2D lighting/glow/particles over a single-anchor painted Venetian brass & emerald baize table) with **4 architecturally distinct tables**, **active mid-flight Nudge/Pulse skill**, **Peggle-style Fever slow-mo on final Core**, and **3-card Balatro-style Relic draft** (guaranteed >=44px touch targets on 390px mobile, never a 5-column micro-grid).

---

## 2. Game Design & Studio Art Direction (`$cxc-dev-design` + MAGA Guides 14/16/17)

- **Title:** **Brass Alchemist** / **황동 연금술 핀볼** (`examples/alchemy-ricochet`)
- **Core Verb (<3s playable):** Aim the engraved brass alchemical cannon (mouse/drag or `←/→`), release/click/`Space` to fire glossy glass alchemical orbs into a velvet-and-brass pegboard; tap `Space`/click mid-flight for **1 Nudge Pulse** per shot to steer near-misses into **Crimson Philosopher Cores** or the gliding **Golden Crucible** (+1 free orb!).
- **Single-Anchor Cohesive Art Pipeline (Reference 17 §2):**
  1. Generate **1 Master Style Anchor** (`art/bg-alchemist-desk.jpg`): warm candlelit Victorian/Venetian antique walnut & brushed-brass alchemist's desk framing a deep forest-emerald baize felt playfield (`L* ~22–28` so glowing crimson/amber/emerald/sapphire orbs & pegs pop at `ΔL* >= 35` even in 360px grayscale!).
  2. Derive **matching diegetic UI frames via `media.edit_image` from the anchor** (`transparentBackground: true`): brass ledger plaque (`ui-ledger.png`), hammered brass primary button (`ui-btn-brass.png`), crimson wax-seal button (`ui-btn-crimson.png`), and antique brass pause seal (`ui-token-pause.png`), mounted strictly on CSS `::before` so live EN/KO text stays razor-sharp (zero SaaS cards, zero emoji icons, `word-break: keep-all`, >=44px mobile touch targets).
- **4 Distinct Tables (Koster Pattern Ladder — zero mere speed-up clones):**
  1. **Table I — Apprentice's Alcove:** Open crescent of 8 Crimson Cores + 2 Brass Bumper Gears + generous Golden Crucible (80–90% clear target, instant dopamine in 10s).
  2. **Table II — Clockwork Foundry:** Central brass bumper triangle + **Volatile Bomb Vials** tucked behind pegs (bank-shot chain detonations!).
  3. **Table III — Prism Cathedral:** Twin **Arcane Split Prisms** + jewel funnels (unleash 2x–3x **Multiball** combo avalanches!).
  4. **Table IV — Grand Philosopher's Vault:** Moving **Brass Pendulum Gate** + 2-hit **Armored Lead Locks** + Bomb Vials + Prisms + 12 Crimson Cores!
- **6 Synergistic Relics (3-Card Draft between tables):**
  - *Quicksilver Split* (first bumper hit spawns a mini orb)
  - *Magnet Crucible* (wider catcher + gentle orb pull)
  - *Arcane Lightning* (every 5th peg hit zaps nearest Crimson Core)
  - *Heavy Mercury* (orb pierces first emerald peg without bouncing)
  - *Volatile Crimson* (shattered Crimson Cores burst nearby pegs)
  - *Alchemist's Reserve* (+2 orbs per table & faster multiplier ramp)
- **Juice & Musical Psychology (Capped per Kao 2020/2024):**
  - Pentatonic harmonic bell scale (`C5, D5, E5, G5, A5, C6, D6, E6, G6, A6, C7`) climbing on every consecutive peg hit in a shot!
  - Exact same-tick impact sync: 50ms hitstop on Crimson Core / 90ms on Bomb Vial, `trauma²` shake (disabled under Reduce Motion), radial shockwave ring, crystal shards, floating engraved score pop, and **0.28x Fever Slow-Mo zoom** on the final Crimson Core!
  - Honest near-miss readout on failure (`Only 1 Crimson Core left!`) + `<200ms` instant retry (`R` or button, never page reload) + daily UTC seed + challenge URL + EN/KO toggle.

---

## 3. 4-Layer Wiring Table (15 lines)

| Layer | File(s) | Responsibility & Contract |
|---|---|---|
| **L1: Input & Diegetic UI** | `starter/index.html`, `starter/src/style.css`, `starter/src/ui/overlay.ts` | Pointer/drag aim + keyboard (`←/→/Space/R/P`), brass `::before` buttons, 3-card Relic Draft (>=44px mobile), EN/KO + Mute + Reduce Motion, `guardInAppSwipe` |
| **L2: Deterministic 60Hz Core** | `starter/src/game/tables.ts`, `starter/src/game/relics.ts`, `starter/src/game/sim.ts` | `FIXED_DT=1/60`, sub-stepped circle/segment physics, `EscalationDirector` (shot/fever tempo beats), 6 peg types, Nudge skill, Crucible catch, 6 Relics, Fever slow-mo, `KILL_PLANE_Y` & `COYOTE_TIME`/`JUMP_BUFFER_TIME` (nudge buffer) |
| **L3: Painterly Renderer & Musical Audio** | `starter/src/game/renderer.ts`, `starter/src/audio/alchemySfx.ts` | Anchor desk + emerald felt board, crisp custom-lit glass orbs, faceted crystal pegs (shape+color+icon cues for colorblind/grayscale), spinning brass gears, aim preview ray, lightning/shards, pentatonic bell WebAudio |
| **L4: Entry & MAGA Ship Harness** | `starter/src/main.ts`, `starter/src/runtime/viralLoop.ts`, Design IR (`maga.json`, `design/`, `assets/`, `media/`, `world/`, `bible/`) | `MAX_FRAME_DT=0.1`, `window.__GAME_DIAGNOSTICS__` & `window.__MAGA_QA__` (`fixedTicks`, `render.drawCalls`, `status`, `start`, `retry`, `fireTestShot`), `vite.config.ts` (`base: './'`) |

---

## 4. Verification & Ship Gates (C-Gate)

1. `npm run build` (`tsc --noEmit && vite build`) — 0 TS/build errors, `dist/` <= 5 MB.
2. `./bin/maga verify --project examples/alchemy-ricochet --ship` — 0 critical/errors/warnings, `ticksDelta > 0`, `rafDelta > 0`, `retryOk: True`, `hudClipped: False`, `consoleErrors: 0`.
3. **Visual Audit (1440x900 Desktop + 390x844 Mobile + 360px Grayscale Thumbnail):** Inspect actual rendered captures via GOAT browser (`goat_screen_run`) and `read_file` on title, active shot/aim, relic draft, and result states — verify zero text clipping, zero overlap, sharp text, legible grayscale silhouettes.
4. **Independent C-Gate Audit (`codex/gpt-6.1-terra`):** Read-only diff + visual + contract review after B-Gate; resolve all blockers before D-Gate.
