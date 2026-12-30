import {
  AlchemySim,
  BOARD_LEFT,
  BOARD_RIGHT,
  BOARD_TOP,
  CRUCIBLE_Y,
  ORB_RADIUS,
  ORB_TRAIL_CAP,
  Peg,
  pegRadiusFor,
} from './sim';
import { BOARD_H, BOARD_W, CANNON_X, CANNON_Y } from './tables';

export interface BoardViewport {
  scale: number;
  offsetX: number;
  offsetY: number;
  cssW: number;
  cssH: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
}

interface StampBank {
  feltNormal: HTMLCanvasElement;
  feltFever: HTMLCanvasElement;
  orbMain: HTMLCanvasElement;
  orbMini: HTMLCanvasElement;
  orbRack: HTMLCanvasElement;
  pegEmerald: HTMLCanvasElement;
  pegEmeraldLit: HTMLCanvasElement;
  pegGold: HTMLCanvasElement;
  pegCrimson: HTMLCanvasElement;
  pegBumper: HTMLCanvasElement;
  pegBumperFlash: HTMLCanvasElement;
  pegBomb: HTMLCanvasElement;
  pegPrism: HTMLCanvasElement;
  pegArmoredFull: HTMLCanvasElement;
  pegArmoredCracked: HTMLCanvasElement;
  candleGlow: HTMLCanvasElement;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function pathPolygon(ctx: CanvasRenderingContext2D, sides: number, r: number, startAngle: number): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = startAngle + (i * Math.PI * 2) / sides;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function pathStar(ctx: CanvasRenderingContext2D, points: number, outerR: number, innerR: number): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function pathGear(ctx: CanvasRenderingContext2D, teeth: number, outerR: number, innerR: number): void {
  ctx.beginPath();
  const steps = teeth * 2;
  for (let i = 0; i < steps; i += 1) {
    const a = (i * Math.PI * 2) / steps;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Pre-bakes all radial/linear-gradient sprites and board felt surfaces ONCE at startup
 * so the 60Hz render loop performs ZERO gradient/object allocations (honest zero-GC hot loop).
 */
function buildStampBank(): StampBank {
  const bakeFelt = (fever: boolean): HTMLCanvasElement => {
    const [c, ctx] = makeCanvas(BOARD_W, BOARD_H);
    const r = 34;
    const x = BOARD_LEFT;
    const y = BOARD_TOP;
    const w = BOARD_RIGHT - BOARD_LEFT;
    const h = BOARD_H - BOARD_TOP - 8;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    const feltGrad = ctx.createRadialGradient(BOARD_W * 0.5, BOARD_H * 0.44, 30, BOARD_W * 0.5, BOARD_H * 0.5, w * 0.65);
    feltGrad.addColorStop(0, 'rgba(18, 72, 46, 0.84)');
    feltGrad.addColorStop(1, 'rgba(8, 34, 22, 0.92)');
    ctx.fillStyle = feltGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(218, 178, 92, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(BOARD_W * 0.5, BOARD_H * 0.48, 128, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(BOARD_W * 0.5, BOARD_H * 0.48, 218, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.lineWidth = 9;
    ctx.strokeStyle = fever ? '#ffd866' : '#7d521e';
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = fever ? '#fff3b8' : '#e4ba64';
    ctx.stroke();
    return c;
  };

  const bakeOrb = (radius: number, mini: boolean): HTMLCanvasElement => {
    const pad = 8;
    const size = Math.ceil((radius + pad) * 2);
    const half = size * 0.5;
    const [c, ctx] = makeCanvas(size, size);
    ctx.translate(half, half);
    ctx.fillStyle = 'rgba(8, 16, 12, 0.48)';
    ctx.beginPath();
    ctx.arc(3, 4.5, radius, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(-radius * 0.35, -radius * 0.35, 1.5, 0, 0, radius);
    if (mini) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#92ecff');
      grad.addColorStop(1, '#1c6d8c');
    } else {
      grad.addColorStop(0, '#fffef6');
      grad.addColorStop(0.4, '#ffe182');
      grad.addColorStop(0.85, '#c98828');
      grad.addColorStop(1, '#6e3d0a');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b2007';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    return c;
  };

  const bakePeg = (radius: number, draw: (ctx: CanvasRenderingContext2D, r: number) => void): HTMLCanvasElement => {
    const size = 72;
    const [c, ctx] = makeCanvas(size, size);
    ctx.translate(size * 0.5, size * 0.5);
    ctx.fillStyle = 'rgba(6, 16, 11, 0.5)';
    ctx.beginPath();
    ctx.arc(2.5, 4, radius, 0, Math.PI * 2);
    ctx.fill();
    draw(ctx, radius);
    return c;
  };

  const pegEmerald = bakePeg(pegRadiusFor('emerald'), (ctx, r) => {
    const g = ctx.createRadialGradient(-3.5, -4, 1.5, 0, 0, r);
    g.addColorStop(0, '#c8ffdf');
    g.addColorStop(0.45, '#3ec77d');
    g.addColorStop(1, '#145c36');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b2e1b';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  });

  const pegEmeraldLit = bakePeg(pegRadiusFor('emerald'), (ctx, r) => {
    const g = ctx.createRadialGradient(-3.5, -4, 1.5, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#7effb7');
    g.addColorStop(1, '#1d8a50');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4ffea';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  const pegGold = bakePeg(pegRadiusFor('gold'), (ctx, r) => {
    const g = ctx.createRadialGradient(-3.5, -4, 1.5, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#ffe169');
    g.addColorStop(1, '#9e6809');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff4b8';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });

  const pegCrimson = bakePeg(pegRadiusFor('crimson'), (ctx, r) => {
    ctx.fillStyle = 'rgba(255, 72, 92, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.fill();

    pathPolygon(ctx, 8, r, Math.PI / 8);
    const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, r);
    g.addColorStop(0, '#ffd4dc');
    g.addColorStop(0.35, '#ff3d56');
    g.addColorStop(1, '#7a0c1d');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#ffdf8c';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#fff5d6';
    pathStar(ctx, 4, r * 0.56, r * 0.22);
    ctx.fill();
  });

  const bakeBumper = (flash: boolean): HTMLCanvasElement =>
    bakePeg(pegRadiusFor('bumper'), (ctx, r) => {
      pathGear(ctx, 8, r + 2, r - 4);
      const g = ctx.createRadialGradient(-5, -6, 3, 0, 0, r);
      g.addColorStop(0, flash ? '#fff9d6' : '#ffe394');
      g.addColorStop(0.55, '#cf9434');
      g.addColorStop(1, '#663f0e');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#2b1706';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = '#38210a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe599';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    });

  const pegBomb = bakePeg(pegRadiusFor('bomb'), (ctx, r) => {
    const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, r);
    g.addColorStop(0, '#fff2b0');
    g.addColorStop(0.45, '#ff8b26');
    g.addColorStop(1, '#8c2806');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e1204';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.strokeStyle = '#fff9de';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, 6);
    ctx.moveTo(6, -6);
    ctx.lineTo(-6, 6);
    ctx.stroke();
  });

  const pegPrism = bakePeg(pegRadiusFor('prism'), (ctx, r) => {
    pathPolygon(ctx, 3, r + 2, -Math.PI / 2);
    const g = ctx.createRadialGradient(-3, -4, 2, 0, 0, r + 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#5ce6ff');
    g.addColorStop(1, '#125a7a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#dffaff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0d2f42';
    ctx.beginPath();
    ctx.arc(-4, 3, 2.4, 0, Math.PI * 2);
    ctx.arc(4, 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  });

  const bakeArmored = (cracked: boolean): HTMLCanvasElement =>
    bakePeg(pegRadiusFor('armored'), (ctx, r) => {
      pathPolygon(ctx, 6, r, 0);
      const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, r);
      g.addColorStop(0, '#e3ebf2');
      g.addColorStop(0.55, '#7e8fa1');
      g.addColorStop(1, '#37424f');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#1b2229';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (cracked) {
        ctx.strokeStyle = '#1a120a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-8, -7);
        ctx.lineTo(-1, -1);
        ctx.lineTo(3, 2);
        ctx.lineTo(8, 8);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#eef4fa';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(7, 0);
        ctx.stroke();
      }
    });

  const [candleGlow, cgCtx] = makeCanvas(256, 256);
  const cg = cgCtx.createRadialGradient(128, 128, 8, 128, 128, 128);
  cg.addColorStop(0, 'rgba(255, 200, 105, 0.9)');
  cg.addColorStop(1, 'rgba(255, 180, 80, 0)');
  cgCtx.fillStyle = cg;
  cgCtx.fillRect(0, 0, 256, 256);

  return {
    feltNormal: bakeFelt(false),
    feltFever: bakeFelt(true),
    orbMain: bakeOrb(ORB_RADIUS, false),
    orbMini: bakeOrb(ORB_RADIUS - 2, true),
    orbRack: bakeOrb(6.5, false),
    pegEmerald,
    pegEmeraldLit,
    pegGold,
    pegCrimson,
    pegBumper: bakeBumper(false),
    pegBumperFlash: bakeBumper(true),
    pegBomb,
    pegPrism,
    pegArmoredFull: bakeArmored(false),
    pegArmoredCracked: bakeArmored(true),
    candleGlow,
  };
}

export class AlchemyRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bgImg = new Image();
  private readonly stamps: StampBank;
  private bgReady = false;
  private readonly motes: DustMote[] = [];
  private readonly screenPt = { x: 0, y: 0 };
  public viewport: BoardViewport = { scale: 1, offsetX: 0, offsetY: 0, cssW: 1280, cssH: 720 };
  public drawOps = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Could not acquire 2D canvas context');
    this.ctx = context;
    this.stamps = buildStampBank();

    this.bgImg.onload = () => {
      this.bgReady = true;
    };
    this.bgImg.src = './art/bg-alchemist-desk.jpg';

    for (let i = 0; i < 28; i += 1) {
      this.motes.push({
        x: (i * 97) % BOARD_W,
        y: (i * 131) % BOARD_H,
        r: 1.2 + (i % 3) * 0.9,
        vx: -8 + (i % 5) * 4,
        vy: -14 - (i % 4) * 5,
        phase: i * 0.7,
      });
    }
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2); // iOS VRAM cap <= 2
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(cssW * dpr));
    this.canvas.height = Math.max(1, Math.floor(cssH * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isNarrow = cssW < 760;
    const padTop = isNarrow ? 64 : 50;
    const padBottom = isNarrow ? 68 : 62;
    const padX = isNarrow ? 2 : 116;
    const availW = Math.max(240, cssW - padX * 2);
    const availH = Math.max(260, cssH - padTop - padBottom);
    const scale = Math.min(availW / BOARD_W, availH / BOARD_H);
    const offsetX = (cssW - BOARD_W * scale) * 0.5;
    const offsetY = padTop + (availH - BOARD_H * scale) * 0.5;
    this.viewport.scale = scale;
    this.viewport.offsetX = offsetX;
    this.viewport.offsetY = offsetY;
    this.viewport.cssW = cssW;
    this.viewport.cssH = cssH;
  }

  public screenToBoard(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    this.screenPt.x = (clientX - rect.left - this.viewport.offsetX) / this.viewport.scale;
    this.screenPt.y = (clientY - rect.top - this.viewport.offsetY) / this.viewport.scale;
    return this.screenPt;
  }

  public render(
    sim: AlchemySim,
    shakeX: number,
    shakeY: number,
    reduceMotion: boolean,
    dt: number,
  ): void {
    const ctx = this.ctx;
    const s = sim.state;
    const { scale, offsetX, offsetY, cssW, cssH } = this.viewport;
    let ops = 0;

    // 1. Warm Candlelit Alchemist Workshop Desk Backdrop
    ctx.fillStyle = '#1f140d';
    ctx.fillRect(0, 0, cssW, cssH);
    ops += 1;

    if (this.bgReady) {
      const imgDrawW = (BOARD_W * scale) / 0.75;
      const imgDrawH = (BOARD_H * scale) / 0.85;
      const coverScale = Math.max(1, cssW / imgDrawW, cssH / imgDrawH);
      const drawW = imgDrawW * coverScale;
      const drawH = imgDrawH * coverScale;
      const drawX = offsetX + BOARD_W * scale * 0.5 - drawW * 0.5;
      const drawY = offsetY + BOARD_H * scale * 0.5 - drawH * 0.5;
      ctx.drawImage(this.bgImg, drawX, drawY, drawW, drawH);
      ops += 1;
    }

    // Subtle candle flicker glow via pre-baked radial stamp (zero gradient allocations!)
    if (!reduceMotion) {
      const flicker = 0.09 + Math.sin(s.elapsedSec * 7.3) * 0.025 + Math.cos(s.elapsedSec * 13.1) * 0.015;
      ctx.save();
      ctx.globalAlpha = flicker;
      const r = cssW * 0.45;
      ctx.drawImage(this.stamps.candleGlow, cssW * 0.08 - r, cssH * 0.1 - r, r * 2, r * 2);
      ctx.restore();
      ops += 1;
    }

    // Enter Board Coordinate Space (with trauma^2 shake + Peggle Fever Slow-Mo zoom)
    ctx.save();
    let zoom = 1;
    let pivotX = offsetX + BOARD_W * scale * 0.5;
    let pivotY = offsetY + BOARD_H * scale * 0.5;
    if (s.feverSlowMoTimer > 0 && !reduceMotion) {
      zoom = 1 + Math.sin((s.feverSlowMoTimer / 0.85) * Math.PI) * 0.085;
      pivotX = offsetX + s.feverFocusX * scale;
      pivotY = offsetY + s.feverFocusY * scale;
    }
    ctx.translate(pivotX + shakeX, pivotY + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-pivotX + offsetX, -pivotY + offsetY);
    ctx.scale(scale, scale);

    // 2. Pre-baked Velvet Cushion & Engraved Brass Inner Rail
    ctx.drawImage(s.feverPressureActive || s.feverSlowMoTimer > 0 ? this.stamps.feltFever : this.stamps.feltNormal, 0, 0);
    ops += 1;

    // 3. Physical Remaining Orbs Rack
    this.drawOrbLoaderRack(ctx, s.orbsLeft);
    ops += 2;

    // 4. Predictive Dotted Aim Trajectory (zero-GC pre-allocated preview buffer)
    if (!s.shotActive && (s.phase === 'playing' || s.phase === 'title')) {
      const pts = sim.computeAimPreview();
      const count = sim.previewCount;
      for (let i = 0; i < count; i += 1) {
        ctx.globalAlpha = Math.max(0.14, 0.82 - i * 0.04);
        ctx.fillStyle = '#ffe8a2';
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, i === 0 ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ops += 1;
    }

    // 5. Table IV Moving Brass Pendulum Gate
    if (s.gate.enabled) {
      this.drawMovingGate(ctx, s.gate.x, s.gate.y, s.gate.halfW, s.gate.halfH);
      ops += 2;
    }

    // 6. All 6 Distinct Peg Types via Pre-Baked Stamps (zero per-frame gradient allocation!)
    const pegScale = cssW < 600 ? 1.16 : 1.0;
    for (let i = 0; i < s.pegs.length; i += 1) {
      const peg = s.pegs[i];
      if (!peg.alive) continue;
      this.drawPegStamp(ctx, peg, s.elapsedSec, pegScale);
      ops += 1;
    }

    // 7. Gliding Golden Crucible Catcher
    this.drawCrucible(ctx, s.crucibleX, CRUCIBLE_Y, s.crucibleWidth, s.crucibleFlash);
    ops += 3;

    // 8. Hand-Engraved Brass Alchemical Cannon
    this.drawBrassCannon(ctx, s.aimAngle, s.cannonRecoil, s.shotActive);
    ops += 3;

    // 9. Active Glossy Alchemical Orbs + Ring-Buffer Comet Trails (zero GC!)
    for (let oi = 0; oi < s.orbs.length; oi += 1) {
      const orb = s.orbs[oi];
      if (!orb.active) continue;
      ctx.lineCap = 'round';
      ctx.strokeStyle = orb.isMini ? '#94f0ff' : '#ffe082';
      const tc = orb.trailCount;
      if (tc > 1) {
        const oldest = (orb.trailHead - tc + 1 + ORB_TRAIL_CAP) % ORB_TRAIL_CAP;
        for (let i = 1; i < tc; i += 1) {
          const prevIdx = (oldest + i - 1) % ORB_TRAIL_CAP;
          const curIdx = (oldest + i) % ORB_TRAIL_CAP;
          const t = i / tc;
          ctx.globalAlpha = t * 0.68;
          ctx.lineWidth = orb.radius * 1.15 * t;
          ctx.beginPath();
          ctx.moveTo(orb.trailX[prevIdx], orb.trailY[prevIdx]);
          ctx.lineTo(orb.trailX[curIdx], orb.trailY[curIdx]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      const stamp = orb.isMini ? this.stamps.orbMini : this.stamps.orbMain;
      ctx.drawImage(stamp, orb.x - stamp.width * 0.5, orb.y - stamp.height * 0.5);
      ops += 2;
    }

    // 10. Arcane Chain Lightning Arcs, Shockwaves, Shards & Floating Engraved Score Pops (pre-allocated pools!)
    for (let i = 0; i < s.arcs.length; i += 1) {
      const arc = s.arcs[i];
      if (arc.life <= 0) continue;
      ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = '#9bf5ff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo((arc.x1 + arc.x2) * 0.5 + (Math.random() - 0.5) * 26, (arc.y1 + arc.y2) * 0.5 + (Math.random() - 0.5) * 26);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ops += 1;
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < s.rings.length; i += 1) {
      const ring = s.rings[i];
      if (ring.life <= 0) continue;
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = 3.5 * a + 1;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ops += 1;
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < s.shards.length; i += 1) {
      const sh = s.shards[i];
      if (sh.life <= 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, sh.life / sh.maxLife);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = sh.color;
      ctx.beginPath();
      ctx.moveTo(0, -sh.size);
      ctx.lineTo(sh.size * 0.72, 0);
      ctx.lineTo(0, sh.size);
      ctx.lineTo(-sh.size * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#1b1109';
    for (let i = 0; i < s.pops.length; i += 1) {
      const pop = s.pops[i];
      if (pop.life <= 0) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
      ctx.font = pop.scale > 1.15 ? '900 20px Georgia, serif' : '900 16px Georgia, serif';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    // 11. Floating Warm Candlelight Dust Motes
    if (!reduceMotion) {
      ctx.fillStyle = '#ffe096';
      for (let i = 0; i < this.motes.length; i += 1) {
        const m = this.motes[i];
        m.x = (m.x + m.vx * dt + BOARD_W) % BOARD_W;
        m.y = (m.y + m.vy * dt + BOARD_H) % BOARD_H;
        ctx.globalAlpha = Math.max(0.03, 0.14 + Math.sin(s.elapsedSec * 1.8 + m.phase) * 0.1);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    this.drawOps = ops;
  }

  private drawOrbLoaderRack(ctx: CanvasRenderingContext2D, orbsLeft: number): void {
    const shown = Math.min(12, orbsLeft);
    const startX = BOARD_LEFT + 34;
    const y = BOARD_TOP + 26;

    ctx.fillStyle = 'rgba(28, 18, 10, 0.72)';
    ctx.strokeStyle = '#c89a45';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(startX - 16, y - 12, Math.max(46, shown * 17 + 22), 24, 12);
    ctx.fill();
    ctx.stroke();

    const stamp = this.stamps.orbRack;
    const half = stamp.width * 0.5;
    for (let i = 0; i < shown; i += 1) {
      ctx.drawImage(stamp, startX + i * 17 - half, y - half);
    }
  }

  private drawBrassCannon(ctx: CanvasRenderingContext2D, angle: number, recoil: number, shotActive: boolean): void {
    ctx.save();
    ctx.translate(CANNON_X, CANNON_Y);

    ctx.fillStyle = 'rgba(10, 18, 14, 0.5)';
    ctx.beginPath();
    ctx.arc(3, 5, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle - Math.PI * 0.5);

    const shiftY = -recoil * 9;
    ctx.fillStyle = '#c89238';
    ctx.strokeStyle = '#2d1a07';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, 4 + shiftY, 24, 34, 5);
    ctx.fill();
    ctx.stroke();

    // Specular brass highlight strip along barrel
    ctx.fillStyle = '#f5d484';
    ctx.fillRect(-6, 6 + shiftY, 6, 28);

    ctx.fillStyle = '#f5d27e';
    ctx.beginPath();
    ctx.roundRect(-15, 32 + shiftY, 30, 8, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c78c32';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5d68a';
    ctx.beginPath();
    ctx.arc(-6, -6, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shotActive ? '#7be8ff' : '#ff4d63';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1606';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  private drawCrucible(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, flash: number): void {
    const hw = width * 0.5;
    ctx.save();
    ctx.translate(x, y);

    ctx.strokeStyle = 'rgba(218, 178, 92, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(BOARD_LEFT - x + 22, 8);
    ctx.lineTo(BOARD_RIGHT - x - 22, 8);
    ctx.stroke();

    // Pre-baked molten gold basin aura
    ctx.globalAlpha = flash > 0 ? 0.85 : 0.45;
    ctx.drawImage(this.stamps.candleGlow, -hw, -34, width, 46);
    ctx.globalAlpha = 1;

    ctx.fillStyle = flash > 0 ? '#fff0a6' : '#dfa944';
    ctx.strokeStyle = '#2b1807';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-hw, -10);
    ctx.lineTo(-hw + 14, 14);
    ctx.lineTo(hw - 14, 14);
    ctx.lineTo(hw, -10);
    ctx.lineTo(hw - 10, -10);
    ctx.lineTo(hw - 18, 4);
    ctx.lineTo(-hw + 18, 4);
    ctx.lineTo(-hw + 10, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#241407';
    ctx.font = '900 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('+1', 0, 12);

    ctx.restore();
  }

  private drawMovingGate(ctx: CanvasRenderingContext2D, x: number, y: number, hw: number, hh: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(8, 16, 12, 0.45)';
    ctx.fillRect(-hw + 3, -hh + 5, hw * 2, hh * 2);

    ctx.fillStyle = '#c28b31';
    ctx.strokeStyle = '#291606';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5d484';
    ctx.fillRect(-hw + 4, -hh + 2, hw * 2 - 8, 4);

    ctx.fillStyle = '#2e1a08';
    ctx.beginPath();
    ctx.arc(-hw + 10, 0, 3, 0, Math.PI * 2);
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.arc(hw - 10, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPegStamp(ctx: CanvasRenderingContext2D, peg: Peg, timeSec: number, visualScale: number): void {
    let stamp: HTMLCanvasElement;
    if (peg.kind === 'crimson') stamp = this.stamps.pegCrimson;
    else if (peg.kind === 'bumper') stamp = peg.flash > 0.2 ? this.stamps.pegBumperFlash : this.stamps.pegBumper;
    else if (peg.kind === 'bomb') stamp = this.stamps.pegBomb;
    else if (peg.kind === 'prism') stamp = this.stamps.pegPrism;
    else if (peg.kind === 'armored') stamp = peg.hp <= 1 ? this.stamps.pegArmoredCracked : this.stamps.pegArmoredFull;
    else if (peg.kind === 'gold') stamp = this.stamps.pegGold;
    else stamp = peg.hitThisShot || peg.flash > 0.1 ? this.stamps.pegEmeraldLit : this.stamps.pegEmerald;

    const pulse = (1 + peg.flash * 0.22) * visualScale;
    const half = stamp.width * 0.5;
    ctx.save();
    ctx.translate(peg.x, peg.y);
    if (peg.kind === 'bumper') ctx.rotate(peg.spin);
    else if (peg.kind === 'prism') ctx.rotate(Math.sin(peg.spin) * 0.12);
    if (pulse !== 1) ctx.scale(pulse, pulse);
    ctx.drawImage(stamp, -half, -half);

    // Live animated fuse spark on Volatile Bomb Vials
    if (peg.kind === 'bomb') {
      const sparkR = 3.2 + Math.sin(timeSec * 16 + peg.id) * 1.1;
      ctx.fillStyle = '#fff39c';
      ctx.beginPath();
      ctx.arc(0, -peg.radius - 2, sparkR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
