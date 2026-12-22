import { defineEffect, fall, ramp, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';

/** One period: two seconds, a whole number of drawings in the stepped themes. */
const PERIOD = 2;
/** Where in the period the gust peaks, as a share of it. */
const GUST_AT = 0.55;
/** Where the jacket's hem leaves the rider and where the sleeves start (units; the rider's feet are at the origin). */
const WAIST: Vec2 = [-0.12, 0.95];
const SHOULDER: Vec2 = [0.12, 1.32];

/** The gust: 0 for most of the period, up to 1 at GUST_AT, back to 0. Zero at both ends, so the loop closes. */
const gust = (u: number): number => Math.exp(-(((u - GUST_AT) / 0.13) ** 2));
/** A flap that snaps: a sine with a sharper second beat, so the cloth is whipped forward and then drops. */
const snap = (a: number): number => Math.sin(a) + 0.35 * Math.sin(2 * a + 1.1);

export default defineEffect({
  id: 'vehicle.motorcycles',
  title: 'Jacket in the slipstream',
  category: 'vehicle',
  kind: 'strips',
  objects: ['jacket', 'hem', 'sleeves'],
  use: 'A rider at highway speed: the jacket flaps, its hem snaps and each gust fans the sleeves out behind them. Place it on the rider and point it the way the bike travels (+x).',
  find: {
    en: ['motorcycle', 'rider jacket', 'slipstream', 'wind flap', 'highway speed', 'cloth in wind', 'biker', 'speed lines'],
    zh: ['摩托车', '骑手夹克', '风中飘动', '高速风', '衣角飞扬', '速度线'],
  },
  events: ['buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.6,
  extent: 2.1,
  extentMax: 3.4,
  center: [-1.1, 1],
  params: {
    flap: { default: 0.32, min: 0.1, max: 0.7, about: 'How far the cloth swings up and down as it flaps, in units: 0.1 a taut jacket, 0.7 a loose one thrashing.' },
    flapRate: { default: 6, min: 3, max: 10, about: 'How many times the cloth flaps in each two seconds (a whole number).' },
    windSpeed: { default: 10, min: 5, max: 16, about: 'How fast the wind streaks fly back past the rider, in units a second.' },
    hemLength: { default: 1.1, min: 0.5, max: 1.7, about: 'How far the jacket\'s hem streams out behind the rider, in units.' },
    gust: { default: 0.7, min: 0, max: 1, about: 'How far each gust lifts the sleeves into a fan: 0 for sleeves that never fan.' },
    sleeve: { default: 0.9, min: 0.4, max: 1.5, about: 'Length of the sleeves streaming back from the shoulders, in units.' },
    cloth: { default: 0.5, min: 0.25, max: 0.8, about: 'Width of the jacket\'s tail where it leaves the rider, in units.' },
    streaks: { default: 14, min: 4, max: 36, about: 'How many wind streaks are in the air at once.' },
  },
  variants: {
    stunt: { about: 'A loose stunt-rider\'s jacket that thrashes wildly in fast, violent gusts.', params: { flap: 0.65, flapRate: 9, gust: 1, windSpeed: 15, streaks: 30 } },
    leather: { about: 'A heavy black leather jacket: a short, stiff tail that barely flaps, in dull steel colours.', colors: ['#5a5f69', '#23262c', '#c9d1dc', '#ffffff'], params: { flap: 0.12, flapRate: 4, hemLength: 0.6, cloth: 0.7, gust: 0.3 } },
    scarlet: { about: 'A long scarlet cape-like jacket that streams far behind a slow cruise.', colors: ['#e0243c', '#7a0a1c', '#ffb347', '#fff0d0'], speed: 0.8, params: { hemLength: 1.7, flap: 0.5, sleeve: 1.4, windSpeed: 7 } },
    dusk: { about: 'A calm highway at dusk: gentle teal flutter with only a few faint wind streaks.', colors: ['#3fd0c9', '#17506b', '#ffd27a', '#ffffff'], params: { flap: 0.18, flapRate: 4, streaks: 5, gust: 0.4 } },
    coldDraft: {
      about: 'A heavy wool coat hem lifting upward in a slow, icy draft with pale frost streaks.',
      colors: ['#6b86a3', '#2b3c50', '#b8e6ff', '#f0faff'],
      speed: 0.5,
      glow: 0.55,
      params: { flap: 0.24, flapRate: 3, windSpeed: 5.5, hemLength: 1.35, gust: 1, cloth: 0.8, streaks: 16 },
      parts: {
        sleeves: { off: true },
        jacket: { rotation: -0.42, offset: [-0.15, -0.08] },
        hem: { rotation: -0.42, offset: [-0.15, -0.08], brightness: 0.9 },
        streaks: { rotation: -0.42, size: 0.85, brightness: 0.9 },
      },
    },
    heavyCape: {
      about: 'A heavy crimson cape billows in the wind, its gold border rising and falling in slow folds.',
      colors: ['#be2242', '#560d27', '#cf7a36', '#ffcf75'],
      speed: 0.46,
      glow: 0.15,
      params: { flap: 0.34, flapRate: 3, windSpeed: 10, hemLength: 1.7, gust: 0.55, cloth: 0.8, streaks: 9 },
      parts: {
        sleeves: { off: true },
        jacket: { rotation: 0.52, offset: [0.51, 0.52], size: 1.85 },
        hem: { rotation: 0.52, offset: [0.47, 0.62], size: 1.05 },
        streaks: { brightness: 0.65, size: 0.8 },
      },
    },
    bronzeCape: {
      about: 'A broad bronze cape billows freely from the shoulders, its bright edge rolling behind in a steady wind.',
      colors: ['#c07a3a', '#5c3417', '#ffd89a', '#fff4d6'],
      speed: 0.62,
      glow: 0.28,
      params: { flap: 0.44, flapRate: 4, windSpeed: 9, hemLength: 1.6, gust: 0.75, sleeve: 1.2, cloth: 0.78, streaks: 8 },
      parts: {
        sleeves: { off: true },
        jacket: { rotation: 0.58, offset: [0.5, 0.6], size: 2 },
        hem: { rotation: 0.58, offset: [0.46, 0.7], size: 1.15, brightness: 0.95 },
        streaks: { brightness: 0.7, size: 0.75 },
      },
    },
    clothStrips: {
      about: 'Loose linen cloth strips and ribbons streaming and fluttering apart in a steady wind.',
      colors: ['#e2d2b7', '#8c7658', '#f5e8d0', '#fffaf0'],
      speed: 0.85,
      glow: 0.3,
      params: { flap: 0.34, flapRate: 6, windSpeed: 7.5, hemLength: 1.45, gust: 0.95, sleeve: 1.45, cloth: 0.25, streaks: 10 },
      parts: {
        jacket: { offset: [0.22, -0.04], size: 0.8 },
        hem: { offset: [0.22, -0.22], size: 1.45, brightness: 0.85 },
        sleeves: { size: 1 },
        streaks: { size: 0.7, brightness: 0.7 },
      },
    },
  },
  source: 'motorcycles/jacket-in-the-slipstream',
  build(fx) {
    const { flap, windSpeed, hemLength, gust: fan, sleeve, cloth, streaks } = fx.p;
    const rate = Math.max(1, Math.round(fx.p.flapRate));
    const k = Math.sqrt(fx.intensity);
    // Every wave turns a whole number of times a period, so the loop closes.
    const phase = (u: number, s: number, lag: number): number => TAU * (rate * u - lag * s);
    const closing = { size: ramp(1, 0), alpha: fall(0.25) };

    // The jacket's tail: a broad band streaming back from the waist, rippling more toward its free end.
    fx.ribbon({
      name: 'jacket', segments: 28, color: ['primary', 'secondary'], alpha: 0.95, glow: 0.2, close: closing,
      path: (s, u): Vec2 => [WAIST[0] - hemLength * s, WAIST[1] - 0.12 * s + flap * s ** 1.3 * snap(phase(u, s, 0.75)) * (1 + 0.5 * fan * gust(u))],
      width: cloth * 0.9, taper: (s) => 1 - 0.45 * s,
    });
    // Its hem: a bright edge along the bottom that snaps harder than the cloth above it.
    fx.ribbon({
      name: 'hem', segments: 28, color: ['accent', 'core'], alpha: 1, glow: 0.8, close: closing,
      path: (s, u): Vec2 => [
        WAIST[0] - hemLength * s * 1.05,
        WAIST[1] - cloth * 0.4 * (1 - 0.45 * s) - 0.12 * s + flap * 1.35 * s ** 1.2 * snap(phase(u, s, 0.75) + 0.25) * (1 + 0.5 * fan * gust(u)),
      ],
      width: 0.07 + 0.03 * cloth, taper: (s) => 1 - 0.3 * s,
    });
    // The sleeves: two bands streaming back from the shoulders. A gust spreads them into a fan and lifts them.
    for (const side of [1, -1]) {
      fx.ribbon({
        name: 'sleeves', segments: 22, color: ['primary', 'accent'], alpha: 0.95, glow: 0.4, close: closing,
        path: (s, u): Vec2 => {
          const g = fan * gust(u);
          const spread = side * (0.08 + 0.55 * g) * s * sleeve;
          return [SHOULDER[0] - sleeve * s, SHOULDER[1] + spread + 0.25 * g * s + 0.45 * flap * s * snap(phase(u, s, 0.6) + side)];
        },
        width: 0.2, taper: (s) => 1 - 0.7 * s ** 1.5,
      });
    }
    // Wind streaks fly back past the rider. Every life divides the period, so the stream closes.
    fx.sprites({
      name: 'streaks', sprite: 'spark', rate: streaks * 2 * fx.intensity, life: [0.25, 0.5], from: { shape: 'box', w: 1.3, h: 2.3, at: [0.1, 0.95] },
      dir: Math.PI, spread: 0.06, speed: [windSpeed * 0.6, windSpeed], drag: 2, size: [0.035 * k, 0.06 * k], aspect: [5, 9],
      sizeOver: fall(0.5), color: ['core', 'primary', 'accent'], alpha: 0.9, alphaOver: fall(0.4), glow: 0.7,
      close: { size: ramp(1, 0, (x) => Math.min(1, x * 3)) },
    });
    fx.sound('whoosh', { loop: true, volume: 0.5, pitch: 0.8 });
  },
});
