import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { pileShadow, sheafBody, sheafTie } from '../../shapes/wind-piled-bundles-rocking.ts';

type Param = 'bundles' | 'size' | 'spread' | 'rock' | 'gusts' | 'tie' | 'band' | 'lean' | 'chaff' | 'gust';

const PERIOD = 4;
const RELEASE = 0.65;
/** Longest chaff life divides the 4 s period, so the stream loops without a seam. */
const CHAFF_LIFE: readonly [number, number] = [4 / 3, 2];
/** Screen pitch of the floor in a flat view: cos(30 degrees). */
const PITCH = Math.sqrt(0.75);

/** Profile radii and waist height of a sheaf, per unit of bundle height. */
const FLARE_R = 0.335;
const TOP_R = 0.26;
const WAIST_Y = 0.46;
/** Vertical rise of each stacked row, per unit of bundle height. */
const ROW_RISE = 0.68;
/** Shape quad half-extents, in shape uv units. */
const BODY_UV_X = 0.88;
const BODY_UV_Y = 0.96;
const TIE_UV_X = 0.96;
const TIE_UV_Y = 0.84;
/** Shrinks the pile shut well before the release ends, so flat themes leave no ghost. */
const CLOSE = keys([0, 1], [0.26, 0.9], [0.66, 0]);

interface Sheaf {
  x: number;
  away: number;
  z: number;
  h: number;
  level: number;
  phase: number;
  rest: number;
  amp: number;
}

interface GustBand {
  off: number;
  y: number;
  depth: number;
  len: number;
  width: number;
  amp: number;
  colors: readonly Role[];
}

/** Ground-space [right, away, height] to the flat view as a 30 degree floor shows it. */
function flat(p: Vec3): Vec2 {
  return [p[0], PITCH * p[2] + 0.5 * p[1]];
}

function buildPile(fx: Fx<Param>, calm: boolean): void {
  const { bundles, size, spread, rock, gusts, tie, band, lean, chaff, gust } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const n = Math.max(4, Math.min(6, Math.round(bundles)));
  const H = size;
  const k = Math.sqrt(Math.max(0.25, fx.intensity));
  const force = (calm ? 0.22 : 1) * k;
  const cycles = calm ? 1 : Math.max(1, Math.round(gusts));
  const phase = fx.rand.angle();
  const wobble = fx.rand.range(-0.12, 0.12);
  const sx = 0.7 * H * spread;
  const rows: number[] = n >= 6 ? [3, 2, 1] : n === 5 ? [3, 2] : [3, 1];
  const awayTable: readonly (readonly number[])[] = [[-0.12, 0.14, -0.05], [0.1, 0.02], [0.07]];

  // Each sheaf stands at its own place in the pile, staggered in depth and resting on the row below.
  const sheaves: Sheaf[] = [];
  for (let level = 0; level < rows.length; level++) {
    const m = rows[level]!;
    const rowAway = awayTable[level]!;
    for (let i = 0; i < m; i++) {
      const t = m === 1 ? 0.5 : i / (m - 1);
      const x = (t - 0.5) * (m - 1) * sx;
      const away = H * (rowAway[i] ?? 0) + fx.rand.range(-0.025, 0.025) * H;
      const h = H * fx.rand.range(0.96, 1.04);
      const rest = m === 1 ? fx.rand.range(-0.04, 0.04) : (t - 0.5) * 2 * lean * (1 - 0.22 * level);
      const amp = 0.6 + 0.55 * (level / Math.max(1, rows.length - 1));
      sheaves.push({ x, away, z: level * ROW_RISE * H, h, level, phase: fx.rand.range(-0.16, 0.16), rest, amp });
    }
  }

  // A gust front crosses the pile from left to right; the stacked upper bundles rock most and lag behind.
  const rockAt = (s: Sheaf, u: number): number => {
    const t = TAU * (cycles * u) + phase + s.phase - s.x * 1.2 - s.level * 0.62 + wobble;
    const wave = 0.78 * Math.sin(t) + 0.22 * Math.sin(2 * t + 0.7);
    return s.rest + rock * force * s.amp * wave;
  };

  // Shared solid geometries: a sheaf pinched at its tied waist, and a short rope band with a proud middle.
  const bodyProfile: (readonly [number, number])[] = [
    [0.29, 0], [FLARE_R, 0.07], [0.225, 0.32], [tie * 1.08, 0.41], [tie, WAIST_Y],
    [tie * 1.08, 0.51], [0.23, 0.63], [0.3, 0.88], [TOP_R, 1],
  ];
  const bodyGeo = { kind: 'lathe' as const, profile: bodyProfile, segments: 9 };
  const tieProfile: (readonly [number, number])[] = [
    [(tie * 1.04) / band, 0], [(tie * 1.09) / band, 0.35], [(tie * 1.09) / band, 0.65], [(tie * 1.04) / band, 1],
  ];
  const tieGeo = { kind: 'lathe' as const, profile: tieProfile, segments: 9 };

  const uvPerH = BODY_UV_X / FLARE_R;
  const bodyPaint = {
    base: BODY_UV_X,
    top: TOP_R * uvPerH,
    waist: tie * uvPerH,
    middle: (WAIST_Y - 0.5) * 2 * BODY_UV_Y,
    rough: 0.055,
  };
  const bodyHalfW = (FLARE_R * H) / BODY_UV_X;
  const tieR = tie * 1.09 * H;
  const tieBand = band * H;

  // 1. Contact shadow pooling on the floor under the pile.
  fx.shape(pileShadow, {
    name: 'shadow', at: 0, dur: PERIOD, space: 'ground',
    pos: [0, 0.04 * H], size: [1.3 * H * spread, 0.76 * H * spread],
    color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
    close: { size: CLOSE, alpha: CLOSE },
    p: { lump: 0.15 },
  });

  // 2. Solid sheaves and their rope ties, each standing in space at its own depth and rocking about its foot.
  for (let i = 0; i < sheaves.length; i++) {
    const s = sheaves[i]!;
    const base: Vec3 = [s.x, s.away, s.z];
    const axis = (u: number): Vec3 => {
      const a = rockAt(s, u);
      return [Math.sin(a), 0, Math.cos(a)];
    };
    const topOf = (u: number): Vec3 => {
      const ax = axis(u);
      return [base[0] + ax[0] * s.h, base[1], base[2] + ax[2] * s.h];
    };
    const waistOf = (u: number): Vec3 => {
      const ax = axis(u);
      return [base[0] + ax[0] * WAIST_Y * s.h, base[1], base[2] + ax[2] * WAIST_Y * s.h];
    };
    const twoD = (u: number): { c: Vec2; hh: number; rot: number } => {
      const b2 = flat(base);
      const t2 = flat(topOf(u));
      return {
        c: [(b2[0] + t2[0]) * 0.5, (b2[1] + t2[1]) * 0.5],
        hh: Math.hypot(t2[0] - b2[0], t2[1] - b2[1]) * 0.5,
        rot: Math.atan2(-(t2[0] - b2[0]), t2[1] - b2[1]),
      };
    };
    const bandClose = { size: CLOSE };
    fx.mesh({
      name: 'bundles', at: 0, dur: PERIOD, geometry: bodyGeo, count: 1, variation: 0,
      pos: base, size: s.h, tilt: (u: number): number => rockAt(s, u),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.3, emissive: 0.06, close: bandClose,
      fallback: {
        shape: sheafBody,
        spec: {
          name: 'bundles', at: 0, dur: PERIOD,
          pos: (u: number): Vec2 => twoD(u).c,
          size: [bodyHalfW, (u: number): number => twoD(u).hh],
          rot: (u: number): number => twoD(u).rot,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.06 : 0, alpha: 1,
          close: bandClose, p: bodyPaint,
        },
      },
    });
    fx.mesh({
      name: 'ties', at: 0, dur: PERIOD, geometry: tieGeo, count: 1, variation: 0,
      pos: (u: number): Vec3 => {
        const ax = axis(u);
        const d = (WAIST_Y - band * 0.5) * s.h;
        return [base[0] + ax[0] * d, base[1], base[2] + ax[2] * d];
      },
      size: tieBand, tilt: (u: number): number => rockAt(s, u),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.42, emissive: 0.1, close: bandClose,
      fallback: {
        shape: sheafTie,
        spec: {
          name: 'ties', at: 0, dur: PERIOD,
          pos: (u: number): Vec2 => flat(waistOf(u)),
          size: [tieR / TIE_UV_X, tieBand / (2 * TIE_UV_Y)],
          rot: (u: number): number => {
            const ax = axis(u);
            return Math.atan2(-ax[0], PITCH * ax[2]);
          },
          color: 'accent', color2: 'secondary', color3: 'core', glow: 0, alpha: 1,
          close: bandClose, p: { strands: 2.4 },
        },
      },
    });
  }

  // 3. Gust bands streaming across the pile, undulating above it and through its depth.
  const reachX = sx + 0.25 * H;
  const topH = (rows.length - 1) * ROW_RISE * H + H;
  const wf = 0.55 + 0.8 * gust;
  const bands: GustBand[] = [
    { off: 0, y: 1.3 * H, depth: 0.4 * H, len: 2.0 * H, width: 0.22, amp: 0.22, colors: ['secondary', 'primary', 'accent'] },
    { off: 0.5, y: 1.98 * H, depth: -0.34 * H, len: 1.7 * H, width: 0.14, amp: 0.16, colors: ['secondary', 'accent', 'core'] },
  ];
  for (const g of bands) {
    fx.ribbon({
      name: 'gusts', at: 0, dur: PERIOD, segments: 34,
      path: (s, u): Vec3 => {
        const raw = u * cycles + g.off;
        const t = raw - Math.floor(raw);
        const cx = -reachX + 2 * reachX * t;
        const x = cx + (s - 0.5) * g.len;
        const y = g.y + g.amp * wf * (Math.sin(TAU * (s * 1.25 + t * 1.05) + g.off * 3 + 0.5)
          + 0.45 * Math.sin(TAU * (s * 2.35 - t * 0.85) + g.off * 1.7));
        const z = g.depth + 0.6 * H * Math.sin(TAU * (s * 0.72 - t) + g.off * 2.1);
        return [x, y, z];
      },
      width: (u: number): number => {
        const raw = u * cycles + g.off;
        const t = raw - Math.floor(raw);
        return g.width * wf * Math.pow(Math.sin(Math.PI * t), 0.65);
      },
      taper: (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.72),
      color: g.colors, glow: 0.42, alpha: 1,
      close: { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 0]) },
    });
  }

  // 4. Loose chaff torn from the stacked tops: born in a 3D box over the pile and blown downwind.
  const cal = calm ? 0.48 : 1;
  const speedK = cal * (0.6 + gust);
  const cloudY = 0.62 * topH;
  const cloudH = 0.46 * topH;
  const cloudW = 2 * (sx + 0.3 * H) * 0.95;
  const cloudD = 1.05 * H * spread;
  fx.field({
    name: 'chaff', sprite: 'spark', at: 0, dur: PERIOD,
    rate: chaff * fx.intensity, life: CHAFF_LIFE,
    from: { shape: 'box', w: cloudW, h: cloudH, at: [0, cloudY] },
    from3d: { shape: 'box', w: cloudW, h: cloudH, d: cloudD, at: [0, cloudY, 0] },
    dir: 0.08, spread: 0.46, tilt: 0.36,
    speed: [0.26 * speedK, 1.02 * speedK],
    gravity: calm ? 0.7 : 0.9, gravityZ: -0.12, drag: 1.35, dragZ: 1.15,
    flow: { strength: 0.3 * cal * (0.4 + gust), scale: 0.85, scroll: 1.15, z: 0.26 * cal },
    rot: [0, TAU], spin: [-3.2, 3.2],
    size: [0.05, 0.092], aspect: [2.4, 3.8],
    sizeOver: keys([0, 0.55], [0.16, 1], [1, 0.84]),
    alphaOver: keys([0, 0], [0.07, 1], [0.62, 1], [0.9, 0], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.38 : 0.1,
    close: { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.34, 0]) },
  });

  fx.sound('whoosh', { loop: true, volume: 0.13 });
}

export default defineEffect({
  id: 'wind.piled-bundles-rocking',
  title: 'Piled bundles rocking in wind',
  category: 'wind',
  use: 'Place on the floor at the foot of a stacked pile of tied sheaves to rock the pile and blow loose chaff as gusts cross it.',
  find: {
    en: ['piled bundles rocking in wind', 'hay bundles stacked swaying', 'tied sheaves rocking in breeze', 'stacked bales rocking', 'bundles piled and swaying'],
    zh: ['成堆的草捆在风中摇晃', '堆叠的草捆随风摇摆', '捆好的草垛在风中颤动', '草捆堆随风摇动'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0,
  center: [0, 1.18], extent: 2.1, extentMax: 2.85,
  kind: 'jolt', objects: ['bundles', 'ties'],
  params: {
    bundles: { default: 6, min: 4, max: 6, about: 'Number of tied sheaves stacked in the pile.' },
    size: { default: 1.02, min: 0.82, max: 1.22, about: 'Height of one sheaf bundle in effect units.' },
    spread: { default: 1, min: 0.82, max: 1.18, about: 'How widely the bottom row of the pile is spaced.' },
    rock: { default: 0.19, min: 0.05, max: 0.3, about: 'How far each bundle tilts as it rocks, in radians.' },
    gusts: { default: 2, min: 1, max: 3, about: 'Whole rocking sways of the pile in one loop.' },
    tie: { default: 0.155, min: 0.105, max: 0.205, about: 'Radius of the pinched waist where the sheaf is tied, per unit of bundle height.' },
    band: { default: 0.11, min: 0.06, max: 0.17, about: 'Thickness of the rope band around each waist, per unit of bundle height.' },
    lean: { default: 0.07, min: 0.02, max: 0.14, about: 'Resting outward splay of the bundles in radians.' },
    chaff: { default: 34, min: 10, max: 68, about: 'Loose straws and chaff shed downwind per second.' },
    gust: { default: 0.55, min: 0.3, max: 0.85, about: 'Strength of the wind bands and the chaff speed they carry.' },
  },
  variants: {
    hayHarvest: {
      about: 'A warm golden pile of six tightly tied sheaves sways in a dry harvest breeze.',
      colors: ['#e0a83a', '#7a4a1e', '#c94f2e'],
      params: { bundles: 6, size: 1.1, spread: 0.92, rock: 0.14, tie: 0.13, band: 0.14, lean: 0.05, chaff: 36, gust: 0.62 },
    },
    looseGale: {
      about: 'A gale rocks a loosely stacked pile of four splayed bundles and tears thick chaff downwind.',
      colors: ['#c9b06b', '#53603a', '#ffd766'], speed: 1.2,
      params: { bundles: 4, size: 0.96, spread: 1.16, rock: 0.25, gusts: 3, tie: 0.18, band: 0.1, lean: 0.13, chaff: 64, gust: 0.82 },
    },
    boundStack: {
      about: 'Six tall, tightly bound sheaves rock slowly in a cool evening breeze with little chaff.',
      colors: ['#8a93b8', '#3a3f63', '#d9e0ff'],
      params: { bundles: 6, size: 1.2, spread: 0.84, rock: 0.08, gusts: 1, tie: 0.11, band: 0.16, lean: 0.03, chaff: 12, gust: 0.36 },
    },
    bareGust: {
      about: 'Only the gust bands and blowing chaff, played over a game\'s own pile of bundles.',
      parts: { bundles: { off: true }, ties: { off: true } },
      params: { chaff: 54, gust: 0.68 },
    },
  },
  build(fx) { buildPile(fx, false); },
  reduced(fx) { buildPile(fx, true); },
});
