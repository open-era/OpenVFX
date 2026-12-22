import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';

/** One breath of wind over the field. 3 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
/** Seconds the stalks take to stand up when the effect starts, and to lie down when it stops. */
const GROW = 0.5;
const RELEASE = 0.6;
/** Half the width of the field at the default size, in units. */
const HALF = 1.5;
/** Where the stalks stand and how far they bend at most. */
const GROUND = -0.8;

/** A beam bent from upright by `turn` radians at its tip, of length `len`, rooted at `at`: the point at share s of it. */
function bend(at: Vec2, len: number, turn: number, s: number, z = 0): Vec3 {
  const a = turn * s;
  if (Math.abs(turn) < 1e-3) return [at[0] + (len * turn * s * s) / 2, at[1] + len * s, z];
  return [at[0] + (len * (1 - Math.cos(a))) / turn, at[1] + (len * Math.sin(a)) / turn, z];
}

export default defineEffect({
  id: 'ambient.folk-horror',
  title: 'Wind-combed field',
  category: 'ambient',
  kind: 'strips',
  objects: ['hedge'],
  use: 'A breeze runs over a wheat field and every stalk bows the same way. Place it at the foot of the field, as a background for a village at midday, a ritual meadow or a quiet before something happens, and stop it when the scene changes.',
  find: {
    en: ['wheat field', 'wind through grass', 'wind combed field', 'folk horror', 'meadow', 'swaying crops', 'gust', 'tall grass', 'cornfield', 'harvest'],
    zh: ['麦田', '风吹麦浪', '风吹草动', '民俗恐怖', '草地', '阵风', '田野', '收获'],
  },
  events: ['ambient.dust', 'weather.fog', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.5,
  center: [0, 0.2],
  extentMax: 4.2,
  elemental: true,
  params: {
    gustWidth: { default: 0.8, min: 0.35, max: 1.8, about: 'Width of the gust, in units: how many stalks bow together as it passes.' },
    combAngle: { default: 38, min: -60, max: 60, about: 'How far the stalks bow in the gust, in degrees from upright; the sign sets the side, and the hedge stands on it. 0 leaves them upright.' },
    swaySpeed: { default: 1, min: 1, max: 4, about: 'Gusts that cross the field in each breath of the loop (three seconds); more gives a faster, busier wind. Rounded to a whole number so the loop has no jump.' },
    stalks: { default: 18, min: 8, max: 28, about: 'Stalks in the front row; a back row of half as many stands behind them. Rounded to a whole number.' },
    height: { default: 1.4, min: 0.8, max: 1.9, about: 'Height of the stalks, in units.' },
    sway: { default: 0.5, min: 0, max: 1, about: 'How much each stalk moves by itself between gusts; 0 holds them still until the gust.' },
    hedge: { default: 0.6, min: 0.25, max: 1.2, about: 'Height of the distant hedge the field bows toward, as a share of the stalks\' height.' },
    shine: { default: 0.8, min: 0.25, max: 1, about: 'Brightness of the gleam that runs along the front of the gust.' },
    chaff: { default: 8, min: 0, max: 24, about: 'Seeds and bits of chaff the gust lifts, per second; 0 for none.' },
    field: { default: 1, min: 0.7, max: 1.3, about: 'Width of the field, as a share of the usual.' },
  },
  variants: {
    storm: {
      about: 'A rough day: wide, fast gusts that bend the field almost flat and throw plenty of chaff.',
      params: { gustWidth: 1.4, swaySpeed: 3, combAngle: 58, sway: 1, chaff: 20 },
    },
    still: {
      about: 'The held breath before something happens: a narrow, rare gust and almost no sway.',
      params: { gustWidth: 0.4, swaySpeed: 1, sway: 0.1, chaff: 1, shine: 0.4 },
    },
    bloodMoon: {
      about: 'A red-lit field: dark red stalks bowing under a pale, fiery gleam.',
      colors: ['#c0392b', '#5c0f0f', '#ff7a5a', '#ffd9c9'], params: { hedge: 0.9, shine: 1 },
    },
    moonlit: {
      about: 'Silver barley under a moon: cool pale stalks and a slow wind.',
      colors: ['#cfe0ff', '#4a5fa0', '#8fb4ff', '#ffffff'], params: { sway: 0.8, gustWidth: 1.2, chaff: 4 },
    },
    sparse: {
      about: 'A thin, short crop: a few low stalks with a tall hedge close behind them.',
      params: { stalks: 8, height: 0.8, hedge: 1.2, field: 0.8 },
    },
    eveningPoles: {
      about: 'An evening breeze sweeping through a row of tall upright poles in dusk light.',
      colors: ['#7c6b85', '#554d6e', '#b3959c', '#ffe2c2'],
      params: {
        stalks: 8,
        height: 1.9,
        field: 1.25,
        combAngle: 15,
        sway: 0.2,
        gustWidth: 1.5,
        swaySpeed: 1,
        shine: 0.5,
        chaff: 18,
      },
      parts: {
        hedge: { off: true },
        stalks: { glow: 0.1 },
        back: { glow: 0 },
        gleam: { colors: ['#7c6cb8', '#d99870', '#ffe2c2'] },
        chaff: { colors: ['#ffe2c2', '#e8a074', '#a38bd4'] },
      },
    },
    reedsParting: {
      about: 'Tall green reeds by dark water, bowing and swaying as something unseen pushes through them.',
      colors: ['#7f9a4c', '#2f4a2a', '#c4d98a', '#eef3c9'],
      params: {
        stalks: 28,
        height: 1.9,
        gustWidth: 0.55,
        combAngle: 48,
        sway: 0.9,
        swaySpeed: 1,
        shine: 0.35,
        hedge: 0.3,
        chaff: 3,
      },
    },
    sunlitGrainDust: {
      about: 'Warm sunlit grain dust and golden chaff motes drifting softly through the air and thinning away.',
      colors: ['#d99834', '#9c621d', '#f0c25b', '#fff0b8'],
      speed: 0.55,
      density: 4,
      intensity: 1.5,
      params: {
        gustWidth: 1.4,
        combAngle: 12,
        swaySpeed: 1,
        height: 0.85,
        shine: 0.35,
        chaff: 24,
        field: 1.3,
      },
      parts: {
        stalks: { off: true },
        back: { off: true },
        hedge: { off: true },
        gleam: { off: true },
        chaff: {
          colors: ['#ffe89e', '#d99834', '#9c621d'],
          size: 2.9,
          glow: 0.45,
          offset: [0, 0.25],
          rotation: -0.08,
        },
      },
    },
    eveningHaze: {
      about: 'A soft peach haze drifts over a field of wheat in the last light of evening.',
      colors: ['#d7894e', '#723f42', '#ffcf77', '#ffe3ac'],
      speed: 0.4,
      density: 4,
      intensity: 2.5,
      params: { field: 0.95, height: 1.05, stalks: 26, gustWidth: 1.6, combAngle: 14, sway: 0.2, chaff: 24 },
      parts: {
        hedge: { off: true },
        gleam: { off: true },
        stalks: { glow: 0.15 },
        back: { colors: ['#be7258', '#efa577'] },
        chaff: { colors: ['#d38353', '#ab5042', '#963d4d'], size: 10, glow: 0.1, offset: [-0.2, 0.22], rotation: -0.14 },
      },
    },
    lightTrailStalks: {
      about: 'Tall swaying stalks trailing bright motes and ribbons of light in the breeze.',
      colors: ['#ffe08a', '#355446', '#fff5cc', '#ffffff'],
      intensity: 1.5,
      density: 2.2,
      glow: 1.4,
      params: {
        stalks: 16,
        height: 1.8,
        gustWidth: 1.15,
        combAngle: 52,
        sway: 1,
        swaySpeed: 2,
        shine: 1,
        chaff: 24,
        field: 1.15,
      },
      parts: {
        hedge: { off: true },
        stalks: { glow: 0.9 },
        back: { glow: 0.5 },
        gleam: { colors: ['#ffe08a', '#fff5cc', '#ffffff'], glow: 1 },
        chaff: { colors: ['#ffffff', '#fff2b2', '#ffd266'], size: 2.0, glow: 1 },
      },
    },
  },
  source: 'folk-horror/wind-combed-field',
  build(fx) {
    const { gustWidth: gw, height: h, sway, hedge, shine, chaff, field } = fx.p;
    const gusts = Math.round(fx.p.swaySpeed);
    const count = Math.round(fx.p.stalks);
    const turn = (fx.p.combAngle * Math.PI) / 180;
    const side = turn < 0 ? -1 : 1;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const own = fx.recoloured();
    const W = HALF * field;
    // Every standing part shrinks and fades shut over the release, so nothing is left to pop at the end.
    const closing = { size: ramp(1, 0, ease.in), alpha: ramp(1, 0) };

    /** The gust's front across the field: where it is, in x, for the share p (0..1) of one pass. It starts and ends outside. */
    const crest = (p: number): number => -W - 2.5 * gw + (2 * W + 6 * gw) * p;
    const pass = (u: number): number => (u * gusts) % 1;
    /** How far a stalk at x has bowed to the gust: it bows quickly as the front reaches it and recovers slowly behind. */
    const bowed = (x: number, u: number): number => {
      const d = (x - crest(pass(u))) / gw;
      return d >= 0 ? Math.exp(-((d / 0.8) ** 2)) : Math.exp(-((d / 1.5) ** 2));
    };
    // Every stalk rests slightly bowed toward the hedge, bows fully in the gust, and sways a little on its own.
    const lean = (x: number, u: number, phase: number): number =>
      turn * (0.2 + 0.8 * bowed(x, u)) + sway * 0.14 * Math.sin((u * gusts * 2 + phase) * Math.PI * 2);

    // A stalk rises from the ground, thin, and ends in a thicker ear that tapers to a point.
    const stemTaper = (s: number): number => (s < 0.7 ? 0.45 : Math.max(0.05, 1 - ((s - 0.7) / 0.3) ** 2 * 0.95) * (0.45 + 0.55 * ((s - 0.7) / 0.12 > 1 ? 1 : (s - 0.7) / 0.12)));
    const stemWidth = (soft ? 0.12 : 0.16) * (pix ? 1.1 : 1);
    // Roles: unrecoloured, the crop is wheat gold; given colours, the stem takes the second, the ear the main one and the
    // tip the third, so every colour of a list shows.
    const front = own ? ['secondary', 'primary', 'accent'] as const : (['gold', 'gold', 'gold'] as const);
    const back = own ? ['secondary', 'secondary', 'primary'] as const : (['secondary', 'gold', 'gold'] as const);
    const rows = [
      { name: 'stalks', n: count, y: GROUND, len: h, color: front, w: stemWidth, span: W },
      { name: 'back', n: Math.max(3, Math.round(count / 2)), y: GROUND + 0.28, len: h * 0.72, color: back, w: stemWidth * 0.85, span: W * 1.05 },
    ];
    for (const row of rows) {
      const isBack = row.name === 'back';
      for (let i = 0; i < row.n; i += 1) {
        const x = (row.n === 1 ? 0 : (i / (row.n - 1)) * 2 - 1) * row.span;
        const phase = (i * 0.37 + (isBack ? 0.5 : 0)) % 1;
        // Spread stalks across the field depth so 45 deg reveals a waving meadow rather than a single flat row.
        const depthSeed = (i * 0.618034 + (isBack ? 0.31 : 0)) % 1;
        const zBase = (isBack ? -0.82 + 0.68 * depthSeed : 0.05 + 0.67 * depthSeed) * field;
        const zDir = isBack ? Math.cos(i * 1.7) : Math.sin(i * 1.9 + 0.4);
        fx.ribbon({
          name: row.name,
          path: (s, u) => bend([x, row.y], row.len, lean(x, u, phase), s, zBase + 0.16 * bowed(x, u) * s * s * zDir),
          head: 1, tail: 0, width: row.w,
          taper: stemTaper, color: row.color, alpha: 1, glow: isBack ? 0.1 : 0.3, segments: 8, close: closing,
        });
      }
    }

    // The gleam: a slanted band of light on the front of the gust, which gives the field its one bright stroke. It
    // is only there while the front is over the field.
    const over = (u: number): number => {
      const x = crest(pass(u));
      return Math.max(0, Math.min(1, (W + 0.6 - Math.abs(x)) / 1.1));
    };
    const slant = Math.sin(turn) * 0.9;
    fx.ribbon({
      name: 'gleam',
      path: (s, u) => [
        Math.max(-W - 0.6, Math.min(W + 0.6, crest(pass(u)))) + (s - 0.5) * slant * h * 1.1 + 0.15 * side * gw,
        GROUND + 0.05 + s * (h + 0.25),
        (-0.48 + s * 0.96) * field,
      ],
      head: 1, tail: 0,
      width: (u) => gw * 0.55 * over(u), taper: (s) => 0.3 + 0.7 * Math.min(1, 6 * s, 6 * (1 - s)),
      color: ['primary', 'core', 'core'], alpha: soft ? shine * 0.55 : 1, glow: 1, segments: 12, close: closing,
    });

    // The hedge at the far end of the field, the one thing the stalks all face.
    const hx = side * (W + 0.5);
    const hh = hedge * h + 0.1;
    fx.ribbon({
      name: 'hedge',
      path: (s, u) => [hx + 0.08 * s * Math.sin(u * gusts * Math.PI * 2), GROUND - 0.05 + s * hh, -0.25 * field + 0.14 * s * Math.cos(u * gusts * Math.PI * 2)],
      head: 1, tail: 0, width: 1,
      taper: (s) => 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - ((s - 0.5) / 0.5) ** 6)),
      color: own ? ['secondary', 'secondary'] : ['dark', 'dark'], alpha: 1, glow: 0, segments: 10, close: closing,
    });

    // Chaff the gust lifts off the field and carries on toward the hedge. A stream repeats every longest life, 1 s here.
    fx.sprites({
      name: 'chaff', sprite: 'mote', rate: chaff * fx.intensity, life: [0.6, 1], from: { shape: 'line', from: [-W, GROUND + 0.6 * h], to: [W, GROUND + h] },
      dir: Math.PI / 2 - side * 1.1, spread: 0.7, speed: [0.5, 1.4], drag: 0.5, gravity: -0.4, size: pix ? [0.05, 0.08] : [0.04, 0.08],
      depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * field,
      sizeOver: keys([0, 0.4], [0.25, 1], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.6, close: { size: ramp(1, 0, ease.in) },
    });
    fx.sound('whoosh', { loop: true, volume: 0.25, pitch: 0.6 });
  },
});
