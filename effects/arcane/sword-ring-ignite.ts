import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { swordAura } from '../../shapes/sword-aura.ts';

type Knob = 'count' | 'spacing' | 'height' | 'pivot' | 'stepTime' | 'glowSize' | 'sparks' | 'reverse';

/** Whole play length in seconds. */
const DUR = 3;
/** Seconds before the first sword lights up. */
const FIRST = 0.32;
/** Seconds a sword takes to charge before its flash. */
const CHARGE = 0.34;
/** Seconds the pivot turn takes, starting a little before the flash. */
const TURN = 0.38;
/** Seconds before the flash when the turn starts. */
const TURN_LEAD = 0.3;
/** Time when the lit swords begin to sink into the floor. */
const SINK = 2.4;
/** Seconds the closing sink takes. */
const SINK_TIME = 0.5;

/** Sword silhouette, planted point-down: [right, up] from the point at 0 to the pommel at 1. */
const SWORD_OUTLINE: Vec2[] = [
  [-0.016, 0], [0.016, 0],
  [0.064, 0.33], [0.06, 0.6], [0.054, 0.695],
  [0.195, 0.712], [0.215, 0.732], [0.215, 0.772], [0.195, 0.792],
  [0.034, 0.782], [0.028, 0.86], [0.032, 0.905], [0.058, 0.928], [0.07, 0.955], [0.056, 0.982], [0.028, 0.998],
  [0, 1],
  [-0.028, 0.998], [-0.056, 0.982], [-0.07, 0.955], [-0.058, 0.928], [-0.032, 0.905], [-0.028, 0.86],
  [-0.034, 0.782],
  [-0.195, 0.792], [-0.215, 0.772], [-0.215, 0.732], [-0.195, 0.712],
  [-0.054, 0.695], [-0.06, 0.6], [-0.064, 0.33],
];
/** The sword as a solid: tapered blade, crossguard, grip and pommel, beveled and thick enough to turn. */
const SWORD = { kind: 'extrude' as const, outline: SWORD_OUTLINE, depth: 0.07, bevel: 0.007 };

interface SwordSpot {
  px: number;
  away: number;
  rank: number;
  ignite: number;
  rotBase: number;
}

/** One ring of solid swords that pivot on their points and light up blade by blade. `calm` is reduced motion. */
function ringOfSwords(fx: Fx<Knob>, calm: boolean): void {
  const { count, spacing, height, pivot, stepTime, glowSize, sparks, reverse } = fx.p;
  const n = Math.max(2, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration || DUR;
  const H = height * k;
  const R = (spacing * k) / (2 * Math.sin(Math.PI / n));
  const gs = glowSize * k;
  const mid = H * 0.58;
  const sparkCount = Math.max(2, Math.round(sparks * fx.intensity * (calm ? 0.55 : 1)));
  const lean = (calm ? 0.09 : 0.22) * (0.6 + 0.4 * pivot / 1.05);
  // Flat themes (toon, pixel) paint solid shapes: their glow and pool stay opaque and end by shrinking, not by fading.
  const flat = fx.look.solid > 0;

  // Seeded orientation of the ring and a little uneven spacing, so no two plays are one picture.
  const theta0 = -TAU * 0.375 + fx.rand.range(0, TAU / n);
  const spots: SwordSpot[] = [];
  for (let i = 0; i < n; i += 1) {
    const theta = theta0 - (i * TAU) / n + fx.rand.range(-0.11, 0.11);
    spots.push({
      px: Math.cos(theta) * R,
      away: Math.sin(theta) * R,
      rank: reverse > 0.5 ? n - 1 - i : i,
      ignite: FIRST + (reverse > 0.5 ? n - 1 - i : i) * stepTime,
      rotBase: Math.PI / 2 - theta,
    });
  }

  const charge = (t: number, ignite: number): number => clamp01((t - (ignite - CHARGE)) / CHARGE);
  const flash = (t: number, ignite: number): number => (t >= ignite ? Math.exp(-(t - ignite) / 0.2) : 0);
  const rise = (t: number): number => ease.outCubic(clamp01(t / 0.26));
  const sink = (t: number): number => 1 - ease.inCubic(clamp01((t - SINK) / SINK_TIME));
  const turnAt = (t: number, ignite: number): number => ease.inOut(clamp01((t - ignite + TURN_LEAD) / TURN));

  // 1. Light pools on the floor under each sword: they grow as the blade charges and flare as it lights.
  //    A ground layer sits at its own away depth; 0.75 keeps it under the planted point in both views.
  for (const s of spots) {
    fx.shape(disc, {
      name: 'pools', space: 'ground', at: 0, dur: D, pos: [s.px, s.away * 0.75],
      size: (u: number): number => {
        const t = u * D;
        const on = t >= s.ignite;
        const grow = on ? 0.68 + 0.45 * flash(t, s.ignite) : 0.28 * charge(t, s.ignite);
        return 0.52 * H * rise(t) * sink(t) * grow;
      },
      alpha: (u: number): number => {
        if (flat) return 0.95;
        const t = u * D;
        const on = t >= s.ignite;
        const a = on ? 0.58 + 0.32 * flash(t, s.ignite) : 0.26 * charge(t, s.ignite);
        return clamp01(a) * rise(t) * sink(t);
      },
      color: 'secondary', color2: 'primary', glow: 0.35,
      p: { radius: 0.82, hole: -0.1, bloom: 1 },
    });
  }

  // 2. The solid swords: planted point-down on the floor, pivoting about the vertical axis through the point.
  //    The steel keeps its role colours; the flash light and the aura above carry its ignition.
  for (const s of spots) {
    fx.mesh({
      name: 'swords', at: 0, dur: D, geometry: SWORD, pos: [s.px, s.away, 0], variation: 0,
      size: (u: number): number => {
        const t = u * D;
        return H * rise(t) * sink(t) * (t >= s.ignite ? 1 + 0.04 * flash(t, s.ignite) : 1);
      },
      rot: (u: number): number => s.rotBase + pivot * (0.5 - turnAt(u * D, s.ignite)),
      tilt: (u: number): number => lean * Math.sin(Math.PI * turnAt(u * D, s.ignite)),
      color: 'primary', color2: 'secondary', color3: 'core',
      emissive: 0.24, rim: 0.62, alpha: 1, fallback: 'none',
    });
    fx.light({
      name: 'glows', at: s.ignite, dur: 0.9, color: 'accent', pos: [s.px, mid],
      intensity: keys([0, 0], [0.1, 1.5], [0.45, 0.55], [1, 0]), radius: 2.4 * k,
    });
  }

  // 3. The aura around each blade: a soft halo in soft themes and a crisp ring in flat themes, swelling as the
  //    blade charges and bursting at its flash. Height splits the 2D and 3D projections so it stays on the blade.
  for (const s of spots) {
    fx.shape(swordAura, {
      name: 'glows', at: 0, dur: D,
      pos: (u: number): [number, number, number] => {
        const t = u * D;
        const rs = rise(t) * sink(t);
        return [s.px, (mid * 0.933 + 0.25 * s.away) * rs, -s.away];
      },
      size: (u: number): number => {
        const t = u * D;
        const rs = rise(t) * sink(t);
        const on = t >= s.ignite;
        const flick = calm || !on ? 1 : 1 + 0.05 * Math.sin(TAU * 1.4 * t + s.rank * 1.9);
        const g = on ? 0.7 + 0.55 * flash(t, s.ignite) : 0.3 * charge(t, s.ignite);
        return gs * rs * g * flick;
      },
      alpha: (u: number): number => {
        if (flat) return 0.95;
        const t = u * D;
        const on = t >= s.ignite;
        const a = on ? 0.6 + 0.36 * flash(t, s.ignite) : 0.24 * charge(t, s.ignite);
        return clamp01(a) * rise(t) * sink(t);
      },
      color: 'accent', color2: 'core', glow: 0.85,
      p: { radius: 0.95, power: 2.1, ring: 0.64, width: 0.1 },
    });
  }

  // 4. Sparks rising in space from each blade as it ignites, with the planar emitter for the 2D view.
  for (const s of spots) {
    fx.field({
      name: 'sparks', sprite: 'mote', at: s.ignite, emit: 0.05,
      count: sparkCount, life: [0.32, 0.68],
      from3d: { shape: 'sphere', at: [s.px, mid, -s.away], r: 0.11 * H },
      from: { shape: 'disc', at: [s.px, 0.5 * s.away + 0.866 * mid], r: 0.11 * H },
      speed: [0.7 * k, 2.1 * k], drag: 2.3, gravity: -0.9,
      size: [0.055 * k, 0.105 * k],
      sizeOver: flat ? keys([0, 1], [0.22, 0.9], [0.66, 0.78], [0.86, 0]) : keys([0, 1], [0.22, 0.88], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0.92], [0.16, 1], [0.6, 0.85], [1, 0]),
      spin: [-3.2, 3.2],
      color: ['core', 'accent', 'primary'], glow: calm ? 0.65 : 0.92,
    });
    fx.sound('chime', { at: s.ignite, pitch: 0.88 + 0.11 * s.rank, volume: 0.42 });
    fx.signal('ignite', s.ignite);
  }

  fx.feel({ at: FIRST + (n - 1) * stepTime, shake: calm ? 0.03 : 0.09 });
}

export default defineEffect({
  id: 'arcane.sword-ring-ignite',
  title: 'Swords turning and lighting in sequence',
  category: 'arcane',
  use: 'Play beneath a caster who summons a ring of planted swords: each blade pivots on its point and lights up one after another.',
  find: {
    en: [
      'swords turn and glow sequentially',
      'ring of swords lighting up one by one',
      'swords pivot and ignite in order',
      'blades light up in sequence around a circle',
      'enchanted sword circle ignition',
    ],
    zh: ['群剑依次旋转发光', '剑阵逐个点亮', '宝剑依次旋转亮起', '环形剑阵发光'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.65],
  extent: 2.1,
  extentMax: 3.5,
  kind: 'lamprow',
  objects: ['swords'],
  params: {
    count: { default: 4, min: 2, max: 4, about: 'Number of planted swords in the ring that pivot and light up in order.' },
    spacing: { default: 1.2, min: 1.05, max: 1.95, about: 'Distance between adjacent swords around the ring.' },
    height: { default: 1.45, min: 1.05, max: 1.95, about: 'Height of each solid sword from its planted point to the pommel, in units.' },
    pivot: { default: 1.05, min: 0.35, max: 2.4, about: 'How far each sword pivots about its planted point as it lights up, in radians.' },
    stepTime: { default: 0.4, min: 0.22, max: 0.56, about: 'Seconds between one sword lighting up and the next.' },
    glowSize: { default: 0.78, min: 0.5, max: 1.2, about: 'Reach of the glow halo around a lit blade.' },
    sparks: { default: 14, min: 6, max: 26, about: 'Sparks thrown up around each blade as it ignites.' },
    reverse: { default: 0, min: 0, max: 1, about: 'Ignition order around the ring: 0 lights it forwards, 1 lights it backwards.' },
  },
  variants: {
    twin: {
      about: 'Two tall swords pivot slowly and light one after the other with a sparse spray of sparks.',
      params: { count: 2, spacing: 1.05, height: 1.95, stepTime: 0.56, glowSize: 0.62, sparks: 6, pivot: 1.6 },
    },
    blaze: {
      about: 'A fast bright sweep: four short swords ignite in quick succession under wide halos and a heavy shower of sparks.',
      params: { count: 4, spacing: 1.35, height: 1.25, stepTime: 0.22, glowSize: 1.2, sparks: 26, pivot: 1.9 },
    },
    reverseRing: {
      about: 'The ring lights backwards from its last sword to its first, slowly and with a broad glow.',
      speed: 0.85,
      params: { reverse: 1, spacing: 1.05, height: 1.6, stepTime: 0.5, glowSize: 1.15, pivot: 0.6 },
    },
    gilded: {
      about: 'A gilded set of swords wreathed in warm gold light with plenty of sparks.',
      colors: ['#ffe08a', '#b8791f', '#ffc23c', '#fff6d8'],
      params: { height: 1.6, glowSize: 0.9, sparks: 22 },
    },
  },
  build(fx) { ringOfSwords(fx, false); },
  reduced(fx) { ringOfSwords(fx, true); },
});
