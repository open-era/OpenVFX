// A shaft of daylight swells in from a high window and widens down to the floor while a single candle gutters and
// goes out: as the sunbeam brightens and its patch spreads over the boards, the flame shrinks, its warm halo and
// pool of light fade away and a thin wisp of smoke curls up from the dead wick. The sunlit room then holds until
// the game stops the effect.
import { defineEffect, keys, materialShape, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { candleDrips, candleFlame, candleWax, candleWick, sunPatch, sunShaft, wickSmoke } from '../../shapes/sunbeam-candle-dim.ts';

type Controls = 'width' | 'haze' | 'rays' | 'flicker' | 'candleHeight' | 'flameSize' | 'glow' | 'beamDust' | 'smoke' | 'hold';
type Fn = (u: number) => number;

/** Seconds the daylight takes to come all the way in. */
const OPEN = 2.4;
/** Seconds of the held sunlit state: a whole number of toon (15 a second) and pixel (12 a second) drawings. */
const HELD = 3;
/** Seconds from stop() to empty. */
const RELEASE = 0.9;
/** Where the candle stands on the floor, the wax height at candleHeight 1, and the shaft's quad. */
const CANDLE_X = -0.42;
const WAX_H = 0.92;
const WAX_HALF_W = 0.30;
const WAX_HALF_H = 0.794;
const SHAFT_POS: readonly [number, number] = [0.60, 1.35];
const SHAFT_SIZE: readonly [number, number] = [1.25, 1.50];
/** The sunbeam's apex (window) and where it lands on the floor, in effect units. */
const APEX: readonly [number, number] = [1.95, 3.05];
const FLOOR: readonly [number, number] = [0.45, 0.03];

/** How a standing layer closes on stop(): holds, then shrinks shut before the release ends. */
const shut = keys([0, 1], [0.32, 1], [0.74, 0.3], [1, 0]);
const shutFade = keys([0, 1], [0.28, 1], [0.72, 0.4], [1, 0]);

function make(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flk = calm ? p.flicker * 0.3 : p.flicker;
  const phase = fx.rand.next();
  const wind = Math.max(-0.5, Math.min(0.5, fx.look.wind * 0.008));

  // ---- geometry from the parameters
  const H = WAX_H * p.candleHeight;
  const waxHalfW = WAX_HALF_W * H;
  const waxHalfH = WAX_HALF_H * H;
  const flameHW = 0.17 * p.flameSize;
  const flameHH = 0.30 * p.flameSize;
  const flameBase = H + 0.045;
  const flameCy = flameBase + 0.85 * flameHH;
  const poolR = 0.56 * p.glow;
  const haloW = 0.62 * p.flameSize * Math.sqrt(p.glow);
  const haloH = 0.74 * p.flameSize * Math.sqrt(p.glow);
  // The shaft quad maps one unit of uv to 1.320 units across the beam, so the beam's uv half-width follows.
  const widthUv = p.width / 1.320;
  const patchScale = p.width / 0.78;
  const flameDur = p.hold + 1.15;
  const glowDur = flameDur + 0.35;

  // ---- the sunbeam: a shaft that reaches down, widens and brightens over the opening, then holds and shimmers
  const reach = keys([0, 0.40], [0.25, 0.56], [0.58, 0.84], [0.84, 1], [1, 1]);
  const widen = keys([0, 0.34], [0.30, 0.54], [0.62, 0.82], [0.86, 1], [1, 1]);
  const power = keys([0, 0.38], [0.30, 0.66], [0.68, 0.90], [0.90, 1], [1, 1]);
  const shaft = (wCurve: Fn, reachCurve: Fn, powerCurve: Fn) => ({
    pos: SHAFT_POS,
    size: SHAFT_SIZE,
    color: 'core' as const, color2: 'secondary' as const, color3: 'accent' as const,
    glow: 0.85,
    alpha: p.haze,
    p: {
      reach: reachCurve,
      width: (u: number) => widthUv * wCurve(u),
      top: (u: number) => 0.12 + 0.04 * wCurve(u),
      rays: p.rays,
      streak: 6.5,
      power: powerCurve,
      phase,
    },
  });
  fx.shape(sunShaft, {
    name: 'sunbeam', loop: false, dur: OPEN,
    ...shaft(widen, reach, power),
    close: { size: shut, alpha: shutFade },
  });
  fx.shape(sunShaft, {
    name: 'sunbeam', at: OPEN, loop: true, dur: HELD,
    ...shaft(() => 1, () => 1, () => 1),
    close: { size: shut, alpha: shutFade },
  });
  fx.light({
    name: 'sunbeam', at: 0.5, loop: false, dur: OPEN - 0.5,
    color: 'core',
    intensity: (u: number) => 0.9 * p.haze * keys([0, 0.2], [0.6, 0.85], [1, 1])(u),
    radius: 2.6 + 0.6 * p.width,
    pos: [FLOOR[0], 0.5],
    close: { alpha: shutFade },
  });

  // ---- the patch of daylight on the floor: grows out from under the landing point and holds
  const patchGrow = keys([0, 0.22], [0.24, 0.56], [0.58, 0.84], [0.86, 1], [1, 1]);
  const patchDims = (grow: Fn): readonly [Fn, Fn] => [
    (u: number) => 0.86 * patchScale * grow(u),
    (u: number) => 0.60 * patchScale * grow(u),
  ];
  const patchAlpha = soft ? p.haze * 0.78 : p.haze;
  fx.shape(sunPatch, {
    name: 'sunbeam', space: 'ground', at: 0.7, loop: false, dur: OPEN - 0.7,
    pos: [0.44, 0.055],
    size: patchDims(patchGrow),
    color: 'core', color2: 'primary',
    glow: 0.6,
    alpha: patchAlpha,
    p: { bars: 1, phase },
    close: { size: shut, alpha: shutFade },
  });
  fx.shape(sunPatch, {
    name: 'sunbeam', space: 'ground', at: OPEN, loop: true, dur: HELD,
    pos: [0.44, 0.055],
    size: patchDims(() => 1),
    color: 'core', color2: 'primary',
    glow: 0.6,
    alpha: patchAlpha,
    p: { bars: 1, phase },
    close: { size: shut, alpha: shutFade },
  });

  // ---- dust motes drifting down the shaft in a 3D cone from the window to the floor
  const coneTop: readonly [number, number] = [1.72, 2.61];
  const coneLen = Math.hypot(FLOOR[0] - coneTop[0], FLOOR[1] - coneTop[1]);
  const beamDir = Math.atan2(FLOOR[1] - coneTop[1], FLOOR[0] - coneTop[0]);
  fx.field({
    name: 'dust', sprite: 'mote',
    at: 0.4, loop: true, dur: HELD,
    rate: Math.max(8, p.beamDust) * fx.intensity,
    life: [1.5, 3],
    from3d: { shape: 'cone', at: [coneTop[0], coneTop[1], 0], r: 0.85 * p.width, h: coneLen },
    dir: beamDir, tilt: 0.08, spread: 0.6,
    speed: [0.03, 0.13], drag: 0.6, gravity: 0.08, gravityZ: -0.02, dragZ: 0.8,
    size: [0.046 * k, 0.092 * k],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.8, 1], [1, 0.55]),
    alphaOver: keys([0, 0], [0.15, 1], [0.72, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 1,
    flow: { strength: 0.05 + 0.06 * p.flicker, z: 0.14, scale: 0.5, scroll: 0.8 },
    close: { size: shut },
  });

  // ---- the candle: a wax pillar standing on the floor (a real column mesh in 3D, a drawn candle elsewhere)
  fx.mesh({
    name: 'candle', geometry: 'column', count: 1, variation: 0,
    loop: true, dur: HELD,
    size: H, pos: [CANDLE_X, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.06,
    close: { size: shut },
    fallback: {
      shape: candleWax,
      spec: {
        pos: [CANDLE_X, 0.556 * H],
        size: [waxHalfW, waxHalfH],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
        p: { wax: 0.55, phase },
        close: { size: shut },
      },
    },
  });
  // Melted wax collar around the top of the pillar.
  fx.mesh({
    name: 'candle', geometry: 'ring3', count: 1, variation: 0,
    loop: true, dur: HELD,
    size: 0.27 * H, pos: [CANDLE_X, 0, H - 0.02],
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.35, emissive: 0.05,
    close: { size: shut },
    fallback: {
      shape: ring,
      spec: {
        pos: [CANDLE_X, H - 0.02], size: [0.27 * H, 0.14 * H],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.05,
        p: { radius: 0.8, width: 0.2, bloom: 0.35 },
        close: { size: shut },
      },
    },
  });
  // Wax runs down the sunlit front of the pillar and the charred wick on top.
  fx.shape(candleDrips, {
    name: 'candle', loop: true, dur: HELD,
    pos: [CANDLE_X, 0.556 * H],
    size: [waxHalfW, waxHalfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { wax: 0.55, phase },
    close: { size: shut },
  });
  fx.shape(candleWick, {
    name: 'candle', loop: true, dur: HELD,
    pos: [CANDLE_X, H + 0.05],
    size: [0.05, 0.09],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { lean: 0.14 },
    close: { size: shut },
  });

  // ---- the candle's warm halo, pool of light on the floor and its point light, all guttering out with the flame
  const dimSize = keys([0, 1], [0.36, 0.96], [0.64, 0.82], [0.80, 0.52], [0.92, 0.20], [1, 0]);
  const dimAlpha = keys([0, 1], [0.40, 0.95], [0.68, 0.78], [0.84, 0.42], [0.96, 0.10], [1, 0]);
  const dimLight = keys([0, 1], [0.40, 0.92], [0.68, 0.74], [0.86, 0.32], [1, 0]);
  fx.shape(disc, {
    name: 'candleGlow', space: 'ground', loop: false, dur: glowDur,
    pos: [CANDLE_X, 0.02],
    size: [(u: number) => poolR * dimSize(u), (u: number) => poolR * 0.62 * dimSize(u)],
    color: 'secondary', color2: 'primary',
    glow: soft ? 0.85 : 0,
    alpha: soft ? (u: number) => 0.62 * dimAlpha(u) : 1,
    p: { radius: 0.82, hole: -0.5, bloom: 0.35 },
    close: { size: shut, alpha: shutFade },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'candleGlow', loop: false, dur: glowDur,
      pos: [CANDLE_X, flameCy + 0.05],
      size: [(u: number) => haloW * dimSize(u), (u: number) => haloH * dimSize(u)],
      color: 'secondary', color2: 'primary', glow: 1,
      alpha: (u: number) => (0.5 + 0.07 * flk * Math.sin(u * TAU * 3 + phase * TAU)) * dimAlpha(u),
      p: { radius: 1, power: 2 },
      close: { size: shut, alpha: shutFade },
    });
  }
  fx.light({
    name: 'candleGlow', loop: false, dur: glowDur,
    color: 'primary',
    intensity: (u: number) => 0.95 * p.glow * dimLight(u) * (1 + 0.08 * flk * Math.sin(u * TAU * 3 + phase * TAU)),
    radius: 2.1 * p.glow + 0.4,
    pos: [CANDLE_X, flameCy],
    close: { alpha: shutFade },
  });

  // ---- the flame: upright volumetric matter that gutters, shrinks and goes out
  const flameShrink = keys([0, 1], [0.28, 1.02], [0.44, 0.94], [0.56, 1.0], [0.68, 0.80], [0.80, 0.56], [0.92, 0.26], [1, 0]);
  fx.volume({
    name: 'flame', ...materialShape('fire'), fallback: candleFlame,
    loop: false, dur: flameDur,
    pos: [CANDLE_X, flameCy],
    size: [(u: number) => flameHW * flameShrink(u), (u: number) => flameHH * flameShrink(u)],
    glow: 0.9,
    p: {
      sway: (u: number) => flk * (0.04 + 0.22 * u) + wind * 0.6,
      wobble: (u: number) => 0.55 + 0.45 * u,
      width: 0.68,
      phase,
    },
    thickness: 0.85,
    density: 1.2,
    turbulence: 0.6,
    flow: 0.9,
    close: { size: shut, alpha: shutFade },
  });
  // A last ember on the wick as the flame dies.
  fx.shape(disc, {
    name: 'flame', at: p.hold + 0.8, loop: false, dur: 1.05,
    pos: [CANDLE_X, H + 0.115],
    size: [0.13 * p.flameSize, 0.13 * p.flameSize],
    color: 'primary', color2: 'core', glow: 0.9,
    alpha: keys([0, 0], [0.12, 1], [0.45, 0.75], [0.80, 0.30], [1, 0]),
    p: { radius: 0.72, hole: -0.5, bloom: 0.35 },
    close: { size: shut, alpha: shutFade },
  });

  // ---- the wick smoke: a thin volumetric wisp curling up after the flame is out
  const wispGrow = keys([0, 0.35], [0.22, 0.85], [0.66, 1], [1, 0.9]);
  fx.volume({
    name: 'smoke', material: 'smoke', color: 'secondary', color2: 'primary', color3: 'core', fallback: wickSmoke,
    at: p.hold + 0.72, loop: false, dur: 1.35,
    pos: (u: number) => [
      CANDLE_X + 0.04 * u + wind * 0.8 * u * u,
      flameBase + 0.08 + (0.45 + 0.24 * p.smoke) * u * (0.35 + 0.65 * u),
    ],
    size: [
      (u: number) => 0.20 * (0.55 + 0.5 * p.smoke) * wispGrow(u),
      (u: number) => 0.42 * (0.60 + 0.45 * p.smoke) * wispGrow(u),
    ],
    glow: 0.08,
    alpha: keys([0, 0], [0.12, 0.9], [0.50, 0.55], [0.82, 0.2], [1, 0]),
    p: { curl: 0.62 + wind * 0.4, turns: 1.15, width: 0.46, phase },
    density: 1.15 + 0.45 * p.smoke,
    thickness: 0.75,
    turbulence: 0.85,
    flow: 0.55,
    close: { size: shut, alpha: shutFade },
  });

  fx.sound('shimmer', { at: 0.06, volume: 0.30, pitch: 0.86 });
  fx.sound('hiss', { at: p.hold + 1.0, volume: 0.34, pitch: 0.9 });
  fx.sound('wind', { loop: true, volume: 0.12, pitch: 0.9 });
}

export default defineEffect<Controls>({
  id: 'light.sunbeam-candle-dim',
  title: 'Sunbeam dims candle',
  category: 'light',
  kind: 'lightcast',
  objects: ['candle'],
  use: 'Place on a dim room with a single candle when daylight floods in from a high window and the candle gutters out; keep it playing while the sunlit room holds and stop() to end it.',
  find: {
    en: ['sunbeam brightens as the candle dims', 'daylight comes in while a candle goes out', 'shaft of sunlight puts out candle', 'sunbeam grows and candle gutters', 'morning light dims a burning candle'],
    zh: ['日光变亮蜡烛变暗', '阳光洒进房间吹灭蜡烛', '光柱变亮烛光变暗', '阳光照进来蜡烛熄灭'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: HELD,
  release: RELEASE,
  attack: 0,
  extent: 1.60,
  extentMax: 1.84,
  center: [0.3, 1.27],
  params: {
    width: { default: 0.78, min: 0.50, max: 1.15, about: 'Width of the sunbeam where it lands on the floor, in effect units.' },
    haze: { default: 0.85, min: 0.55, max: 1.0, about: 'How bright and strong the shaft of daylight and its floor patch are.' },
    rays: { default: 0.55, min: 0, max: 1, about: 'How strongly the light breaks into streaked rays across the shaft; 0 for a smooth shaft.' },
    flicker: { default: 1, min: 0.3, max: 1.7, about: 'How much the flame sways and gutters and the dust drifts in the sunbeam.' },
    candleHeight: { default: 1, min: 0.75, max: 1.2, about: 'Height of the wax candle body, relative to the default pillar.' },
    flameSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of the candle flame, its ember and its warm halo.' },
    glow: { default: 1, min: 0.4, max: 1.5, about: 'Size and strength of the candle\'s warm halo and pool of light on the floor.' },
    beamDust: { default: 40, min: 12, max: 120, about: 'How many dust motes drift through the sunbeam each second.' },
    smoke: { default: 0.85, min: 0.35, max: 1.4, about: 'Amount and thickness of the smoke curling from the wick once the flame is out.' },
    hold: { default: 0.75, min: 0.45, max: 1.15, about: 'Seconds the candle still burns brightly before its flame starts to gutter.' },
  },
  variants: {
    goldenHour: {
      about: 'A low honey-gold sunbeam comes in slowly over a wide pool of warm candlelight.',
      colors: ['#ffd27a', '#c97b2e', '#ffe6a8', '#fff6dc'],
      params: { width: 0.92, glow: 1.25, flicker: 0.75, beamDust: 30, hold: 0.9, rays: 0.45 },
      speed: 0.85,
    },
    tinyCandle: {
      about: 'A short, quick transition with a small candle, a narrow sharp shaft and light smoke.',
      params: { candleHeight: 0.78, flameSize: 0.8, width: 0.6, beamDust: 20, smoke: 0.5, hold: 0.5 },
      speed: 1.15,
    },
    moonlit: {
      about: 'Pale blue moonlight pours in through the window as the candle gutters out, with a smooth cool shaft.',
      colors: ['#9fc4ff', '#3b4b94', '#d6e6ff', '#f0f6ff'],
      params: { width: 0.72, flicker: 0.55, beamDust: 60, rays: 0.3, glow: 0.8, smoke: 0.7 },
    },
    stormBreak: {
      about: 'A broad, hard, bright beam of sun breaks through with heavy dust and thick smoke as the flame dies fast.',
      params: { width: 1.1, haze: 1, rays: 0.85, flicker: 1.4, beamDust: 100, smoke: 1.3, hold: 0.5, flameSize: 1.15 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
