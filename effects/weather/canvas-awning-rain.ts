import { TAU, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { canvasAwning } from '../../shapes/canvas-awning-rain.ts';

type Params = 'span' | 'stripes' | 'scallops' | 'valance' | 'rain' | 'bounce' | 'rebound' | 'drips' | 'streak';

/** Height of the back top rail of the canopy, in effect units. */
const TOP = 1.75;
/** Height of the front lip of the canopy where the valance hangs. */
const LIP = 0.42;
/** How far the front lip sags at its centre, in effect units. */
const SAG = 0.1;
/** Back rail half-width as a fraction of the front lip half-width. */
const BACK = 0.72;
/** Margin of the shape quad around the awning silhouette. */
const PAD = 1.05;

/** Shrink shut over the first third of the release so nothing lingers in flat themes. */
const closeSize = { size: keys([0, 1], [0.35, 0], [1, 0]) };

function scene(fx: Fx<Params>, calm: boolean): void {
  const { span, stripes, scallops, valance, rain, bounce, rebound, drips, streak } = fx.p;
  const halfW = span * PAD;
  const quadTop = TOP + 0.06;
  const quadBot = LIP - SAG - valance - 0.06;
  const midY = (quadTop + quadBot) / 2;
  const halfH = (quadTop - quadBot) / 2;
  const phase = fx.rand.range(0, TAU);
  const motion = calm ? 0.55 : 1;

  // Where the sloped canvas meets a falling drop, in world units.
  const backW = span * BACK;
  const slope = Math.max(0.001, span - backW);
  const surfaceY = (x: number): number => {
    const ax = Math.abs(x);
    if (ax <= backW) return TOP;
    if (ax >= span) return LIP;
    return LIP + (TOP - LIP) * ((span - ax) / slope);
  };

  // Rain falling from above onto the sloped canvas; drops vanish where they strike the cloth.
  const rainRate = rain * (calm ? 0.85 : 1);
  fx.sprites({
    name: 'rain', sprite: 'spark', rate: rainRate * fx.intensity, life: 0.5,
    from: { shape: 'box', w: 1.92 * span, h: 0.5, at: [0, 2.65] },
    dir: -Math.PI / 2, spread: 0.05,
    speed: [2, 3.2], gravity: 15,
    size: [0.046, 0.072], aspect: [6.5 * streak, 10.5 * streak], rot: 'velocity',
    color: ['accent', 'primary', 'core'], alphaOver: fade(0.02, 0.14), glow: 0.68,
    close: closeSize,
    each: (p: Particle) => { if (p.y <= surfaceY(p.x) - 0.03) p.alpha = 0; },
  });

  // The canvas awning itself.
  fx.shape(canvasAwning, {
    name: 'awning', pos: [0, midY], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    close: { size: keys([0, 1], [0.88, 0], [1, 0]) },
    p: {
      stripes: Math.round(stripes), scallops: Math.round(scallops),
      top: (TOP - midY) / halfH, lip: (LIP - midY) / halfH,
      back: (BACK * span) / halfW, front: span / halfW,
      sag: SAG / halfH, valance: valance / halfH, wet: 0.78, phase,
    },
  });

  // Small droplets kicked straight up at each impact on the wet canvas.
  fx.sprites({
    name: 'splash', sprite: 'mote', rate: rainRate * 0.4 * fx.intensity, life: 0.5,
    from: { shape: 'box', w: 1.2 * span, h: 0.45, at: [0, 1.1] },
    dir: Math.PI / 2, spread: 1.15,
    speed: [0.9 * rebound * motion, 2.4 * rebound * motion], gravity: 12,
    size: [0.018, 0.034], aspect: [1, 1.6], rot: 'velocity',
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.04, 0.5), glow: 0.8,
    close: closeSize,
  });

  // Larger drops that rebound up and out over both sides of the canvas, then fall past the valance.
  const bounceRate = bounce * (calm ? 0.7 : 1);
  for (const side of [-1, 1] as const) {
    fx.sprites({
      name: 'bounce', sprite: 'mote', rate: bounceRate * 0.5 * fx.intensity, life: 0.5,
      from: { shape: 'box', w: 0.62 * span, h: 0.6, at: [side * 0.35 * span, 1.05] },
      dir: side < 0 ? 1.98 : Math.PI - 1.98, spread: 0.55,
      speed: [2 * rebound * motion, 3.5 * rebound * motion],
      gravity: 20, drag: 0.35,
      size: [0.042, 0.072], aspect: [1.4, 2.4], rot: 'velocity',
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.05, 0.5), glow: 0.82,
      close: closeSize,
    });
  }

  // Runoff dripping in a loose curtain from the scalloped hem of the valance.
  fx.sprites({
    name: 'drips', sprite: 'spark', rate: drips * fx.intensity, life: 0.5,
    from: { shape: 'box', w: 1.86 * span, h: 0.08, at: [0, LIP - SAG - valance * 0.8] },
    dir: -Math.PI / 2, spread: 0.04,
    speed: [0.2, 0.75], gravity: 10,
    size: [0.042, 0.068], aspect: [3 * Math.sqrt(streak), 6.2 * Math.sqrt(streak)], rot: 'velocity',
    color: ['accent', 'primary', 'core'], alphaOver: fade(0.06, 0.3), glow: 0.7,
    close: closeSize,
  });

  fx.sound('rain', { loop: true, volume: 0.45 + Math.min(0.25, rain / 600) });
  fx.sound('drip', { at: 0.45, volume: 0.28, pitch: 1.2 });
}

export default defineEffect({
  id: 'weather.canvas-awning-rain',
  title: 'Rain bouncing off canvas awning',
  category: 'weather',
  use: 'Place over a shopfront or terrace awning to show rain pelting the sloped canvas, splashing off it and dripping from its scalloped hem.',
  find: {
    en: ['rain bouncing off canvas awning', 'rain on shop awning', 'rain hitting canopy', 'awning in the rain', 'rain splashing off canvas', 'dripping awning', 'storefront awning rain'],
    zh: ['雨打在遮阳篷上', '雨篷上的雨滴', '帆布雨棚弹雨', '店铺雨棚下雨', '屋檐滴水'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: 2, release: 0.6,
  extent: 3.35, extentMax: 4.75, center: [0, 0.7],
  kind: 'drops', objects: ['awning'],
  params: {
    span: { default: 3, min: 2.2, max: 4.2, about: 'Half-width of the awning front lip in units.' },
    stripes: { default: 7, min: 4, max: 12, about: 'Number of vertical fabric stripes across the awning.' },
    scallops: { default: 7, min: 4, max: 12, about: 'Number of rounded scallops along the hanging valance.' },
    valance: { default: 0.6, min: 0.35, max: 0.9, about: 'Depth of the scalloped valance hanging from the lip, in units.' },
    rain: { default: 160, min: 45, max: 280, about: 'Falling rain streaks per second onto the canvas.' },
    bounce: { default: 42, min: 12, max: 85, about: 'Rebounding droplets per second kicked off the canvas.' },
    rebound: { default: 1, min: 0.55, max: 1.35, about: 'How high and wide the rebounds spring off the canvas.' },
    drips: { default: 30, min: 6, max: 56, about: 'Runoff drips falling per second from the scalloped hem.' },
    streak: { default: 1, min: 0.55, max: 1.45, about: 'Length of the falling rain streaks and drips.' },
  },
  variants: {
    downpour: {
      about: 'A heavy squall hammers the awning with dense long streaks, high rebounds and a steady curtain of drips.',
      params: { rain: 245, bounce: 76, rebound: 1.3, drips: 46, streak: 1.35, valance: 0.72 },
      speed: 1.05,
    },
    sunshower: {
      about: 'Warm gold rain sparks off the canvas in a light passing shower with few slow drips.',
      colors: ['#e8a33d', '#a85d2b', '#fff0b8'],
      params: { rain: 85, bounce: 26, rebound: 0.82, drips: 12, streak: 0.72, span: 2.8 },
      speed: 0.82,
    },
    drizzle: {
      about: 'A thin misty drizzle patters on a small narrow awning with short drops and sparse drips.',
      params: { span: 2.4, stripes: 5, scallops: 5, valance: 0.42, rain: 62, bounce: 16, rebound: 0.62, drips: 9, streak: 0.62 },
      scale: 0.85,
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
