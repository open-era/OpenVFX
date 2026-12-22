import { defineEffect, keys, clamp01, TAU, type Fx, type Role } from '../../core/index.ts';
import { scarfFringe, scarfKnot, scarfShadow } from '../../shapes/knitted-scarf.ts';

type Knobs = 'length' | 'width' | 'gust' | 'drop' | 'bow' | 'curl' | 'gusts' | 'ribWidth' | 'stripes' | 'tassels';

const POST_X = -2.05;
const POST_H = 1.78;
const ANCHOR_Y = 1.46;
const SX = 0.2;
const SHX = 2.55;
const SHA = 1.15;
const RIB_FRACTIONS = [-0.38, -0.15, 0.15, 0.38] as const;

/** A turned wooden gatepost with a collar and a rounded cap, standing on the ground. */
const POST_SOLID = {
  kind: 'lathe' as const, segments: 12,
  profile: [[0.125, 0], [0.125, 0.045], [0.082, 0.075], [0.068, 0.115], [0.062, 0.55], [0.060, 0.80],
    [0.085, 0.85], [0.110, 0.895], [0.112, 0.945], [0.080, 0.985], [0.038, 1], [0, 1]] as const,
};

function display(calm: boolean) {
  return function build(fx: Fx<Knobs>) {
    const { length, width, gust, drop, bow, curl, gusts, ribWidth, stripes, tassels } = fx.p as Record<Knobs, number>;
    const motion = calm ? 0.3 : 1;
    const cycles = Math.round(gusts);
    const stripeCount = Math.round(stripes);
    const ph1 = fx.rand.angle();
    const ph2 = fx.rand.angle();
    const swayPh = fx.rand.angle();
    const anchorX = POST_X + 0.10;
    const tasselLen = tassels;

    // The scarf streams out from the tie post in space: a wave climbs its length in height and a second wave
    // runs through its depth, while a steady bow pushes the middle toward the viewer. Both ends are pinned: the
    // anchor to the post, the free end trailing where the wind leaves it.
    const clothAt = (s: number, u: number): [number, number, number] => {
      const env = 0.05 + 0.95 * s;
      const x = anchorX + length * s;
      const y = ANCHOR_Y - drop * Math.pow(s, 1.5)
        + gust * motion * env * Math.sin(TAU * (cycles * u - 1.85 * s) + ph1);
      const z = s * (bow * (0.35 + 0.65 * s) * Math.sin(Math.PI * Math.min(1, s * 0.9))
        + curl * Math.sin(TAU * (cycles * u - 1.2 * s) + ph2));
      return [x, y, z];
    };
    const tangentAt = (s: number, u: number): [number, number, number] => {
      const a = clothAt(Math.max(0, s - 0.015), u);
      const b = clothAt(Math.min(1, s + 0.015), u);
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const d = Math.hypot(dx, dy, dz) || 1;
      return [dx / d, dy / d, dz / d];
    };
    // A point `off` units across the band from its centreline, perpendicular to the band in the plane of the cloth.
    const bandPoint = (s: number, u: number, off: number): [number, number, number] => {
      const p = clothAt(s, u);
      if (off === 0) return p;
      const a = clothAt(Math.max(0, s - 0.015), u);
      const b = clothAt(Math.min(1, s + 0.015), u);
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const m = Math.hypot(dx, dy) || 1;
      return [p[0] - (dy / m) * off, p[1] + (dx / m) * off, p[2]];
    };

    const vanish = keys([0, 1], [0.48, 1], [0.80, 0]);
    const vanishLate = keys([0, 1], [0.42, 1], [0.70, 0]);

    // The shadow the post and the scarf cast on the floor follows the same depth curve and sway.
    const postOff = fx.partOff('post');
    fx.shape(scarfShadow, {
      name: 'shadow', space: 'ground', pos: [SX, 0, 0.012], size: [SHX, SHA],
      color: 'dark', glow: 0, alpha: 0.27,
      p: {
        postU: (POST_X - SX) / SHX, postRx: postOff ? 0 : 0.24 / SHX, postRy: 0.26 / SHA,
        x0: (anchorX - 0.02 - SX) / SHX, x1: (anchorX + length + tasselLen + 0.02 - SX) / SHX,
        thick: (width * 0.34 + 0.04) / SHA, zbow: bow / SHA, zcurl: curl / SHA,
        cycles, phase: ph2,
      },
      close: { size: vanish },
    });

    // The turned wooden post the scarf is tied to.
    fx.mesh({
      name: 'post', geometry: POST_SOLID, size: POST_H, pos: [POST_X, 0, 0],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.08,
      close: { size: vanish },
      fallback: 'none',
    });

    // The knitted cloth itself, built from parallel ribbons that ride one 3D centreline: a deep wool base, four
    // chunky raised ribs in alternating tones, a braided cable down the middle and stripe bands near the end.
    fx.ribbon({
      name: 'scarf', segments: 30, width, taper: () => 1, glow: 0,
      path: (s: number, u: number) => bandPoint(s, u, 0), color: 'secondary', close: { size: vanish, alpha: vanish },
    });
    const ribCols: readonly Role[] = ['secondary', 'primary', 'primary', 'secondary'];
    for (let i = 0; i < RIB_FRACTIONS.length; i++) {
      const off = RIB_FRACTIONS[i]! * width;
      fx.ribbon({
        name: 'scarf', segments: 28, width: width * ribWidth, taper: () => 1, glow: 0,
        path: (s: number, u: number) => bandPoint(s, u, off),
        color: ribCols[i]!, close: { size: vanish, alpha: vanish },
      });
    }
    // The twisted cable braid: one cord whose width swells and pinches along the band.
    fx.ribbon({
      name: 'scarf', segments: 48, width: width * 0.15, glow: 0,
      taper: (s: number) => 0.60 + 0.40 * Math.abs(Math.sin(s * Math.PI * 16)),
      path: (s: number, u: number) => bandPoint(s, u, 0), color: 'accent', close: { size: vanish, alpha: vanish },
    });
    // Stripe bands knitted across the free end of the scarf.
    const stripeBands = [[0.885, 0.925], [0.80, 0.845], [0.055, 0.09]] as const;
    for (let j = 0; j < stripeBands.length; j++) {
      if (j < stripeCount) {
        const band = stripeBands[j]!;
        fx.ribbon({
          name: 'scarf', segments: 10, width: width * 0.99, taper: () => 1, glow: 0,
          path: (s: number, u: number) => bandPoint(band[0] + (band[1] - band[0]) * s, u, 0),
          color: 'accent', close: { size: vanish, alpha: vanish },
        });
      }
    }

    // Tassel fringe at the free end, riding the end tangent in space.
    const fringe = (u: number) => {
      const end = clothAt(1, u);
      const tg = tangentAt(1, u);
      const root = -0.07;
      const x = end[0] + tg[0] * (root + tasselLen) * 0.5;
      const y = end[1] + tg[1] * (root + tasselLen) * 0.5;
      const z = end[2] + tg[2] * (root + tasselLen) * 0.5;
      return { mid: [x, y, z] as [number, number, number], half: (tasselLen - root) * 0.5, rot: Math.atan2(tg[1], tg[0]) };
    };
    fx.shape(scarfFringe, {
      name: 'scarf', pos: (u: number) => fringe(u).mid,
      facing: 'camera', size: [(u: number) => fringe(u).half, width * 0.5],
      rot: (u: number) => fringe(u).rot,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { strands: 8, phase: swayPh, sway: motion },
      close: { size: vanishLate },
    });

    // The knitted band tied around the post, in front of the post shaft.
    fx.shape(scarfKnot, {
      name: 'scarf', pos: [POST_X + 0.01, ANCHOR_Y, 0.13], facing: [0, 0, 1],
      size: [0.19, 0.31], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ribs: 3, rows: 2.2, phase: swayPh },
      close: { size: vanish },
    });

    // Two thin gust streaks sweep past the scarf through space, weaving in depth.
    for (let j = 0; j < 2; j++) {
      const yy = j === 0 ? 1.62 : 1.14;
      const zz = j === 0 ? -0.35 : 0.35;
      const pp = fx.rand.angle();
      fx.ribbon({
        name: 'drafts', segments: 26,
        head: (u: number) => clamp01(u * 1.7), tail: (u: number) => clamp01(u * 1.7 - 0.66),
        width: (u: number) => (j === 0 ? 0.062 : 0.05) * (0.82 + 0.18 * Math.sin(TAU * (u + 0.27 * j))),
        path: (s: number, u: number) => [
          -2.1 + 4.6 * s,
          yy + 0.2 * Math.sin(TAU * (1.2 * s - 0.8 * u) + pp) + 0.12 * (s - 0.5),
          zz + 0.5 * Math.sin(TAU * (0.9 * s - 0.55 * u) + pp * 1.4),
        ],
        taper: (s: number) => Math.sin(Math.PI * s) ** 0.7,
        color: ['secondary', 'primary', 'core'], alpha: 0.8, glow: 0.1,
        close: { size: vanish, alpha: vanish },
      });
    }

    // Downy fibres and specks of lint carried along in the breeze.
    fx.field({
      name: 'fluff', sprite: 'mote', rate: 8 * fx.intensity, life: [1.0, 2.0],
      from3d: { shape: 'box', at: [-0.5, 1.2, 0.35], w: 2.8, h: 0.8, d: 0.9 },
      dir: 0, spread: 0.45, speed: [0.6, 1.3], drag: 0.8, gravity: 0.4,
      size: [0.024, 0.055], aspect: [1.1, 1.8], rot: 'velocity', spin: [-1.5, 1.5],
      sizeOver: (u: number) => Math.sin(Math.PI * clamp01(u)),
      alphaOver: (u: number) => Math.sin(Math.PI * clamp01(u)),
      color: ['core', 'accent'], glow: 0.5,
      flow: { strength: 0.22, scale: 0.9, scroll: 0.7, z: 0.14 },
      close: { size: keys([0, 1], [0.32, 0]) },
    });

    fx.sound('wind', { loop: true, volume: 0.34, pitch: 0.9 });
  };
}

export default defineEffect({
  id: 'wind.knitted-scarf',
  category: 'wind',
  title: 'Knitted scarf blowing in breeze',
  use: 'Place at the foot of a fence post or hook outdoors when a breeze catches a knitted scarf tied around it and streams it downwind.',
  find: {
    en: ['knitted scarf blowing in breeze', 'wool scarf streaming in the wind', 'scarf tied to a post flapping in wind', 'ribbed knitted scarf waving', 'fringed scarf in a gust'],
    zh: ['针织围巾在微风中飘动', '随风飘动的针织围巾', '挂在柱子上的围巾随风飘', '毛线围巾被风吹起', '针织围巾流苏飘扬'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 4, attack: 0, release: 0.6,
  center: [0.22, 1.12], extent: 2.5, extentMax: 2.75,
  kind: 'strips', objects: ['post'],
  params: {
    length: { default: 3.5, min: 2.5, max: 4.2, about: 'Reach of the knitted cloth from the post to its free end.' },
    width: { default: 0.6, min: 0.42, max: 0.72, about: 'Width of the knitted scarf.' },
    gust: { default: 0.3, min: 0.15, max: 0.45, about: 'Height of the wind waves travelling down the scarf.' },
    drop: { default: 0.36, min: 0.05, max: 0.56, about: 'How far the free end hangs below the tie on the post.' },
    bow: { default: 0.65, min: 0.15, max: 1.0, about: 'How far the scarf bows out toward the viewer in space.' },
    curl: { default: 0.3, min: 0.08, max: 0.5, about: 'How deeply the depth wave swings the scarf toward and away from the viewer.' },
    gusts: { default: 2, min: 1, max: 3, about: 'Wind waves passing along the scarf in one period.' },
    ribWidth: { default: 0.21, min: 0.12, max: 0.32, about: 'Width of each raised knitted rib as a share of the scarf width.' },
    stripes: { default: 2, min: 0, max: 3, about: 'Stripe bands knitted into the scarf; 0 for a plain scarf.' },
    tassels: { default: 0.26, min: 0.1, max: 0.42, about: 'Length of the fringe tassels at the free end.' },
  },
  variants: {
    chunky: { about: 'A broad, short cable-knit scarf in crimson and cream that swings in one slow wave.', colors: ['#c62f3e', '#6d1b2a', '#f2dcae'], params: { length: 2.9, width: 0.7, gust: 0.28, drop: 0.28, bow: 0.5, curl: 0.2, gusts: 1, ribWidth: 0.29, stripes: 2, tassels: 0.36 } },
    frost: { about: 'A long pale blue scarf whips fast on steep waves in a stiff winter wind.', colors: ['#bfe6ff', '#4c7fb8', '#ffffff'], params: { length: 4.1, width: 0.54, gust: 0.42, drop: 0.14, bow: 0.85, curl: 0.42, gusts: 3, ribWidth: 0.16, stripes: 3, tassels: 0.3 }, speed: 1.2 },
    mini: { about: 'A small red patterned scarf on a quiet day with no gust streaks or fluff.', colors: ['#e8553c', '#7a2226', '#ffd777'], params: { length: 2.55, width: 0.46, gust: 0.2, drop: 0.42, bow: 0.35, curl: 0.15, gusts: 1, ribWidth: 0.18, stripes: 1, tassels: 0.42 }, parts: { drafts: { off: true }, fluff: { off: true } } },
  },
  build: display(false),
  reduced: display(true),
});
