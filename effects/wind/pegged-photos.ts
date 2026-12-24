import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { peggedPhoto, photoShade } from '../../shapes/pegged-photos.ts';

type Knobs = 'count' | 'spacing' | 'height' | 'sag' | 'sway' | 'gusts' | 'flutter' | 'motes';

const DURATION = 6;
const LINE_Y = 1.98;
const ASPECT = 0.92;
const DEPTH = 0.26;
const LAG_STEP = 0.58;

const PALETTES: readonly [Role, Role, Role][] = [
  ['core', 'primary', 'secondary'],
  ['core', 'accent', 'primary'],
  ['core', 'secondary', 'accent'],
  ['core', 'primary', 'accent'],
  ['core', 'accent', 'secondary'],
];

/** Turned wooden line post: flared foot, slim shaft and a rounded cap below which the line is tied. */
function postSolid(): { kind: 'lathe'; profile: [number, number][]; segments: number } {
  return {
    kind: 'lathe',
    segments: 12,
    profile: [
      [0.12, 0], [0.11, 0.05], [0.08, 0.14], [0.06, 0.28], [0.052, 0.95], [0.048, 1.80],
      [0.060, 1.90], [0.095, 1.96], [0.105, 2.02], [0.085, 2.08], [0.060, 2.12], [0.070, 2.17],
      [0.055, 2.22], [0.028, 2.26],
    ],
  };
}
const POST = postSolid();

type Spot = {
  x: number;
  halfH: number;
  lag: number;
  yaw: number;
  zOff: number;
  scene: number;
  pal: readonly [Role, Role, Role];
};

function display(calm: boolean) {
  return function build(fx: Fx<Knobs>) {
    const { count, spacing, height, sag, sway, gusts, flutter, motes } = fx.p as Record<Knobs, number>;
    const n = Math.max(2, Math.round(count));
    const waves = Math.max(1, Math.round(gusts));
    const force = (calm ? 0.24 : 1) * Math.min(1.08, Math.sqrt(fx.intensity));
    const start = fx.rand.angle();
    const flat = fx.look.solid > 0;
    const flatBoost = 1 + 0.45 * (flat ? 1 : 0) + 0.3 * (fx.look.theme.pixel > 0 ? 1 : 0);
    const lineW = 0.07 * flatBoost;
    const breezeW = 0.085 * flatBoost;

    const halfH = height / 1.58;
    const cardHalfW = 0.62 * halfH;
    const span = (n - 1) * spacing;
    const S = span / 2 + cardHalfW + 0.22;

    const pSwing = (0.06 + 0.21 * sway) * force;
    const pLift = (0.05 + 0.14 * flutter) * force;
    const pCurl = flutter;

    const endSize = keys([0, 1], [0.28, 1], [0.62, 0]);
    const endLine = { size: keys([0, 1], [0.26, 1], [0.60, 0]), alpha: keys([0, 1], [0.55, 1], [0.62, 0]) };
    const endBreeze = { size: keys([0, 1], [0.26, 1], [0.60, 0]), alpha: keys([0, 1], [0.50, 1], [0.62, 0]) };
    const endMotes = { size: keys([0, 1], [0.24, 0]) };

    const lineYAt = (x: number, u: number): number => {
      const t = x / S;
      const bow = Math.max(0, 1 - t * t);
      const wave = 0.012 * sway * force * Math.sin(TAU * waves * u - t * 3.2 - start) * bow;
      return LINE_Y - sag * bow + wave;
    };
    const lineZAt = (x: number, u: number): number => {
      const t = x / S;
      const bow = Math.max(0, 1 - t * t);
      const wave = 0.035 * force * Math.sin(TAU * waves * u - t * 2.6 - start) * bow;
      return DEPTH * bow + wave;
    };

    const sceneBase = fx.rand.int(4);
    const spots: Spot[] = [];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing;
      const hScale = 0.94 + 0.12 * fx.rand.next();
      const lag = start + i * LAG_STEP + fx.rand.range(-0.18, 0.18);
      const yaw = (i % 2 ? 1 : -1) * 0.13 + fx.rand.range(-0.10, 0.10);
      const zOff = (i % 2 ? 1 : -1) * 0.045 + fx.rand.range(-0.02, 0.02);
      spots.push({
        x, halfH: halfH * hScale, lag, yaw, zOff,
        scene: (sceneBase + i) % 4, pal: PALETTES[i % PALETTES.length]!,
      });
    }
    const swingWorld = (sp: Spot, u: number): number =>
      pSwing * sp.halfH * Math.sin(TAU * waves * u - sp.lag);

    // 1. Soft contact shadows pooled on the ground under each print, sliding with the fluttering card.
    for (const sp of spots) {
      fx.shape(photoShade, {
        name: 'photos', dur: DURATION, space: 'ground',
        pos: (u: number) => [sp.x + 0.60 * swingWorld(sp, u), -(lineZAt(sp.x, u) + sp.zOff), 0.015],
        size: [sp.halfH * 0.78, sp.halfH * 0.30],
        color: flat ? 'dark' : 'secondary', color2: flat ? 'dark' : 'primary', alpha: 0.32, glow: 0,
        p: { soft: 0.85 }, close: { size: endSize },
      });
    }

    // 2. Two turned wooden posts planted at the ends of the line.
    fx.mesh({
      name: 'posts', dur: DURATION, geometry: POST, size: 1, count: 2,
      radius: S, rot: 0, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.2,
      close: { size: endSize }, fallback: 'none',
    });

    // 3. The clothesline, sagging between the posts and bowing toward the viewer through the middle of the row.
    fx.ribbon({
      name: 'line', dur: DURATION, segments: 30, head: 1, tail: 0, color: ['accent', 'core', 'primary'],
      width: lineW, taper: () => 1, glow: 0.18, alpha: 1,
      close: endLine,
      path: (s, u) => {
        const x = (2 * s - 1) * S;
        return [x, lineYAt(x, u), lineZAt(x, u)];
      },
    });

    // 4. Two slender breeze streamlines rolling along the line and past the free photo corners, weaving in depth.
    for (let j = 0; j < 2; j++) {
      fx.ribbon({
        name: 'breeze', dur: DURATION, segments: 28, head: 1, tail: 0,
        color: j === 0 ? ['secondary', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
        width: (u: number) => breezeW * (0.62 + 0.38 * Math.sin(TAU * waves * u + j * 1.9 + start)),
        taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.8),
        glow: 0.16, alpha: 1, close: endBreeze,
        path: (s, u) => {
          const t = 2 * s - 1;
          const x = t * S * 0.96;
          const a = TAU * waves * u - start - 2.2 * j;
          const amp = (j === 0 ? 0.20 : 0.26) * (0.4 + 0.6 * force);
          const y = (j === 0 ? LINE_Y + 0.32 : LINE_Y - 0.90) +
            amp * Math.sin(s * 5.2 - a + j * 1.4) * Math.sin(Math.PI * s);
          const z = lineZAt(x, u) + (j === 0 ? 0.30 : -0.24) + 0.12 * Math.sin(s * 4.6 - a + 0.7);
          return [x, y, z];
        },
      });
    }

    // 5. The pegged photographs, standing upright in space at their places along the line, each catching the
    //    passing gust a little later than the one before it.
    for (const sp of spots) {
      const [c0, c1, c2] = sp.pal;
      fx.shape(peggedPhoto, {
        name: 'photos', dur: DURATION,
        pos: (u: number) => [sp.x, lineYAt(sp.x, u) - 0.90 * sp.halfH, lineZAt(sp.x, u) + sp.zOff],
        facing: [Math.sin(sp.yaw), 0, Math.cos(sp.yaw)],
        size: [ASPECT * sp.halfH, sp.halfH],
        color: c0, color2: c1, color3: c2, glow: 0,
        close: { size: endSize },
        p: {
          phase: (u: number) => TAU * waves * u - sp.lag,
          swing: (u: number) => pSwing * Math.sin(TAU * waves * u - sp.lag),
          lift: pLift,
          curl: pCurl,
          scene: sp.scene,
          sheen: (u: number) => 0.28 * Math.sin(TAU * waves * u - sp.lag + 0.6),
        },
      });
    }

    // 6. Sunlit dust motes drifting on the wind through the row, spread in depth around the line.
    const moteRate = motes * 0.6 * fx.intensity;
    if (moteRate >= 0.5) {
      fx.field({
        name: 'motes', sprite: 'mote', rate: moteRate, life: [1.0, 1.5],
        from: { shape: 'box', w: 1.3 * S, h: 1.0, at: [-0.15 * S, LINE_Y - 0.55] },
        from3d: { shape: 'box', w: 1.3 * S, h: 1.0, d: 1.05, at: [-0.15 * S, LINE_Y - 0.55, 0.05] },
        dir: 0.04, spread: 0.35, tilt: 0.22,
        speed: [0.20, 0.55], gravity: 0.35, drag: 0.8,
        flow: { strength: 0.30 * (calm ? 0.25 : 1), scale: 0.9, scroll: 0.9, z: 0.18 },
        size: [0.055, 0.105], aspect: [1, 1.25],
        sizeOver: keys([0, 0], [0.12, 1], [0.8, 0.85], [1, 0]),
        alphaOver: keys([0, 0], [0.15, 1], [0.75, 0.9], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.8,
        close: endMotes,
      });
    }

    fx.sound('wind', { loop: true, volume: calm ? 0.1 : 0.15 });
  };
}

export default defineEffect({
  id: 'wind.pegged-photos',
  title: 'Pegged photos fluttering in wind',
  category: 'wind',
  use: 'Place along a line between two posts to show snapshots pegged with wooden clothespins fluttering and curling in a breeze.',
  find: {
    en: ['pegged photos fluttering in wind', 'photos on a clothesline', 'pegged snapshots in a breeze', 'picture prints hanging on a line', 'clothespin photos flapping'],
    zh: ['钉在绳子上的照片随风飘动', '晾衣绳上的照片迎风抖动', '被夹住的照片飘动', '风中的照片', '飘动的相片'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: DURATION, attack: 0, release: 0.56,
  center: [0, 1.15], extent: 2.8, extentMax: 4.35,
  kind: 'strips', objects: ['photos', 'line', 'posts'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of photographic prints pegged along the line.' },
    spacing: { default: 1.26, min: 0.96, max: 1.62, about: 'Distance between neighbouring prints along the line.' },
    height: { default: 1.18, min: 0.90, max: 1.44, about: 'Height of each photo print from its pegged top edge to the bottom lip.' },
    sag: { default: 0.12, min: 0.02, max: 0.28, about: 'How far the middle of the line dips between the two posts.' },
    sway: { default: 0.55, min: 0.15, max: 0.95, about: 'Sideways swing of each print’s free bottom edge in the wind.' },
    gusts: { default: 2, min: 1, max: 4, about: 'Wind gusts rolling down the row during each six-second loop.' },
    flutter: { default: 0.55, min: 0.10, max: 1.00, about: 'Lift and corner curl of the prints as each gust passes.' },
    motes: { default: 26, min: 0, max: 60, about: 'Sunlit dust motes drifting on the wind; 0 for none.' },
  },
  variants: {
    postcards: {
      about: 'Five small postcards crowd a long taut line and whip quickly in a stiff breeze.',
      colors: ['#f4eee1', '#3d7ea6', '#d9643a'],
      params: { count: 5, spacing: 1.04, height: 0.92, sag: 0.05, sway: 0.82, gusts: 4, flutter: 0.88, motes: 42 },
    },
    gallery: {
      about: 'Three large framed prints hang slowly in a sheltered courtyard with barely a stir.',
      colors: ['#eee4cf', '#7d5a3c', '#35566e'],
      params: { count: 3, spacing: 1.58, height: 1.40, sag: 0.20, sway: 0.22, gusts: 1, flutter: 0.22, motes: 12 },
      speed: 0.82,
    },
    gusty: {
      about: 'Four prints snap hard through three fast gusts with thick rolling breeze lines.',
      colors: ['#f6e9d8', '#b83e5c', '#1f8f8a'],
      params: { count: 4, spacing: 1.36, height: 1.22, sag: 0.16, sway: 0.92, gusts: 3, flutter: 0.95, motes: 36 },
      speed: 1.12,
    },
    still: {
      about: 'Four prints barely ripple in a quiet breeze with no wind streaks or drifting dust.',
      params: { count: 4, spacing: 1.22, height: 1.12, sag: 0.09, sway: 0.16, gusts: 1, flutter: 0.14, motes: 0 },
      parts: { breeze: { off: true }, motes: { off: true } },
    },
  },
  build: display(false),
  reduced: display(true),
});
