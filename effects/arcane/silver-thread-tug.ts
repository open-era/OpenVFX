import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { floorRipple, toneCall } from '../../shapes/whistle-threads.ts';

type Params =
  | 'count'
  | 'reach'
  | 'slack'
  | 'snap'
  | 'width'
  | 'motes'
  | 'tone'
  | 'stagger';

/** Height of the whistle source above the floor, in effect units. */
const SY = 0.92;
/** Fixed play length in seconds, so every curve below can share one clock. */
const DUR = 1.8;
/** First thread is tugged at, in seconds. */
const T_FIRST = 0.24;

/** Shared builder for the ordinary and reduced-motion plays, so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, reach, slack, snap, width, motes, tone, stagger } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const n = Math.max(3, Math.round(count));

  // Timing anchors (seconds from the start of the play).
  const snapDur = calm ? snap * 1.25 : snap;
  const tLastTrig = T_FIRST + stagger;
  const tSnap = tLastTrig + snapDur;
  const reelStart = Math.min(tSnap + 0.16, 1.42);
  const reelDur = Math.max(0.14, Math.min(0.36, 1.74 - reelStart));
  const toneCloseStart = Math.min(tSnap + 0.32, 1.34);
  const toneCloseDur = Math.max(0.12, Math.min(0.36, 1.72 - toneCloseStart));
  const tk = tone * k;

  // ---- The whistle call mark at the source (tone arcs opening to the right).
  fx.shape(toneCall, {
    name: 'tone',
    pos: [0, SY, 0],
    facing: 'camera',
    size: (u) => {
      const t = u * D;
      const pop = ease.outBack(clamp01(t / 0.16));
      const breathe = 1 + 0.06 * Math.sin(t * 10 + 0.5);
      const close = 1 - ease.inCubic(clamp01((t - toneCloseStart) / toneCloseDur));
      return tk * pop * breathe * close;
    },
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.62 : 0,
    p: { core: 0.3, r1: 0.56, r2: 0.88, width: 0.13, span: 0.95, bloom: soft ? 0.75 : 0.35 },
  });

  // ---- Sound ripples spreading on the floor under the source (ground contact mark).
  const waveR = reach * 0.6 + 0.12;
  fx.shape(floorRipple, {
    name: 'ripple',
    space: 'ground',
    pos: [0, 0, 0],
    size: waveR * k,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: (u) => {
      const t = u * D;
      const fadeOut = 1 - ease.in(clamp01((t - 0.82) / 0.66));
      return clamp01((t - 0.03) / 0.09) * fadeOut;
    },
    glow: soft ? 0.7 : 0,
    p: {
      radius: (u) => lerp(0.1, 0.86, ease.outCubic(clamp01((u * D - 0.05) / 1.15))),
      width: (u) => lerp(0.17, 0.05, ease.out(clamp01((u * D - 0.05) / 1.15))),
      trail: 0.56,
      bloom: soft ? 1 : 0.35,
    },
  });

  // ---- Snap flare at the source when the last strand locks taut.
  fx.shape(burst, {
    name: 'snap',
    pos: [0, SY, 0],
    facing: 'camera',
    size: (u) => {
      const t = u * D;
      const p = (t - (tSnap - 0.05)) / 0.34;
      if (p <= 0 || p >= 1) return 0;
      const rise = p < 0.24 ? ease.outCubic(p / 0.24) : 1;
      const settle = p < 0.24 ? 1 : 1 - ease.inCubic((p - 0.24) / 0.76);
      return tk * 0.95 * rise * settle * (calm ? 0.72 : 1);
    },
    rot: (u) => 0.3 + 0.55 * ease.out(clamp01((u * D - tSnap + 0.05) / 0.34)),
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.95 : 0,
    p: { radius: 0.92, spikes: 9, sharp: 1.6, inner: 0.2, jitter: 0.45 },
  });

  // ---- Loose silver motes drawn into the call (spatial volume with a planar fallback).
  fx.sprites({
    name: 'motes',
    at: 0.12,
    sprite: 'mote',
    count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: 0.52,
    life: [0.66, 1.04],
    from: { shape: 'box', at: [0, SY], w: 2 * reach, h: 1.8 },
    flight: { from3d: { shape: 'sphere', at: [0, SY, 0], r: 0.85 * reach } },
    speed: calm ? [0.02, 0.16] : [0.04, 0.38],
    drag: 1.8,
    pull: { to: [0, SY], over: (u) => ease.inCubic(u) },
    size: [0.028 * k, 0.07 * k],
    sizeOver: (u) => 1 - 0.35 * ease.in(u),
    color: ['secondary', 'secondary', 'primary', 'accent', 'core'],
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.95], [1, 0]),
    glow: soft ? 0.85 : 0,
  });

  // ---- The silver threads: each one hangs loose from its anchor, is tugged taut toward the
  // source, plucks once it locks, and is then reeled into the call.
  const order: number[] = [];
  for (let i = 0; i < n; i += 1) order.push(fx.rand.next());
  const rankOf = (i: number): number => {
    let r = 0;
    const mine = order[i] ?? 0;
    for (let j = 0; j < n; j += 1) {
      const other = order[j] ?? 0;
      if (j !== i && (other < mine || (other === mine && j < i))) r += 1;
    }
    return r;
  };

  for (let i = 0; i < n; i += 1) {
    const frac = n > 1 ? i / (n - 1) : 0.5;
    const jitA = fx.rand.range(-0.11, 0.11);
    const rScale = fx.rand.range(0.84, 1.0);
    const zAmt = fx.rand.range(0.55, 1.0);
    const sideSign = fx.rand.sign();
    const sideAmt = fx.rand.range(0.6, 1.1);
    const sagRnd = fx.rand.range(0.8, 1.15);
    const trigRnd = fx.rand.range(-0.02, 0.02);
    const plAmp = fx.rand.range(0.75, 1.2);
    const plFreq = fx.rand.range(24, 31);
    const swayPhase = fx.rand.range(0, TAU);
    const rank = rankOf(i);

    const a = -0.26 + frac * (Math.PI + 0.52) + jitA;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r = reach * rScale;
    const zSign = i % 2 === 0 ? 1 : -1;
    const az = zSign * zAmt * reach * 0.62;
    const ax = ca * r;
    const ay = Math.max(0.16, SY + sa * r);

    // Unit perpendicular to the chord in the xy plane, for lateral sag and pluck.
    let dx = -ax;
    let dy = SY - ay;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    const perpX = -dy;
    const perpY = dx;

    // The free tip rests most of the way in toward the source, sagging gently until the tug.
    const t0x = ax + (0 - ax) * 0.7;
    const t0y = ay + (SY - ay) * 0.7;
    const t0z = az * 0.7;
    const midY = (ay + t0y) * 0.5;
    const sagDown = Math.max(0, Math.min(slack * reach * 0.22 * sagRnd, midY - 0.14));
    const sideMag = sideSign * sideAmt * 0.08 * slack * reach;

    const trigT = T_FIRST + (rank / Math.max(1, n - 1)) * stagger + trigRnd;
    const arriveT = trigT + snapDur;
    const thisReel = reelStart + 0.02 * rank;

    const path = (s: number, u: number): Vec3 => {
      const t = u * D;
      const tug = ease.outCubic(clamp01((t - trigT) / snapDur));
      const px = t0x + (0 - t0x) * tug;
      const py = t0y + (SY - t0y) * tug;
      const pz = t0z * (1 - tug);
      let x = ax + (px - ax) * s;
      let y = ay + (py - ay) * s;
      let z = az + (pz - az) * s;

      // Loose droop and faint idle sway, both gone once the strand snaps taut.
      const loose = 1 - tug;
      if (loose > 0) {
        const bow = Math.sin(Math.PI * s) * loose;
        const sway = calm ? 0 : 0.018 * reach * Math.sin(t * 5.2 + swayPhase);
        x += bow * (perpX * sideMag + sway);
        y += bow * (perpY * sideMag - sagDown);
        z += bow * zSign * 0.35 * sideMag;
      }

      // Single damped pluck across the taut strand once the tip locks in.
      const ta = t - arriveT;
      if (!calm && ta > 0) {
        const vib = Math.exp(-5.2 * ta) * Math.sin(plFreq * ta) * 0.11 * reach * plAmp;
        const w = Math.sin(Math.PI * s) * vib * sideSign;
        x += perpX * w;
        y += perpY * w;
        z += zSign * 0.4 * w;
      }
      return [x, y, z];
    };

    fx.ribbon({
      name: 'threads',
      segments: 28,
      path,
      width: (u) => {
        const t = u * D;
        return width * k * ease.outCubic(clamp01(t / 0.13));
      },
      color: ['secondary', 'secondary', 'secondary', 'primary', 'accent', 'core'],
      alpha: 1,
      glow: soft ? 0.85 : 0,
      tail: (u) => ease.in(clamp01((u * D - thisReel) / reelDur)),
      head: 1,
    });
  }

  fx.feel({ at: tSnap, shake: calm ? 0.03 : 0.08 });
  fx.sound('hum', { at: 0.04, pitch: 1.4, volume: 0.5 });
  fx.sound('chime', { at: tSnap, pitch: 1.25, volume: 0.45 });
}

export default defineEffect({
  id: 'arcane.silver-thread-tug',
  title: 'Silver thread tug',
  category: 'arcane',
  kind: 'cord',
  objects: [],
  use: 'Play at the point where a whistle call rings out to yank loose silver threads taut toward its source.',
  find: {
    en: [
      'silver threads tug toward whistle',
      'whistle pulls silver strands in',
      'strands reeled toward a call',
      'silver threads snapping taut to a sound',
      'whistle lure threads',
    ],
    zh: ['哨声拉紧银线', '银丝被口哨吸引', '银线朝哨声收紧', '口哨牵动丝线'],
  },
  events: ['spell.cast', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.75],
  extent: 2.0,
  extentMax: 2.5,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of silver threads drawn toward the call.' },
    reach: { default: 1.7, min: 1.2, max: 2.25, about: 'How far the outer anchors reach from the whistle.' },
    slack: { default: 0.55, min: 0.15, max: 0.9, about: 'How deeply each loose thread droops before the tug.' },
    snap: { default: 0.24, min: 0.12, max: 0.42, about: 'Seconds each thread takes to snap taut at the source.' },
    width: { default: 0.08, min: 0.045, max: 0.12, about: 'Width of each silver thread.' },
    motes: { default: 46, min: 14, max: 85, about: 'Loose silver motes drawn into the call.' },
    tone: { default: 0.62, min: 0.4, max: 0.95, about: 'Size of the whistle call mark and snap flare.' },
    stagger: { default: 0.34, min: 0.12, max: 0.5, about: 'Seconds between the first and last thread being tugged.' },
  },
  variants: {
    whisper: {
      about: 'A pale, quiet call draws three thin strands gently with few motes.',
      colors: ['#d6ebff', '#7fa9d6', '#3f6fa8'],
      speed: 0.85,
      params: { count: 3, reach: 1.45, slack: 0.32, snap: 0.36, width: 0.05, motes: 18, tone: 0.45, stagger: 0.18 },
    },
    snare: {
      about: 'Many thick threads yank taut at once on a sharp, loud call.',
      colors: ['#ffd9a0', '#ff8a3d', '#b23a1c'],
      speed: 1.15,
      params: { count: 8, reach: 2.15, slack: 0.8, snap: 0.13, width: 0.115, motes: 80, tone: 0.9, stagger: 0.12 },
    },
    longHaul: {
      about: 'Four far, heavy strands are reeled slowly into a deep sounding call.',
      colors: ['#e0d0ff', '#9a72e6', '#4f2aa8'],
      speed: 0.72,
      params: { count: 4, reach: 2.25, slack: 0.85, snap: 0.4, width: 0.09, motes: 30, tone: 0.52, stagger: 0.5 },
    },
    gossamer: {
      about: 'Seven gossamer-fine strands snap quickly around a bright green call.',
      colors: ['#d8ffe4', '#5fe08f', '#1f8f58'],
      params: { count: 7, reach: 1.9, slack: 0.22, snap: 0.3, width: 0.045, motes: 60, tone: 0.8, stagger: 0.22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
