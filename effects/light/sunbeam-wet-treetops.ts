import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { leafCrown, leafDapple, mistBank, sunShaft } from '../../shapes/sunbeam-wet-treetops.ts';

type Params = 'beams' | 'breadth' | 'slant' | 'fan' | 'crowns' | 'spread' | 'crownSize'
  | 'dapples' | 'glints' | 'drops' | 'mist' | 'dust';

const DUR = 2.8;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

interface Crown { cx: number; away: number; base: number; cy: number; r: number; phase: number; front: boolean }

/** One shared builder for the full play and the calm reduced-motion edition. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { beams, breadth, slant, fan, crowns, spread, crownSize, dapples, glints, drops, mist, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const still = calm ? 0.35 : 1;

  // Timeline: the shaft breaks in, lands on the crowns, holds, and settles before it fades.
  const power = keys([0, 0], [0.06, 1], [0.22, 0.94], [0.60, 0.84], [0.82, 0.52], [0.98, 0]);
  const arrive = keys([0, 0.04], [0.10, 0.45], [0.30, 1], [1, 1]);
  const beamAlpha = keys([0, 0], [0.06, 1], [0.64, 0.96], [0.84, 0.62], [0.99, 0]);
  const crownGrow = keys([0, 0.22], [0.07, 1], [0.80, 1], [0.95, 0.58], [1, 0]);
  const crownLit = keys([0, 0], [0.14, 0], [0.32, 1], [0.72, 0.88], [0.94, 0.35], [1, 0]);
  const dappleOpen = keys([0, 0], [0.14, 0], [0.34, 0.82], [0.50, 1], [0.82, 1], [0.97, 0]);
  const dappleAlpha = keys([0, 0], [0.16, 1], [0.82, 1], [0.98, 0]);
  const mistGrow = keys([0, 0], [0.24, 1], [0.78, 1], [0.97, 0]);

  // The treetops: a grove of domed crowns placed in x (right), depth (away) and height.
  const n = Math.max(3, Math.min(5, Math.round(crowns)));
  const backCount = Math.ceil(n / 2);
  const frontCount = n - backCount;
  const grove: Crown[] = [];
  for (let i = 0; i < n; i += 1) {
    const isBack = i < backCount;
    const rowIndex = isBack ? i : i - backCount;
    const rowCount = isBack ? backCount : frontCount;
    const lane = rowCount === 1 ? 0 : (rowIndex / (rowCount - 1)) * 2 - 1;
    const rowSpan = isBack ? 0.74 : 0.88;
    const cx = (lane * rowSpan + fx.rand.range(-0.07, 0.07)) * spread * k;
    const away = ((isBack ? 0.40 : -0.34) + fx.rand.range(-0.10, 0.10)) * k;
    const r = ((isBack ? 0.60 : 0.52) + 0.14 * fx.rand.next()) * crownSize * k;
    const cy = ((isBack ? -0.12 : -0.36) - 0.06 * lane * lane + fx.rand.range(-0.05, 0.05)) * k;
    // The 30-degree flat view lifts a height by 0.866 and depth by 0.5, so undo that to land the crown on cy.
    const base = (cy - 0.5 * away - 0.183 * r) / 0.866;
    grove.push({ cx, away, base, cy, r, phase: fx.rand.range(0, TAU), front: !isBack });
  }
  grove.sort((a, b) => b.away - a.away);

  // 1. Mist held below the canopy: a ray-marched damp volume with a wavy 2D fallback.
  const crest = 0.32 + 0.5 * Math.min(1.1, mist);
  fx.volume({
    name: 'mist', material: 'steam', fallback: mistBank,
    dur: DUR, pos: [0, -1.08 * k],
    size: [u => 1.78 * spread * k * mistGrow(u), u => 0.52 * k * mistGrow(u)],
    thickness: 0.85, density: 1.0 + 0.4 * Math.max(0, mist - 0.35),
    turbulence: 0.72, flow: 0.34,
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.14 : 0,
    alpha: 1,
    p: { crest: clamp01(crest), drift: u => u * 2.6 * still, wisp: 0.75 },
  });
  fx.field({
    name: 'mist', sprite: 'puff',
    count: Math.max(1, Math.round(28 * mist * fx.intensity)), emit: 1.6, life: [0.65, 1.0],
    from3d: { shape: 'box', w: 2.25 * spread * k, h: 0.28, d: 0.9, at: [0, -1.02 * k, 0] },
    speed: [0.06, 0.34 * still], drag: 1.1, gravity: -0.26 * still,
    size: [0.15 * (0.72 + 0.35 * mist) * k, 0.31 * (0.72 + 0.35 * mist) * k],
    sizeOver: keys([0, 0.15], [0.2, 0.85], [0.62, 1], [1, 0]),
    alpha: soft ? 0.55 : 1,
    alphaOver: keys([0, 0], [0.16, 1], [0.66, 0.85], [1, 0]),
    flow: { strength: 0.2 * still, scale: 0.65, scroll: 0.7, z: 0.06 },
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.14 : 0,
  });

  // 2. The sunbeam: slanted shafts passing behind the crowns and dropping into the mist.
  fx.shape(sunShaft, {
    name: 'sunbeam', dur: DUR, pos: [0.03, 0.05], size: [2.1, 2.05],
    color: 'gold', color2: 'core', color3: 'core', alpha: beamAlpha, glow: 0.62,
    p: {
      beams: Math.round(beams), breadth, slant, fan,
      arrive: u => arrive(u),
      energy: u => power(u),
      sway: u => (calm ? 0.4 : 1) * 0.32 * Math.sin(TAU * u * 1.4 + 0.7) * (1 - u),
    },
  });

  // 3. The treetop crowns: real domes in space, with a leafy crown shape as the flat fallback.
  for (const c of grove) {
    // Front crowns wear the second colour as their lit face, back crowns the main one: a two-tone grove.
    const skin = c.front ? 'secondary' : 'primary';
    const shade = c.front ? 'primary' : 'secondary';
    fx.mesh({
      name: 'canopy', geometry: 'dome', count: 1,
      dur: DUR, pos: [c.cx, c.away, c.base],
      size: u => c.r * crownGrow(u),
      variation: 0.12, rim: 0.92, emissive: 0.06,
      color: skin, color2: shade, color3: 'accent',
      fallback: {
        shape: leafCrown,
        spec: {
          name: 'canopy', dur: DUR, pos: [c.cx, c.cy],
          size: [u => c.r * 1.06 * crownGrow(u), u => c.r * 1.02 * crownGrow(u)],
          color: skin, color2: shade, color3: 'accent', glow: 0.1,
          p: { phase: c.phase, bump: 0.55, lit: u => crownLit(u), leaves: 0.9 },
        },
      },
    });
  }

  // 4. The dappled light thrown across the wet crown tops, lying on the canopy plane.
  fx.shape(leafDapple, {
    name: 'dapple', space: 'ground', dur: DUR, pos: [0, -0.02], size: [2.05, 0.62],
    color: 'gold', color2: 'core', color3: 'accent', alpha: dappleAlpha, glow: 0.55,
    p: {
      open: u => dappleOpen(u),
      patches: Math.min(8, Math.round(dapples)),
      spread, flicker: u => u * 5.2 * still, salt: fx.rand.range(0, 1),
    },
  });

  // 5. Wet glints on the sunlit leaves: beads catching the beam, scattered in 3D over the crown tops.
  fx.field({
    name: 'glints', sprite: 'flare',
    count: Math.max(1, Math.round(glints * fx.intensity)),
    at: 0.10, emit: 1.72, life: [0.34, 0.66],
    from3d: { shape: 'box', w: 2.15 * spread * crownSize * k, h: 0.32 * crownSize * k, d: 0.95 * k, at: [0, 0.16 * k, 0] },
    speed: [0.03, 0.26 * still], drag: 1.5,
    size: [0.06 * k, 0.13 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.42, 0.35], [0.68, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.44, 0.45], [0.7, 0.9], [1, 0]),
    flow: { strength: 0.14 * still, scale: 0.5, scroll: 0.6, z: 0.06 },
    color: ['core', 'accent', 'primary'],
    glow: 0.92,
  });

  // 6. Droplets shaken loose from the wet crowns, falling glistening into the mist.
  fx.field({
    name: 'droplets', sprite: 'drop',
    count: Math.max(1, Math.round(drops * fx.intensity)),
    at: 0.26, emit: 1.32, life: [0.5, 0.82],
    from3d: { shape: 'box', w: 2.3 * spread * k, h: 0.3 * k, d: 0.9 * k, at: [0, 0.14 * k, 0] },
    dir: -Math.PI / 2, spread: 0.85, speed: [0.15, 0.75 * (calm ? 0.6 : 1)],
    gravity: 5.4 * (calm ? 0.72 : 1), drag: 0.35,
    size: [0.06 * k, 0.1 * k], aspect: [1.05, 1.5],
    sizeOver: keys([0, 0.45], [0.12, 1], [0.82, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
  });

  // 7. Dust motes drifting down inside the beam cone, following its lean through the air.
  const lean = Math.atan(0.42 * slant);
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.max(1, Math.round(dust * fx.intensity)),
    at: 0.04, emit: 1.64, life: [0.45, 0.9],
    from3d: { shape: 'cone', r: 0.5 * breadth, h: 3.2, at: [0.03 + 0.84 * slant, 2.0, 0] },
    dir: -(Math.PI / 2 + lean), spread: 0.22,
    speed: [0.12, 0.62], drag: 0.85,
    size: [0.034 * k, 0.068 * k],
    sizeOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.68, 0.8], [1, 0]),
    flow: { strength: 0.22 * still, scale: 0.55, scroll: 0.8, z: 0.1 },
    color: ['core', 'gold', 'primary'],
    glow: 0.72,
  });

  fx.sound('shimmer', { at: 0.08, pitch: 1.22, volume: 0.22 });
  fx.sound('sparkle', { at: 0.28, pitch: 1.1, volume: 0.16 });
  fx.sound('drip', { at: 1.05, pitch: 1.35, volume: 0.12 });
}

export default defineEffect({
  id: 'light.sunbeam-wet-treetops',
  title: 'Sunbeam hitting wet treetops',
  category: 'light',
  use: 'Play over a cluster of wet treetops when a break in the clouds lets a shaft of sunlight catch the soaked leaves and the mist below.',
  find: {
    en: [
      'sunbeam hitting wet treetops', 'sunlight catching wet leaves', 'sun shaft on rainy treetops',
      'wet canopy sunbreak', 'god rays through wet trees', 'glinting wet leaves in sunlight',
    ],
    zh: ['阳光照在湿润的树梢', '雨后的树梢阳光', '光束穿过湿润树冠', '湿叶上的阳光', '林间阳光洒在湿树梢'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once',
  duration: DUR,
  extent: 2.14,
  extentMax: 2.34,
  center: [0.04, 0.05],
  kind: 'lightcast',
  objects: ['canopy'],
  params: {
    beams: { default: 3, min: 1, max: 5, about: 'Number of separate shafts of sunlight slanting down.' },
    breadth: { default: 1, min: 0.6, max: 1.4, about: 'Width of each shaft of sunlight.' },
    slant: { default: 0.55, min: 0.2, max: 0.85, about: 'Sideways lean of the shafts as they fall.' },
    fan: { default: 1, min: 0.5, max: 1.25, about: 'How widely the shafts spread apart across the treetops.' },
    crowns: { default: 5, min: 3, max: 5, about: 'Number of treetop crowns in the cluster.' },
    spread: { default: 1, min: 0.62, max: 1.32, about: 'Half-width of the treetop cluster.' },
    crownSize: { default: 1, min: 0.72, max: 1.22, about: 'Size of each treetop crown.' },
    dapples: { default: 7, min: 4, max: 8, about: 'Number of leaf-shaped patches of sunlight on the crowns.' },
    glints: { default: 46, min: 18, max: 84, about: 'Wet glints sparkling on the sunlit leaves.' },
    drops: { default: 26, min: 8, max: 48, about: 'Droplets shaken loose from the wet leaves.' },
    mist: { default: 0.8, min: 0.35, max: 1.2, about: 'Thickness of the mist held under the canopy.' },
    dust: { default: 32, min: 12, max: 64, about: 'Motes drifting down inside the beam.' },
  },
  variants: {
    drizzle: {
      about: 'A thin cool shaft picks out heavy drizzle dripping off dark soaked crowns.',
      colors: ['#8fc7ff', '#3c6fd6', '#bfe7ff', '#f2fbff'], speed: 1.1,
      params: { beams: 2, breadth: 0.78, drops: 46, glints: 70, mist: 1.0, dapples: 5, dust: 26 },
    },
    goldenHour: {
      about: 'A broad warm beam floods a wide low canopy with golden dapple and only a few drips.',
      colors: ['#ffb23e', '#ff7a1a', '#ffe08a', '#fffbe6'], speed: 0.82,
      params: { beams: 4, breadth: 1.3, slant: 0.7, crowns: 5, spread: 1.18, dapples: 8, drops: 12, glints: 40, mist: 0.6, dust: 48 },
    },
    bareCanopy: {
      about: 'Only the light, mist and falling drops draw, ready to play over a game\'s own trees.',
      parts: { canopy: { off: true } },
      params: { beams: 4, breadth: 1.15, mist: 0.9, dapples: 6, glints: 34 },
    },
    monsoon: {
      about: 'Five sharp shafts strike a heaving wide canopy as glittering rain spills from every leaf.',
      speed: 1.12,
      params: { beams: 5, breadth: 1.1, crowns: 5, spread: 1.24, glints: 84, drops: 48, mist: 1.2, dust: 56 },
    },
    tiny: {
      about: 'A compact single-cluster treetop catches one quick narrow beam.',
      scale: 0.62, speed: 1.25,
      params: { crowns: 3, spread: 0.62, crownSize: 0.72, beams: 1, breadth: 0.7, glints: 22, drops: 10, dapples: 4, dust: 14 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
