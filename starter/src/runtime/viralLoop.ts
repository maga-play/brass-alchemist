/**
 * Brass Alchemist — OpenGame Viral Fun & Idea-to-Playable Runtime Module
 *
 * Pre-wired building blocks from references/13-viral-fun-and-idea-to-playable.md:
 *   1. Keyed deterministic PRNG (separate streams per system, daily UTC seed)
 *   2. Escalation Director (10-20s pacing beats for escalating tension)
 *   3. RLE quantized input ghost codec (fits a 60s run in a few hundred bytes of URL #ghost=)
 *   4. Instant-retry & Share Card / Challenge URL helper (Safari ClipboardItem safe)
 *   5. In-app browser (X / LINE / Kakao) edge-swipe "Back" guard
 */

export function hash32(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailySeedUTC(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Balatro-style keyed RNG: isolate wave/hazard/loot streams so tuning never desyncs other systems. */
export function createKeyedRng(version: string, seedKey: string = getDailySeedUTC()) {
  const streams = new Map<string, () => number>();
  return (streamName: string): number => {
    let fn = streams.get(streamName);
    if (!fn) {
      fn = mulberry32(hash32(`${version}:${seedKey}:${streamName}`));
      streams.set(streamName, fn);
    }
    return fn();
  };
}

export interface EscalationBeat {
  atSec: number;
  id: string;
  label: string;
}

/** Fires escalating gameplay twists every 10-20s inside a short viral run. */
export class EscalationDirector {
  private readonly beats: EscalationBeat[];
  private fired = new Set<string>();
  public elapsedSec = 0;

  constructor(beats: EscalationBeat[]) {
    this.beats = [...beats].sort((a, b) => a.atSec - b.atSec);
  }

  public reset(): void {
    this.elapsedSec = 0;
    this.fired.clear();
  }

  public step(dt: number, onBeat: (beat: EscalationBeat) => void): void {
    this.elapsedSec += dt;
    for (const beat of this.beats) {
      if (this.elapsedSec >= beat.atSec && !this.fired.has(beat.id)) {
        this.fired.add(beat.id);
        onBeat(beat);
      }
    }
  }
}

/** Compact RLE encoder for quantized fixed-step inputs (e.g. -1/0/1 per tick -> URL #ghost=). */
export function encodeGhostInputs(inputs: readonly number[]): string {
  if (inputs.length === 0) return '';
  const runs: string[] = [];
  let cur = inputs[0];
  let count = 1;
  for (let i = 1; i < inputs.length; i += 1) {
    if (inputs[i] === cur) {
      count += 1;
    } else {
      runs.push(`${cur}:${count}`);
      cur = inputs[i];
      count = 1;
    }
  }
  runs.push(`${cur}:${count}`);
  return runs.join(',');
}

export function decodeGhostInputs(encoded: string, maxTicks = 60 * 180): number[] {
  if (!encoded.trim()) return [];
  const out: number[] = [];
  for (const part of encoded.split(',')) {
    const [valStr, cntStr] = part.split(':');
    const val = Number(valStr);
    const cnt = Math.min(Math.max(0, Math.floor(Number(cntStr))), maxTicks - out.length);
    if (!Number.isFinite(val)) continue;
    for (let i = 0; i < cnt; i += 1) out.push(val);
    if (out.length >= maxTicks) break;
  }
  return out;
}

export function buildChallengeUrl(baseUrl: string, seed: string, ghostEncoded?: string): string {
  const url = new URL(baseUrl);
  url.searchParams.set('seed', seed);
  if (ghostEncoded) {
    url.hash = `ghost=${encodeURIComponent(ghostEncoded)}`;
  }
  return url.toString();
}

/**
 * Safari-safe share helper: always pass a Promise into ClipboardItem instead of awaiting first,
 * and prefer navigator.share({ files }) when available on mobile.
 */
export async function shareOrCopyResult(opts: {
  title: string;
  text: string;
  url: string;
  pngBlobPromise?: Promise<Blob>;
}): Promise<'shared' | 'copied' | 'fallback'> {
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };

  if (opts.pngBlobPromise && typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    try {
      const blob = await opts.pngBlobPromise;
      const file = new File([blob], 'result-card.png', { type: 'image/png' });
      if (nav.canShare({ files: [file] })) {
        await nav.share({ title: opts.title, text: opts.text, url: opts.url, files: [file] });
        return 'shared';
      }
    } catch {
      // Fall through to text share / clipboard
    }
  }

  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title: opts.title, text: opts.text, url: opts.url });
      return 'shared';
    } catch {
      // User cancelled or unsupported
    }
  }

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(`${opts.text} ${opts.url}`);
    return 'copied';
  }

  return 'fallback';
}

/**
 * Prevents X / LINE / Kakao in-app browsers from interpreting horizontal gameplay swipes
 * near screen edges as browser "Back" navigation.
 */
export function guardInAppSwipe(canvas: HTMLElement): () => void {
  canvas.style.touchAction = 'none';
  const preventEdgeSwipe = (ev: TouchEvent): void => {
    if (ev.touches.length === 1) {
      ev.preventDefault();
    }
  };
  canvas.addEventListener('touchstart', preventEdgeSwipe, { passive: false });
  canvas.addEventListener('touchmove', preventEdgeSwipe, { passive: false });
  return () => {
    canvas.removeEventListener('touchstart', preventEdgeSwipe);
    canvas.removeEventListener('touchmove', preventEdgeSwipe);
  };
}
