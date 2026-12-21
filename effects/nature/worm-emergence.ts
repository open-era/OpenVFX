import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { wetSoil } from '../../shapes/wet-grass-worms.ts';

type Param = 'worms' | 'wormLength' | 'girth' | 'wriggle' | 'waveRate' | 'grass' | 'grassHeight' | 'span' | 'dew' | 'clods' | 'mist';

interface Worm {
  wx: number;
  wy: number;
  start: number;
  emerge: number;
  hold: number;
  retract: number;
  life: number;
  len: number;
  width: number;
  lean: number;
  curl: number;
  amp: number;
  waves: number;
  omega: number;
  phase: number;
}

interface Blade {
  bx: number;
  by: number;
  width: number;
  phase: number;
  palette: readonly Role[];
  point: (t: number, s: number) => Vec2;
}

interface Bead {
  blade: Blade;
  r: number;
  hot: boolean;
}

const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
const smooth = (x: number): number => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

/** Walks a curved spine from (rx, ry): theta(q) is the tangent's angle from straight up, positive leaning right. */
function spine(rx: number, ry: number, len: number, s: number, theta: (q: number) => number): Vec2 {
  const steps = 5;
  const h = s / steps;
  let x = rx;
  let y = ry;
  for (let i = 0; i < steps; i++) {
    const a = theta((i + 0.5) * h);
    x += len * Math.sin(a) * h;
    y += len * Math.cos(a) * h;
  }
  return [x, y];
}

/** How far the worm has slid out of the soil, 0 at start and end of its life, 1 while it is up. */
function headOpen(w: Worm, tau: number): number {
  const up = ease.outCubic(clamp01(tau / w.emerge));
  const down = ease.inCubic(clamp01((tau - w.emerge - w.hold) / w.retract));
  return up * (1 - down);
}

function wormAngle(w: Worm, tau: number, q: number): number {
  return w.lean + w.curl * q ** 1.4
    + w.amp * q ** 1.25 * Math.sin(TAU * w.waves * q - w.omega * tau + w.phase)
    + 0.08 * q * Math.sin(w.omega * 0.34 * tau + w.phase);
}

function wormPoint(w: Worm, tau: number, s: number): Vec2 {
  return spine(w.wx, w.wy, w.len, s, (q) => wormAngle(w, tau, q));
}

const wormTaper = (s: number): number => {
  const tail = 0.45 + 0.55 * smooth(clamp01(s / 0.16));
  const bulge = 1 + 0.2 * smooth(clamp01((s - 0.84) / 0.09)) * (1 - smooth(clamp01((s - 0.955) / 0.04)));
  const tip = 1 - 0.16 * smooth(clamp01((s - 0.93) / 0.07));
  return tail * bulge * tip;
};

const bladeTaper = (s: number): number => (0.65 + 0.5 * smooth(clamp01(s / 0.7))) * (1 - s) ** 0.45;

function scene(fx: Fx<Param>, calm: boolean) {
  const { worms, wormLength, girth, wriggle, waveRate, grass, grassHeight, span, dew, clods, mist } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const halfSpan = span * k;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.4 : 1;

  const closeFrom = D - 0.88;
  const closeSpan = 0.62;
  const grassEnv = (t: number): number => ease.out(clamp01(t / 0.26)) * (1 - ease.smooth(clamp01((t - closeFrom) / closeSpan)));

  // ---- Worms: each rooted at its own spot, staggered from left to right.
  const nWorms = Math.max(1, Math.round(worms * k));
  const wormList: Worm[] = [];
  for (let j = 0; j < nWorms; j++) {
    const lane = nWorms > 1 ? (j / (nWorms - 1)) * 2 - 1 : 0;
    const wx = clamp((lane * 0.62 + fx.rand.range(-0.22, 0.22)) * halfSpan, -halfSpan * 0.85, halfSpan * 0.85);
    const wy = fx.rand.range(-0.07, 0.08) * k;
    const start = 0.1 + (nWorms > 1 ? j / (nWorms - 1) : 0.5) * 0.62 + fx.rand.range(-0.04, 0.04);
    const emerge = 0.46;
    const retract = 0.62;
    const hold = fx.rand.range(0.5, 0.86) * (calm ? 1.05 : 1);
    wormList.push({
      wx, wy, start, emerge, hold, retract, life: emerge + hold + retract,
      len: wormLength * k * fx.rand.range(0.66, 1.08),
      width: girth * k * fx.rand.range(0.86, 1.12),
      lean: fx.rand.range(-0.3, 0.3) + lane * fx.rand.range(0.1, 0.35),
      curl: fx.rand.range(-0.7, 0.7),
      amp: wriggle * fx.rand.range(0.85, 1.15) * motion,
      waves: fx.rand.range(1.0, 1.5),
      omega: TAU * waveRate * fx.rand.range(0.85, 1.15) * (calm ? 0.55 : 1),
      phase: fx.rand.angle(),
    });
  }

  // ---- Grass: a rear rank of tall blades and a shorter front rank in front of the worms.
  const nGrass = Math.max(8, Math.round(grass * k));
  const nFront = Math.max(2, Math.round(nGrass * 0.4));
  const nRear = nGrass - nFront;
  const rearPalettes: readonly (readonly Role[])[] = [
    ['secondary', 'primary', 'primary'],
    ['secondary', 'primary', 'secondary'],
    ['primary', 'secondary', 'primary'],
    ['secondary', 'secondary', 'primary', 'accent'],
  ];
  const frontPalettes: readonly (readonly Role[])[] = [
    ['primary', 'primary', 'secondary'],
    ['primary', 'secondary', 'primary'],
    ['secondary', 'primary', 'primary'],
    ['primary', 'primary', 'accent'],
  ];
  const rearBlades: Blade[] = [];
  const frontBlades: Blade[] = [];
  const plant = (rear: boolean, idx: number, rankCount: number): Blade => {
    const f = ((idx + 0.15 + 0.7 * fx.rand.next()) / rankCount) * 2 - 1;
    const bx = f * halfSpan * (rear ? 0.97 : 0.92);
    const by = (rear ? fx.rand.range(0.02, 0.13) : fx.rand.range(-0.145, -0.035)) * k;
    const len = grassHeight * k * (rear ? fx.rand.range(0.78, 1.15) : fx.rand.range(0.46, 0.82));
    const width = fx.rand.range(0.17, 0.26) * k;
    const lean = fx.rand.range(-0.42, 0.42) + f * fx.rand.range(0.04, 0.18);
    const curve = fx.rand.range(-0.38, 0.38) + f * fx.rand.range(0.04, 0.2);
    const swayAmp = fx.rand.range(0.035, 0.07) * (calm ? 0.55 : 1);
    const swayFreq = fx.rand.range(0.45, 0.78);
    const phase = fx.rand.angle();
    let nearWorm: Worm | null = null;
    let best = Infinity;
    for (const w of wormList) {
      const dist = Math.abs(bx - w.wx);
      if (dist < best) {
        best = dist;
        nearWorm = w;
      }
    }
    let pushScale = 0;
    let pushSide = 1;
    if (nearWorm) {
      const reach = (0.6 + 1.05 * girth) * k;
      if (best < reach) {
        pushScale = smooth(1 - best / reach) * fx.rand.range(0.72, 1.25) * motion;
        pushSide = bx >= nearWorm.wx ? 1 : -1;
      } else {
        nearWorm = null;
      }
    }
    let pushT = NaN;
    let pushV = 0;
    const pushAt = (t: number): number => {
      if (t === pushT) return pushV;
      let v = 0;
      const w = nearWorm;
      if (w) {
        const dt = t - (w.start + 0.15);
        if (dt >= -0.26) {
          const amount = dt < 0 ? smooth(1 + dt / 0.26)
            : 0.58 * Math.exp(-dt * 2.6) + 0.42 * Math.exp(-dt * 5.4) * Math.cos(TAU * 2.05 * dt);
          v = pushSide * pushScale * amount;
        }
      }
      pushT = t;
      pushV = v;
      return v;
    };
    const point = (t: number, s: number): Vec2 => {
      const env = grassEnv(t);
      const sway = swayAmp * Math.sin(TAU * swayFreq * t + phase + bx * 0.85);
      const push = pushAt(t);
      return spine(bx, by, len * env, s, (q) => lean + sway + curve * q + push * (0.25 + 0.75 * q));
    };
    const palette = (rear ? rearPalettes[idx % rearPalettes.length] : frontPalettes[idx % frontPalettes.length]) ?? ['primary', 'accent', 'primary'];
    return { bx, by, width, phase, palette, point };
  };
  for (let i = 0; i < nRear; i++) rearBlades.push(plant(true, i, nRear));
  for (let i = 0; i < nFront; i++) frontBlades.push(plant(false, i, nFront));
  const allBlades = [...rearBlades, ...frontBlades];

  // ---- 1. Wet soil: the damp patch under the patch and its expanding wet ripple.
  const patchR = halfSpan * 0.82;
  const soilEnv = (t: number): number => ease.out(clamp01(t / 0.34)) * (1 - ease.smooth(clamp01((t - (D - 0.98)) / 0.7)));
  const soilSeed = fx.rand.range(0, 7);
  fx.shape(wetSoil, {
    name: 'soil', space: 'ground', dur: D,
    size: [(u) => patchR * soilEnv(u * D), (u) => patchR * 0.2 * soilEnv(u * D)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { gloss: 0.85, seed: soilSeed },
  });
  fx.shape(ring, {
    name: 'soil', space: 'ground', at: 0.1, dur: D - 0.66,
    size: [patchR * 1.3, patchR * 0.32],
    color: 'accent', color2: 'core', glow: 0.28,
    p: {
      radius: ramp(0.12, 0.84, ease.outCubic),
      width: keys([0, 0], [0.14, 0.11], [0.55, 0.065], [0.85, 0.024], [1, 0]),
    },
    alpha: keys([0, 0], [0.12, 1], [0.7, 0.8], [1, 0]),
  });

  // ---- 2. Damp mist lifting off the disturbed soil as slow three-dimensional puffs.
  const puffSize = (0.7 + 0.5 * mist) * k;
  fx.field({
    name: 'mist', sprite: 'puff', at: 0.12, emit: 1.7,
    count: Math.max(2, Math.round(14 * mist * fx.intensity)),
    from3d: { shape: 'box', at: [0, 0.14 * k, 0.03 * k], w: halfSpan * 1.5, h: 0.12 * k, d: 0.5 * k },
    dir: Math.PI / 2, spread: 1.2, tilt: 0.26,
    life: [0.85, 1.45], speed: [0.16 * k, 0.46 * k], gravity: -0.32, gravityZ: 0.12, drag: 0.9,
    size: [0.13 * puffSize, 0.24 * puffSize],
    sizeOver: keys([0, 0.4], [0.25, 0.9], [0.72, 1], [1, 0.5]),
    alphaOver: keys([0, 0], [0.18, 0.8], [0.62, 0.62], [1, 0]),
    color: ['primary', 'accent', 'core'], glow: soft ? 0.3 : 0.12,
  });

  // ---- 3. Upright blades: rear rank behind the worms, front rank in front, all one ribbon batch.
  for (const b of rearBlades) {
    fx.ribbon({
      name: 'grass', dur: D, segments: 6, color: b.palette, glow: 0.06,
      width: (u) => b.width * grassEnv(u * D), taper: bladeTaper,
      alpha: (u) => smooth(clamp01(grassEnv(u * D) * 6)), path: (s, u) => b.point(u * D, s),
    });
  }
  for (const w of wormList) {
    fx.ribbon({
      name: 'worms', dur: D, segments: 10, color: ['secondary', 'accent', 'accent'], glow: 0.18,
      width: w.width, taper: wormTaper,
      head: (u) => headOpen(w, u * D - w.start),
      path: (s, u) => wormPoint(w, u * D - w.start, s),
    });
  }
  for (const b of frontBlades) {
    fx.ribbon({
      name: 'grass', dur: D, segments: 6, color: b.palette, glow: 0.06,
      width: (u) => b.width * grassEnv(u * D), taper: bladeTaper,
      alpha: (u) => smooth(clamp01(grassEnv(u * D) * 6)), path: (s, u) => b.point(u * D, s),
    });
  }

  // ---- 4. Dew beads clinging to blade tips, drawn as marks so every tip is one batched draw.
  const nBeads = Math.min(allBlades.length, Math.max(2, Math.round(dew * 0.32 * k)));
  const beads: Bead[] = [];
  for (let i = 0; i < nBeads; i++) {
    const idx = Math.min(allBlades.length - 1, Math.floor(((i + 0.5) * allBlades.length) / nBeads));
    const blade = allBlades[idx];
    if (blade) beads.push({ blade, r: 0.048 * k * fx.rand.range(0.8, 1.15), hot: i % 3 !== 1 });
  }
  fx.sim<number>({
    name: 'grass',
    init: () => 0,
    step: () => {},
    draw: (_s, pen, t) => {
      const env = grassEnv(t);
      const grown = smooth(clamp01((env - 0.45) / 0.42));
      if (grown <= 0.02) return;
      for (const bead of beads) {
        const p = bead.blade.point(t, 1);
        const flick = 0.84 + 0.16 * Math.sin(TAU * 0.85 * t + bead.blade.phase * 2.3);
        const size = bead.r * grown * flick;
        if (size > 0.006) {
          pen.mark({ x: p[0], y: p[1], size, sprite: 'mote', color: bead.hot ? 'core' : 'accent', glow: 0.7 });
        }
      }
    },
  });

  // ---- 5. Rounded worm heads with a wet glint, riding the tip of each worm's moving spine.
  fx.sim<number>({
    name: 'worms',
    init: () => 0,
    step: () => {},
    draw: (_s, pen, t) => {
      for (const w of wormList) {
        const tau = t - w.start;
        if (tau > 0 && tau < w.life) {
          const h = headOpen(w, tau);
          const vis = smooth(clamp01(h / 0.12));
          if (vis > 0.02) {
            const tip = wormPoint(w, tau, h);
            const hr = w.width * 0.5 * vis;
            pen.mark({ x: tip[0], y: tip[1], size: hr, sprite: 'disc', color: 'accent', glow: 0.35 });
            pen.mark({ x: tip[0] - hr * 0.22, y: tip[1] + hr * 0.26, size: hr * 0.34, sprite: 'glow', color: 'core', glow: 0.65 });
          }
        }
      }
    },
  });

  // ---- 6. Dew droplets flicked off the blades in three dimensions.
  fx.field({
    name: 'dew', sprite: 'mote', at: 0.16, emit: 1.45,
    count: Math.max(4, Math.round(dew * 2.2 * fx.intensity)),
    from3d: { shape: 'box', at: [0, 0.42 * k, 0.04 * k], w: halfSpan * 1.72, h: 0.62 * k, d: 0.44 * k },
    dir: Math.PI / 2, spread: 1.7, tilt: 0.22,
    life: [0.4, 0.78], speed: [1.0 * k, 2.5 * k], gravity: 6.6, gravityZ: -0.5, drag: 0.7, dragZ: 0.9,
    size: [0.04 * k, 0.075 * k],
    sizeOver: keys([0, 0.55], [0.15, 1], [0.66, 0.84], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.58,
  });

  // ---- 7. Wet soil clods kicked up across the patch.
  fx.mesh({
    name: 'clods', geometry: 'chunks', at: 0.22, dur: 1.25,
    count: Math.max(1, Math.round(clods * fx.intensity)),
    size: (u) => 0.095 * k * keys([0, 0], [0.06, 1], [0.5, 0.85], [0.74, 0], [1, 0])(u),
    radius: halfSpan * 0.72, pos: [0, 0, 0.03 * k],
    variation: 0.5, speed: 1.0 * k, lift: 3.0 * k, gravity: 6.2, drag: 0.35, spin: 4.6, tilt: 0.34,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.08,
    fallback: 'none',
  });

  // ---- sounds
  fx.sound('wind', { at: 0.06, pitch: 1.22, volume: 0.3 });
  fx.sound('whoosh', { at: 0.34, pitch: 0.88, volume: 0.26 });
  fx.sound('splash', { at: 0.58, pitch: 1.28, volume: 0.22 });
  fx.sound('sparkle', { at: 0.86, pitch: 1.55, volume: 0.16 });
}

export default defineEffect({
  id: 'nature.worm-emergence',
  title: 'Worms emerging through wet grass',
  category: 'nature',
  use: 'Place on a patch of wet grass when earthworms should push up through the blades, parting the grass and flicking dew and mud.',
  find: {
    en: ['worms emerging through wet grass', 'earthworms pushing up through grass', 'wet meadow worms surfacing', 'rain-soaked lawn earthworms', 'soil worms rising among blades'],
    zh: ['蚯蚓钻出湿草地', '湿草中钻出虫子', '雨后草地蚯蚓', '草下虫子钻出', '湿草虫群钻出'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.2,
  extent: 2.45, extentMax: 3.5, center: [0, 0.68],
  kind: 'growth', objects: ['grass'],
  params: {
    worms: { default: 6, min: 3, max: 9, about: 'Number of earthworms pushing up through the patch; rounded to a whole number.' },
    wormLength: { default: 1.42, min: 0.95, max: 1.8, about: 'Length of the longest worm in units.' },
    girth: { default: 0.24, min: 0.16, max: 0.34, about: 'Width of a worm body in units.' },
    wriggle: { default: 0.68, min: 0.22, max: 0.98, about: 'How strongly a worm bends side to side, in radians at its head.' },
    waveRate: { default: 2.3, min: 1.2, max: 3.8, about: 'Wriggles per second running along each worm.' },
    grass: { default: 42, min: 20, max: 56, about: 'Number of grass blades across the patch; rounded to a whole number.' },
    grassHeight: { default: 1.32, min: 0.86, max: 1.72, about: 'Height of the tallest grass blades in units.' },
    span: { default: 1.32, min: 0.94, max: 1.72, about: 'Half-width of the grassy patch in units.' },
    dew: { default: 26, min: 6, max: 48, about: 'Dew beads on the grass tips and droplets flicked into the air.' },
    clods: { default: 8, min: 3, max: 14, about: 'Wet soil clods kicked up across the patch.' },
    mist: { default: 0.65, min: 0.15, max: 1.15, about: 'Density of the damp mist lifting off the soil.' },
  },
  variants: {
    lushMeadow: {
      about: 'A lush green meadow of tall dense blades heavy with dew and only a few small clods.',
      colors: ['#63c343', '#196a4c', '#d6f27a', '#fff8e8'],
      params: { grass: 54, grassHeight: 1.66, dew: 44, mist: 0.85, clods: 6 },
    },
    rainNight: {
      about: 'A cool blue rain-soaked lawn where fewer worms wriggle slowly through pale mist and heavy droplets.',
      colors: ['#4f8fe0', '#16265e', '#a8ecff', '#f4fdff'],
      params: { worms: 4, grass: 44, grassHeight: 1.54, dew: 46, mist: 1.1, wriggle: 0.46, waveRate: 1.6 },
      speed: 0.86,
    },
    mudRush: {
      about: 'A short dry ochre patch of many thick worms bursting fast and throwing heavy dark clods.',
      colors: ['#d0954a', '#5c3218', '#ffe0a0', '#fff6e4'],
      params: { worms: 8, wormLength: 1.76, girth: 0.31, wriggle: 0.9, waveRate: 3.5, clods: 13, grass: 24, grassHeight: 0.96, span: 1.6, dew: 20, mist: 0.4 },
      speed: 1.16,
    },
    giantWorms: {
      about: 'A few huge pink worms rear up slowly over short grass with sparse dew.',
      colors: ['#f0a8d0', '#6a2460', '#ff9ad5', '#fff0fa'],
      params: { worms: 3, wormLength: 1.78, girth: 0.33, wriggle: 0.74, waveRate: 1.8, grass: 28, grassHeight: 1.18, clods: 5, dew: 14, mist: 0.35 },
      speed: 0.92,
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
