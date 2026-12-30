# Brass Alchemist (황동 연금술 핀볼)

**Clockwork Pinball × Peggle × Balatro Roguelite Arcade** — built with [MAGA (Make Any Game Advanced)](https://github.com/lidge-jun/maga).

**[Play Live on GitHub Pages](https://maga-play.github.io/brass-alchemist/)**

![Brass Alchemist Gameplay](docs/gameplay.jpg)

## How to Play
- **Aim:** Move mouse / drag anywhere on the board, or press `←` / `→` (`A` / `D`).
- **Fire & Mid-Flight Nudge:** Click or press `SPACE` to launch an alchemical orb. Tap `SPACE` or click **once mid-flight** to fire an **Arcane Nudge Pulse** to steer near-misses into Crimson Cores or the gliding Golden Crucible (`+1 Free Orb`).
- **Relic Draft:** Clear all Crimson Philosopher Cores on a table to draft 1 of 3 synergistic Brass Relics (`1` / `2` / `3` keys or click).
- **Instant Retry:** Press `R` anytime (`<200ms`, zero page reload). Supports **EN / KO** toggle, Mute, and Reduce Motion.

## 4 Hand-Crafted Tables & 6 Brass Relics
1. **Table I — Apprentice's Alcove:** Open crescent of 8 Crimson Cores + 2 spinning Brass Bumper Gears.
2. **Table II — Clockwork Foundry:** Central bumper triangle + Volatile Bomb Vials for explosive bank-shot chains.
3. **Table III — Prism Cathedral:** Twin Arcane Split Prisms unleashing chaotic multiball cascades.
4. **Table IV — Grand Philosopher's Vault:** Oscillating Brass Pendulum Gate + 2-hit Armored Lead Locks + Prisms + Bombs + 12 Crimson Cores.

**Relics:** *Quicksilver Split*, *Magnet Crucible*, *Arcane Chain*, *Heavy Mercury*, *Volatile Crimson*, *Alchemist's Reserve*.

## Tech & Craft
- **820 KB total production bundle** (`starter/dist/`): single-anchor painterly Venetian alchemist desk & derived transparent brass/crimson/parchment UI frames (`0.70 MB` total) + zero-GC 60Hz sub-stepped Canvas2D renderer (pre-baked sprite stamps, `Float32Array` ring-buffer trails, fixed VFX/orb pools) + pure WebAudio pentatonic bell synthesis.
- **Verified with MAGA `--ship`:** 0 console errors, 0 lint errors/warnings, 1440×900 desktop & 390×844 mobile + 360px grayscale verified.

## Run Locally
```bash
cd starter
npm ci
npm run dev
```

## License
MIT — see [LICENSE](LICENSE).
