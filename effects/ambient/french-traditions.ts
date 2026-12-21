import { bump, clamp01, defineEffect, ease, fade, ramp } from '../../core/index.ts';
import { loafBlade, loafEars, scoredLoaf } from '../../shapes/ambient-scored-loaf.ts';

type Param = 'scores' | 'bladeAngle' | 'bloom' | 'cutLength' | 'loafSize' | 'steam' | 'rise' | 'crumbs';

const RAD = Math.PI / 180;
/** The loaf's half-width in units at loafSize 1: the quad is this wide on each side of the middle, and half as tall. */
const HALF = 1.5;
/** Shares of the duration: the blade draws its cuts from CUT0 to CUT1, the cuts open from OPEN0 to OPEN1, the loaf leaves from LEAVE. */
const CUT0 = 0.1;
const CUT1 = 0.42;
const OPEN0 = 0.3;
const OPEN1 = 0.72;
const LEAVE = 0.88;

export default defineEffect({
  id: 'ambient.french-traditions',
  title: 'Scored loaf',
  category: 'ambient',
  kind: 'deform',
  objects: ['loaf', 'ears', 'blade'],
  use: 'A baker scores a loaf: a blade draws slanted cuts across the crust, each opens into a golden ear and steam rises. Play it over a loaf, a bakery scene or a cooking step.',
  find: {
    en: ['scored loaf', 'bread scoring', 'baguette', 'baker', 'bread ear', 'bakery', 'bread steam', 'crust cuts', 'sourdough'],
    zh: ['划刀面包', '法棍', '面包师', '烘焙', '面包裂口', '蒸汽'],
  },
  events: ['pickup.item', 'reward.big'],
  timing: 'once',
  duration: 2.6,
  extent: 2.2,
  center: [0, 0.9],
  extentMax: 2.4,
  params: {
    scores: { default: 3, min: 1, max: 5, about: 'How many cuts the blade draws across the loaf. Rounded to a whole number.' },
    bladeAngle: { default: 30, min: 12, max: 60, about: 'How slanted the cuts are, in degrees from the loaf\'s long side: low is a shallow slash, high nearly across.' },
    bloom: { default: 1, min: 0.4, max: 1.3, about: 'How high each golden ear lifts along its cut.' },
    cutLength: { default: 0.6, min: 0.35, max: 0.9, about: 'How long each cut is, as a share of the loaf\'s half-width.' },
    loafSize: { default: 1, min: 0.7, max: 1.5, about: 'Size of the loaf: 1 is about three units long.' },
    steam: { default: 18, min: 0, max: 40, about: 'How many puffs of steam rise out of the cuts; 0 for none.' },
    rise: { default: 1, min: 0.5, max: 2, about: 'How high the steam climbs above the loaf, as a share of the usual height.' },
    crumbs: { default: 14, min: 0, max: 24, about: 'How many crumbs of crust spring out as the cuts open; 0 for none.' },
  },
  variants: {
    rustic: {
      about: 'A rustic country loaf: more cuts, a darker crust, brown crumbs and deep golden ears.',
      colors: ['#c98f4f', '#a87038', '#e0a030', '#fff0cf'], params: { scores: 5, bladeAngle: 20, bloom: 1.2 },
    },
    mini: {
      about: 'A small bread roll: two cuts, a light puff of steam and a fast hand.',
      scale: 0.65, speed: 1.3, params: { scores: 2, steam: 8, crumbs: 5 },
    },
    steamy: {
      about: 'Fresh from a hot oven: a thick cloud of steam climbing high above shallow, wide-open cuts.',
      params: { steam: 40, rise: 1.7, bloom: 0.7, crumbs: 0 },
    },
    quiet: {
      about: 'Just the loaf and its ears: no blade, no steam and no crumbs.',
      parts: { blade: { off: true }, steam: { off: true }, crumbs: { off: true } },
    },
    softCurd: {
      about: 'A steel blade scores four parallel lines in soft, milky curd.',
      colors: ['#f4f3ee', '#868477', '#c6c5b8', '#467ba1'],
      speed: 0.8, params: { scores: 4, bladeAngle: 60, cutLength: 0.52, loafSize: 1.35, bloom: 0.4, crumbs: 0, steam: 0 },
      parts: { ears: { off: true } },
    },
  },
  source: 'french-traditions/scored-lattice',
  build(fx) {
    const { scores: count, bladeAngle, bloom, cutLength, loafSize: S, steam, rise, crumbs } = fx.p as Record<Param, number>;
    const n = fx.intensity;
    const W = HALF * S;
    const base = 0.38 * W;
    const dur = fx.duration;
    const scores = Math.round(count);
    const geometry = { n: scores, ang: bladeAngle * RAD, len: cutLength, bloom };
    const cutTime = (u: number): number => clamp01((u - CUT0) / (CUT1 - CUT0));
    const openAmount = (u: number): number => ease.smooth(clamp01((u - OPEN0) / (OPEN1 - OPEN0)));
    // The loaf comes in with a pop and goes in the last moments by shrinking, which flat themes draw with no ghost.
    const pop = (u: number): number => ease.outCubic(clamp01(u / 0.08)) * (1 - ease.in(clamp01((u - LEAVE) / (1 - LEAVE))));
    const size = [(u: number): number => W * pop(u), (u: number): number => 0.5 * W * pop(u)] as const;

    // Round the crust back from the scoring face in progressively smaller elliptical rings.
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const sides = 32;
    const thickness = fx.rand.range(0.23, 0.27);
    const profile = [[-1, 0.92], [-0.78, 0.97], [-0.42, 1], [0.12, 1], [0.62, 0.88], [0.9, 0.56], [1, 0.24]] as const;
    for (let j = 0; j < profile.length; j++) {
      const [away, r] = profile[j]!;
      const prev = profile[j - 1] ?? [-1, 0];
      const nextRing = profile[j + 1] ?? [1, 0];
      const span = (nextRing[0] - prev[0]) * thickness;
      const ny = prev[1] - nextRing[1];
      for (let k = 0; k < sides; k++) {
        const a = k * Math.PI * 2 / sides;
        const nx = span * Math.cos(a) / 0.94;
        const nz = span * Math.sin(a) / 0.36;
        const length = Math.hypot(nx, ny, nz);
        normals.push(nx / length, ny / length, nz / length);
        positions.push(0.94 * r * Math.cos(a), away * thickness, 0.36 * r * Math.sin(a) - 0.02);
        const i = j * sides + k;
        const next = j * sides + (k + 1) % sides;
        if (j > 0) indices.push(i - sides, i, next, i - sides, next, next - sides);
      }
    }
    const back = (profile.length - 1) * sides;
    for (let i = 1; i < sides - 1; i++) indices.push(0, i, i + 1, back, back + i + 1, back + i);
    fx.mesh({
      name: 'loaf', geometry: { kind: 'custom', positions, normals, indices }, size: size[0], pos: [0, 0, base],
      color: 'primary', color2: 'secondary', color3: 'accent', fallback: 'none',
    });
    const face = (u: number): number => W * pop(u) * (thickness + 0.002);
    fx.shape(scoredLoaf, {
      name: 'loaf', size, color: 'primary', color2: 'accent', color3: 'secondary',
      facing: 'upright', pos: u => [0, base, face(u)],
      p: { ...geometry, t: cutTime, open: openAmount },
    });
    fx.shape(loafEars, {
      name: 'ears', size, color: 'gold', color2: 'core',
      facing: 'upright', pos: u => [0, base, face(u) + W * pop(u) * (0.002 + 0.052 * bloom * openAmount(u))],
      p: { ...geometry, t: cutTime, open: openAmount },
    });
    // The blade lives only while it draws.
    fx.shape(loafBlade, {
      name: 'blade', at: dur * CUT0, dur: dur * (CUT1 - CUT0), size: [W, 0.5 * W], color: 'core',
      facing: 'upright', pos: [0, base, W * (thickness + 0.007)],
      p: { ...geometry, t: (u) => u, open: 0 },
    });

    // Steam escaping the cuts: soft puffs that climb, widen and thin out. A buoyant lift (negative gravity), so a game's
    // wind and gravity reach it.
    if (steam >= 1) {
      fx.sprites({
        name: 'steam', sprite: 'puff', at: dur * (OPEN0 + 0.02), count: steam * n, emit: 0.6, life: [0.8, 1.1],
        depthOffset: p => W * (thickness + (p.r[3] - 0.5) * 0.56 * p.u),
        from: { shape: 'line', from: [-0.55 * W, base + 0.2 * W], to: [0.55 * W, base + 0.3 * W] }, dir: Math.PI / 2, spread: 0.6,
        speed: [0.3 * rise, 0.7 * rise], drag: 0.5, gravity: -0.5 * rise, size: [0.15, 0.26],
        sizeOver: ramp(0.6, 1.5, ease.out), rot: [0, 6.28], wobble: { amp: 0.12, freq: 1.4 },
        color: ['core', 'core', 'secondary'], alpha: 0.6, alphaOver: bump(0.3), glow: 0.1,
      });
    }
    // Crumbs of crust thrown out as the cuts open.
    if (crumbs >= 1) {
      fx.sprites({
        name: 'crumbs', sprite: 'mote', at: dur * (OPEN0 + 0.02), count: crumbs * n, emit: 0.35, life: [0.4, 0.7],
        depthOffset: p => W * (thickness + (p.r[3] - 0.24) * 0.61 * p.u),
        from: { shape: 'line', from: [-0.5 * W, base + 0.15 * W], to: [0.5 * W, base + 0.25 * W] }, dir: Math.PI / 2, spread: 2.2,
        speed: [0.6, 1.8], drag: 1.2, gravity: 6, size: [0.05, 0.09], sizeOver: fade(0.1, 0.5),
        color: ['accent', 'accent', 'primary'], glow: 0.2,
      });
    }

    for (let i = 0; i < scores; i += 1) {
      fx.sound('slash', { at: dur * (CUT0 + ((CUT1 - CUT0) * i) / scores), pitch: 0.85 });
    }
    fx.sound('rise', { at: dur * OPEN0, pitch: 1.2 });
  },
});
