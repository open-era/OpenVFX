import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { rollerRoll, wallpaperCrease, wallpaperDome, wallpaperSheet } from '../../shapes/wallpaper-bubble-roller.ts';

const DURATION = 1.6;
const unit = (x: number) => clamp01(x);
const smooth = (x: number) => ease.smooth(clamp01(x));

type Params = Record<'width' | 'height' | 'bubble' | 'pass' | 'flatten' | 'puffs' | 'crease' | 'press', number>;
type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

/**
 * One pass of a roller over a strip of wallpaper: the raised air pocket in the paper swells under the pressure,
 * presses flat under the cylinder with a radial crease, and lets a small cloud of air puffs escape in 3D around
 * its rim, while the roller leaves a glossy pressed track and rolls out past the sheet edge.
 */
function press(fx: Fx, calm: boolean) {
  const { width, height, bubble, pass, flatten, puffs, crease, press: sheen } = fx.p as Params;
  const k = Math.sqrt(fx.intensity);
  const W = width * k;
  const H = height * k;
  const R = bubble * k;
  // Seeded placement and pattern phase: every play is a slightly different strip and bubble.
  const bx = fx.rand.range(-0.12, 0.14) * W;
  const by = fx.rand.range(-0.08, 0.08) * H;
  const phase = fx.rand.next();
  const salt = fx.rand.next();

  const passTime = pass * (calm ? 1.15 : 1);
  const t0 = 0.08;
  const tEnd = t0 + passTime;
  const xStart = -(W + 0.22);
  const xEnd = W + 0.22;
  const frac = unit((bx - xStart) / (xEnd - xStart));
  const tContact = t0 + passTime * frac;
  const squashTime = 0.16;
  const t = (u: number) => u * DURATION;
  const rollX = (tsec: number) => xStart + (xEnd - xStart) * clamp01((tsec - t0) / passTime);
  const flatAt = (tsec: number) => ease.outCubic(clamp01((tsec - tContact) / squashTime)) * flatten;
  const swellAt = (tsec: number) => {
    if (calm) return 0;
    const rise = smooth((tsec - (tContact - 0.18)) / 0.14);
    const gone = 1 - smooth((tsec - tContact) / 0.06);
    return 0.09 * rise * gone;
  };

  // The wallpaper strip, its pattern and the glossy track left behind the roller.
  fx.shape(wallpaperSheet, {
    name: 'wallpaper', dur: DURATION, size: [W, H],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: (u) => smooth(t(u) / 0.09) * (1 - smooth((t(u) - (DURATION - 0.30)) / 0.26)),
    p: { stripes: 9, phase, motif: 1, grain: 1, press: sheen, roll: (u) => rollX(t(u)), salt },
  });

  // The raised air bubble in the paper: swells at the roller's approach, then presses flat under it.
  const domeW = (u: number): number => R * (1 + 0.30 * flatAt(t(u))) * (1 + swellAt(t(u)));
  const domeH = (u: number): number => R * (1 - 0.55 * flatAt(t(u))) * (1 + swellAt(t(u)));
  const domeAlpha = (u: number) => smooth(t(u) / 0.08) * (1 - smooth((t(u) - (tContact + squashTime * 0.55)) / 0.14));
  fx.shape(wallpaperDome, {
    name: 'bubble', dur: DURATION, pos: [bx, by], size: [domeW, domeH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: domeAlpha,
    p: { flat: (u) => flatAt(t(u)), shine: 1, radius: 0.84 },
  });

  // Radial crease folds and a pressed ripple ring left where the bubble was ironed flat.
  const creaseUp = (u: number) => smooth((t(u) - (tContact + 0.03)) / 0.12);
  const creaseDown = (u: number) => 1 - smooth((t(u) - (DURATION - 0.58)) / 0.30);
  const creaseGrow = (u: number) => ease.outCubic(clamp01((t(u) - (tContact + 0.03)) / 0.35));
  const creaseW = (u: number): number => R * 1.32 * (1 + 0.26 * flatAt(t(u)));
  const creaseH = (u: number): number => R * 1.10 * (1 + 0.10 * flatAt(t(u)));
  fx.shape(wallpaperCrease, {
    name: 'bubble', dur: DURATION, pos: [bx, by], size: [creaseW, creaseH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: (u) => creaseUp(u) * creaseDown(u),
    p: { width: 0.075, folds: 11, grow: creaseGrow, depth: clamp01(crease), salt },
  });

  // Air squeezed out around the bubble's rim: a small 3D cloud of puffs emitted from a sphere around it.
  const puffCount = Math.max(1, Math.round(puffs * (calm ? 0.6 : 1) * fx.intensity));
  const puffAt = tContact + 0.02;
  fx.field({
    name: 'puffs', sprite: 'puff', at: puffAt, dur: 0.16 + 0.56,
    count: puffCount, emit: 0.16, life: [0.26, 0.52],
    from3d: { shape: 'sphere', at: [bx, by, 0.16], r: R * 0.85 },
    speed: [0.9, 2.5], gravity: -0.28, drag: 1.35,
    size: [0.05, 0.105], sizeOver: keys([0, 0.45], [0.32, 1], [1, 0.7]),
    alpha: 0.85, alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.32,
  });

  // The roller: a vertical cylinder that spins as it travels across the sheet.
  const rw = 0.26 * k;
  const rh = H * 0.98;
  const rollAlpha = (u: number) => {
    const ts = t(u);
    return smooth((ts - t0) / 0.055) * (1 - smooth((ts - (tEnd - 0.075)) / 0.075));
  };
  fx.shape(rollerRoll, {
    name: 'roller', dur: DURATION, size: [rw, rh],
    pos: (u) => [rollX(t(u)), 0],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: rollAlpha,
    p: {
      spin: (u) => (rollX(t(u)) - xStart) / (0.86 * rw) * (calm ? 0.5 : 1) + salt * 4,
      gloss: 0.95, ribs: 7, radius: 0.86,
    },
  });

  fx.feel({ at: tContact, shake: 0.025 * (calm ? 0.5 : 1) });
  fx.sound('sweep', { at: t0, volume: 0.26, pitch: calm ? 0.68 : 0.72 });
  fx.sound('hiss', { at: tContact, volume: 0.15, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.wallpaper-bubble-roller',
  title: 'Wallpaper bubble under roller',
  category: 'ambient',
  use: 'Play on a strip of wallpaper where a raised air bubble is pressed flat as a smoothing roller rolls across it.',
  find: {
    en: ['wallpaper bubble roller', 'air bubble pressed flat', 'wallpaper smoothing roller', 'paper bubble flattening', 'wallpaper crease under roller'],
    zh: ['墙纸气泡压平', '滚筒压墙纸', '壁纸气泡抚平', '墙纸滚轮压平'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 2.7,
  kind: 'deform',
  objects: ['wallpaper', 'roller'],
  params: {
    width: { default: 1.7, min: 1.35, max: 2.15, about: 'Half-width of the wallpaper strip.' },
    height: { default: 1.25, min: 0.95, max: 1.6, about: 'Half-height of the wallpaper strip.' },
    bubble: { default: 0.55, min: 0.32, max: 0.8, about: 'Half-size of the raised air bubble before it is pressed.' },
    pass: { default: 0.72, min: 0.48, max: 1, about: 'Seconds the roller takes to roll across the strip.' },
    flatten: { default: 0.85, min: 0.35, max: 1, about: 'How completely the bubble presses flat; 1 irons it fully into the paper.' },
    puffs: { default: 18, min: 4, max: 36, about: 'Puffs of air squeezed out around the bubble as it flattens.' },
    crease: { default: 0.8, min: 0.25, max: 1.3, about: 'Strength of the pinched crease folds and ripple ring left behind.' },
    press: { default: 0.65, min: 0.2, max: 1.1, about: 'Sheen of the glossy track the roller leaves across the wallpaper.' },
  },
  variants: {
    quickPress: {
      about: 'A small brisk pass: a little bubble flattens in one quick sweep with only a few air puffs.',
      scale: 0.9, speed: 1.1,
      params: { pass: 0.5, bubble: 0.36, puffs: 8, press: 0.45, crease: 0.6 },
    },
    heavyRoll: {
      about: 'A slow heavy roller crosses a broad bubble and leaves a deep glossy track and a wide crease.',
      colors: ['#caa87a', '#6b432c', '#ffd9a0', '#fff6e2'],
      speed: 0.92,
      params: { pass: 0.98, bubble: 0.78, flatten: 1, puffs: 28, press: 1.08, crease: 1.2 },
    },
    creamyWall: {
      about: 'A wide pastel wall with a soft oval bubble and gentle creases, for a quiet domestic scene.',
      colors: ['#f0dfe6', '#a57c95', '#fff4c8', '#ffffff'],
      scale: 1.06,
      params: { width: 1.95, height: 1.45, bubble: 0.72, flatten: 0.95, crease: 1.15, press: 0.75, puffs: 14 },
    },
    bareWall: {
      about: 'Only the bubble, its crease and the escaping air puffs, for a game with its own wallpaper and roller.',
      params: { crease: 1.1, puffs: 22 },
      parts: { wallpaper: { off: true }, roller: { off: true } },
    },
  },
  build(fx) { press(fx, false); },
  reduced(fx) { press(fx, true); },
});
