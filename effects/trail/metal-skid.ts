import { clamp01, defineEffect, ease, TAU, type Fx, type MeshSpec, type Vec3 } from '../../core/index.ts';
import { skidMetal, skidMetalPair } from '../../shapes/metal-skid.ts';

type Param = 'count' | 'radius' | 'reach' | 'length' | 'width' | 'spread' | 'rim' | 'pace';

// 3D-first: the milled counter is a thick beveled metal coin standing upright on the floor on its rim, sliding
// along +x. Its drawn face rides upright just off the solid's front face, so the 2D view keeps the exact
// drawing while the coin turns and shows its thickness at 45 degrees. The shavings slip off the rim on upright
// planes at their own depths. The whole play sits LIFT above the floor so the coin's rim meets the floor, and
// the declared centre moves with it so flat hosts project the picture exactly where it was.
const LIFT = 0.626;
const COIN_RADIUS = 0.55;
const COIN_DEPTH = 0.6;
const COIN_BEVEL = 0.09;
// Local peak size of the drawn coin at default parameters: its lower rim sits at the floor when the play is lifted.
const COIN_PEAK = 1.15 * 0.76;
// Height of the solid's centre so its rim rests on the floor, and flat-host away offset that lands its flat cutout
// centred on the drawn face (flat hosts foreshorten height by cos 30 = 0.866 and depth by 0.5: 0.5 * away + 0.866 * height = LIFT).
const COIN_HEIGHT = COIN_RADIUS * COIN_PEAK;
const BACK = 2 * (LIFT - Math.sqrt(0.75) * COIN_HEIGHT);
const FACING: Vec3 = [0, 0, 1];
/** From this many shavings on, two same-part shavings share one paired quad to stay inside the 16-item budget. */
const PAIR_FROM = 15;

function coinOutline(radius: number, n: number): readonly (readonly [number, number])[] {
  const points: (readonly [number, number])[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    points.push([Number((radius * Math.cos(a)).toFixed(5)), Number((radius * Math.sin(a)).toFixed(5))]);
  }
  return points;
}
const COIN: MeshSpec['geometry'] = {
  kind: 'extrude', outline: coinOutline(COIN_RADIUS, 28), depth: COIN_DEPTH, bevel: COIN_BEVEL,
};

interface Shaving {
  name: string;
  color: 'primary' | 'accent';
  y: number;
  z: number;
  thick: number;
  life: (u: number) => number;
  size: (u: number) => number;
  tip: (u: number) => number;
  half: (u: number) => number;
}

function skid(fx: Fx<Param>, calm: boolean) {
  const { count, radius, reach, length, width, spread, rim, pace } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const run = reach * k * (calm ? 0.24 : 1);
  const x = (u: number) => run * (2 * ease.out(clamp01((u - 0.04) / pace)) - 1);
  const envelope = (u: number) => ease.out(clamp01(u / 0.14)) * ease.inOut(clamp01((0.9 - u) / 0.22));
  const n = Math.max(3, Math.round(count * k));
  const coinSize = (u: number) => 1.15 * radius * k * envelope(u);
  // The solid stays inside the opaque heart of the drawn coin as it fades; a small drawn coin is all feathered rim.
  const fit = (u: number) => clamp01((envelope(u) - 0.16) / 0.56);
  const shavings: Shaving[] = [];
  for (let i = 0; i < n; i++) {
    const name = i % 3 === 1 ? 'filaments' : 'streaks';
    const lane = 2 * (i + 0.5) / n - 1;
    const y = lane * spread * k;
    const delay = fx.rand.range(0.01, 0.2);
    const span = length * k * fx.rand.range(0.54, 1) * (calm ? 0.55 : 1);
    const thick = width * k * fx.rand.range(0.68, 1.12) * (name === 'filaments' ? 0.48 : 1);
    const drift = fx.rand.range(0.52, 1.15) * (calm ? 0.28 : 1);
    const life = (u: number) => clamp01((u - delay) / (0.64 + delay * 0.28));
    const size = (u: number) => ease.out(clamp01(life(u) * 3)) * ease.out(clamp01((1 - life(u)) * 2));
    // Each shaving pulls away from the rim, then its tail catches up as the counter brakes.
    const tip = (u: number) => x(u) - life(u) ** 2 * k * drift;
    const half = (u: number) => Math.min(span, (tip(u) + run + radius * k) * 0.5) * size(u);
    // Upright in space: the outer lanes recede and alternate ones drift toward the viewer, fanning the skid in depth.
    const z = (lane * 0.17 + 0.05 * Math.sin(i * 2.3 + 0.7)) * k;
    shavings.push({ name, color: i % 2 ? 'primary' : 'accent', y, z, thick, life, size, tip, half });
  }
  const quadW = (s: Shaving, u: number) => 1.32 * s.half(u);
  const quadH = (s: Shaving, u: number) => 2.6 * s.thick * s.size(u);
  const posOf = (s: Shaving, u: number): [number, number] => [s.tip(u) - s.half(u), LIFT + s.y * (0.58 + s.life(u))];
  const emit = (s: Shaving): void => {
    fx.shape(skidMetal, {
      name: s.name, dur: fx.duration, size: [u => quadW(s, u), u => quadH(s, u)],
      pos: u => { const p = posOf(s, u); return [p[0], p[1], s.z]; },
      facing: FACING,
      color: s.color, color2: 'secondary', color3: 'core',
      glow: s.name === 'filaments' ? 0.55 : 0.12,
      p: { streak: 1, silver: fx.recoloured(s.name) ? 0 : 1 },
    });
  };
  // Near the top of the count range two same-part shavings share one paired quad (skidMetalPair), which draws
  // the same pixels as two single quads and keeps the whole play inside the 16 draw-item budget.
  let pair: readonly [number, number] | null = null;
  if (n >= PAIR_FROM) {
    let best = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = shavings[i]!, b = shavings[j]!;
      if (a.name === b.name && a.color === b.color) {
        let worst = 0;
        for (let t = 1; t <= 24; t++) {
          const u = t / 24;
          const pa = posOf(a, u), pb = posOf(b, u);
          const aw = quadW(a, u), ah = quadH(a, u), bw = quadW(b, u), bh = quadH(b, u);
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          if (aw > 1e-6 || ah > 1e-6) { x0 = Math.min(x0, pa[0] - aw); x1 = Math.max(x1, pa[0] + aw); y0 = Math.min(y0, pa[1] - ah); y1 = Math.max(y1, pa[1] + ah); }
          if (bw > 1e-6 || bh > 1e-6) { x0 = Math.min(x0, pb[0] - bw); x1 = Math.max(x1, pb[0] + bw); y0 = Math.min(y0, pb[1] - bh); y1 = Math.max(y1, pb[1] + bh); }
          if (x0 <= x1) worst = Math.max(worst, (x1 - x0) * (y1 - y0));
        }
        if (worst < best) { best = worst; pair = [i, j]; }
      }
    }
  }
  if (pair) {
    const a = shavings[pair[0]]!, b = shavings[pair[1]]!;
    interface Box {
      cx: number; cy: number; hw: number; hh: number;
      ax: number; ay: number; aw: number; ah: number;
      bx: number; by: number; bw: number; bh: number;
    }
    let boxU = NaN;
    let box: Box = { cx: 0, cy: 0, hw: 0.001, hh: 0.001, ax: 0, ay: 0, aw: 0, ah: 0, bx: 0, by: 0, bw: 0, bh: 0 };
    const boxAt = (u: number): Box => {
      if (u === boxU) return box;
      boxU = u;
      const pa = posOf(a, u), pb = posOf(b, u);
      const aw = quadW(a, u), ah = quadH(a, u), bw = quadW(b, u), bh = quadH(b, u);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      if (aw > 1e-6 || ah > 1e-6) { x0 = Math.min(x0, pa[0] - aw); x1 = Math.max(x1, pa[0] + aw); y0 = Math.min(y0, pa[1] - ah); y1 = Math.max(y1, pa[1] + ah); }
      if (bw > 1e-6 || bh > 1e-6) { x0 = Math.min(x0, pb[0] - bw); x1 = Math.max(x1, pb[0] + bw); y0 = Math.min(y0, pb[1] - bh); y1 = Math.max(y1, pb[1] + bh); }
      if (x0 > x1) { x0 = -0.001; x1 = 0.001; y0 = -0.001; y1 = 0.001; }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      box = {
        cx, cy, hw: Math.max((x1 - x0) / 2, 0.001), hh: Math.max((y1 - y0) / 2, 0.001),
        ax: pa[0] - cx, ay: pa[1] - cy, aw, ah, bx: pb[0] - cx, by: pb[1] - cy, bw, bh,
      };
      return box;
    };
    const emitPair = (): void => {
      fx.shape(skidMetalPair, {
        name: a.name, dur: fx.duration, facing: FACING,
        pos: u => { const q = boxAt(u); return [q.cx, q.cy, a.z]; },
        size: [u => boxAt(u).hw, u => boxAt(u).hh],
        alpha: u => { const q = boxAt(u); return q.aw > 1e-6 || q.bw > 1e-6 ? 1 : 0; },
        color: a.color, color2: 'secondary', color3: 'core',
        glow: a.name === 'filaments' ? 0.55 : 0.12,
        p: {
          streak: 1, silver: fx.recoloured(a.name) ? 0 : 1,
          halfW: u => boxAt(u).hw, halfH: u => boxAt(u).hh,
          ax: u => boxAt(u).ax, ay: u => boxAt(u).ay, aw: u => boxAt(u).aw, ah: u => boxAt(u).ah,
          bx: u => boxAt(u).bx, by: u => boxAt(u).by, bw: u => boxAt(u).bw, bh: u => boxAt(u).bh,
        },
      });
    };
    shavings.forEach((s, i) => {
      if (i === pair?.[0]) emitPair();
      else if (i !== pair?.[1]) emit(s);
    });
  } else {
    for (const s of shavings) emit(s);
  }
  // The solid milled coin standing upright on the floor on its rim, then its drawn face upright just off its
  // front face; the face takes the game's colours when the token part is recoloured, as the drawing does.
  const solid = fx.recoloured('token');
  fx.mesh({
    name: 'token', dur: fx.duration, variation: 0, geometry: COIN,
    pos: [0, BACK, COIN_HEIGHT], radius: u => x(u), size: u => coinSize(u) * fit(u),
    color: solid ? 'primary' : 'light', color2: solid ? 'secondary' : 'dark', color3: solid ? 'accent' : 'light',
    rim: 0.52, emissive: 0.12, fallback: 'none',
  });
  fx.shape(skidMetal, {
    name: 'token', dur: fx.duration,
    pos: u => [x(u), LIFT, -BACK + (COIN_DEPTH / 2) * coinSize(u) * fit(u) + 0.012],
    facing: FACING, size: coinSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { rim, silver: fx.recoloured('token') ? 0 : 0.9, shine: u => 2.4 * u / pace - 1.2 },
  });
  fx.sound('whoosh', { at: 0.04, pitch: 1.58, volume: 0.32 });
  fx.sound('hit', { at: fx.duration * pace, pitch: 2, volume: 0.18 });
}

export default defineEffect({
  id: 'trail.metal-skid',
  title: 'Metal skid',
  category: 'trail',
  kind: 'trail',
  objects: ['token'],
  use: 'Place at the midpoint of a metal counter sliding to the right as grey streaks slip from its rim.',
  find: {
    en: ['grey streaks sliding off metal', 'silver skid lines', 'sliding metal token', 'metallic motion trail'],
    zh: ['金属滑动灰色拖尾', '银色划痕', '滑动筹码', '金属速度线'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 0.96,
  center: [0, LIFT],
  extent: 2.25,
  extentMax: 3.2,
  params: {
    count: { default: 9, min: 4, max: 15, about: 'Number of streaks cast off the edge.' },
    radius: { default: 0.76, min: 0.42, max: 1.1, about: 'Radius of the metal counter.' },
    reach: { default: 1.32, min: 0.7, max: 1.85, about: 'Distance from the midpoint to either end of the slide.' },
    length: { default: 1.18, min: 0.46, max: 1.65, about: 'Half length of the longest streak.' },
    width: { default: 0.11, min: 0.05, max: 0.15, about: 'Thickness of the leading end of each streak.' },
    spread: { default: 0.68, min: 0.38, max: 1, about: 'Distance of the outer streaks from the slide axis.' },
    rim: { default: 0.18, min: 0.07, max: 0.33, about: 'Width of the bevel relative to the face.' },
    pace: { default: 0.64, min: 0.4, max: 0.83, about: 'Fraction of the play spent sliding.' },
  },
  variants: {
    brightToken: {
      about: 'A gold token slides across the board trailing a bright streak.',
      colors: ['#ffbe36', '#ee6812', '#fff59a', '#ffffff'],
      params: { count: 5, width: 0.15, spread: 0.4, length: 1.6 }, glow: 1.65,
    },
    shavings: {
      about: 'Fine silver shavings fan out behind a small, fast disc.',
      params: { radius: 0.48, pace: 0.42, count: 15, width: 0.05, spread: 1 }, speed: 1.25,
    },
    heavyPuck: {
      about: 'A wide copper puck drags a few thick traces behind its broad rim.',
      colors: ['#be6548', '#682943', '#ffda9d'], speed: 0.72,
      params: { radius: 1.08, count: 4, rim: 0.32, length: 0.7, width: 0.14, pace: 0.8 },
    },
  },
  build(fx) { skid(fx, false); },
  reduced(fx) { skid(fx, true); },
});
