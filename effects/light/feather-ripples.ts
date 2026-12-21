import { defineEffect, keys, type Fx, type Vec3 } from '../../core/index.ts';
import { ripplePlume } from '../../shapes/feather-ripples.ts';

type Params = 'count' | 'length' | 'spread' | 'width' | 'beats' | 'breadth' | 'barbs' | 'lag' | 'echo';

function plumage(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { count, length, spread, width, beats, breadth, barbs, lag, echo } = fx.p as Record<Params, number>;
    const n = Math.round(count);
    const cycles = Math.round(beats);
    const radius = length * Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.065, 0.065);
    const close = { size: keys([0, 1], [0.24, 0.88], [0.73, 0]) };
    const phase = (u: number) => calm ? 0.49 + 0.026 * Math.sin(u * Math.PI * 2)
      : 0.64 * (cycles * u + 0.055 * Math.sin(cycles * u * Math.PI * 2));

    // Lay the outer flight feathers down first so their roots tuck under the central quill,
    // fanning them backward in space like a real concave bird-tail display.
    const depthScale = radius / 1.38;
    for (let i = 0; i < n; i++) {
      const index = i % 2 === 0 ? i / 2 : n - 1 - (i - 1) / 2;
      const s = 2 * index / (n - 1) - 1;
      const angle = s * spread + tilt + fx.rand.range(-0.025, 0.025);
      const h = radius * (1 - 0.21 * s * s) * fx.rand.range(0.96, 1.03);
      const fanYaw = s * 0.44;
      const nx = Math.sin(fanYaw);
      const nz = Math.cos(fanYaw);
      const facing: Vec3 = [nx, 0, nz];
      const x = 0.065 * radius * s + h * Math.sin(angle);
      const y = h * Math.cos(angle) - 0.93 * radius;
      const z = (1 - Math.abs(s)) * 0.28 * depthScale - h * Math.sin(angle) * nx;
      const bend = 0.22 * s + fx.rand.range(-0.07, 0.07);
      const grain = fx.rand.range(0, 4);
      const vane = { bend, grain, teeth: barbs, delay: lag * Math.abs(s) };
      fx.shape(ripplePlume, {
        size: [h * width, h] as const, pos: [x, y, z] as Vec3, rot: -angle, facing, close,
        name: 'feathers', color: 'secondary', color2: 'primary', color3: 'accent', p: vane,
      });
      const lift = 0.032 * depthScale;
      fx.shape(ripplePlume, {
        size: [h * width, h] as const, pos: [x + nx * lift, y, z + nz * lift] as Vec3, rot: -angle, facing, close,
        name: Math.abs(s) > 0.6 ? 'outerWave' : 'innerWave',
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.6,
        p: { ...vane, band: 1, phase, breadth, echo },
      });
    }
    fx.sound('sparkle', { volume: 0.34, pitch: 1.12 });
  };
}

export default defineEffect({
  id: 'light.feather-ripples',
  title: 'Rhythmic light ripples on feathers',
  category: 'light',
  use: 'Centre on a feather fan or wing ornament to send a beat of light from the quills to the tips.',
  find: {
    en: ['rhythm light ripples on feathers', 'pulsing feather fan', 'glowing plumage', 'light waves across wing feathers'],
    zh: ['羽毛上的节奏光波', '羽扇流光', '羽翼光纹', '随节拍闪耀的羽毛'],
  },
  events: ['ui.target'],
  kind: 'sweep', objects: ['feathers'],
  timing: 'loop', duration: 3, release: 0.56,
  extent: 2.2, extentMax: 3.2,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of overlapping flight feathers, rounded to the nearest whole feather.' },
    length: { default: 1.38, min: 0.95, max: 1.85, about: 'Half-length of the tallest feather in game units.' },
    spread: { default: 0.76, min: 0.44, max: 1.06, about: 'Angle in radians from the middle to either edge of the fan.' },
    width: { default: 0.36, min: 0.26, max: 0.45, about: 'Width of a plume relative to its length.' },
    beats: { default: 4, min: 2, max: 6, about: 'Whole beats of light per three-second loop.' },
    breadth: { default: 0.108, min: 0.065, max: 0.16, about: 'Thickness of each crest and its finer trailing echo.' },
    echo: { default: 0.44, min: 0, max: 0.8, about: 'Relative thickness of the trailing reflection, with 0 for none.' },
    barbs: { default: 18, min: 12, max: 26, about: 'Density of the slanting barbs along each shaft.' },
    lag: { default: 0.14, min: 0.02, max: 0.32, about: 'How far the outer feathers trail the centre of each wave.' },
  },
  variants: {
    peacock: {
      about: 'A broad turquoise display with seven feathers and a slow rolling gold crest.',
      colors: ['#14d3be', '#163988', '#ffc751', '#fff8ba'], params: { count: 7, spread: 1, beats: 2, lag: 0.28 },
    },
    ember: {
      about: 'Three close scarlet plumes carry quick amber beats for a streak reward.',
      colors: ['#ff6030', '#9d1454', '#ffbf48'], params: { count: 3, spread: 0.45, beats: 6, width: 0.44 },
    },
    moonlight: {
      about: 'A single narrow silver wave passes over fine blue feather tips without a second reflection.',
      colors: ['#75abff', '#403682', '#b9faff'],
      params: { echo: 0, breadth: 0.07, width: 0.28, barbs: 24, lag: 0.04 }, speed: 0.7,
    },
    tipWave: {
      about: 'Seven long narrow arms catch a slow aqua crest at their tips one after another.',
      colors: ['#4a1a78', '#b32a86', '#5ff5e0', '#fff7e0'],
      params: { count: 7, length: 1.85, spread: 1.06, width: 0.26, beats: 2, breadth: 0.065, echo: 0, barbs: 12, lag: 0.32 },
      glow: 1.3,
    },
    rainbowWave: {
      about: 'A broad seven-feather fan rolls a rainbow crest with warm red-gold inner waves and cool green-blue outer bands over violet plumage.',
      colors: { secondary: '#1f0d55', primary: '#5d38f0', accent: '#25c9b8', core: '#ffd91f' },
      params: { count: 7, spread: 0.94, beats: 3, lag: 0.26, breadth: 0.125, echo: 0.5, width: 0.34, barbs: 20 },
      glow: 1.1,
      parts: {
        feathers: { colors: { secondary: '#1f0d55', primary: '#5d38f0', accent: '#25c9b8' } },
        innerWave: { colors: { primary: '#ff9a1f', accent: '#ff2a4a', core: '#ffd91f' } },
        outerWave: { colors: { primary: '#a8ff2e', accent: '#1fe072', core: '#2f6bff' } },
      },
    },
    wingRipple: {
      about: 'Seven broad warm plumes fuse into a wing membrane whose ribs carry one slow pale ripple across the flexing skin.',
      colors: { secondary: '#341222', primary: '#9c3f37', accent: '#ffc98a', core: '#fff4d8' },
      params: { count: 7, length: 1.8, spread: 0.82, width: 0.45, beats: 2, breadth: 0.16, echo: 0.8, barbs: 12, lag: 0.32 },
      speed: 0.65,
      glow: 0.9,
    },
    sailStripes: {
      about: 'Seven broad pale canvas plumes carry thin golden stripes of light sweeping across the sail together.',
      colors: { secondary: '#e8dfc6', primary: '#b5a888', accent: '#ffb52e', core: '#fff6d0' },
      params: { count: 7, length: 1.8, spread: 0.86, width: 0.45, beats: 3, breadth: 0.095, echo: 0.36, barbs: 12, lag: 0.03 },
      glow: 1.6,
      parts: {
        feathers: { colors: { secondary: '#e6dcc4', primary: '#d8cdb2', accent: '#8b7d60' } },
        innerWave: { colors: { primary: '#ff9218', accent: '#ffc84a', core: '#fff2b8' } },
        outerWave: { colors: { primary: '#ff9218', accent: '#ffc84a', core: '#fff2b8' } },
      },
    },
    stripedCoat: {
      about: 'Broad tawny plumes barred in dark brown roll a wide golden shimmer across a striped animal coat.',
      colors: { secondary: '#170b04', primary: '#eda134', accent: '#2a1406', core: '#ffd66b' },
      params: { count: 7, length: 1.85, spread: 1.04, width: 0.45, beats: 2, breadth: 0.11, echo: 0.8, barbs: 12, lag: 0.02 },
      speed: 0.68,
      glow: 0.95,
      parts: {
        feathers: { colors: { secondary: '#130903', primary: '#e99a30', accent: '#2b1406' } },
        innerWave: { colors: { primary: '#6f3507', accent: '#ff9e22', core: '#ffd66b' } },
        outerWave: { colors: { primary: '#6f3507', accent: '#ff9e22', core: '#ffd66b' } },
      },
    },
    foldedWing: {
      about: 'A narrow folded fan of seven bronze feathers carries one broad pale-gold highlight gliding smoothly over the closed wing.',
      colors: { secondary: '#1c1722', primary: '#4f3c2c', accent: '#8b7350', core: '#fff6d6' },
      params: { count: 7, length: 1.85, spread: 0.44, width: 0.42, beats: 2, breadth: 0.135, echo: 0, barbs: 20, lag: 0.02 },
      speed: 0.55,
      glow: 1.2,
      parts: {
        feathers: { brightness: 0.84 },
        innerWave: { colors: { primary: '#c89355', accent: '#ffe9b6', core: '#fffbe8' } },
        outerWave: { colors: { primary: '#c89355', accent: '#ffe9b6', core: '#fffbe8' } },
      },
    },
  },
  build: plumage(false),
  reduced: plumage(true),
});
