import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { floorBufferSwirl, polishSheen } from '../../shapes/floor-buffer-swirls.ts';

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'light.floor-buffer-swirls',
  title: 'Floor buffer swirls',
  category: 'light',
  use: 'Play across a patch of floor when a rotary floor buffer has passed, leaving overlapping circles of freshly buffed gloss.',
  find: {
    en: ['floor buffer leaves shiny swirls', 'buffing floor circular polish tracks', 'shiny overlapping pad swirls', 'freshly buffed floor shine', 'rotary floor polisher gloss'],
    zh: ['抛光机在地板留下闪亮旋涡', '地板打蜡圆形抛光痕', '打磨机转圈擦亮地面', '光滑重叠的圆形亮痕', '擦亮地板的旋转光痕'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: 2.8,
  extent: 2.75,
  extentMax: 3.35,
  kind: 'sweep',
  objects: [],
  params: {
    radius: { default: 0.98, min: 0.82, max: 1.24, about: 'Radius of each round polish track.' },
    span: { default: 1.52, min: 1.05, max: 1.75, about: 'Half the distance the buffer travels left to right.' },
    weave: { default: 0.46, min: 0.24, max: 0.62, about: 'How far the tracks weave above and below the centre line.' },
    tracks: { default: 5, min: 3, max: 6, about: 'Number of overlapping circular tracks left behind.' },
    twist: { default: 0.85, min: 0.35, max: 1.25, about: 'Tightness of the spiral ribs in each polish track.' },
    shine: { default: 0.9, min: 0.35, max: 1.25, about: 'Strength of the crescent gloss, bright rims and hot glints.' },
    pace: { default: 0.22, min: 0.14, max: 0.32, about: 'Seconds between one track appearing and the next.' },
    sparkle: { default: 10, min: 4, max: 16, about: 'Number of four-point glints twinkling on the fresh polish.' },
    dust: { default: 14, min: 5, max: 24, about: 'Number of fine polish motes drifting up off the floor.' },
  },
  variants: {
    satinWax: {
      about: 'A pale satin coat buffed in broad slow circles with a warm golden sheen.',
      colors: ['#e8b54a', '#6b4216', '#fff3cc', '#ff9f3a'],
      speed: 0.9,
      params: { radius: 1.12, span: 1.44, weave: 0.4, tracks: 4, twist: 0.55, shine: 1.05, pace: 0.26, sparkle: 6, dust: 14 },
    },
    quickBuff: {
      about: 'A fast bright buff across a wide floor with small tight swirls and plenty of sparkle.',
      colors: ['#35d7ff', '#0f4c8c', '#e8ffff', '#ff4fd8'],
      speed: 1.25,
      params: { radius: 0.86, span: 1.66, weave: 0.34, tracks: 6, twist: 1.15, shine: 1.15, pace: 0.15, sparkle: 14, dust: 7 },
    },
    midnightPolish: {
      about: 'Deep indigo wax laid in lazy overlapping rings with cool violet highlights.',
      colors: ['#8f7dff', '#231a5e', '#ded9ff', '#ff59c4'],
      speed: 0.82,
      params: { radius: 1.18, span: 1.28, weave: 0.56, tracks: 5, twist: 1.0, shine: 0.8, pace: 0.29, sparkle: 5, dust: 18 },
    },
  },
  build(fx) {
    const { radius, span, weave, tracks, twist, shine, pace, sparkle, dust } = fx.p as Record<
      'radius' | 'span' | 'weave' | 'tracks' | 'twist' | 'shine' | 'pace' | 'sparkle' | 'dust', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const D = fx.duration;
    const n = Math.max(3, Math.min(6, Math.round(tracks)));
    const rBase = radius * k;
    const quadOf = (r: number) => r / 0.9;
    const spread = Math.min(span * k, (n - 1) * 0.58 * rBase);
    const lateral = Math.min(weave * k, 0.54 * rBase);
    const stepTime = Math.min(pace, (D - 0.85) / Math.max(1, n - 1));
    const dir = fx.rand.sign();
    const lightAngle = 2.25 + fx.rand.range(-0.22, 0.22);
    const fadeStart = D - 0.5;
    const fadeSpan = 0.46;

    const envelope = (at: number, dur: number) => {
      const clock = (u: number) => at + u * dur;
      return {
        fade: (u: number) => ease.outCubic(clamp01((clock(u) - at) / 0.2)) * (1 - smooth((clock(u) - fadeStart) / fadeSpan)),
        grow: (u: number) => 0.42 + 0.58 * ease.outCubic(clamp01((clock(u) - at) / 0.24)),
        spin: (u: number) => ease.outCubic(clamp01((clock(u) - at) / 0.42)),
      };
    };

    const spots: { x: number; y: number; r: number; start: number; phase: number; turn: number }[] = [];
    for (let i = 0; i < n; i += 1) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      const side = i % 2 === 0 ? -1 : 1;
      spots.push({
        x: dir * (f * 2 - 1) * spread + fx.rand.range(-0.045, 0.045) * k,
        y: side * lateral * fx.rand.range(0.82, 1.0) + fx.rand.range(-0.04, 0.04) * k,
        r: rBase * fx.rand.range(0.93, 1.07),
        start: i * stepTime,
        phase: fx.rand.range(0, TAU),
        turn: lightAngle + fx.rand.range(-0.2, 0.2),
      });
    }

    for (const spot of spots) {
      const life = D - spot.start;
      const full = quadOf(spot.r);
      const swirlEnv = envelope(spot.start, life);
      fx.shape(floorBufferSwirl, {
        name: 'swirls', space: 'ground', at: spot.start, dur: life,
        pos: [spot.x, spot.y], size: (u) => full * swirlEnv.grow(u), alpha: swirlEnv.fade,
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: 0.24 + 0.16 * shine,
        p: {
          radius: 0.9,
          twist,
          phase: (u) => spot.phase + (calm ? 0.22 * u : 1.15 * swirlEnv.spin(u)),
          turn: (u) => spot.turn + 2.2 + (calm ? 0.1 * u : 0.42 * ease.outCubic(u)),
          shine,
        },
      });

      const sheenAt = spot.start + 0.03;
      const sheenDur = life - 0.03;
      const sheenEnv = envelope(sheenAt, sheenDur);
      fx.shape(polishSheen, {
        name: 'sheen', space: 'ground', at: sheenAt, dur: sheenDur,
        pos: [spot.x, spot.y], size: (u) => full * sheenEnv.grow(u), alpha: sheenEnv.fade,
        color: 'core', color2: 'accent', color3: 'primary',
        glow: 0.42 + 0.2 * shine,
        p: {
          radius: 0.72,
          span: 1.5,
          turn: (u) => spot.turn + (calm ? 0.08 * u : 0.7 * ease.outCubic(u)),
          width: 0.058 * (0.75 + 0.3 * shine),
          echo: 0.56,
          shine,
        },
      });
    }

    const glintStart = 0.3;
    const glintEmit = Math.max(0.6, D - 1.75);
    fx.sprites({
      name: 'glints', space: 'ground', sprite: 'flare',
      count: Math.max(2, Math.round(sparkle * k)), at: glintStart, emit: glintEmit,
      life: [0.38, 0.58],
      from: { shape: 'box', w: spread * 1.8, h: lateral * 2 + rBase * 0.95 },
      speed: [0.01, 0.14], drag: 4, rot: [-0.35, 0.35], spin: calm ? [0, 0] : [0.4, 1.3],
      size: [0.13 * k, 0.26 * k], sizeOver: (u) => 0.4 + 0.6 * Math.sin(Math.PI * clamp01(u)),
      alphaOver: (u) => Math.pow(Math.sin(Math.PI * clamp01(u)), 0.75),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });

    const dustStart = 0.12;
    const dustEmit = Math.max(0.6, D - 1.4);
    fx.sprites({
      name: 'motes', space: 'ground', sprite: 'mote',
      count: Math.max(2, Math.round(dust * k)), at: dustStart, emit: dustEmit,
      life: [0.55, 0.85],
      from: { shape: 'box', w: spread * 1.7, h: lateral * 2 + rBase * 0.75 },
      dir: Math.PI / 2, spread: 1.1, speed: [0.08, 0.42], drag: 1.4, gravity: -0.32,
      size: [0.06 * k, 0.11 * k], sizeOver: (u) => 0.65 + 0.35 * Math.sin(Math.PI * clamp01(u)),
      alphaOver: (u) => Math.min(smooth(u / 0.18), 1 - smooth((u - 0.55) / 0.45)),
      wobble: { amp: 0.05, freq: 3.2 }, rot: [0, Math.PI], spin: calm ? [0, 0.2] : [0.5, 1.8],
      color: ['accent', 'primary', 'secondary'], glow: 0.85,
    });

    fx.sound('whoosh', { at: 0.03, volume: 0.38, pitch: 0.78 });
    fx.sound('sparkle', { at: D - 1.25, volume: 0.22, pitch: 1.1 });
  },
});
