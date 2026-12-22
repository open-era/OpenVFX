import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { moonLeaf, moonRim } from '../../shapes/moonlit-glass.ts';

type LeafParam = 'count' | 'spread' | 'length' | 'width' | 'rim' | 'radius' | 'sway';

function foliage(fx: Fx<LeafParam>, calm: boolean) {
  const { count, spread, length, width, rim, radius, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.48, 0.36], [0.78, 0], [1, 0]) };
  const phase = fx.rand.angle();
  const cycle = (u: number) => phase + TAU * u;
  fx.shape(moonRim, {
    name: 'moon', size: radius * k, pos: [0, 0.24 * k, -0.52 * k], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.55,
    p: { phase: cycle, width: 1.5 * rim }, close,
  });

  // Fan the blades forward into a 3D lotus cup in front of the lunar rim, pivoting from a common root.
  const pairs = Math.round(count);
  for (let i = 0; i <= pairs * 2; i++) {
    const side = i % 2 ? -1 : 1;
    const rank = Math.ceil(i / 2) / pairs;
    const base = side * rank * spread + fx.rand.range(-0.07, 0.07);
    const height = length * k * (1 - rank * 0.39) * fx.rand.range(0.92, 1.05);
    const angle = (u: number) => base + sway * (calm ? 0.12 : 1) * Math.sin(cycle(u) + i * 0.78);
    const fxn = rank === 0 ? 0 : side * rank * 0.46;
    const fyn = 0.14 * rank;
    const fzn = Math.sqrt(Math.max(0.1, 1 - fxn * fxn - fyn * fyn));
    const facing = rank === 0 ? 'upright' as const : [fxn, fyn, fzn] as [number, number, number];
    const zBase = (rank === 0 ? 0.04 : 0.06 + 0.14 * rank) * k;
    const leaf = {
      size: [height, height * 0.86 / 0.76] as const,
      rot: angle,
      facing,
      close: { size: keys([0, 1], [0.23, 0.8], [0.51, 0], [1, 0]) },
    };
    const p = {
      width, bow: side * fx.rand.range(0.055, 0.19), rim, side,
      phase: (u: number) => cycle(u) + i * 0.46,
    };
    const posAt = (zOff: number) => (u: number) => [
      -0.86 * height * Math.sin(angle(u)), 0.86 * height * Math.cos(angle(u)) - 0.65 * k, zBase + zOff * k,
    ] as const;
    fx.shape(moonLeaf, {
      ...leaf, pos: posAt(0), name: 'glass', color: 'primary', color2: 'secondary', color3: 'accent', p,
    });
    fx.shape(moonLeaf, {
      ...leaf, pos: posAt(0.025), name: 'rim', color: i % 2 ? 'secondary' : 'primary', color2: 'accent', color3: 'core',
      glow: 0.38, p: { ...p, edgeOnly: 1 },
    });
  }
  fx.sound('sparkle', { volume: 0.22, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.moonlit-glass-foliage',
  title: 'Moonlit glass foliage',
  category: 'light',
  use: 'Place at the centre of an enchanted garden to catch moonlight along a fan of cut glass leaves.',
  find: {
    en: ['moonlit glass foliage rim glow', 'crystal leaf backlight', 'luminous glass leaves'],
    zh: ['月光玻璃叶片轮廓光', '水晶植物', '叶缘辉光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.52,
  extent: 1.55,
  extentMax: 2.6,
  kind: 'rim',
  objects: ['moon', 'glass'],
  params: {
    count: { default: 2, min: 1, max: 3, about: 'Leaf pairs flanking the central blade.' },
    spread: { default: 1.46, min: 0.85, max: 1.78, about: 'Angle of the outer leaves from vertical in radians.' },
    length: { default: 1.1, min: 0.79, max: 1.32, about: 'Half the length of the tallest leaf.' },
    width: { default: 0.36, min: 0.22, max: 0.49, about: 'Breadth of each cut glass blade.' },
    rim: { default: 0.09, min: 0.042, max: 0.14, about: 'Thickness of light catching on the bevels.' },
    radius: { default: 1.42, min: 0.88, max: 1.68, about: 'Size of the lunar backlight.' },
    sway: { default: 0.063, min: 0.01, max: 0.16, about: 'Angle each blade rocks through in the breeze.' },
  },
  variants: {
    rimLight: {
      about: 'A bare arc of rim light for backlighting a round object.',
      parts: { glass: { off: true }, rim: { off: true } }, params: { rim: 0.11, radius: 1.6 },
    },
    fadingGlassRim: {
      about: 'A narrow glint fades from ice white to blue along the oval lip of a glass.',
      parts: { glass: { off: true }, rim: { off: true } },
      colors: { primary: '#8fe8ff', secondary: '#537ec2', core: '#f5ffff' },
      params: { rim: 0.078, radius: 1.52 }, stretch: [1, 0.46], glow: 0.95, speed: 0.7,
    },
    jade: {
      about: 'A tight cluster of upright jade spears catches green light.',
      colors: ['#52f8cd', '#143872', '#16aa73'], params: { spread: 0.93, width: 0.25, length: 1.25 },
    },
    roseQuartz: {
      about: 'Three broad pink crystal leaves shimmer in a low pool of light.',
      colors: ['#ffacf1', '#6a3080', '#fa5272'], params: { count: 1, width: 0.49, length: 0.86, radius: 1.05 },
    },
    turningGlint: {
      about: 'A wide fan of glass blades rocks back and forth while gold highlights sweep along their edges.',
      colors: { primary: '#a9d4ff', secondary: '#123a5c', accent: '#ffc24f', core: '#fff4d6' },
      params: { count: 3, spread: 1.78, length: 1.14, width: 0.36, rim: 0.14, radius: 1.3, sway: 0.16 },
      speed: 1.5, glow: 1.05, saturation: 1.1, parts: { rim: { glow: 1.2 } },
    },
    glowingStems: {
      about: 'A close cluster of slender upright glass stems glows in cyan and magenta with no lunar halo.',
      colors: ['#5ff4ff', '#3a1ea6', '#ff4fc4'],
      params: { count: 3, spread: 0.85, length: 1.32, width: 0.22, rim: 0.11, radius: 1.3, sway: 0.04 },
      parts: {
        moon: {
          opacity: 0.32, size: 0.68,
          colors: { primary: '#5ff4ff', secondary: '#3a1ea6', core: '#ff4fc4' },
        },
        rim: { glow: 1.7, colors: { primary: '#ff7ae0', secondary: '#9d63ff', accent: '#ffe6ff' } },
      },
      stretch: [0.45, 1.08], glow: 1.5, saturation: 1.25, brightness: 1.02,
    },
  },
  build(fx) { foliage(fx, false); },
  reduced(fx) { foliage(fx, true); },
});
