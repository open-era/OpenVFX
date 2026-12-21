import { clamp01, defineEffect, ease, keys, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { gustBand } from '../../shapes/ambient-farmland.ts';

type Params =
  | 'gusts' | 'waveLength' | 'stiffness' | 'density' | 'width' | 'depth' | 'height' | 'earSize' | 'glint'
  | 'seeds' | 'sheen' | 'slant';

/** One loop. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.6;
/** Stalks per square unit of field at density 1, and rows of them per unit of depth. */
const PER_AREA = 3.4;
const PER_DEPTH = 1.8;
/** Most stalks one play makes, so even the widest, densest field stays inside the library's particle budget. */
const MOST = 380;
/** The tallest a stalk may lean, in radians from upright, however limp. */
const LEAN = 1.2;
/** How far the field's far side is smaller than its near side. */
const FAR = 0.4;
/** Seconds the field takes to grow out of the ground when it starts. */
const GROW = 0.4;

/** One stalk: where it stands, how tall it is, and its own random numbers. */
interface Stalk {
  x: number;
  y: number;
  /** 0 at the near edge of the field, 1 at the far edge. */
  far: number;
  /** Its height as a share of the field's. */
  tall: number;
  phase: number;
  /** Whole sways per loop of its idle sway: 1 or 2. */
  sways: number;
  /** When it grows in, 0 to 1 of the growing time. */
  late: number;
  /** Its place in a random order, 0 to 1: a game's density thins the field by it. */
  rank: number;
}
interface Field { stalks: Stalk[] }

/** The roles a part is painted with: the theme's wheat colours, or the roles a game's own colours reach. */
function palette(fx: Fx<Params>, part: string, own: Role, given: Role): Role {
  return fx.recoloured(part) ? given : own;
}

/** The meadow, shared by the full and the calm (reduced-motion) version. */
function meadow(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const half = p.width / 2;
  const n = Math.max(1, Math.round(p.gusts));
  const lambda = p.waveLength;
  const omega = TAU / lambda;
  // Stiff stalks ring faster and settle sooner; limp ones bow deeper and wave on behind the gust.
  const damp = omega * (0.1 + 0.11 * p.stiffness);
  const spring = omega * (0.85 + 0.15 * p.stiffness);
  const bow = (calm ? 0.55 : 1) * 0.72 / p.stiffness ** 0.85;
  const impulse = (d: number): number => (d <= 0 ? 0 : Math.exp(-damp * d) * Math.sin(spring * d) * ease.smooth(clamp01(d / (0.1 * lambda + 0.1))));
  let peak = 0.001;
  for (let i = 1; i <= 80; i += 1) peak = Math.max(peak, impulse((i / 80) * 1.2 * lambda));
  // The front starts a little before the field and runs until its ringing has died away.
  const run = 0.6 * lambda + 0.8;
  const span = p.width + 2 * run;
  const wander = 0.35 + 0.1 * lambda;
  const ph = fx.rand.next() * TAU;
  const seed = fx.rand.int(0x7fffffff);
  const front = (y: number, t: number): number => -half - run + span * ((t * n / PERIOD) % 1) + p.slant * y * 1.4 + wander * Math.sin(0.9 * y + ph);
  /** How far a stalk at (x, y) is bowed at time t, in radians, by this gust and the ones before it. */
  const swell = (x: number, y: number, t: number): number => {
    const d = front(y, t) - x;
    return (impulse(d) + impulse(d + span) + impulse(d + 2 * span)) / peak;
  };
  const rows = Math.max(2, Math.round(p.depth * PER_DEPTH * Math.sqrt(p.density)));
  const total = Math.min(MOST, Math.round(p.width * p.depth * PER_AREA * p.density));
  const count = Math.max(rows * 3, Math.round(total * Math.sqrt(fx.intensity)));
  const cols = Math.max(3, Math.round(count / rows));
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  // Stalks are thin: an inked theme outlines by a share of the width, so they are drawn thicker there.
  const stem = 0.04 + 0.03 * fx.look.edge + (fx.look.outline > 0 ? 0.025 : 0) + (flat ? 0.012 * chunk : 0);
  const stalkPaint = palette(fx, 'stalks', 'good', 'secondary');
  const earPaint = (s: Stalk): Role => (fx.recoloured('ears') ? (s.sways === 2 ? 'accent' : 'primary') : 'gold');
  const glintPaint = (fx.recoloured('glints') || fx.look.backdrop === 'light') ? 'accent' : 'core';
  const tipPaint: Role = fx.recoloured('glints') ? 'core' : 'gold';
  const fieldTop = p.depth / 2 + p.height * 1.45;
  const fieldBottom = -p.depth / 2 - 0.15;
  const mid = (fieldTop + fieldBottom) / 2;

  const init = (): Field => {
    const rng = new Rng(seed);
    const stalks: Stalk[] = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const y = -p.depth / 2 + (p.depth * (row + rng.range(0.1, 0.9))) / rows;
        stalks.push({
          x: -half + (p.width * (col + rng.range(0.05, 0.95))) / cols, y, far: (y + p.depth / 2) / Math.max(0.1, p.depth),
          tall: rng.range(0.85, 1.15), phase: rng.angle(), sways: 1 + rng.int(2), late: rng.next(), rank: rng.next(),
        });
      }
    }
    // Far stalks first, so near ones stand in front of them.
    stalks.sort((a, b) => b.y - a.y);
    return { stalks };
  };

  const draw = (field: Field, part: 'stalks' | 'ears' | 'glints', pen: Pen, t: number, io: SimIo): void => {
    const floor = io.floor ? io.floor.y : -Infinity;
    // A game's wind leans the whole field; its gravity sets how much the heavy ears droop.
    const rest = Math.max(-0.8, Math.min(0.8, io.wind * 0.014)) / Math.sqrt(p.stiffness) + 0.04 * io.gravity;
    const thin = io.density;
    const stand = (s: Stalk): void => {
      if (s.rank > thin) return;
      const grown = ease.smooth(clamp01((t - s.late * 0.45) / GROW));
      if (grown <= 0) return;
      const k = (1 - FAR * s.far) * grown;
      const baseY = Math.max(floor, s.y);
      const length = 1.05 * p.height * s.tall * k;
      const sway = 0.045 * Math.sin((t / PERIOD) * TAU * s.sways + s.phase);
      const tilt = Math.max(-LEAN, Math.min(LEAN, bow * swell(s.x, s.y, t) * 1.0 + sway + rest));
      // The stem bends along an arc: it lies at about half the lean at the head, and the ear continues at the full lean.
      const lowerAngle = 0.5 * tilt;
      const stemLength = 0.8 * length;
      const sx = s.x + Math.sin(lowerAngle) * stemLength;
      const sy = baseY + Math.cos(lowerAngle) * stemLength;
      const earHalf = 0.3 * p.earSize * s.tall * k * (1 + 0.1 * chunk);
      const ex = sx + Math.sin(tilt) * earHalf;
      const ey = sy + Math.cos(tilt) * earHalf;
      if (part === 'stalks') {
        const w = stem * k;
        if (w > 0.005) {
          pen.mark({
            x: s.x + Math.sin(lowerAngle) * stemLength / 2, y: baseY + Math.cos(lowerAngle) * stemLength / 2, size: w,
            aspect: Math.max(1, stemLength / 2 / w), rot: Math.PI / 2 - lowerAngle, sprite: 'spark', color: stalkPaint, alpha: 1, glow: 0, rand: s.rank,
          });
        }
      } else if (part === 'ears') {
        const w = 0.11 * p.earSize * k;
        pen.mark({
          x: ex, y: ey, size: w, aspect: Math.max(1, earHalf / Math.max(w, 0.01)), rot: Math.PI / 2 - tilt, sprite: 'mote', color: earPaint(s),
          alpha: 1, glow: soft ? 1 : 0, rand: s.rank,
        });
      } else if (p.glint > 0) {
        const d = front(s.y, t) - s.x;
        const g = Math.exp(-(((d - 0.22 * lambda) / (0.2 * lambda + 0.15)) ** 2)) * Math.min(1, p.glint);
        if (g > 0.08) {
          const size = (0.1 + 0.1 * g) * Math.max(0.6, p.glint) * k * (flat ? g : 1);
          pen.mark({
            x: ex + Math.sin(tilt) * earHalf * 0.8, y: ey + Math.cos(tilt) * earHalf * 0.8, size, sprite: 'flare', color: glintPaint,
            alpha: flat ? 1 : g, glow: 1, rand: s.rank,
          });
          pen.mark({
            x: ex + Math.sin(tilt) * earHalf * 0.8, y: ey + Math.cos(tilt) * earHalf * 0.8, size: size * 0.45, sprite: 'mote', color: tipPaint,
            alpha: flat ? 1 : g, glow: 1, rand: s.rank,
          });
        }
      }
    };
    for (const s of field.stalks) stand(s);
  };
  const sim = (part: 'stalks' | 'ears' | 'glints'): void => {
    fx.sim<Field>({ name: part, init, step: () => undefined, draw: (s, pen, t, io) => draw(s, part, pen, t, io) });
  };
  sim('stalks');

  // The lit crest of each gust, over the stalks it is bowing, one band per gust in a loop.
  const sheenPaint: Role = fx.recoloured('sheen') ? 'secondary' : 'gold';
  const crestPaint: Role = fx.recoloured('sheen') ? 'accent' : 'core';
  fx.shape(gustBand, {
    name: 'sheen', dur: PERIOD / n, pos: [0, mid], size: [half + 0.3, (fieldTop - fieldBottom) / 2], color: sheenPaint, color2: crestPaint,
    alpha: (soft ? 0.6 : 0.9) * Math.min(1, p.sheen),
    p: {
      at: (u) => -half - run + span * u, slant: p.slant * 1.4, wander, phase: ph, width: soft ? 0.8 * lambda + 0.4 : 0.3, tall: (fieldTop - fieldBottom) / 2 - 0.2, mid,
    },
  });
  sim('ears');
  sim('glints');

  // Chaff and pollen lifted off the heads and blown along with the gust.
  if (p.seeds > 0) {
    const seedPaint: Role = fx.recoloured('seeds') ? 'accent' : 'gold';
    fx.sprites({
      name: 'seeds', sprite: 'mote', rate: 9 * p.seeds * (p.width / 7) * fx.intensity, life: [1, 1.5],
      from: { shape: 'box', w: p.width, h: p.depth * 0.8, at: [0, p.depth * 0.1 + p.height * 0.7] }, dir: 0.35, spread: 0.6, speed: [0.8, 2], drag: 0.3,
      gravity: -0.3, size: [0.035, 0.07], sizeOver: keys([0, 0.2], [0.2, 1], [0.8, 0.9], [1, 0]), wobble: { amp: 0.15, freq: 1.4 },
      alphaOver: keys([0, 0], [0.15, 1], [0.8, 0.8], [1, 0]), color: seedPaint, glow: 1,
    });
  }

  fx.light({ name: 'sun', pos: [-half, p.height * 1.6 + p.depth / 2], color: 'gold', intensity: keys([0, 0.45], [0.5, 0.7], [1, 0.45]), radius: half + 3 });
  fx.sound('whoosh', { loop: true, volume: Math.min(0.5, 0.18 + 0.08 * n) });
}

export default defineEffect({
  id: 'ambient.farmland',
  title: 'Wheat gust',
  category: 'ambient',
  kind: 'strips',
  objects: [],
  use: 'A field of ripe wheat or other standing grain in the wind: play it centred on the field in a farm scene and stop it when the wind drops.',
  find: {
    en: ['wheat field', 'wheat', 'grain', 'gust', 'wind over field', 'crop field', 'golden field', 'farmland', 'harvest', 'swaying grass'],
    zh: ['麦田', '麦浪', '风吹麦浪', '农田', '金色麦穗', '庄稼'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 5,
  center: [0, 0.75],
  extentMax: 10,
  source: 'farmland/gold-swell',
  params: {
    gusts: { default: 1, min: 1, max: 3, about: 'Gusts that roll across the field in each loop, so how fast the swell travels: 1 a slow roll, 3 three quick ones. Rounded to a whole number.' },
    waveLength: { default: 2.4, min: 1.2, max: 5, about: 'Length of one swell in units: short is a choppy ripple, long a slow wide wave.' },
    stiffness: { default: 1, min: 0.45, max: 2.2, about: 'How stiff the stalks are: limp ones bow deep and wave on behind the gust, stiff ones barely lean and spring back at once.' },
    density: { default: 1, min: 0.35, max: 1.8, about: 'How thickly the stalks stand.' },
    width: { default: 7, min: 4, max: 14, about: 'Width of the field in units.' },
    depth: { default: 3, min: 1.5, max: 5, about: 'How deep the field runs away from the viewer, in units: rows of stalks, the far ones smaller.' },
    height: { default: 1.5, min: 0.8, max: 2.4, about: 'Height of the stalks in units.' },
    earSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the ears of grain at the stalk tips.' },
    glint: { default: 1, min: 0, max: 2, about: 'How brightly the tips flash as the gust bows them; 0 for no flashes.' },
    seeds: { default: 1, min: 0, max: 3, about: 'Chaff and pollen blown off the heads; 0 for none.' },
    sheen: { default: 1, min: 0, max: 2, about: 'How strongly the gust\'s front lights the field as a travelling band; 0 for none.' },
    slant: { default: 0.3, min: -0.8, max: 0.8, about: 'How the gust\'s front is tilted across the field; negative leans it the other way, 0 sweeps straight across.' },
  },
  variants: {
    breeze: {
      about: 'A lazy summer breeze: one long, shallow swell over stiff stalks, with few flashes.',
      params: { waveLength: 4, stiffness: 1.8, glint: 0.5, seeds: 0.4 },
    },
    storm: {
      about: 'A squall: three short, deep gusts over limp stalks, throwing chaff.',
      params: { gusts: 3, waveLength: 1.5, stiffness: 0.55, seeds: 2.6, glint: 0.4 },
    },
    barley: {
      about: 'Young green barley: short, thin stalks with small pale ears.',
      colors: ['#c9e86a', '#3f9a3a', '#f2ffb0'], params: { height: 0.85, earSize: 0.7, density: 1.4 },
    },
    moonlit: {
      about: 'A silver field under the moon: cool light, a strong band and no chaff.',
      colors: ['#bcd4ff', '#4a5fa8', '#ffffff'], params: { sheen: 1.7 }, parts: { seeds: { off: true } },
    },
    moonlitLeaves: {
      about: 'Waves of silver moonlight ripple across a low carpet of blue-green leaves.',
      colors: ['#205b61', '#344d8a', '#489b91'],
      glow: 0.65,
      speed: 0.75,
      params: { height: 0.8, earSize: 1.8, density: 1.7, depth: 4, gusts: 2, waveLength: 3.2, stiffness: 0.92, slant: -0.46, glint: 1.7, sheen: 0.48 },
      parts: {
        ears: { size: 1.45 },
        stalks: { off: true },
        seeds: { off: true },
        sun: { off: true },
        glints: { colors: ['#adcfff', '#738ac9', '#d2eeff', '#ffffff'] },
      },
    },
    wheatBeat: {
      about: 'Pale light pulses across the wheat heads in three even beats per loop.',
      colors: ['#ceb278', '#837037', '#e2cd9a'],
      speed: 1.5,
      glow: 1.15,
      params: { width: 4, depth: 2, height: 2, earSize: 1.55, density: 1.4, gusts: 3, waveLength: 5, stiffness: 2, slant: 0, glint: 2, sheen: 0 },
      parts: {
        glints: { size: 1.15, colors: ['#fff4ce', '#ffe6a0', '#fff9df', '#ffffff'] },
        sun: { off: true },
      },
    },
    sunset: {
      about: 'A red evening field: tall rich stalks and strong flashes in low orange light.',
      colors: ['#ff9a3c', '#a8321e', '#ffe08a'], params: { height: 1.5, glint: 1.7, slant: 0.6 },
    },
    treeline: {
      about: 'A sparse row of tall green trunks with leafy crowns, swaying as one wide gust passes through.',
      colors: ['#5fae4a', '#4a3a28', '#c8f090'], params: { height: 2.4, earSize: 1.8, density: 0.4, depth: 2, waveLength: 3.5, stiffness: 1.3, glint: 0.3, seeds: 1.5 },
    },
    husks: {
      about: 'Loose golden grain husks and chaff tossed and swept across a visible breeze.',
      colors: ['#d9a84e', '#8c5e1a', '#ffdf85'],
      intensity: 1.8,
      glow: 0.4,
      params: { seeds: 3, sheen: 1.1, width: 10, depth: 4, gusts: 2, waveLength: 2 },
      parts: {
        stalks: { off: true },
        ears: { off: true },
        glints: { off: true },
        seeds: { size: 3.2 },
      },
    },
    ripeningWave: {
      about: 'A golden wave of ripening sweeps along straight rows of green wheat, turning the crop gold as it passes.',
      colors: ['#ffd24a', '#4f8f2f', '#c98a1e', '#fff0b0'],
      params: { depth: 5, density: 1.7, height: 1.5, earSize: 1.5, gusts: 1, waveLength: 4.5, stiffness: 0.9, slant: 0, glint: 2, sheen: 2 },
      parts: {
        sheen: { colors: ['#ffc02a', '#fff8c4'] },
        ears: { colors: ['#a8d24a', '#8fc943'] },
        glints: { colors: ['#ffd24a', '#fffbe0'] },
        seeds: { off: true },
      },
    },
  },
  build(fx) {
    meadow(fx, false);
  },
  // Reduced motion: the same field and the same single gust, but shallower bows.
  reduced(fx) {
    meadow(fx, true);
  },
});
