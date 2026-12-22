import { clamp01, defineEffect, ease, TAU, type Fx } from '../../core/index.ts';
import { cornGround, cornRow, cornSun } from '../../shapes/corn-sunset-reddening.ts';

type Params = 'stalks' | 'height' | 'turn' | 'sweep' | 'sunSize' | 'sunX' | 'sunHeight' | 'sunGlow' | 'haze' | 'motes' | 'drift';

const DUR = 4.6;

/** One shared builder for the full play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stalks, height, turn, sweep, sunSize, sunX, sunHeight, sunGlow, haze, motes, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.25 : 1;
  const H = height * k;
  const sunDir = sunX / 0.9;
  const phase = fx.rand.range(0, TAU);
  const grain = fx.rand.range(1, 40);

  const rise = (u: number): number => ease.outCubic(clamp01((u - 0.02) / 0.11));
  const settle = (u: number): number => (u >= 0.97 ? 0 : ease.smooth(clamp01((0.97 - u) / 0.16)));
  const fade = (u: number): number => rise(u) * settle(u);
  // Soft styles fade the light out in place; flat styles have no fades, so the whole stand sinks to the soil.
  const show = (u: number): number => (soft ? 1 : fade(u));
  const alpha = soft ? fade : 1;
  const deepen = (u: number): number => turn * ease.smooth(clamp01((u - 0.22) / 0.56));

  // ---- 1. The floor: a pool of sunset light over furrowed soil beneath the rows, lying flat on the ground.
  fx.shape(cornGround, {
    name: 'fieldGlow', space: 'ground', pos: [0, 0],
    size: [(u) => 2.9 * k * show(u), (u) => 1.4 * k * show(u)],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha, glow: soft ? 0.24 : 0.04,
    p: {
      red: (u) => deepen(u),
      lit: (u) => ease.smooth(clamp01((u - 0.04) / 0.18)),
      sun: sunDir,
      gap: 0.85 / 1.4,
      grain,
    },
  });

  // ---- 2. The low sun behind the far row: disc, halo, rays and cloud bands, sinking as it reddens.
  const sunY = H * (0.42 + 0.30 * sunHeight);
  fx.shape(cornSun, {
    name: 'sun', pos: (u) => [sunX * k * show(u), sunY * show(u), -1.5 * k * show(u)], facing: 'upright',
    size: (u) => 1.0 * sunSize * k * show(u),
    color: 'gold', color2: 'core', color3: 'secondary',
    alpha, glow: soft ? 0.8 : 0.10,
    p: {
      red: (u) => turn * ease.smooth(clamp01((u - 0.18) / 0.58)),
      sink: (u) => 0.14 + 0.56 * ease.smooth(clamp01((u - 0.04) / 0.86)),
      rays: Math.round(4 + 2 * sunGlow),
      open: sunSize,
      glow: sunGlow,
      phase,
    },
  });
  fx.light({
    name: 'sun', pos: [sunX * k, sunY, -1.1 * k], color: 'gold',
    radius: (2.0 + 0.7 * sunSize) * k,
    intensity: (u) => (0.30 + 0.34 * sunGlow) * fade(u),
  });

  // ---- 3. Three rows of standing corn at distinct depths, far to near. Each row lights up and reddens a beat
  // after the one behind it, so the sunset sweeps across the field in depth.
  const rowZ = [-0.85, 0, 0.85];
  const rowScale = [0.86, 1.0, 1.12];
  const rowGrain = [grain, grain + 13, grain + 29];
  for (let row = 0; row < 3; row++) {
    const sc = rowScale[row] as number;
    const z = (rowZ[row] as number) * k;
    const g = rowGrain[row] as number;
    const delay = row * sweep;
    const hh = (H * 0.5) * sc;
    const w = 2.5 * sc * k;
    fx.shape(cornRow, {
      name: 'corn', pos: (u) => [0, hh * show(u), z * show(u)], facing: 'upright',
      size: [(u) => w * show(u), (u) => hh * show(u)],
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha, glow: soft ? 0.06 : 0,
      p: {
        stalks: Math.round(stalks),
        w, hh, spread: 0.42,
        sway: 0.095 * drift * motion * k,
        red: (u) => turn * ease.smooth(clamp01((u - 0.26 - delay * 1.15) / 0.34)),
        lit: (u) => ease.smooth(clamp01((u - 0.04 - delay) / 0.20)),
        sun: sunDir,
        phase,
        grain: g,
      },
    });
  }

  // ---- 4. Warm haze puffs drifting through the rows, spread through the field's width, height and depth.
  fx.field({
    name: 'haze', sprite: 'puff',
    count: Math.round(haze * 20 * n), at: 0.15, emit: 2.0,
    life: [1.0, 1.5],
    from3d: { shape: 'box', at: [0, H * 0.46, 0], w: 4.0 * k, h: H * 0.85, d: 2.4 * k },
    dir: Math.PI / 2, spread: 1.15, speed: [0.05 * k, 0.22 * k * drift * motion],
    gravity: -0.05 * motion, drag: 0.7, dragZ: 0.8,
    flow: { strength: 0.10 * drift * motion, scale: 0.8, scroll: 0.4, z: 0.12 },
    size: [(0.14 + 0.08 * haze) * k, (0.26 + 0.16 * haze) * k],
    sizeOver: (u) => Math.sin(Math.PI * u),
    alphaOver: (u) => Math.sin(Math.PI * u),
    color: ['gold', 'primary', 'secondary'],
    glow: soft ? 0.26 : 0.06,
  });

  // ---- 5. Golden pollen and dust motes lifted off the field and carried on the evening breeze.
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(motes * n), at: 0.2, emit: 2.2,
    life: [0.9, 1.5],
    from3d: { shape: 'box', at: [0, H * 0.55, 0], w: 3.8 * k, h: H * 0.85, d: 2.3 * k },
    dir: Math.PI / 2, spread: 1.2, speed: [0.06 * k, 0.28 * k * drift * motion],
    gravity: -0.12 * motion, drag: 0.5, dragZ: 0.6,
    flow: { strength: 0.12 * drift * motion, scale: 0.7, scroll: 0.6, z: 0.2 },
    size: [0.026 * k, 0.06 * k],
    sizeOver: (u) => Math.sin(Math.PI * u),
    alphaOver: (u) => Math.sin(Math.PI * u),
    color: ['core', 'gold', 'primary'],
    glow: 0.85,
  });

  fx.sound('wind', { at: 0.12, volume: 0.15, pitch: 0.72 });
}

export default defineEffect({
  id: 'light.corn-sunset-reddening',
  title: 'Corn sunset glow turning red',
  category: 'light',
  use: 'Place over a stand of ripe standing corn when low sunset light should deepen from gold to red across the rows.',
  find: {
    en: ['corn sunset glow turning red', 'sunset light reddening over standing corn', 'golden corn field turning crimson at dusk', 'low sun on ripe corn turning red', 'evening glow deepening on corn rows'],
    zh: ['玉米地夕阳变红', '夕阳下站立的玉米', '玉米地暮色泛红', '落日余光染红玉米', '晚霞映红玉米地'],
  },
  events: ['checkpoint', 'level.start'],
  timing: 'once',
  duration: DUR,
  extent: 3.0,
  center: [0, 1.25],
  kind: 'wave',
  objects: ['corn'],
  needs: ['light'],
  params: {
    stalks: { default: 6, min: 3, max: 8, about: 'Standing corn stalks in each of the three rows.' },
    height: { default: 2.4, min: 1.8, max: 3.0, about: 'Height of the tallest corn stalks in effect units.' },
    turn: { default: 0.85, min: 0.25, max: 1, about: 'How far the sunset light deepens from gold to red by the end.' },
    sweep: { default: 0.09, min: 0.03, max: 0.14, about: 'Delay between the far, middle and near rows lighting and reddening.' },
    sunSize: { default: 1.0, min: 0.65, max: 1.35, about: 'Size of the low sun disc and its glow.' },
    sunX: { default: -0.3, min: -0.9, max: 0.9, about: 'Horizontal position of the setting sun and the side the light comes from.' },
    sunHeight: { default: 0.55, min: 0.25, max: 0.95, about: 'Height of the low sun above the soil behind the far row.' },
    sunGlow: { default: 1.0, min: 0.5, max: 1.5, about: 'Strength and reach of the sun halo and the fan of rays.' },
    haze: { default: 0.85, min: 0.3, max: 1.3, about: 'Thickness and amount of warm haze drifting through the rows.' },
    motes: { default: 44, min: 0, max: 80, about: 'Golden pollen and dust motes lifted off the field; 0 for none.' },
    drift: { default: 0.9, min: 0.3, max: 1.8, about: 'Speed of the evening breeze swaying the corn and carrying the motes.' },
  },
  variants: {
    crimsonDusk: {
      about: 'The sunset deepens fully from amber to fierce crimson across tall dense corn under a larger sun.',
      colors: ['#ff9a3c', '#c81e2a', '#fff2cc'],
      params: { turn: 1, sunSize: 1.15, stalks: 7, height: 2.6, haze: 1.1 },
    },
    goldenHour: {
      about: 'A slow golden hour washes warm amber light over the rows with only a faint blush of red.',
      colors: ['#ffb03a', '#ad5f2c', '#fff4d0'],
      params: { turn: 0.35, sunSize: 1.25, sunX: -0.55, sunHeight: 0.75, haze: 1.2, motes: 64, height: 2.2 },
      speed: 0.8,
    },
    windyDusk: {
      about: 'A strong evening breeze bends sparse tall corn as the low sun reddens through thin haze.',
      colors: ['#ff9b6a', '#7a2c55', '#fff0d8'],
      params: { stalks: 4, height: 2.85, drift: 1.75, sweep: 0.13, motes: 76, haze: 0.45 },
      speed: 1.15,
    },
    glowOnly: {
      about: 'Only the sinking sun, ground glow, haze and drifting motes draw, ready over your own corn field.',
      objects: false,
      params: { sunSize: 1.1, haze: 1, motes: 52 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
