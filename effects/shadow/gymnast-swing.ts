import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gymnastShadow } from '../../shapes/gymnast-shadow.ts';

type Control =
  | 'radius' | 'swing' | 'body' | 'limb' | 'arch' | 'drop' | 'offset'
  | 'softness' | 'depth' | 'cycles' | 'chalk' | 'dust';

function swingShadow(fx: Fx<Control>, calm: boolean) {
  const { radius, swing, body, limb, arch, drop, offset, softness, depth, cycles, chalk, dust } = fx.p;
  const phase = fx.rand.angle();
  const lean = fx.rand.range(-0.035, 0.035);
  const motion = calm ? 0.14 : 1;
  const size = radius * Math.sqrt(fx.intensity);
  const H = 0.8 * body;
  const pivotY = 0.8;
  const reachX = (drop + H) * Math.sin(Math.min(1.45, swing * motion * 1.12)) + H * 0.27 * (0.35 + arch) + 0.16;
  const top = pivotY + 0.15;
  const bottom = pivotY - (drop + H * 1.06) - 0.05;
  const frame = Math.max(1, reachX / 0.92, top / 0.92, -bottom / 0.92);
  const close = { size: keys([0, 1], [0.18, 0.96], [0.55, 0.5], [0.83, 0]) };
  const common = {
    phase, lean, swing, offset, softness, depth, drop, body, limb, arch, frame, motion,
    chalk, cycles: calm ? 1 : Math.round(cycles),
  };
  const base = { size, close, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent', facing: 'upright' } as const;
  // The lit wall stands at the back with its chalk arc on it; the swinging silhouette and its bar hang in front.
  fx.shape(gymnastShadow, { ...base, name: 'wall', pos: [0, 0, -0.16 * size], p: { ...common, pass: 0 } });
  fx.shape(gymnastShadow, {
    ...base, name: 'chalk', color: 'core', color2: 'accent', color3: 'primary', glow: 0.25,
    pos: [0, 0, -0.15 * size], p: { ...common, pass: 1 },
  });
  for (const [pass, name, z] of [[2, 'shadow', 0.04], [3, 'shadow', 0.044], [4, 'trapeze', 0.048], [5, 'trapeze', 0.052]] as const) {
    fx.shape(gymnastShadow, { ...base, name, pos: [0, 0, z * size], p: { ...common, pass } });
  }
  const unit = size / frame;
  const k = size / 2.6;
  const halfArc = Math.max(0.02, swing * motion * 1.05);
  const barA0 = -Math.PI / 2 - halfArc;
  const barA1 = -Math.PI / 2 + halfArc;
  fx.sprites({
    name: 'chalkDust', sprite: 'mote', rate: dust * fx.intensity, life: [1, 2],
    from: { shape: 'arc', r: drop * unit, a0: barA0, a1: barA1, at: [0, pivotY * unit] },
    dir: -Math.PI / 2, spread: 1.15, speed: [0.04, 0.34], gravity: 0.5, drag: 0.9,
    depthOffset: p => (p.r[3] - 0.25) * 0.5 * size * (0.4 + 0.6 * p.u),
    size: [0.028 * k, 0.062 * k], aspect: [1, 1.35], sizeOver: u => 1 - 0.5 * u,
    alphaOver: fade(0.12, 0.5), wobble: { amp: 0.07, freq: 0.8 },
    color: ['core', 'accent', 'primary'], glow: 0.7,
    close: { size: keys([0, 1], [0.32, 0]) },
  });
  fx.sound('sweep', { volume: 0.075, pitch: 0.58 });
}

export default defineEffect({
  id: 'shadow.gymnast-swing',
  title: 'Swinging gymnast wall shadow',
  category: 'shadow',
  use: 'Place on a lit wall behind a trapeze rig to cast the swinging shadow of a gymnast and bar across the masonry.',
  find: {
    en: [
      'gymnast shadow swinging across wall', 'swinging acrobat shadow on wall', 'trapeze silhouette shadow',
      'hanging gymnast shadow', 'pendulum shadow of a trapeze flyer', 'chalk arc and shadow on wall',
    ],
    zh: ['墙上摆动的体操运动员影子', '空中飞人剪影投影', '吊杠摆动影子', '粉笔弧线与人体投影', '悬挂体操者墙影'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.6, extentMax: 3.4,
  kind: 'shadow', objects: ['wall'],
  params: {
    radius: { default: 2.6, min: 1.8, max: 3.4, about: 'Half-size of the pool of light on the wall.' },
    swing: { default: 0.46, min: 0.16, max: 0.68, about: 'Peak pendulum angle of the trapeze to either side in radians.' },
    body: { default: 1, min: 0.78, max: 1.22, about: 'Height of the gymnast relative to the trapeze drop.' },
    limb: { default: 1, min: 0.75, max: 1.3, about: 'Thickness of the limbs, torso and head in the silhouette.' },
    arch: { default: 0.35, min: 0.05, max: 0.7, about: 'How strongly the legs trail and bend through each swing.' },
    drop: { default: 0.68, min: 0.5, max: 0.82, about: 'Length of the ropes from the pivot to the bar.' },
    offset: { default: 0.22, min: 0.06, max: 0.3, about: 'Distance the cast shadow moves right and down from the rig.' },
    softness: { default: 0.026, min: 0.01, max: 0.06, about: 'Width of the diffuse penumbra around the shadow.' },
    depth: { default: 0.86, min: 0.45, max: 1, about: 'Darkness inside the cast shadow.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Number of complete swings in each four second loop.' },
    chalk: { default: 0.55, min: 0, max: 1, about: 'Strength of the chalky arc left on the wall, with 0 for none.' },
    dust: { default: 6, min: 0, max: 16, about: 'Chalk motes shaken loose along the swing each second; 0 for none.' },
  },
  variants: {
    nightRecital: {
      about: 'A slow, wide swing in cool moonlight with a soft deep shadow and faint blue chalk.',
      colors: ['#7f9bd1', '#25355f', '#e6f0ff'], speed: 0.7,
      params: { swing: 0.62, softness: 0.055, chalk: 0.35, dust: 3, depth: 0.92 },
    },
    lateSun: {
      about: 'Warm low sun throws a darker, heavier shadow with thick chalk dust in the air.',
      colors: ['#e79a54', '#5a3142', '#ffe2a6'],
      params: { offset: 0.29, depth: 0.95, chalk: 0.85, dust: 12, limb: 1.18, arch: 0.55, softness: 0.03 },
    },
    boldSwing: {
      about: 'A big, fast, powerfully built gymnast swings twice each loop without any chalk.',
      params: { swing: 0.66, cycles: 2, body: 1.18, limb: 1.26, arch: 0.62, chalk: 0, dust: 0, depth: 1, softness: 0.022 },
      parts: { chalk: { off: true }, chalkDust: { off: true } },
    },
    tumbling: {
      about: 'A lithe, lively practice with quick swings, loose limbs and a bright trail of chalk dust.',
      params: { cycles: 2, arch: 0.66, limb: 0.82, body: 0.88, swing: 0.52, chalk: 0.72, dust: 14, softness: 0.06 },
      speed: 1.15,
    },
  },
  build: fx => swingShadow(fx, false),
  reduced: fx => swingShadow(fx, true),
});
