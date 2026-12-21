import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { bottleFlask, mouthSeal, plateSheen, rivetedPlate } from '../../shapes/scuffed-metal-sheen.ts';

type Control = 'span' | 'height' | 'rivets' | 'tilt' | 'band' | 'crossing' | 'wear' | 'neck' | 'gauge' | 'lock';

const RADIUS = 2.4;
const DURATION = 1.8;

function scene(fx: Fx<Control>, calm: boolean) {
  const { span, height, rivets, tilt, band, crossing, wear, neck, gauge, lock } = fx.p;
  const R = RADIUS * Math.sqrt(fx.intensity);
  const seed = fx.rand.range(1, 29);
  const phase = fx.rand.range(0, Math.PI * 2);

  // Everything opens, holds, then shrinks away before the play ends.
  const open = keys([0, 0], [0.075, 0.9], [0.13, 1], [0.78, 1], [0.87, 0.68], [0.96, 0]);
  const size = (u: number) => R * open(u);

  const bot = -height + 0.06;
  const top = height - 0.05;
  const mouth = bot + 0.94 * (top - bot);
  const flaskX = 0.36;

  const sealStart = Math.max(0.1, lock - 0.3);
  const sealShow = keys(
    [0, 0], [Math.max(0.01, sealStart - 0.01), 0], [sealStart + 0.055, 1],
    [0.79, 1], [0.875, 0.62], [0.95, 0],
  );
  const sealSize = (u: number) => R * open(u) * sealShow(u);

  const reach = span + Math.abs(tilt) * height + band + 0.16;
  const sweepStart = 0.08;
  const sweepEnd = 0.1 + 0.66 * crossing;
  const travel = (u: number) => {
    if (calm) return 0;
    const t = Math.max(0, Math.min(1, (u - sweepStart) / (sweepEnd - sweepStart)));
    const e = t * t * (3 - 2 * t);
    return reach * (-1 + 2 * e);
  };
  const draw = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - sealStart) / Math.max(0.05, lock - sealStart)));
    return t * t * (3 - 2 * t);
  };
  const flood = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - lock + 0.008) / 0.105));
    return t * t * (3 - 2 * t);
  };

  fx.shape(rivetedPlate, {
    name: 'plate', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { span, h: height, rivets: Math.round(rivets), wear, seed },
  });
  fx.shape(plateSheen, {
    name: 'sheen', size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.22,
    p: { span, h: height, tilt, band, travel, wear, seed },
  });
  fx.shape(bottleFlask, {
    name: 'flask', size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { x: flaskX, bot, top, neck, seed },
  });
  fx.shape(mouthSeal, {
    name: 'seal', size: sealSize, color: 'secondary', color2: 'accent', color3: 'core', glow: 0.28,
    p: {
      x: flaskX, mouth, neck, gauge, lobes: 5, draw, flood,
      flow: (u: number) => phase + (calm ? 2.4 : 7.6) * (draw(u) + 0.25 * u),
    },
  });

  const lockTime = lock * DURATION;
  fx.sprites({
    name: 'glints', sprite: 'spark', at: lockTime, emit: 0.06,
    count: Math.round(14 * fx.intensity), life: [0.2, 0.34],
    from: { shape: 'disc', at: [flaskX * R, mouth * R], r: R * 0.09 },
    speed: [R * 0.32, R * 1.1], drag: 2.4,
    size: [0.055, 0.1], aspect: [1.3, 2.3],
    color: ['core', 'accent', 'primary'], alphaOver: (u: number) => Math.max(0, 1 - u * u),
    glow: 0.85,
  });

  fx.sound('sweep', { at: DURATION * (sweepStart + 0.35 * (sweepEnd - sweepStart)), volume: 0.3, pitch: 1.12 });
  fx.sound('click', { at: lockTime, volume: 0.34, pitch: 1.4 });
  fx.sound('sparkle', { at: lockTime, volume: 0.18, pitch: 1.3 });
  fx.feel({ at: lockTime, shake: 0.04 });
}

export default defineEffect({
  id: 'light.scuffed-metal-sheen',
  title: 'Scuffed metal bottle sheen',
  category: 'light',
  use: 'Centre on a flat riveted plate beside a flask to sweep a scuffed highlight across the plate while the flask mouth closes with a metal seal.',
  find: {
    en: ['scuffed metal bottle sheen', 'scuffed highlight across riveted plate', 'metal sheen sweeping a riveted panel', 'flask mouth metal seal', 'worn steel plate glint'],
    zh: ['刮花金属瓶光泽', '铆钉钢板划痕高光', '瓶口金属封口', '磨损金属板扫光'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: RADIUS,
  kind: 'sweep',
  objects: ['plate', 'flask'],
  params: {
    span: { default: 0.92, min: 0.72, max: 1, about: 'Half-width of the plate as a share of the effect frame.' },
    height: { default: 0.6, min: 0.46, max: 0.72, about: 'Half-height of the plate and flask as a share of the effect frame.' },
    rivets: { default: 5, min: 3, max: 8, about: 'Number of dome rivets across each row.' },
    tilt: { default: 0.5, min: -0.55, max: 0.75, about: 'Lean of the sheen band from vertical; negative leans the other way.' },
    band: { default: 0.24, min: 0.12, max: 0.42, about: 'Half-width of the bright sheen strip crossing the plate.' },
    crossing: { default: 0.84, min: 0.55, max: 0.95, about: 'Share of the play the sheen takes to cross the whole plate.' },
    wear: { default: 0.6, min: 0.15, max: 1, about: 'How heavily the plate is scuffed: more matte patches and rougher scratch glints.' },
    neck: { default: 0.105, min: 0.075, max: 0.14, about: 'Half-width of the flask neck and its matching metal seal.' },
    gauge: { default: 0.045, min: 0.03, max: 0.068, about: 'Thickness of the metal seal band around the flask mouth.' },
    lock: { default: 0.57, min: 0.42, max: 0.68, about: 'Fraction of the play when the collar snaps shut and floods the mouth.' },
  },
  variants: {
    polishedSteel: {
      about: 'A tight white-blue reflection races quickly over a clean, finely riveted plate.',
      colors: ['#9db4c8', '#2c3e52', '#dcf6ff', '#ffffff'],
      params: { wear: 0.16, band: 0.17, crossing: 0.56, rivets: 7, tilt: 0.62 }, speed: 1.15,
    },
    rustedBroad: {
      about: 'A broad ragged amber sheen crawls slowly across a heavily scuffed brown plate.',
      colors: ['#c97a45', '#5b3222', '#ffbe7a', '#fff0d8'],
      params: { wear: 0.96, band: 0.4, crossing: 0.93, rivets: 3, tilt: -0.55, gauge: 0.062, lock: 0.64 }, speed: 0.8,
    },
    goldSeal: {
      about: 'A gold collar snaps shut early on a narrow neck while a few bright glints are left out.',
      colors: ['#e8b03f', '#6d3c17', '#ffe27a', '#fff9dc'],
      params: { lock: 0.45, gauge: 0.067, neck: 0.132, crossing: 0.6, band: 0.31 },
      parts: { glints: { off: true } }, speed: 1.2,
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
