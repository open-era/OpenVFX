import { defineEffect, keys, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Vec3 } from '../../core/index.ts';
import { fossilMatrix, fossilMatrixSolid, ribBone, ribBoneSolid, stiffBrush, stiffBrushSolids } from '../../shapes/earth-fossil.ts';

type Param = 'boneLength' | 'strokes' | 'reach' | 'density' | 'drift' | 'lift' | 'grainSize' | 'boneThickness' | 'settle';

/** One period in seconds: the brush goes to and fro `strokes` times in it. A multiple of 1/3 s, so the stepped themes close the loop. */
const PERIOD = 3;
/** How deep the rock under the bone is drawn, and how far its quad reaches above the surface, in units. */
const DEPTH = 0.8;
const ABOVE = 0.15;
/** Half-size of the brush's quad in units, and how far its tip hangs below the quad's centre (0.75 of it). */
const BRUSH = 1.3;
/** Bins the drifts of settled powder are counted in. */
const BINS = 26;
/** Most grains of powder in the air at once, at the game's full density. */
const MOST = 220;
/** The dig face is a thick rock slab tilted 30° back, standing on the floor; everything is lifted so its foot
 * rests on the ground while the 2D framing stays exactly where it was (the lift also shifts `center`). */
const LIFT = 0.74;
/** Depth slip that keeps a solid's flat cutout aligned with its painted card. */
const Z_SLIP = 0.268;


interface Grain { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; r: number; fine: boolean }
interface State { rng: Rng; grains: Grain[]; mounds: number[]; owed: number }

/**
 * The brush. `calm` is the reduced-motion version: a single sweep a period, a thin quiet cloud and no sideways push.
 *
 * Colours. The bone is the main colour (`primary`) shaded with the highlight one (`accent`) and lit along its top with the
 * hot one (`core`); the rock is the deep colour (`secondary`) darkened toward the theme's ink, strata in `accent` and
 * flecks in `primary`; the brush has `primary` bristles, an `accent` ferrule and a `secondary` handle; the powder is `core` and
 * `primary` puffs with `accent` grains, the drifts `primary` and `secondary`.
 */
function brushing(fx: Fx<Param>, calm: boolean): void {
  const { boneLength: L, reach, density, drift, lift, grainSize, boneThickness: thick, settle } = fx.p;
  const n = calm ? 1 : Math.max(1, Math.round(fx.p.strokes));
  const flat = fx.look.solid > 0;
  const bow = 0.35;
  const base = 0.5 * thick + 0.03;
  const M = L + 1;
  /** The top of the bone at x: the middle line plus the half-thickness there (the same sums the shape makes). */
  const boneTop = (x: number): number => {
    const k = Math.min(1, Math.abs(x) / L);
    return base + bow * (1 - k * k) + thick * (0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - k ** 4)));
  };
  const range = reach * L;
  const w = (TAU * n) / PERIOD;

  // The painted faces glow (gl2 draws them with alpha 1-glow, letting what is behind show through), so the solids
  // behind them take the backdrop's own role: the face composites over them exactly as it did over the backdrop.
  // A recoloured play takes the game's colours on the solids too.
  const onLight = fx.look.backdrop === 'light';
  const plain: Role = onLight ? 'light' : 'ink';
  const tint = (part: string, c0: Role, c1: Role, c2: Role): readonly [Role, Role, Role] =>
    fx.recoloured(part) ? [c0, c1, c2] : [plain, plain, plain];
  // The rock: a thick solid slab standing on the floor, its painted face on the front plane.
  const matrixHalf = (DEPTH + ABOVE) / 1.9;
  const matrixY = ABOVE - matrixHalf + LIFT;
  const matrixZ = -Z_SLIP * matrixY;
  const matrixDepth = 0.8;
  const boneHalf = base + bow + thick + 0.2;
  const boneY = LIFT;
  const boneZ = -Z_SLIP * boneY;
  const boneDepth = 0.5;
  const [matrixC0, matrixC1, matrixC2] = tint('matrix', 'secondary', 'primary', 'accent');
  fx.mesh({
    name: 'matrix', geometry: fossilMatrixSolid(M / 0.92, matrixHalf, (matrixHalf - ABOVE) / matrixHalf, 0.05, matrixDepth),
    size: 1, pos: [0, Z_SLIP * matrixY, matrixY], alpha: flat ? 0 : undefined,
    color: matrixC0, color2: matrixC1, color3: matrixC2, rim: 0.16, emissive: 0.12, fallback: 'none',
    close: { size: keys([0, 1], [0.85, 1], [1, 0]) },
  });
  fx.shape(fossilMatrix, {
    name: 'matrix', size: [M / 0.92, matrixHalf], pos: [0, matrixY, matrixZ + matrixDepth / 2 + 0.012], facing: 'upright',
    color: 'secondary', color2: 'accent', color3: 'primary',
    p: { top: (matrixHalf - ABOVE) / matrixHalf, rough: 0.05 },
    close: { size: keys([0, 1], [0.85, 1], [1, 0]) },
  });
  // The rib, lying on it: a thick curved solid bone in front of the rock face.
  const [boneC0, boneC1, boneC2] = tint('bone', 'primary', 'accent', 'core');
  fx.mesh({
    name: 'bone', geometry: ribBoneSolid(L, thick, base, bow, boneDepth),
    size: 1, pos: [0, Z_SLIP * boneY, boneY], alpha: flat ? 0 : undefined,
    color: boneC0, color2: boneC1, color3: boneC2, rim: 0.16, emissive: 0.12, fallback: 'none',
    close: { size: keys([0, 1], [0.85, 1], [1, 0]) },
  });
  fx.shape(ribBone, {
    name: 'bone', size: [L + 0.3, boneHalf], pos: [0, boneY, boneZ + boneDepth / 2 + 0.012], facing: 'upright',
    color: 'primary', color2: 'accent', color3: 'core',
    p: { len: L, bow, thick, base },
    close: { size: keys([0, 1], [0.85, 1], [1, 0]) },
  });

  // The brush: it sweeps to and fro along the bone, leaning into the stroke, its tip riding the bone's top.
  const lean = (u: number): number => 0.45 * Math.cos(w * u * PERIOD);
  const tipAt = (u: number): number => range * Math.sin(w * u * PERIOD);
  const cxAt = (u: number): number => {
    const x = tipAt(u);
    return x - 0.75 * BRUSH * Math.sin(lean(u));
  };
  const cyAt = (u: number): number => {
    const x = tipAt(u);
    return boneTop(x) - 0.02 + 0.75 * BRUSH * Math.cos(lean(u));
  };
  // The brush's own ride up and down the bone's arch: centre the solid at the mean height and inset its cutout
  // enough that the flat silhouette stays inside the painted brush at every phase.
  let brushLo = Infinity, brushHi = -Infinity;
  for (let i = 0; i <= 180; i += 1) {
    const y = cyAt(i / 180);
    if (y < brushLo) brushLo = y;
    if (y > brushHi) brushHi = y;
  }
  const brushY = LIFT + (brushLo + brushHi) / 2;
  const brushZ = -Z_SLIP * brushY;
  const brushParts = stiffBrushSolids((brushHi - brushLo) / 2 + 0.06, 0.04);
  const brushTints = [
    ['handle', 'secondary', 'primary', 'secondary'],
    ['ferrule', 'accent', 'secondary', 'primary'],
    ['tuft', 'primary', 'secondary', 'accent'],
  ] as const;
  for (const [key, c0, c1, c2] of brushTints) {
    const [color, color2, color3] = tint('brush', c0, c1, c2);
    fx.mesh({
      name: 'brush', geometry: brushParts[key], size: 1, variation: 0,
      pos: [0, Z_SLIP * brushY, brushY], radius: cxAt, tilt: (u) => -lean(u), alpha: flat ? 0 : undefined,
      speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
      color, color2, color3, rim: 0.16, emissive: 0.12, fallback: 'none',
      close: { size: keys([0, 1], [0.7, 0]) },
    });
  }
  fx.shape(stiffBrush, {
    name: 'brush', size: BRUSH, color: 'primary', color2: 'secondary', color3: 'accent', rot: lean,
    facing: 'upright',
    pos: (u): Vec3 => {
      const cy = cyAt(u) + LIFT;
      return [cxAt(u), cy, brushZ + 0.17 + 0.012];
    },
    p: { splay: 1 },
    close: { size: keys([0, 1], [0.7, 0]) },
  });

  // The powder. A small sim: grey grains are lifted off the bone where the brush is, carried sideways by the air,
  // drawn down by gravity and settle on the rock in soft drifts. Two parts, `powder` (the cloud) and `drifts` (what
  // has settled), run the same sim from the same seed, so they always agree.
  //
  // Forces. The grains fall with the game's gravity (io.gravity: 0 floats them, as in a top-down game) and are pushed by
  // its wind on top of the draught (`drift`). A floor the game gives is solid: they bounce on it before they settle.
  const seed = fx.rand.int(0x7fffffff);
  const init = (): State => ({ rng: new Rng(seed), grains: [], mounds: new Array<number>(BINS).fill(0), owed: 0 });
  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    const rng = s.rng;
    const xb = range * Math.sin(w * t);
    const vb = range * w * Math.cos(w * t);
    if (!io.stopped) s.owed += (calm ? 10 : 26) * density * io.intensity * io.density * dt;
    while (s.owed >= 1 && s.grains.length < MOST * io.density) {
      s.owed -= 1;
      const x = xb + rng.range(-0.3, 0.3);
      s.grains.push({
        x, y: boneTop(x) + 0.03, vx: 0.45 * vb + (calm ? 0 : drift) + rng.range(-0.5, 0.5), vy: lift * rng.range(0.4, 1.3),
        age: 0, life: rng.range(1.1, 1.9) * Math.max(1, 1 / settle), size: rng.range(0.15, 0.28) * grainSize * (flat ? 0.65 : 1.25), r: rng.next(), fine: rng.next() < 0.45,
      });
    }
    const pull = 2.2 * settle * io.gravity;
    const hold = Math.exp(-1.6 * dt);
    const landY = io.floor ? io.floor.y : 0;
    for (let i = s.grains.length - 1; i >= 0; i -= 1) {
      const g = s.grains[i]!;
      g.age += dt;
      g.vy -= pull * dt;
      g.vx += io.wind * dt;
      g.vx *= hold;
      g.vy *= hold;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (g.age >= g.life) s.grains.splice(i, 1);
      else if (g.y < landY && g.vy < 0) {
        if (io.floor && Math.abs(g.vy) > 0.9) {
          g.y = landY;
          g.vy = -g.vy * io.floor.bounce;
          g.vx *= 1 - io.floor.friction;
        } else {
          const b = Math.floor(((g.x + M) / (2 * M)) * BINS);
          const gain = 0.5 * g.size;
          if (b >= 0 && b < BINS) {
            s.mounds[b] = (s.mounds[b] ?? 0) + gain;
            if (b > 0) s.mounds[b - 1] = (s.mounds[b - 1] ?? 0) + 0.35 * gain;
            if (b < BINS - 1) s.mounds[b + 1] = (s.mounds[b + 1] ?? 0) + 0.35 * gain;
          }
          s.grains.splice(i, 1);
        }
      }
    }
    const packed = Math.exp(-(io.stopped ? 4 : 0.45) * dt);
    for (let b = 0; b < BINS; b += 1) s.mounds[b] = Math.min(0.3, (s.mounds[b] ?? 0) * packed);
  };
  /** After a stop what is left shrinks away over the release's first part, in every theme. */
  const left = (io: SimIo): number => (io.stopped ? Math.max(0, Math.min(1, 1 - io.sinceStop / 0.7)) : 1);
  const puffAt = flat ? 0.9 : 1;
  const drawCloud = (s: State, pen: Pen, io: SimIo): void => {
    const gone = left(io);
    if (gone <= 0) return;
    for (const g of s.grains) {
      const u = g.age / g.life;
      // Soft themes fade a grain in and out; flat themes, which cannot fade, shrink it away.
      const rise = Math.min(1, g.age / 0.12);
      const alpha = flat ? 1 : rise * (1 - u) * 0.85;
      const size = (flat ? g.size * (1 - u * u) : g.size * (0.7 + 0.9 * u)) * gone;
      if (size > 0.01 && alpha > 0.01) {
        const py = g.y + LIFT;
        if (g.fine) pen.mark({ x: g.x, y: py, size: 0.45 * size * puffAt, sprite: 'mote', color: 'accent', alpha: flat ? 1 : rise * (1 - u), glow: 0.5, rand: g.r });
        else pen.mark({ x: g.x, y: py, size, sprite: 'puff', color: g.r < 0.5 ? 'core' : 'primary', alpha, glow: 0.3, rand: g.r, rot: g.r * TAU });
      }
    }
  };
  const drawDrifts = (s: State, pen: Pen, io: SimIo): void => {
    const gone = left(io);
    if (gone <= 0) return;
    const width = (2 * M) / BINS;
    for (let b = 0; b < BINS; b += 1) {
      const h = (s.mounds[b] ?? 0) * gone;
      const size = Math.min(0.22, 0.8 * h);
      if (h >= 0.03) pen.mark({
        x: -M + (b + 0.5) * width, y: 0.35 * size + LIFT,
        size, sprite: 'puff', color: b % 3 === 0 ? 'secondary' : 'primary', alpha: flat ? 1 : 0.8,
        aspect: Math.max(1, (0.75 * width) / size), glow: 0.1, rand: (b * 0.37) % 1,
      });
    }
  };
  fx.sim<State>({ name: 'powder', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen, _t, io) => drawCloud(s, pen, io) });
  fx.sim<State>({ name: 'drifts', init, step: (s, dt, t, _r, io) => step(s, dt, t, io), draw: (s, pen, _t, io) => drawDrifts(s, pen, io) });

  fx.sound('rise', { volume: 0.12 });
}

export default defineEffect({
  id: 'earth.fossils',
  title: 'Brushed fossil',
  category: 'earth',
  kind: 'grains',
  objects: ['matrix', 'bone', 'brush'],
  use: 'A dig site or museum bench: a stiff brush sweeps a fossil rib, lifts a cloud of fine powder that drifts sideways and settles on the rock in soft drifts. Play it on the find; stop it when the brushing is done.',
  find: {
    en: ['fossil', 'paleontology', 'archaeology dig', 'brushing dust', 'excavation', 'bone brush', 'dust cloud', 'museum prep'],
    zh: ['化石', '古生物', '考古挖掘', '刷子', '扬尘', '骨骼'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: 1,
  attack: 0.3,
  extent: 4.3,
  center: [0, 1.1 + LIFT],
  extentMax: 6.2,
  params: {
    boneLength: { default: 2.6, min: 1.6, max: 3.5, about: 'Half the length of the rib in units; the rock under it and the brush\'s sweep grow with it.' },
    strokes: { default: 1, min: 1, max: 3, about: 'How many times the brush goes there and back every 3 s: 1 is a slow careful sweep, 3 a quick scrub. Rounded to a whole number.' },
    reach: { default: 0.8, min: 0.4, max: 1, about: 'How much of the bone the brush covers: 1 sweeps rib end to rib end.' },
    density: { default: 1, min: 0.3, max: 2.5, about: 'How much powder the brush lifts: low is a faint dusting, high a thick cloud that builds deep drifts.' },
    drift: { default: 1, min: -2, max: 2, about: 'The draught that carries the cloud sideways, in units a second: negative blows it to the left, 0 lets it rise and fall straight.' },
    lift: { default: 1, min: 0.4, max: 2, about: 'How high the brush throws the powder: low hugs the bone, high puffs it well up.' },
    grainSize: { default: 1, min: 0.5, max: 2, about: 'Size of the powder puffs and grains; 2 is coarse grit.' },
    boneThickness: { default: 0.22, min: 0.1, max: 0.4, about: 'Half the thickness of the rib at its middle, in units.' },
    settle: { default: 1, min: 0.5, max: 2.5, about: 'How fast the powder falls and settles: low hangs in the air, high drops straight onto the rock and builds drifts quickly.' },
  },
  variants: {
    chalk: {
      about: 'Pale chalk dust over a bleached bone: a thick white cloud and deep soft drifts.',
      colors: ['#e9e4d4', '#8d8878', '#ffffff', '#fffdf2'], params: { density: 2, grainSize: 1.4, settle: 0.7 },
    },
    amber: {
      about: 'Warm desert fossil: a rust-red rock, golden dust and a lazy sideways drift.',
      colors: ['#e3a55a', '#7a3d1a', '#ffd89a', '#fff2d6'], params: { drift: 1.8, boneLength: 3.2, strokes: 2 },
    },
    careful: {
      about: 'A delicate museum clean-up: slow, light strokes and a faint, tight cloud that hardly spreads.',
      speed: 0.7, params: { density: 0.4, lift: 0.5, drift: 0, grainSize: 0.7, reach: 0.6 },
    },
    scrub: {
      about: 'A fast hard scrub: quick strokes and a big billowing cloud thrown high.',
      params: { strokes: 3, density: 2.2, lift: 1.7, drift: 1.2, settle: 0.6 },
    },
    crumbSweep: {
      about: 'A pale brush gently sweeps golden crumbs aside in low arcs.',
      colors: ['#f5ce88', '#cd7942', '#bf722c', '#e9a343'], speed: 0.85, scale: 1.25, glow: 0,
      params: { boneThickness: 0.1, reach: 0.85, density: 0.52, drift: 0.45, lift: 0.7, grainSize: 1.5, settle: 1.9 },
      parts: { bone: { off: true }, matrix: { off: true }, drifts: { off: true } },
    },
    copperPatina: {
      about: 'A stiff brush sweeps chalky green patina off a curved copper strip.',
      colors: ['#8dd9be', '#604032', '#47b39c', '#e3f3df'], glow: 0, scale: 1.2,
      params: { boneLength: 2.7, boneThickness: 0.29, reach: 0.94, density: 2.5, drift: 0.2, lift: 1, grainSize: 1, settle: 1.5 },
      parts: {
        matrix: { off: true }, drifts: { off: true },
        bone: { colors: ['#d47849', '#783620', '#914126', '#ffcb8f'] },
        brush: { colors: ['#e9d4a6', '#cb8a50', '#98aba6', '#fff1ce'] },
      },
    },
    blushDusting: {
      about: 'A makeup brush sweeps pale powder through a soft cloud of rosy blush.',
      colors: ['#f38fa5', '#aa4865', '#ffb39f', '#ffead9'], speed: 0.8, scale: 1.55, glow: 0,
      params: { boneLength: 1.85, boneThickness: 0.14, reach: 0.56, density: 1.85, drift: 0, lift: 0.94, grainSize: 1.5, settle: 0.58 },
      parts: {
        bone: { off: true }, matrix: { off: true }, drifts: { off: true },
        brush: { colors: ['#ffc4b3', '#cb7290', '#f3ba88', '#fff0df'] },
      },
    },
    plasterDusting: {
      about: 'A brush lifts fine white plaster powder in short sweeps over the surface of your statue.',
      colors: ['#e1e1e1', '#a5a5a5', '#b0b0b0', '#ffffff'], glow: 0, scale: 1.35, speed: 0.8,
      params: { boneLength: 1.85, boneThickness: 0.1, strokes: 2, reach: 0.55, density: 2.4, drift: 0.5, lift: 1.85, grainSize: 0.8, settle: 0.77 },
      parts: {
        bone: { off: true }, matrix: { off: true }, drifts: { off: true },
        brush: { colors: ['#e1c18c', '#cb8651', '#b1becb', '#fff5de'] },
      },
    },
    tiny: {
      about: 'A small find, like a tooth or a shell: a short bone, a small brush stroke and fine grains.',
      scale: 0.6, params: { boneLength: 1.8, grainSize: 0.7, boneThickness: 0.12, density: 0.8 },
    },
  },
  source: 'fossils/dust-veil-on-the-brush',
  build(fx) {
    brushing(fx, false);
  },
  reduced(fx) {
    brushing(fx, true);
  },
});
