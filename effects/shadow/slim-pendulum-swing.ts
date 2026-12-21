import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { slimPendulum } from '../../shapes/slim-pendulum.ts';

type Control =
  | 'radius' | 'swing' | 'drop' | 'bob' | 'slim' | 'stretch'
  | 'offset' | 'softness' | 'depth' | 'cycles' | 'motes';

function pendulumShadow(fx: Fx<Control>, calm: boolean) {
  const { radius, swing, drop, bob, slim, stretch, offset, softness, depth, cycles, motes } = fx.p;
  const phase = fx.rand.angle();
  const motion = calm ? 0.15 : 1;
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.16, 0.97], [0.55, 0.52], [0.85, 0]) };
  const common = {
    phase, swing, drop, bob, slim, stretch, offset, softness, depth,
    cycles: calm ? 1 : Math.round(cycles), motion,
  };
  const base = { size, close, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent' } as const;
  fx.shape(slimPendulum, { ...base, name: 'wall', p: { ...common, pass: 0 } });
  fx.shape(slimPendulum, { ...base, name: 'shadow', p: { ...common, pass: 1 } });
  fx.shape(slimPendulum, {
    ...base, name: 'pendulum', color: 'accent', color2: 'primary', color3: 'core',
    p: { ...common, pass: 2 },
  });
  const k = size / 2.4;
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [1, 2],
    from: { shape: 'disc', r: 0.82 * size, at: [0, 0.02 * size] },
    speed: [0.04, 0.22], gravity: 0.35, drag: 0.8,
    size: [0.028 * k, 0.062 * k], aspect: [1, 1.35], sizeOver: u => 1 - 0.45 * u,
    alphaOver: fade(0.14, 0.5), wobble: { amp: 0.07, freq: 0.8 },
    color: ['core', 'accent', 'primary'], glow: 0.7,
    close: { size: keys([0, 1], [0.3, 0]) },
  });
  fx.sound('sweep', { volume: 0.075, pitch: 0.58 });
}

export default defineEffect({
  id: 'shadow.slim-pendulum-swing',
  title: 'Pendulum slim shadow',
  category: 'shadow',
  use: 'Place on a sunlit wall or clock face where a hanging pendulum should throw a long, slender sweeping shadow across it.',
  find: {
    en: [
      'pendulum swinging with slim shadow', 'slim pendulum shadow on wall', 'long thin pendulum shadow',
      'swinging clock pendulum shadow', 'slender bob shadow sweeping wall', 'hanging pendulum cast shadow',
    ],
    zh: ['摆动钟摆的细长影子', '钟摆摆动细影', '墙上细长的摆锤投影', '悬挂摆锤的修长阴影', '摆动的钟摆影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.4, extentMax: 3.2,
  kind: 'shadow', objects: ['wall', 'pendulum'],
  params: {
    radius: { default: 2.4, min: 1.8, max: 3.2, about: 'Half-size of the sunlit wall patch.' },
    swing: { default: 0.4, min: 0.16, max: 0.58, about: 'Peak swing angle of the pendulum to either side in radians.' },
    drop: { default: 0.54, min: 0.44, max: 0.62, about: 'Length of the pendulum rod in frame units.' },
    bob: { default: 0.082, min: 0.06, max: 0.1, about: 'Radius of the hanging pendulum bob.' },
    slim: { default: 0.46, min: 0.28, max: 1, about: 'Slenderness of the cast shadow; smaller is a thinner shadow.' },
    stretch: { default: 1.9, min: 1.2, max: 2.4, about: 'How far the lamp magnifies the bob into a long oval shadow.' },
    offset: { default: 0.3, min: 0.12, max: 0.42, about: 'How far the light throws the shadow away from the pendulum.' },
    softness: { default: 0.026, min: 0.012, max: 0.05, about: 'Width of the soft penumbra around the shadow.' },
    depth: { default: 0.86, min: 0.45, max: 1, about: 'Darkness inside the cast shadow.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings in each four second loop.' },
    motes: { default: 6, min: 0, max: 14, about: 'Dust motes drifting in the light each second; 0 for none.' },
  },
  variants: {
    moonlight: {
      about: 'A slow wide swing in cool moonlight with a soft deep shadow and only a few drifting motes.',
      colors: ['#8fa8d8', '#27355c', '#eaf2ff'], speed: 0.7,
      params: { swing: 0.52, softness: 0.046, depth: 0.95, slim: 0.38, stretch: 2.1, motes: 3 },
    },
    lamplight: {
      about: 'A quick warm lamp-lit swing throws a thicker shadow and kicks up plenty of bright dust.',
      colors: ['#f0a04b', '#5c3428', '#ffe0a3'],
      params: { cycles: 2, swing: 0.56, slim: 0.72, depth: 0.92, motes: 12, offset: 0.38 },
    },
    needle: {
      about: 'A tall, razor-thin shadow needle swings slowly across a bare wall with no dust.',
      params: { slim: 0.28, stretch: 2.4, bob: 0.068, drop: 0.62, softness: 0.014, swing: 0.34, motes: 0 },
      parts: { motes: { off: true } },
    },
    brassClock: {
      about: 'A stout brass bob swings briskly on a short rod and throws a broad short shadow for a clock face.',
      colors: ['#e8c15a', '#4b3a1a', '#fff2c2'], speed: 1.1,
      params: { radius: 2, drop: 0.44, bob: 0.1, slim: 0.85, stretch: 1.4, swing: 0.5, offset: 0.22, cycles: 2, motes: 8 },
    },
  },
  build: fx => pendulumShadow(fx, false),
  reduced: fx => pendulumShadow(fx, true),
});
