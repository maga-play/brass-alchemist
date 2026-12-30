# Edge-Case & Game-Breaking Safety Checklist

Before release, every MAGA project implements the eight guardrails below and records their status in `safetyGuards` in `maga.json`. Older projects may still use `opengame.json`.

- [ ] **1. Out of bounds, wall clipping and endless falling (`kill_plane`, `boundary_wall`, `unstuck_rescue`)**
  - Use a fixed timestep (`1/60s`, `maxSubsteps <= 5`) and enable CCD selectively for fast objects.
  - Add invisible boundary walls on four sides. Below the fall threshold (`killPlaneY`), return the player automatically to the last safe ground (`+0.3m`). In normal play the invariant is `stats.rescued == 0`.
  - Detect falling, jittering or being stuck for 3 seconds or more, and recover automatically or through an Unstuck menu option.
- [ ] **2. Killing, angering or blocking an essential NPC**
  - Guarantee at least one of `essential: true` (cannot die), `fallbackProxy` (a note on the body, a terminal or a stand-in NPC) or an alternative route through `failForwardQuests`.
- [ ] **3. Sequence breaking (`stateBasedTracking`)**
  - Track state instead of event order. If a condition is already met, complete the step at once or branch to a matching reaction.
- [ ] **4. Softlocks (progress becomes impossible)**
  - Mark required quest items `non_droppable / non_sellable` and recover lost ones through Lost & Found.
  - Pass `maga lint --project .` with zero unreachable quests, cycles or dead-end nodes in the quest DAG.
- [ ] **5. Physics bugs and stuck vehicles or objects**
  - Clamp maximum speed and impulse, let the player flip an overturned vehicle, and check minimum walkway width and headroom.
- [ ] **6. Economy exploits and item duplication (`Transaction Lock`)**
  - Keep the atomic order of committing the inventory deduction, spawning in the world, and then allowing a save.
  - On Roblox, use `ProfileStore` session locking and commit the `PurchaseId` from `ProcessReceipt` with an idempotent `UpdateAsync`.
- [ ] **7. Button mashing, simultaneous input and pause exploits (`input_debounce`)**
  - Guard FSM transitions, use an input buffer, and freeze simulation ticks completely while paused.
- [ ] **8. Damaged saves and failed loads (`save_atomicity`)**
  - Write to a temporary file, flush it, then swap atomically (`rename`). Migrate by `schemaVersion` and check invariants on load.
- [ ] **Additional guards per target**
  - WebGPU needs `webgl2_fallback_tested`, `pso_prewarm` and `zero_gc_hot_loop`.
  - WebGL needs `ios_vram_guard` (≤300MB) and `webaudio_resume_on_gesture`.
  - Roblox needs `server_authority` (`Workspace.AuthorityMode = Server`), `datastore_session_lock`, `process_receipt_idempotency`, `remote_rate_limit` and `streaming_enabled`.
