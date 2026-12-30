# Game Bible — Brass Alchemist (`alchemy-ricochet`)

> **Target Profile:** `phaser4` (2D web budget & lint profile; rendered with a lean native 60Hz Canvas2D + Vite TypeScript runtime)
> **Genre:** `arcade` | **Dimension:** `2d` | **Distribution:** `web`
> **Commercial / Target Regions:** `commercial=true`, `regions=["KR", "GLOBAL"]`

---

## 1. High Concept & Toy-First Hook
- **One-sentence verb formula:** Aim an antique brass cannon and fire alchemical orbs into a velvet pegboard—using one mid-flight Nudge Pulse per shot—to trigger ricochet chains, bomb explosions, multiball splits, and Balatro-style relic synergies before your orbs run out.
- **First 30 seconds (FTUE):** Title opens directly over the live candlelit brass desk with floating dust motes and softly pulsing jewel pegs. Clicking `LAUNCH ORB` (or pressing `Space`) enters Table I immediately with an active dotted aim trajectory preview; the very first shot produces a rising pentatonic bell cascade within 5 seconds.

---

## 2. Core Loops
| Loop | Length | Player actions | Feedback and reward |
|---|---|---|---|
| **Shot micro-loop** | 4–10 s | Aim bank-shot with bounce preview → fire → time 1 mid-flight Nudge Pulse → catch orb in Golden Crucible | Pentatonic rising bell chimes, 50ms/90ms hitstop, crystal shards, multiplier ring, `+1 FREE ORB` crucible refund |
| **Table & Relic loop** | 40–75 s | Clear all Crimson Cores across 4 geometrically distinct tables → draft 1 of 3 synergistic Brass Relics between tables | 0.28× Fever Slow-Mo on final Core, parchment relic cards that transform physics (multiball, pierce, lightning, magnet) |
| **Meta / daily loop** | Daily | Replay deterministic daily UTC seed or challenge link to push peak combo & high score | Parchment result ledger with honest near-miss readout and `<200ms` instant retry (`R`) |

---

## 3. Physics & Safety Guardrails
- **Fixed step & substepping:** `FIXED_DT = 1/60`, `MAX_FRAME_DT = 0.1`, up to `4` substeps per tick with `MAX_ORB_SPEED` clamping so fast bumper/bomb orbs never tunnel through walls or pegs.
- **Anti-stuck termination:** Tracks consecutive low-vertical-velocity ticks (`|vy| < 35 px/s` for `1.2s`) to apply a gentle downward gravity nudge, plus a hard `16s` shot timeout sweeping remaining orbs cleanly so a shot can never deadlock.
- **Multiball & recursion caps:** `MAX_ACTIVE_ORBS = 4`, each Split Prism triggers at most once per shot, and Nudge requires a fresh key/click edge after `0.22s` of flight (`COYOTE_TIME = 0.1`, `JUMP_BUFFER_TIME = 0.12`).
- **Deterministic RNG:** All daily seed layouts, relic drafts, and visual sparks use keyed `createKeyedRng` streams from `runtime/viralLoop.ts`.
