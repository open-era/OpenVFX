import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { fiberGrip } from '../../shapes/fiber-grip.ts';
import { cinchWrap } from '../../shapes/ambient-hand-cinched-tassel.ts';

type Params =
  | 'strands'
  | 'length'
  | 'flare'
  | 'thickness'
  | 'reach'
  | 'hands'
  | 'neck'
  | 'sway'
  | 'slack'
  | 'motes';

const DUR = 2.4;

/** Eased pull of the drawstring; reduced motion keeps the tassel almost cinched throughout. */
function cinchTension(u: number, calm: boolean): number {
  return calm
    ? 0.72 + 0.28 * ease.smooth(clamp01((u - 0.05) / 0.35))
    : ease.outCubic(clamp01((u - 0.10) / 0.30));
}

function cinching(fx: Fx<Params>, calm: boolean): void {
  const { strands, length, flare, thickness, reach, hands, neck, sway, slack, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const count = Math.round(strands);
  const burstR = neck * k * 1.35;

  // Per-play seeded variation: swing phase, tiny lean, and every strand's length, curl and rhythm.
  const lean = fx.rand.range(-0.045, 0.045);
  const swingPhase = fx.rand.range(-0.32, 0.32);

  // Whole display opens quickly and shrinks smoothly to nothing ahead of the end.
  const appear = (u: number) => ease.outCubic(clamp01(u / 0.075));
  const finish = (u: number) => 1 - ease.smooth(clamp01((u - 0.82) / 0.13));
  const grow = (u: number) => appear(u) * finish(u);
  const dim = (u: number) => k * grow(u);
  const fade = finish;

  const tension = (u: number) => cinchTension(u, calm);
  const looseTop = neck * 2.35;
  const topHalf = (u: number) => lerp(looseTop, neck, tension(u));
  const pad = thickness * 0.55;
  const tieAt = (u: number) => clamp01((tension(u) - 0.10) / 0.86);
  const coilCount = Math.max(2, Math.round(thickness / 0.028));

  // Damped pendulum swing of the finished tassel about its cinched neck, plus a light fringing ripple.
  const swingEnv = (u: number) => ease.smooth(clamp01((u - 0.38) / 0.10)) * (1 - ease.smooth(clamp01((u - 0.86) / 0.10)));
  const rippleEnv = (u: number) => ease.smooth(clamp01((u - 0.36) / 0.10)) * (1 - ease.smooth(clamp01((u - 0.88) / 0.09)));
  const swingAngle = (u: number): number => {
    if (calm) return (sway * 0.20 * Math.sin(Math.PI * u) + lean * 0.4) * ease.smooth(clamp01(u / 0.12));
    return sway * swingEnv(u) * Math.sin(TAU * 1.3 * (u - 0.40) + swingPhase + 0.15);
  };

  // 1. Fringe: loose cords hanging together, then cinched at the neck and fanning into a dangling tassel.
  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    const lenJ = fx.rand.range(0.84, 1.08);
    const widthJ = fx.rand.range(0.82, 1.14);
    const curl = fx.rand.range(-1, 1) * 0.03;
    const strandPhase = fx.rand.range(0, TAU);
    const strandLen = length * lenJ;
    const colors: readonly Role[] = i % 4 === 0 ? ['accent', 'primary', 'secondary']
      : i % 4 === 1 ? ['primary', 'accent', 'core']
        : i % 4 === 2 ? ['secondary', 'primary', 'accent']
          : ['primary', 'secondary', 'accent'];
    fx.ribbon({
      name: 'fringe',
      segments: 12,
      width: (u) => thickness * 1.02 * widthJ * dim(u),
      taper: (s) => 1 - 0.22 * s * s * s,
      color: colors,
      alpha: fade,
      glow: 0.16,
      path: (s, u): Vec2 => {
        const t = tension(u);
        const wT = lerp(looseTop, neck, t);
        const wH = flare * (0.42 + 0.58 * t);
        const fan = s ** 1.4;
        let x = frac * (wT + (wH - wT) * fan) * dim(u);
        x += curl * Math.sin(Math.PI * s * 1.5 + strandPhase) * s * dim(u);
        x += rippleEnv(u) * (calm ? 0.15 : 1) * 0.045 * s ** 1.4
          * Math.sin(TAU * 1.35 * (u - 0.42) - frac * 1.15 + strandPhase * 0.3) * dim(u);
        const y = (0.01 - s * strandLen) * dim(u);
        const a = swingAngle(u);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        return [x * ca - y * sa, x * sa + y * ca];
      },
    });
  }

  // 2. Pulled cord ends: slack arcs from the knot to each hand, drawn taut as the hands pull apart.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'cords',
      segments: 24,
      width: (u) => thickness * 1.08 * dim(u),
      taper: () => 1,
      color: side > 0 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'],
      alpha: fade,
      glow: 0.12,
      path: (s, u): Vec2 => {
        const t = tension(u);
        const dist = lerp(reach * 0.42, reach, t);
        const py = lerp(0.20, 0.34, t);
        const startX = side * (lerp(looseTop, neck, t) + pad * 0.5);
        const sag = slack * (1 - t) + 0.012;
        const x = lerp(startX, side * dist, s) * dim(u);
        const y = (lerp(0, py, s) - sag * Math.sin(Math.PI * s)) * dim(u);
        return [x, y];
      },
    });
  }

  // 3. Cinched knot: the wrap band and the hot bead where the loop locks.
  fx.shape(cinchWrap, {
    name: 'knot',
    dur: DUR,
    size: [
      (u) => ((topHalf(u) + pad) * dim(u)) / 0.92,
      (u) => (thickness * (1.22 + 0.26 * (1 - tension(u))) * dim(u)) / 0.78,
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: fade,
    glow: 0.18,
    p: { coils: coilCount, tie: tieAt },
  });
  fx.shape(disc, {
    name: 'knot',
    dur: DUR,
    pos: (u): Vec2 => {
      const a = swingAngle(u);
      const cy = -0.02 * dim(u);
      return [-cy * Math.sin(a), cy * Math.cos(a)];
    },
    size: (u) => 0.095 * dim(u) * (0.82 + 0.28 * tension(u)),
    color: 'secondary',
    color2: 'core',
    alpha: fade,
    glow: 0.42,
    p: { radius: 0.72, hole: -0.1, bloom: 0.5 },
  });

  // 4. Cinch pulse: a bright star and an expanding ring as the wrap locks.
  fx.shape(burst, {
    name: 'glow',
    at: DUR * 0.34,
    dur: DUR * 0.24,
    size: (u) => 0.50 * k * (0.82 + 0.18 * k) * Math.sin(Math.PI * clamp01(u / 0.72)),
    color: 'core',
    color2: 'accent',
    alpha: (u) => (soft ? Math.sin(Math.PI * clamp01(u / 0.72)) : 1),
    glow: 0.72,
    p: { spikes: 6, sharp: 2.2, inner: 0.24, jitter: 0.24, radius: 0.9 },
  });
  fx.shape(ring, {
    name: 'glow',
    at: DUR * 0.34,
    dur: DUR * 0.18,
    size: 0.60 * k,
    color: 'accent',
    color2: 'core',
    alpha: (u) => (soft ? (1 - u) * (1 - u) : 1),
    glow: 0.46,
    p: { radius: (u) => 0.18 + 0.70 * ease.outCubic(u), width: (u) => 0.11 * (1 - u * u), bloom: 0.8 },
  });

  // 5. Hands: two cuffed hands pinch the cord ends and pull them apart, then hold the finished tassel.
  for (const side of [-1, 1] as const) {
    fx.shape(fiberGrip, {
      name: 'hands',
      dur: DUR,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: fade,
      glow: 0,
      size: (u) => hands * dim(u),
      pos: (u): Vec2 => {
        const t = tension(u);
        const dist = lerp(reach * 0.42, reach, t);
        const py = lerp(0.20, 0.34, t);
        const g = dim(u);
        return [side * dist * g + side * 0.74 * hands * g, py * g];
      },
      p: {
        side,
        open: (u) => calm ? 0.20
          : 0.62 - 0.50 * ease.smooth(clamp01((u - 0.04) / 0.16)) + 0.11 * ease.smooth(clamp01((u - 0.62) / 0.26)),
      },
    });
  }

  // 6. Loose fiber motes shaken free at the cinch, falling under real gravity.
  if (motes > 0) {
    fx.sprites({
      name: 'fuzz',
      at: DUR * 0.36,
      sprite: 'mote',
      count: motes * fx.intensity,
      emit: 0.05,
      life: [0.40, 0.70],
      from: { shape: 'ring', r: burstR },
      speed: [0.70 * k, 2.2 * k],
      gravity: 2.4,
      drag: 2.6,
      size: [0.045 * k, 0.085 * k],
      aspect: [1, 1.45],
      rot: 'velocity',
      sizeOver: (u) => 1 - u * u,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.72 : 0.35,
    });
  }

  fx.sound('whoosh', { at: DUR * 0.10, volume: 0.26, pitch: 1.35 });
  fx.sound('pop', { at: DUR * 0.40, volume: 0.20, pitch: 1.48 });
  fx.signal('cinched', DUR * 0.40);
}

export default defineEffect<Params>({
  id: 'ambient.hand-cinched-tassel',
  title: 'Hands cinching cords into a tassel',
  category: 'ambient',
  use: 'Centre on the cinch point when two hands pull a drawstring tight and gather loose cords into a hanging tassel.',
  find: {
    en: ['hands cinching cords into tassel', 'tying loose cords into a tassel', 'cinching a tassel neck', 'drawstring pull forming tassel fringe', 'handmade cord tassel'],
    zh: ['双手收紧绳索成流苏', '手系流苏穗子', '捆扎流苏', '拉紧绳圈做穗'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DUR,
  center: [0, -0.42],
  extent: 2.25,
  extentMax: 2.95,
  kind: 'cord',
  objects: ['hands'],
  params: {
    strands: { default: 17, min: 9, max: 25, about: 'Number of hanging fringe cords in the tassel.' },
    length: { default: 1.55, min: 1.0, max: 2.05, about: 'Length of the hanging fringe below the cinch.' },
    flare: { default: 0.52, min: 0.30, max: 0.85, about: 'How far the fringe fans out at its hem.' },
    thickness: { default: 0.085, min: 0.055, max: 0.125, about: 'Thickness of every cord, fringe strand and wrap.' },
    reach: { default: 1.15, min: 0.85, max: 1.62, about: 'How far the hands pull the cord ends apart.' },
    hands: { default: 0.62, min: 0.46, max: 0.78, about: 'Size of the hands holding the cord ends.' },
    neck: { default: 0.185, min: 0.13, max: 0.27, about: 'Half-width of the cinched tassel neck.' },
    sway: { default: 0.15, min: 0.05, max: 0.30, about: 'Swing of the finished tassel after the cinch.' },
    slack: { default: 0.36, min: 0.15, max: 0.55, about: 'Sag of the slack cord ends before the pull.' },
    motes: { default: 12, min: 0, max: 24, about: 'Loose fiber motes shaken free by the cinch; 0 for none.' },
  },
  variants: {
    hemp: {
      about: 'Thick ochre hemp and fewer stubby cords bound into a rustic tassel.',
      colors: ['#e4b066', '#7c4a2a', '#ffd894', '#fff3d4'],
      speed: 0.86,
      params: { strands: 11, thickness: 0.122, length: 1.15, flare: 0.40, sway: 0.10, motes: 6 },
    },
    silk: {
      about: 'Fine violet silk cords fan into a long sweeping fringe for an elegant charm.',
      colors: ['#c7a0ff', '#5c34a8', '#ffb6e8', '#fff2ff'],
      speed: 1.12,
      params: { strands: 25, thickness: 0.06, length: 1.98, flare: 0.80, sway: 0.22, neck: 0.15 },
    },
    snap: {
      about: 'A brisk red-and-gold tug cinches a short bright tassel in a hurry.',
      colors: ['#ff5648', '#8f1f44', '#ffd35c', '#fff1cf'],
      speed: 1.45,
      params: { length: 1.2, flare: 0.70, sway: 0.26, reach: 1.55, neck: 0.16, motes: 20 },
    },
  },
  build(fx) { cinching(fx, false); },
  reduced(fx) { cinching(fx, true); },
});
