import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { reedFan } from '../../shapes/reed-fan-rebound.ts';

type P = 'reeds' | 'height' | 'spread' | 'fan' | 'spring' | 'width' | 'plume' | 'fluff' | 'ring';

interface Blade {
  s: number;
  side: number;
  lenK: number;
  bendK: number;
  widthK: number;
  phase: number;
}

interface Reed {
  root: Vec2;
  len: number;
  base: number;
  side: number;
  out: number;
  row: number;
  delay: number;
  phase: number;
  widthK: number;
  blades: Blade[];
}

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** A point on a stalk of constant length `len` from `root`: tangent angle base + bend * q^1.35 from vertical. */
function stemPoint(root: Vec2, len: number, base: number, bend: number, s: number): Vec2 {
  if (s <= 0) return [root[0], root[1]];
  const n = 8;
  const h = s / n;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i <= n; i++) {
    const a = base + bend * Math.pow(i * h, 1.35);
    const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
    sx += w * Math.sin(a);
    sy += w * Math.cos(a);
  }
  const f = (len * h) / 3;
  return [root[0] + f * sx, root[1] + f * sy];
}

function compose(fx: Fx<P>, calm: boolean): void {
  const { reeds, height, spread, fan, spring, width, plume, fluff, ring } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const tFan = 0.44;
  const motion = calm ? 0.4 : 1;

  // Out to the fan in tFan, then a damped spring that swings back past rest and rings down. Calm settles home smoothly.
  const fanOut = (t: number): number => {
    if (t <= 0) return 0;
    if (t < tFan) return ease.outCubic(t / tFan);
    const tau = (t - tFan) / spring;
    if (calm) return 1 - smooth(tau / 2.2);
    return Math.cos(Math.PI * tau) * Math.exp(-0.78 * tau) * (1 - smooth((tau - 2.9) / 1.1));
  };
  const env = (t: number): number => ease.outCubic(clamp01(t / 0.075)) * ease.inOut(clamp01((D * 0.95 - t) / (D * 0.12)));

  // ---- Ground fan: a radial dust fan on the floor that spreads with the stalks and pulls back as they spring home.
  const phase0 = fx.rand.next();
  const quadW = ring * k * 1.3;
  const quadH = ring * k * 0.66;
  const groundSize = (u: number): number =>
    (0.9 + 0.1 * ease.outCubic(clamp01((u * D) / 0.1))) * ease.inOut(clamp01((0.95 - u) / 0.13));
  fx.shape(reedFan, {
    name: 'fan', space: 'ground', dur: D,
    size: [(u) => quadW * groundSize(u), (u) => quadH * groundSize(u)],
    alpha: soft ? keys([0, 0.4], [0.06, 1], [0.86, 1], [0.95, 0], [1, 0]) : 1,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.65 : 0.16,
    p: { open: (u) => 0.34 + 0.66 * fanOut(u * D - 0.02), spokes: 13, twist: 0.5, phase: phase0, glow: 1 },
  });

  // ---- The clump: every stalk rooted on the ground line, planted in three depth rows.
  const n = Math.min(40, Math.max(3, Math.round(reeds * fx.intensity)));
  const clump: Reed[] = [];
  for (let i = 0; i < n; i++) {
    const f = clamp01((n > 1 ? i / (n - 1) : 0.5)) * 2 - 1 + fx.rand.range(-0.05, 0.05);
    const af = Math.min(1, Math.abs(f));
    const side = af < 0.06 ? fx.rand.sign() : f >= 0 ? 1 : -1;
    const row = (i + (n % 3)) % 3;
    const depthLen = row === 0 ? 0.84 : row === 1 ? 0.95 : 1.06;
    const len = height * depthLen * (1 - 0.2 * Math.pow(af, 1.3) + 0.05 * (fx.rand.next() - 0.5));
    const blades: Blade[] = [0, 1].map((j) => {
      return {
        s: 0.16 + 0.18 * fx.rand.next() + 0.24 * j,
        side,
        lenK: (j === 0 ? 0.36 : 0.26) + 0.09 * fx.rand.next(),
        bendK: 0.55 + 0.35 * fx.rand.next(),
        widthK: 0.9 + 0.25 * fx.rand.next(),
        phase: fx.rand.next(),
      };
    });
    clump.push({
      root: [f * spread * fx.rand.range(0.82, 1.0), 0],
      len,
      base: side * (0.03 + 0.14 * af) + fx.rand.range(-0.03, 0.03),
      side,
      out: 0.32 + 0.68 * Math.pow(af, 0.85),
      row,
      delay: fx.rand.range(0, 0.05) + 0.035 * af,
      phase: fx.rand.next(),
      widthK: row === 0 ? 0.8 : row === 1 ? 0.94 : 1.1,
      blades,
    });
  }
  clump.sort((a, b) => a.row - b.row);

  const baseAt = (r: Reed, t: number): number =>
    r.base + motion * (0.028 + 0.024 * Math.abs(r.root[0] / Math.max(spread, 0.01))) * Math.sin(TAU * (0.3 * t / D + r.phase));
  const bendAt = (r: Reed, t: number): number => r.side * fan * r.out * fanOut(t - r.delay);
  const active = (t: number): number => env(t);

  for (const r of clump) {
    const tint: readonly Role[] = r.row === 0
      ? ['secondary', 'secondary', 'primary']
      : r.row === 1 ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'];
    const path = (s: number, u: number): Vec2 => stemPoint(r.root, r.len, baseAt(r, u * D), bendAt(r, u * D), s);
    fx.ribbon({
      name: 'reeds', dur: D, segments: 12, path,
      width: (u) => 2 * width * k * r.widthK * active(u * D),
      alpha: (u) => active(u * D),
      taper: (s) => 1.06 - 0.58 * s,
      color: tint, glow: r.row === 2 ? 0.12 : 0.05,
    });

    // Seed head: an oval that runs up the top of the stalk and a little past the tip along its tangent.
    const headLen = 3.3 * plume;
    const tailLen = Math.min(headLen * 0.78, r.len * 0.36);
    const beyond = headLen - tailLen;
    const s0 = 1 - tailLen / r.len;
    const plumePath = (q: number, u: number): Vec2 => {
      const t = u * D;
      const base = baseAt(r, t);
      const bend = bendAt(r, t);
      if (q <= 0.78) return stemPoint(r.root, r.len, base, bend, s0 + (1 - s0) * (q / 0.78));
      const tip = stemPoint(r.root, r.len, base, bend, 1);
      const ang = base + bend;
      const e = ((q - 0.78) / 0.22) * beyond;
      return [tip[0] + Math.sin(ang) * e, tip[1] + Math.cos(ang) * e];
    };
    fx.ribbon({
      name: 'plumes', dur: D, segments: 10, path: plumePath,
      width: (u) => plume * k * active(u * D),
      alpha: (u) => active(u * D),
      taper: (q) => Math.pow(Math.sin(Math.PI * q), 0.42) * (0.86 + 0.14 * q),
      color: ['accent', 'core', 'accent'], glow: soft ? 0.42 : 0.16,
    });

    // Two arching blades sweeping outward from each stalk, swinging with the fan and the spring.
    for (const b of r.blades) {
      const bladePath = (s: number, u: number): Vec2 => {
        const t = u * D;
        const base = baseAt(r, t);
        const bend = bendAt(r, t);
        const joint = stemPoint(r.root, r.len, base, bend, b.s);
        const start = r.side * (0.5 + 0.5 * b.phase) + r.side * 0.16 * r.out;
        const flutter = 0.05 * motion * Math.sin(TAU * (0.55 * t / D + b.phase));
        const turn = start + flutter + r.side * fan * b.bendK * r.out * 0.85 * fanOut(t - r.delay - 0.02);
        return stemPoint(joint, r.len * b.lenK, start, turn - start, s);
      };
      fx.ribbon({
        name: 'reeds', dur: D, segments: 7, path: bladePath,
        width: (u) => width * 1.7 * k * b.widthK * r.widthK * active(u * D),
        alpha: (u) => active(u * D),
        taper: (s) => (1 - s) * (0.45 + 2.4 * s),
        color: r.row === 2 ? ['secondary', 'primary', 'accent'] : ['secondary', 'primary', 'primary'],
        glow: 0.05,
      });
    }
  }

  // ---- Fluff shaken off the seed heads as the stalks snap back, born in a volume around the crowns.
  const crownY = height * 0.72;
  fx.field({
    name: 'pollen', sprite: 'mote', at: tFan * 0.8, emit: 0.12,
    count: Math.max(1, Math.round(fluff * fx.intensity)), life: [0.65, 1.25],
    from3d: { shape: 'sphere', at: [0, crownY, 0], r: 0.25 + 0.2 * height },
    speed: [0.6 * k, 1.9 * k], drag: 1.7, gravity: 0.55,
    size: [0.045, 0.095],
    sizeOver: keys([0, 0], [0.12, 1], [0.78, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.85 : 0.25,
    flow: { strength: 0.14, scale: 0.7, scroll: 0.8, z: 0.1 },
  });

  fx.sound('whoosh', { at: 0.04, pitch: 1.22, volume: 0.3 });
  fx.sound('sweep', { at: tFan, pitch: 1.34, volume: 0.24 });
}

export default defineEffect({
  id: 'nature.reed-fan-rebound',
  title: 'Reeds fan outward then rebound',
  category: 'nature',
  use: 'Place at the base of a reed clump when a gust or shock hits it: the stalks splay outward in a fan, then spring back past upright before settling.',
  find: {
    en: ['reeds fan outward then rebound', 'reed clump springs back', 'cattails splay and bounce back', 'reeds fan out and ring down', 'marsh reeds fan apart rebound'],
    zh: ['芦苇向外散开然后回弹', '芦苇丛向外张开弹回', '香蒲扇形展开并弹回', '芦苇弹起摇摆'],
  },
  events: ['spell.cast', 'footstep'],
  timing: 'once',
  duration: 2.4,
  extent: 2.1,
  extentMax: 2.55,
  center: [0, 1.2],
  kind: 'strips',
  objects: [],
  params: {
    reeds: { default: 9, min: 5, max: 13, about: 'Number of stalks in the clump.' },
    height: { default: 2.25, min: 1.65, max: 2.85, about: 'Length of the tallest stalk before it fans.' },
    spread: { default: 0.66, min: 0.38, max: 0.92, about: 'Half-width of the clump at the roots.' },
    fan: { default: 0.72, min: 0.34, max: 1.02, about: 'How far the stalks bow outward at the peak of the fan, in radians.' },
    spring: { default: 0.42, min: 0.28, max: 0.58, about: 'Seconds from the full fan to the far side of the first rebound.' },
    width: { default: 0.085, min: 0.055, max: 0.115, about: 'Half-width of a stalk at its root.' },
    plume: { default: 0.19, min: 0.12, max: 0.27, about: 'Width of each seed head at the tip of a stalk.' },
    fluff: { default: 34, min: 10, max: 56, about: 'Pale fluff grains shaken loose at the peak of the fan.' },
    ring: { default: 1.25, min: 0.7, max: 1.55, about: 'Reach of the dust fan on the ground under the clump.' },
  },
  variants: {
    gale: {
      about: 'A hard gust whips a dense stand into a wide fan that snaps back with a sharp bounce.',
      colors: ['#9ed857', '#2c6a3f', '#e9c15a', '#fff7c9'],
      params: { reeds: 13, height: 2.5, spread: 0.88, fan: 1, spring: 0.33, width: 0.1, plume: 0.16, fluff: 44, ring: 1.5 },
    },
    cattail: {
      about: 'Five tall brown-headed cattails with heavy plumes swing out slowly and settle with a lazy rebound.',
      colors: ['#8fb14a', '#3a5a2c', '#c98a3c', '#fff1bd'],
      speed: 0.82,
      params: { reeds: 5, height: 2.85, spread: 0.66, fan: 0.55, spring: 0.57, width: 0.11, plume: 0.27, fluff: 12, ring: 0.9 },
    },
    marsh: {
      about: 'A low, thick patch of bright green reeds flutters out and springs back briskly.',
      colors: ['#a8e252', '#1f7a4d', '#f2ff8f', '#fffde8'],
      speed: 1.12,
      params: { reeds: 11, height: 1.68, spread: 0.9, fan: 0.96, spring: 0.3, width: 0.062, plume: 0.13, fluff: 34, ring: 1.45 },
    },
    silver: {
      about: 'Dry silvery reeds shed a wide cloud of white fluff as they fan and spring back.',
      colors: ['#e2ecef', '#63758f', '#ffffff', '#fff8e2'],
      speed: 0.94,
      params: { reeds: 8, height: 2.4, spread: 0.76, fan: 0.82, spring: 0.46, width: 0.08, plume: 0.23, fluff: 52, ring: 1.32 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
