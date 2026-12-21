import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { clawFan } from '../../shapes/taut-claw-threads.ts';

type Params =
  | 'claws'
  | 'reach'
  | 'threadWidth'
  | 'tension'
  | 'strike'
  | 'hold'
  | 'clawLength'
  | 'anchorSize'
  | 'sparks'
  | 'snapRadius';

/** Play length in seconds. */
const DURATION = 1.4;
/** Seconds the hub snap ring and released threads take to close. */
const SNAP_DUR = 0.3;
/** Live spark life range, kept short enough that release sparks finish before DURATION. */
const SPARK_LIFE = [0.28, 0.45] as const;

/**
 * Shared builder for the full and reduced-motion versions. The calm version keeps the same parts, timing and sounds
 * but damps the taut shiver so the picture does not rattle.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const n = Math.max(3, Math.round(p.claws));
  const R = p.reach * k;
  const base = fx.rand.angle();
  const strikeDur = p.strike;
  const biteT = strikeDur * 0.9;
  const releaseT = strikeDur + p.hold;
  const endT = releaseT + SNAP_DUR;
  const quiver = calm ? 0.22 : 1;
  const threadW = p.threadWidth * k * (soft ? 1 : 1.35);
  const clawLen = p.clawLength * k;

  // Claws fly out from the hub to their ring of anchors during the strike, hold, then pull back at release.
  const reachAt = (t: number): number => {
    const out = ease.outCubic(clamp01(t / strikeDur));
    const back = t <= releaseT ? 1 : 1 - ease.in(clamp01((t - releaseT) / SNAP_DUR));
    return R * out * Math.max(0, back);
  };
  const growAt = (t: number): number => {
    const out = ease.outCubic(clamp01(t / strikeDur));
    const back = t <= releaseT ? 1 : 1 - ease.in(clamp01((t - releaseT) / (SNAP_DUR * 0.85)));
    return out * Math.max(0, back);
  };
  // How taut the threads are: they rise into tension just before the bite and drop away during the snap.
  const tautAt = (t: number): number => {
    const on = clamp01((t - strikeDur * 0.4) / (strikeDur * 0.5));
    const off = t <= releaseT ? 1 : 1 - clamp01((t - releaseT) / (SNAP_DUR * 0.45));
    return on * Math.max(0, off);
  };
  const widthAt = (t: number): number => {
    const inn = ease.outCubic(clamp01(t / (strikeDur * 0.75)));
    const out = t <= releaseT ? 1 : 1 - ease.out(clamp01((t - releaseT) / (SNAP_DUR * 0.62)));
    return threadW * inn * Math.max(0, out);
  };
  const headAt = (t: number): number => ease.outCubic(clamp01(t / (strikeDur * 0.9)));
  const tailAt = (t: number): number => (t <= releaseT ? 0 : ease.in(clamp01((t - releaseT) / (SNAP_DUR * 0.72))));
  const threadAlpha = (u: number): number => {
    if (!soft) return 1;
    const t = u * DURATION;
    return Math.min(clamp01(t / 0.06), 1 - clamp01((t - releaseT) / (SNAP_DUR * 0.8)));
  };
  const angleOf = (i: number): number => base + (i * TAU) / n;
  const anchorAt = (i: number): Vec2 => {
    const a = angleOf(i);
    return [Math.cos(a) * R, Math.sin(a) * R];
  };

  // ---- 1. Ground rings at each claw bite: appear under the outgoing claws, hold, then shrink away at release.
  for (let i = 0; i < n; i++) {
    const [ax, ay] = anchorAt(i);
    fx.shape(ring, {
      name: 'anchors',
      space: 'ground',
      dur: DURATION,
      pos: [ax, ay],
      size: u => {
        const t = u * DURATION;
        const grow = ease.outCubic(clamp01((t - strikeDur * 0.3) / (strikeDur * 0.65)));
        const out = t <= releaseT ? 1 : 1 - ease.out(clamp01((t - releaseT) / (SNAP_DUR * 0.7)));
        const pulse = 1 + 0.08 * Math.sin(clamp01((t - biteT) / 0.22) * Math.PI);
        return Math.max(0, p.anchorSize * k * grow * out * pulse);
      },
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.45 : 0,
      p: { radius: 0.7, width: 0.13, bloom: soft ? 0.6 : 0 },
    });
  }

  // ---- 2. The climbing claws: a ground-plane fan of hooked talons whose tips bite into the anchor rings.
  const outerR = R * 1.12;
  const clawSpan = Math.min(clawLen * 1.5, R * 0.8);
  const halfQuad = (outerR + clawSpan * 1.08) * 1.1;
  const placeNorm = outerR / halfQuad;
  const spanNorm = clawSpan / halfQuad;
  fx.shape(clawFan, {
    name: 'claws',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0],
    size: u => Math.max(0, halfQuad * growAt(u * DURATION)),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    p: { spikes: n, spin: base, place: placeNorm, span: spanNorm, hook: 0.7, width: 0.19 },
  });

  // ---- 3. Taut threads on the ground plane: one radial line to every claw and a closing ring between neighbours.
  for (let i = 0; i < n; i++) {
    const a = angleOf(i);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const px = -dy;
    const py = dx;
    const phase = fx.rand.range(0, TAU);
    fx.ribbon({
      name: 'threads',
      space: 'ground',
      dur: DURATION,
      segments: 12,
      path: (s, u) => {
        const t = u * DURATION;
        const r = reachAt(t) * s;
        const bow = Math.sin(Math.PI * s);
        const slack = (t < biteT ? 1 - ease.outCubic(clamp01(t / biteT)) : 0) * p.tension * 1.5 * k * bow;
        const wob = tautAt(t) * p.tension * k * quiver * bow *
          (0.6 * Math.sin(t * 30 + phase) + 0.4 * Math.sin(t * 47 + phase * 1.6));
        const off = slack + wob;
        return [dx * r + px * off, dy * r + py * off];
      },
      head: u => headAt(u * DURATION),
      tail: u => tailAt(u * DURATION),
      width: u => widthAt(u * DURATION),
      taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['core', 'primary', 'accent'],
      alpha: threadAlpha,
      glow: soft ? 0.75 : 0,
    });
  }
  for (let i = 0; i < n; i++) {
    const a0 = angleOf(i);
    const a1 = angleOf(i + 1);
    const x0 = Math.cos(a0);
    const y0 = Math.sin(a0);
    const x1 = Math.cos(a1);
    const y1 = Math.sin(a1);
    const ex = x1 - x0;
    const ey = y1 - y0;
    const el = Math.hypot(ex, ey) || 1;
    const nx = -ey / el;
    const ny = ex / el;
    const phase = fx.rand.range(0, TAU);
    fx.ribbon({
      name: 'threads',
      space: 'ground',
      dur: DURATION,
      segments: 10,
      path: (s, u) => {
        const t = u * DURATION;
        const r = reachAt(t);
        const bx = x0 + ex * s;
        const by = y0 + ey * s;
        const bow = Math.sin(Math.PI * s);
        const slack = (t < biteT ? 1 - ease.outCubic(clamp01(t / biteT)) : 0) * p.tension * 1.15 * k * bow;
        const wob = tautAt(t) * p.tension * k * quiver * bow *
          (0.55 * Math.sin(t * 24 + phase) + 0.45 * Math.sin(t * 39 + phase * 1.4));
        const off = slack + wob;
        return [bx * r + nx * off, by * r + ny * off];
      },
      head: u => headAt(u * DURATION),
      tail: u => tailAt(u * DURATION),
      width: u => widthAt(u * DURATION) * 0.8,
      taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['secondary', 'primary', 'accent'],
      alpha: threadAlpha,
      glow: soft ? 0.65 : 0,
    });
  }

  // ---- 4. Hub core: the bright grip point where the threads meet, and a small ground ring pulsing around it.
  const hubR = 0.4 * k;
  fx.shape(disc, {
    name: 'hub',
    dur: DURATION,
    pos: [0, 0],
    size: u => {
      const t = u * DURATION;
      if (t <= 0.004 || t >= endT) return 0;
      const inn = ease.outCubic(clamp01(t / 0.16));
      const pulse = 1 + 0.16 * Math.sin(clamp01((t - biteT) / 0.2) * Math.PI);
      const out = t <= releaseT ? 1 : 1 - ease.in(clamp01((t - releaseT) / (SNAP_DUR * 0.75)));
      return Math.max(0, hubR * inn * pulse * out);
    },
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.85 : 0.2,
    p: { radius: 0.8, hole: -0.1, bloom: soft ? 0.8 : 0 },
  });
  fx.shape(ring, {
    name: 'hub',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0],
    size: u => {
      const t = u * DURATION;
      if (t <= 0.004 || t >= endT) return 0;
      const inn = ease.outCubic(clamp01(t / 0.2));
      const out = t <= releaseT ? 1 : 1 - ease.out(clamp01((t - releaseT) / (SNAP_DUR * 0.7)));
      return Math.max(0, 0.52 * k * inn * out);
    },
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.55 : 0,
    p: { radius: 0.7, width: 0.14, bloom: soft ? 0.6 : 0 },
  });

  // ---- 5. Release snap ring: the anchored web lets go and a tension wave races out across the floor.
  fx.shape(ring, {
    name: 'snap',
    space: 'ground',
    at: releaseT,
    dur: SNAP_DUR,
    size: u => Math.max(0, p.snapRadius * k * (0.32 + 0.68 * ease.outCubic(u))),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: keys([0, 1], [0.5, 1], [0.82, 0.35], [1, 0]),
    glow: soft ? 0.7 : 0,
    p: { radius: 0.74, width: u => Math.max(0.001, 0.2 * (1 - ease.in(u))), bloom: soft ? 0.7 : 0 },
  });

  // ---- 6. Three-dimensional sparks: a burst of 3D sparks from every claw bite and from the hub at release.
  const perAnchor = Math.max(2, Math.round((p.sparks * 0.72) / n));
  for (let i = 0; i < n; i++) {
    const [ax, ay] = anchorAt(i);
    fx.field({
      name: 'sparks',
      space: 'ground',
      at: Math.max(0, biteT - 0.03),
      emit: 0.05,
      sprite: 'spark',
      count: Math.max(1, Math.round(perAnchor * fx.intensity)),
      life: SPARK_LIFE,
      from3d: { shape: 'sphere', r: 0.055 * k + 0.03, at: [ax, ay, 0.04] },
      tilt: 0.55,
      speed: [1.1 * k, 2.5 * k],
      gravityZ: -7.5,
      drag: 2.4,
      dragZ: 2.4,
      size: [0.05 * k, 0.095 * k],
      aspect: [1.4, 2.4],
      rot: 'velocity',
      sizeOver: keys([0, 0.15], [0.12, 1], [0.62, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.85 : 0,
    });
  }
  fx.field({
    name: 'sparks',
    space: 'ground',
    at: releaseT,
    emit: 0.04,
    sprite: 'spark',
    count: Math.max(2, Math.round(p.sparks * 0.45 * fx.intensity)),
    life: SPARK_LIFE,
    from3d: { shape: 'sphere', r: 0.08 * k, at: [0, 0, 0.05] },
    tilt: 0.7,
    speed: [1.6 * k, 3.2 * k],
    gravityZ: -7.5,
    drag: 2.4,
    dragZ: 2.4,
    size: [0.05 * k, 0.095 * k],
    aspect: [1.4, 2.4],
    rot: 'velocity',
    sizeOver: keys([0, 0.15], [0.12, 1], [0.62, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.85 : 0,
  });

  fx.feel({ at: biteT, shake: 0.08 });
  fx.feel({ at: releaseT, shake: calm ? 0 : 0.12, zoom: calm ? 0 : 0.02 });
  fx.sound('shoot', { pitch: 1.15, volume: 0.55 });
  fx.sound('hit', { at: biteT, pitch: 1.4, volume: 0.5 });
  fx.sound('slash', { at: releaseT, pitch: 1.1, volume: 0.6 });
}

export default defineEffect({
  id: 'tech.taut-claw-threads',
  title: 'Taut claw anchor threads',
  category: 'tech',
  use: 'Play when a climbing grapple fires several claws into the ground around the grip point, pulls its threads taut, then snaps free.',
  find: {
    en: [
      'taut threads anchoring climbing claws',
      'climbing claws grapple threads',
      'taut grapple threads anchors',
      'anchored crawling claws',
      'claw hook thread web',
    ],
    zh: ['拉紧的锚爪绳线', '攀爬爪锚定', '抓钩拉紧线', '锚爪绳索', '紧绷的攀爬爪线与锚点'],
  },
  events: ['dash', 'attack.slash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 3.4,
  kind: 'cord',
  objects: ['claws'],
  params: {
    claws: { default: 5, min: 3, max: 6, about: 'Number of climbing claws that shoot out and anchor around the hub.' },
    reach: { default: 1.55, min: 1.05, max: 2.1, about: 'Radius from the hub to each anchored claw.' },
    threadWidth: { default: 0.09, min: 0.055, max: 0.14, about: 'Thickness of every taut thread.' },
    tension: { default: 0.07, min: 0.02, max: 0.16, about: 'Sideways bow and shiver of the threads as they pull taut.' },
    strike: { default: 0.26, min: 0.2, max: 0.34, about: 'Seconds the claws take to fly out and bite the ground.' },
    hold: { default: 0.45, min: 0.28, max: 0.55, about: 'Seconds the threads stay anchored and taut before release.' },
    clawLength: { default: 0.55, min: 0.35, max: 0.78, about: 'Length of each hooked claw reaching out to its anchor.' },
    anchorSize: { default: 0.5, min: 0.32, max: 0.64, about: 'Radius of the ground ring scar at each claw anchor.' },
    sparks: { default: 26, min: 10, max: 46, about: 'Total number of sparks thrown at the claw bites and the release.' },
    snapRadius: { default: 1.35, min: 0.9, max: 1.85, about: 'Reach of the ground tension ring when the threads snap free.' },
  },
  variants: {
    steelGrapple: {
      about: 'Six long steel hooks bite a wide ring while thick blue threads hold the anchored web taut.',
      colors: ['#9fb4c8', '#3b4d63', '#ffd27a', '#fff6de'],
      params: {
        claws: 6, reach: 1.85, threadWidth: 0.11, tension: 0.09, clawLength: 0.68,
        anchorSize: 0.56, sparks: 36, snapRadius: 1.6,
      },
    },
    hookedWeb: {
      about: 'Four short claws set a tight red web with oversized anchor rings and heavy thread.',
      colors: ['#ff5a36', '#7c1d2a', '#ffcf66', '#fff1d0'],
      params: {
        claws: 4, reach: 1.25, threadWidth: 0.13, tension: 0.11, hold: 0.52,
        anchorSize: 0.62, clawLength: 0.62, sparks: 20, snapRadius: 1.15,
      },
    },
    quickSnag: {
      about: 'A quick snag: six fine cyan threads snap out in a fast strike and release almost at once.',
      colors: ['#6ff7ff', '#2455c3', '#b58cff', '#efffff'],
      params: {
        claws: 6, reach: 1.35, threadWidth: 0.065, tension: 0.045, strike: 0.2, hold: 0.3,
        clawLength: 0.42, anchorSize: 0.38, sparks: 16, snapRadius: 1,
      },
    },
    deepSet: {
      about: 'Three huge claws dig in at a wide ring with thick slow threads and a broad snap wave.',
      colors: ['#c8ff8a', '#2c6b2f', '#ffe066', '#f6ffe8'],
      params: {
        claws: 3, reach: 2.05, threadWidth: 0.14, tension: 0.14, strike: 0.32, hold: 0.55,
        clawLength: 0.78, anchorSize: 0.64, sparks: 30, snapRadius: 1.85,
      },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
