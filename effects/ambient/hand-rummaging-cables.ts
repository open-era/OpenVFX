import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { handReach } from '../../shapes/hand-rummage-cables.ts';

type Param = 'cables' | 'span' | 'tangle' | 'thickness' | 'reach' | 'handSize' | 'rummage' | 'scatter';

const DUR = 2.2;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

const PALETTES: readonly (readonly Role[])[] = [
  ['primary', 'core', 'accent'],
  ['secondary', 'core', 'primary'],
  ['accent', 'primary', 'core'],
  ['primary', 'secondary', 'core'],
];

interface CableLoop {
  s0: number;
  half: number;
  r: number;
  theta: number;
  dir: number;
}

interface Cable {
  xL: number;
  xR: number;
  y0: number;
  slope: number;
  wig: number;
  freq: number;
  phase: number;
  weight: number;
  loops: readonly CableLoop[];
}

/**
 * A hand reaches down from the top into a hanging tangle of loose cables, rummages back and forth,
 * shoves the strands aside around it, then withdraws while the bundle springs back and settles.
 * `calm` keeps a single slow push with fewer shakes and glints for reduced motion.
 */
function rummaging(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const strands = Math.max(4, Math.round(p.cables));
  const hS = p.handSize * k;

  // ---- Seeded cable geometry: each cable starts at a side edge and crosses the bundle with its own
  // wave and one or two loops, so no two plays tangle the same way.
  const list: Cable[] = [];
  for (let i = 0; i < strands; i += 1) {
    const lane = strands > 1 ? (i / (strands - 1)) * 2 - 1 : 0;
    const pad = fx.rand.range(-0.05, 0.05) * p.span;
    const loops: CableLoop[] = [];
    const nLoops = i % 3 === 2 ? 1 : 2;
    for (let j = 0; j < nLoops; j += 1) {
      loops.push({
        s0: j === 0 ? fx.rand.range(0.32, 0.68) : fx.rand.range(0.22, 0.78),
        half: fx.rand.range(0.085, 0.135),
        r: fx.rand.range(0.24, 0.36) * p.tangle * k,
        theta: fx.rand.range(0, TAU),
        dir: fx.rand.sign(),
      });
    }
    list.push({
      xL: -(p.span + pad) * k,
      xR: (p.span - pad) * k,
      y0: (lane * 0.52 * p.span + fx.rand.range(-0.07, 0.07) * p.span) * k,
      slope: fx.rand.range(-0.15, 0.15) * p.span * k,
      wig: fx.rand.range(0.30, 0.58) * p.tangle * k,
      freq: fx.rand.range(0.75, 1.65),
      phase: fx.rand.range(0, TAU),
      weight: fx.rand.range(0.86, 1.14),
      loops,
    });
  }

  const baseXY = (c: Cable, s: number): Vec2 => [
    lerp(c.xL, c.xR, s),
    c.y0 + c.slope * (s - 0.5) + c.wig * Math.sin(TAU * (c.freq * s + c.phase)),
  ];

  const shapeXY = (c: Cable, s: number): Vec2 => {
    let [x, y] = baseXY(c, s);
    for (const lp of c.loops) {
      const ds = (s - lp.s0) / lp.half;
      if (ds > -1 && ds < 1) {
        const [bx, by] = baseXY(c, lp.s0);
        const cx = bx + lp.r * Math.cos(lp.theta);
        const cy = by + lp.r * Math.sin(lp.theta);
        const th = lp.theta + Math.PI + lp.dir * Math.PI * (ds + 1);
        const lx = cx + lp.r * Math.cos(th);
        const ly = cy + lp.r * Math.sin(th);
        const win = 0.5 * (1 + Math.cos(Math.PI * ds));
        x = lerp(x, lx, win);
        y = lerp(y, ly, win);
      }
    }
    return [x, y];
  };

  // ---- Hand path: enters from the top, rummages left and right in the middle, withdraws upward.
  const baseX = fx.rand.range(-0.16, 0.16) * k;
  const tilt0 = fx.rand.range(-0.14, 0.14) - 0.08;
  const drift = fx.rand.range(-0.25, 0.25) * k;
  const enterY = 1.25 * k + 0.30 * hS;
  const restY = 0.84 * hS - 0.30 * k;
  const exitY = 1.18 * k + 0.46 * hS;
  const cycles = calm ? 0.5 : 0.80 + 0.70 * p.rummage;
  const sweepAmp = p.reach * k * (calm ? 0.20 : 0.58 + 0.18 * p.rummage);

  const handAt = (u: number): Vec2 => {
    const desc = ease.outCubic(clamp01((u - 0.01) / 0.30));
    const wd = ease.inOut(clamp01((u - 0.70) / 0.17));
    const w = clamp01((u - 0.30) / 0.40);
    const env = Math.sin(Math.PI * w);
    const sweep = env * Math.sin(TAU * cycles * w);
    const bob = (calm ? 0.04 : 0.07 + 0.09 * p.rummage) * k * env * Math.sin(TAU * (cycles + 0.35) * w + 0.9);
    const y = lerp(lerp(enterY, restY, desc) + bob * (1 - wd), exitY, wd);
    const x = baseX + sweepAmp * sweep + wd * drift;
    return [x, y];
  };

  const handRot = (u: number): number => {
    const w = clamp01((u - 0.30) / 0.40);
    const env = Math.sin(Math.PI * w);
    const sweep = env * Math.sin(TAU * cycles * w);
    return tilt0 - 0.20 * sweep + 0.05 * env * Math.sin(TAU * (cycles + 0.5) * w);
  };

  const spreadP = calm ? 0.34 : 0.34 + 0.26 * p.rummage;
  const handBend = (u: number): number => {
    const w = clamp01((u - 0.30) / 0.40);
    const env = Math.sin(Math.PI * w);
    return 0.16 + (calm ? 0.08 : (0.22 + 0.30 * p.rummage) * env * (0.5 + 0.5 * Math.sin(TAU * (cycles + 0.4) * w + 0.6)));
  };

  // ---- Push field: cables bow away from the hand and spring back when it leaves.
  const pushAmp = p.reach * k * 0.92;
  const pushR = 1.18 * hS * (0.85 + 0.30 * p.rummage);
  const pushEnv = (u: number): number => smooth((u - 0.20) / 0.11) * (1 - smooth((u - 0.72) / 0.13));
  const rippleEnv = (u: number): number => smooth((u - 0.22) / 0.12) * (1 - smooth((u - 0.76) / 0.16));

  const pushed = (c: Cable, s: number, u: number): Vec2 => {
    const [px0, py0] = shapeXY(c, s);
    const fl = pushEnv(u) * smooth(s / 0.16) * smooth((1 - s) / 0.16);
    const [hx, hy] = handAt(Math.max(0, u - 0.025));
    const dx = px0 - hx;
    const dy = py0 - hy;
    const dist = Math.hypot(dx, dy * 1.15);
    const q = dist / pushR;
    const fall = Math.exp(-q * q * q * q);
    const inv = 1 / Math.max(dist, 1e-4);
    const mag = pushAmp * fl * fall * (calm ? 0.85 : 1);
    const rip = Math.sin(TAU * (1.7 * s - 2.2 * u) + c.phase) * 0.085 * k * p.rummage * rippleEnv(u) * fl;
    return [px0 + dx * inv * mag * 1.12, py0 + dy * inv * mag * 0.40 + rip];
  };

  // ---- Appear and finish: everything grows from the origin fast and vanishes before the end.
  const appear = (u: number): number => ease.outCubic(clamp01(u / 0.055));
  const finish = (u: number): number => 1 - smooth((u - 0.80) / 0.18);
  const flatMul = flat ? 1.28 : 1;
  const bodyW = (c: Cable, u: number): number => p.thickness * k * c.weight * flatMul * appear(u) * finish(u);
  const ribbonAlpha = soft ? finish : 1;

  const drawCable = (c: Cable, idx: number): void => {
    const pal = PALETTES[idx % PALETTES.length]!;
    const path = (s: number, u: number): Vec2 => pushed(c, s, u);
    fx.ribbon({
      name: 'cables',
      segments: 28,
      path,
      width: (u) => bodyW(c, u),
      taper: (s) => 0.74 + 0.26 * Math.sin(Math.PI * s),
      color: pal,
      alpha: ribbonAlpha,
      glow: soft ? 0.34 : 0,
    });
  };

  // One cable crosses in front of the hand so the fingers sit among the strands.
  const frontIdx = Math.min(strands - 1, Math.floor(fx.rand.next() * strands));
  for (let i = 0; i < strands; i += 1) {
    const c = list[i];
    if (c !== undefined && i !== frontIdx) drawCable(c, i);
  }

  // ---- Hand layer.
  fx.shape(handReach, {
    name: 'hand',
    dur: DUR,
    pos: (u) => handAt(u),
    rot: handRot,
    size: (u) => hS * appear(u) * finish(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: soft ? finish : 1,
    glow: soft ? 0.12 : 0,
    p: { spread: spreadP, bend: handBend },
  });

  const frontCable = list[frontIdx];
  if (frontCable !== undefined) drawCable(frontCable, frontIdx);

  // ---- Glints where the fingers shove the cables aside.
  fx.sprites({
    name: 'glint',
    at: 0.34 * DUR,
    dur: 1.0,
    sprite: 'spark',
    count: Math.max(4, Math.round((14 + 6 * p.rummage) * fx.intensity)),
    emit: (calm ? 0.16 : 0.26) * DUR,
    life: [0.22, 0.42],
    from: { shape: 'box', w: 2 * sweepAmp + 0.5 * hS, h: 1.1 * hS, at: [baseX, restY] },
    dir: Math.PI / 2,
    spread: 2.8,
    speed: [1.5 * k, 3.4 * k],
    gravity: 2.6,
    drag: 3.0,
    size: [0.06 * k, 0.095 * k],
    aspect: [1.4, 2.2],
    rot: 'velocity',
    sizeOver: (u) => 1 - u * u,
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.3,
    alphaOver: soft ? (u) => 1 - u * u : 1,
  });

  // A quick starburst where the fingers first shove the cables apart.
  const contactT = calm ? 0.46 : 0.315;
  const [cx0, cy0] = handAt(contactT);
  fx.shape(burst, {
    name: 'glint',
    at: contactT * DUR,
    dur: 0.24,
    pos: [cx0, cy0 + 0.05 * hS],
    size: (u) => 0.60 * hS * (0.55 + 0.45 * ease.outCubic(u)),
    rot: 0.3,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: (u) => (1 - u) * (1 - u),
    glow: soft ? 0.85 : 0,
    p: { radius: 0.92, spikes: 8, sharp: 2.2, inner: 0.17, jitter: 0.3 },
  });

  // ---- Loose fuzz and dust shaken off the parted cables, falling under real gravity.
  if (p.scatter > 0) {
    const count = Math.round(p.scatter * fx.intensity);
    if (count > 0) {
      fx.sprites({
        name: 'dust',
        at: 0.26 * DUR,
        dur: 1.30,
        sprite: 'mote',
        count,
        emit: 0.36 * DUR,
        life: [0.38, 0.62],
        from: { shape: 'box', w: p.span * 1.7 * k, h: p.span * 1.05 * k, at: [0, 0.05 * k] },
        dir: Math.PI / 2,
        spread: 2.4,
        speed: [0.35 * k, 1.15 * k],
        gravity: 1.7,
        drag: 2.4,
        wobble: { amp: 0.07 * k, freq: 2.2 },
        size: [0.07 * k, 0.115 * k],
        sizeOver: (u) => 1 - u * u,
        color: ['primary', 'accent', 'core'],
        glow: soft ? 0.7 : 0.2,
        alphaOver: soft ? (u) => (1 - u) * (1 - u) : 1,
      });
    }
  }

  // ---- Sound and feel.
  fx.sound('whoosh', { at: 0.02 * DUR, volume: 0.34, pitch: 1.05 });
  fx.sound('sweep', { at: 0.36 * DUR, volume: 0.32, pitch: 1.25 });
  fx.sound('sparkle', { at: 0.52 * DUR, volume: 0.22, pitch: 1.35 });
  fx.sound('whoosh', { at: 0.74 * DUR, volume: 0.22, pitch: 0.82 });
  if (!calm) fx.feel({ zoom: 0.012 });
}

export default defineEffect<Param>({
  id: 'ambient.hand-rummaging-cables',
  title: 'Hand rummaging among tangled cables',
  category: 'ambient',
  use: 'Play over a drawer, basket or rack of loose cables when a hand reaches in, rummages and shoves the tangle aside.',
  find: {
    en: ['hand rummaging among tangled cables', 'hand pushing tangled cables aside', 'reaching into a cable tangle', 'sorting loose wires by hand', 'rummaging through cables'],
    zh: ['手在缠绕的电缆中翻找', '伸手拨开乱线', '翻找缠绕的线缆', '手拨开电缆团'],
  },
  events: ['ui.select', 'pickup.item'],
  timing: 'once',
  duration: DUR,
  extent: 1.95,
  extentMax: 2.5,
  center: [0, 0.3],
  kind: 'cord',
  objects: ['hand'],
  elemental: true,
  params: {
    cables: { default: 7, min: 4, max: 10, about: 'Number of cables twisted into the bundle.' },
    span: { default: 1.3, min: 0.95, max: 1.75, about: 'Half-width of the tangled bundle.' },
    tangle: { default: 0.6, min: 0.32, max: 0.92, about: 'How tightly each cable curls into loops.' },
    thickness: { default: 0.125, min: 0.08, max: 0.17, about: 'Thickness of every cable.' },
    reach: { default: 0.85, min: 0.5, max: 1.2, about: 'How far the hand sweeps and shoves the cables aside.' },
    handSize: { default: 0.72, min: 0.58, max: 0.88, about: 'Size of the rummaging hand.' },
    rummage: { default: 0.6, min: 0.25, max: 1, about: 'How much the hand wiggles and shakes the loose cables.' },
    scatter: { default: 18, min: 0, max: 36, about: 'Loose dust motes shaken off the cables; 0 for none.' },
  },
  variants: {
    copper: {
      about: 'Thick warm copper cables in a tight snarl, shoved aside by a broad steady sweep.',
      colors: ['#fa9147', '#bd4e36', '#ffd681', '#fff1c8'],
      params: { cables: 6, thickness: 0.15, tangle: 0.72, reach: 0.95, rummage: 0.5, scatter: 12 },
    },
    fibre: {
      about: 'Thin glowing fibre-optic strands spring apart with bright sparkles.',
      colors: ['#3cf0ff', '#2a4dff', '#ff5df0', '#ffffff'],
      glow: 1.4,
      speed: 1.08,
      params: { cables: 9, thickness: 0.085, tangle: 0.45, scatter: 22, rummage: 0.8 },
    },
    gentle: {
      about: 'A slow, careful push through loosely coiled pale cables with almost no dust.',
      colors: ['#c9e4de', '#5c8a8a', '#ffcf87', '#f6fff9'],
      speed: 0.76,
      params: { reach: 0.55, rummage: 0.3, scatter: 6, tangle: 0.4 },
    },
    heavy: {
      about: 'Few thick rubber power cables in a deep tangle, pushed aside by a large hand.',
      colors: ['#3b82c4', '#17365c', '#ffb347', '#eaf4ff'],
      speed: 0.92,
      params: { cables: 5, thickness: 0.17, tangle: 0.9, reach: 1.1, handSize: 0.84, scatter: 8 },
    },
    quiet: {
      about: 'A single calm push through thin cables with no dust and fewer glints.',
      colors: ['#e6d8ff', '#6b4fa8', '#ffd36b', '#fff6ff'],
      params: { scatter: 0, cables: 8, tangle: 0.5, reach: 0.7 },
      parts: { glint: { opacity: 0.5 } },
    },
  },
  build(fx) {
    rummaging(fx, false);
  },
  reduced(fx) {
    rummaging(fx, true);
  },
});
