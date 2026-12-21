import { TAU, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { moonFrame, moonGrove, moonWall } from '../../shapes/nature-moon-gate.ts';

const UP = Math.PI / 2;
/** One walk past the gate. 6 s is a whole number of frames at 12 and 15 fps. */
const PERIOD = 6;
const RELEASE = 0.5;

export default defineEffect({
  id: 'nature.chinese-gardens',
  title: 'Moon gate and bamboo grove',
  category: 'nature',
  use: 'A garden scene or a portal-like doorway: a round moon gate in a wall frames a bamboo grove. Play it where the gate stands and stop it when the player leaves the garden.',
  find: {
    en: ['moon gate', 'chinese garden', 'bamboo grove', 'round doorway', 'shan shui', 'garden wall', 'circular window', 'bamboo', 'zen garden'],
    zh: ['月洞门', '中式园林', '竹林', '园林', '山水', '圆门', '漏窗'],
  },
  source: 'chinese-gardens/moon-gate-iris',
  events: ['ambient.dust', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  kind: 'shadow', objects: ['wall', 'grove'],
  center: [0, 1.53], extent: 1.7,
  params: {
    frameRadius: { default: 0.5, min: 0.35, max: 0.62, about: 'Radius of the round opening, as a share of half the wall height.' },
    wallThickness: { default: 1, min: 0.4, max: 2.2, about: 'How thick the wall is: the width of its inner face seen at an angle.' },
    viewShift: { default: 0.6, min: 0, max: 1, about: 'How far the frame slides across the view as the visitor walks; 0 for none.' },
    shade: { default: 0.6, min: 0, max: 1, about: 'How dark the far side of the wall grows as the view slides; 0 for none.' },
    bamboo: { default: 1, min: 0.5, max: 2, about: 'How many bamboo stalks stand in the grove.' },
    stalkWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the bamboo stalks.' },
    sway: { default: 1, min: 0, max: 2.5, about: 'How far the bamboo sways; 0 holds it still.' },
    rim: { default: 1, min: 0.5, max: 2.5, about: 'Width of the tile rim round the opening.' },
    leaves: { default: 1, min: 0, max: 3, about: 'Bamboo leaves drifting down past the gate; 0 for none.' },
    motes: { default: 1, min: 0, max: 3, about: 'Specks of light floating in the opening; 0 for none.' },
  },
  variants: {
    mist: {
      about: 'A misty morning: pale blue-grey stalks in thick haze, a dim wall and slow sway.',
      colors: ['#9fb8c8', '#566b78', '#c9d9e2', '#f0f6fa'], params: { bamboo: 1.6, sway: 0.5, shade: 0.9, leaves: 0.3 },
    },
    autumn: {
      about: 'Autumn: red-gold stalks and a warm wall with many leaves coming down.',
      colors: ['#d9602b', '#7a2e1d', '#ffb347', '#fff1d6'], params: { leaves: 3, sway: 1.6, bamboo: 0.7, motes: 0.4 },
    },
    deep: {
      about: 'A deep wall seen from far to one side: very thick, far side nearly black, a narrow slit of grove.',
      params: { wallThickness: 2.2, viewShift: 1, shade: 1, frameRadius: 0.4, bamboo: 1.5 },
    },
    open: {
      about: 'A thin wall and a wide opening that barely moves: a calm, even view for a menu or a still scene.',
      params: { wallThickness: 0.4, viewShift: 0.1, frameRadius: 0.62, shade: 0.2, sway: 0.5, rim: 0.7 },
    },
  },
  build(fx) {
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const k = fx.intensity;
    const S = 1.7;
    const { frameRadius: R, viewShift, wallThickness, rim: rimScale, stalkWidth, bamboo, sway, shade, leaves, motes } = fx.p as Record<
      'frameRadius' | 'viewShift' | 'wallThickness' | 'rim' | 'stalkWidth' | 'bamboo' | 'sway' | 'shade' | 'leaves' | 'motes', number>;
    const lift = S * 0.9;
    const recess = S * 0.09 * wallThickness;
    const plane = (z: number) => ({ facing: 'upright', pos: [0, lift, z] } as const);
    const amp = 0.2 * viewShift;
    const lean = (u: number): number => Math.sin(TAU * u);
    const dx = (u: number): number => amp * lean(u);
    const sh = (u: number): number => dx(u) * wallThickness * 1.1 + 0.04 * wallThickness * Math.sign(lean(u) || 1) * Math.min(1, Math.abs(lean(u)) * 8);
    const rim = Math.max(0.07 * rimScale * (flat ? Math.sqrt(chunk) : 1), pix ? 0.16 / S : 0);
    // The grove: stalks as thick as asked, no thinner than the theme can draw.
    const thick = 0.045 * stalkWidth * (flat ? Math.sqrt(chunk) : 1);
    const spacing = 0.2 / bamboo;
    // Unrecoloured the stalks are green, as bamboo is; given colours they take the main one.
    const green: Role = 'good';
    const close = { size: (e: number) => 1 - ease.in(e) };
    const size: readonly [number, number] = [S, S];
    const geo = { r: R, dx, sh };

    fx.shape(moonGrove, {
      name: 'grove', ...plane(-recess), size, color: green, color2: 'secondary', color3: 'accent', glow: 0.35, close,
      p: { ...geo, lean, spacing, thick, sway: 0.02 * sway, drift: fx.rand.range(0.1, 0.14) },
    });
    fx.shape(moonWall, {
      name: 'wall', ...plane(0), size, color: 'secondary', glow: 0.3, close,
      p: { ...geo, lean, shade },
    });
    fx.shape(moonFrame, {
      name: 'frame', ...plane(0.24 * rim * S), size, color: 'secondary', color2: 'accent', glow: 0.5, close,
      p: { r: R, dx, rim },
    });

    // Bamboo leaves drifting down past the gate, in front of the wall.
    fx.sprites({
      name: 'leaves', sprite: 'shard', rate: 2.2 * leaves * k, life: [1.5, 2],
      depthOffset: p => S * (0.05 + p.r[3] * 0.22 + p.u * 0.13),
      from: { shape: 'box', w: 1.1 * S, h: 0.1 * S, at: [0, lift + 0.85 * S] }, dir: -UP, spread: 0.5, speed: [0.1, 0.3], gravity: 0.5, drag: 0.6,
      size: [0.035, 0.06], aspect: [1.8, 2.6], rot: [-1.2, 1.2], spin: [-1.5, 1.5], sizeOver: keys([0, 0], [0.15, 1], [0.8, 1], [1, 0]),
      wobble: { amp: 0.15, freq: 1.2 }, color: [green, green, 'primary'], alphaOver: flat ? undefined : fall(0.8),
      close: { size: keys([0, 1], [0.5, 0]) },
    });
    // Specks of light hanging in the opening.
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: 3 * motes * k, life: [2, 3],
      depthOffset: p => recess * (2 * p.r[3] - 0.9),
      from: { shape: 'disc', r: 0.8 * R * S, at: [0, lift] }, dir: UP, spread: 3, speed: [0.02, 0.1], gravity: -0.05, drag: 0.5,
      size: [0.04, 0.07], sizeOver: keys([0, 0], [0.3, 1], [0.7, 1], [1, 0]), color: ['core', 'core', 'accent'], glow: 1,
      close: { size: keys([0, 1], [0.5, 0]) },
    });
    fx.light({ name: 'light', pos: [0, lift], color: 'core', intensity: (u) => 0.3 + 0.12 * Math.sin(TAU * 2 * u), radius: 2.4 });

    fx.sound('rise', { volume: 0.12 });
    fx.sound('sweep', { when: 'stop', volume: 0.25 });
  },
});
