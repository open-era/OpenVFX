import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pulseFleck, pulseFlame, pulseMist } from '../../shapes/light-pulse-wash.ts';

type Knob = 'radius' | 'pulses' | 'depth' | 'texture' | 'flare' | 'count' | 'mint' | 'fleckSize' | 'tint';
const turn = 2 * Math.PI;

function draw(fx: Fx<Knob>, calm: boolean) {
  const { radius: radiusP, pulses, depth, texture, flare, count: countP, mint, fleckSize, tint } = fx.p as Record<Knob, number>;
  const radius = radiusP * Math.sqrt(fx.intensity);
  const beats = calm ? 1 : Math.round(pulses);
  const phase = fx.rand.next() * turn;
  const swell = (u: number, lag: number) => {
    const wave = 0.5 - 0.5 * Math.cos(turn * (u * beats - lag));
    return 0.5 + (wave * wave - 0.5) * depth * (calm ? 0.22 : 1);
  };
  const close = { size: keys([0, 1], [0.18, 0.88], [0.78, 0], [1, 0]) };
  const silver = (part: string) => fx.recoloured() || fx.recoloured(part) ? 0 : 0.94 * (1 - tint);
  // Keep the mist recessed behind the upright beating star while flecks orbit around it in crossed 3D rings.
  fx.shape(pulseMist, {
    name: 'wash', pos: [0, 0, -0.18 * radius], facing: 'upright',
    size: radius, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { beat: u => swell(u, 0.12), silver: silver('wash'), grain: texture, drift: calm ? 0.02 : 0.36 },
    close,
  });
  fx.shape(pulseFlame, {
    name: 'light', pos: [0, 0, 0], facing: 'upright',
    size: radius * 0.81, rot: u => 0.08 * Math.sin(phase + turn * u) * (calm ? 0 : 1),
    color: 'primary', color2: 'accent', color3: fx.recoloured('light', true) ? 'primary' : 'core',
    glow: 0.5, p: { beat: u => swell(u, 0), reach: flare, silver: silver('light') }, close,
  });
  const n = Math.max(1, Math.round(countP * fx.intensity));
  for (let i = 0; i < n; i++) {
    const a = phase + turn * (i + fx.rand.next() * 0.32) / n;
    const spread = 0.44 + 0.24 * fx.rand.next();
    const scale = radius * fleckSize * (0.73 + 0.27 * fx.rand.next());
    const spin = (u: number) => a + (calm ? 0 : turn * u);
    const orbitSign = i % 2 === 0 ? 1 : -1;
    fx.shape(pulseFleck, {
      name: 'flecks',
      facing: 'upright',
      pos: u => {
        const r = radius * (spread + 0.08 * swell(u, 0.2));
        const theta = a + (calm ? 0 : 0.13 * Math.sin(spin(u)));
        return [r * Math.cos(theta), 0.81 * r * Math.sin(theta), orbitSign * 0.78 * r * Math.sin(theta)];
      },
      rot: u => 0.32 * Math.sin(spin(u)),
      size: u => scale * (0.61 + 0.39 * swell(u, i / n)),
      color: 'secondary', color2: 'primary', color3: fx.recoloured('flecks', true) ? 'primary' : 'core',
      glow: 0, p: { mint, face: u => 0.76 + 0.24 * Math.cos(spin(u)), shine: u => Math.sin(spin(u)) },
      close: { size: keys([0, 1], [0.44, 0], [1, 0]) },
    });
  }
  fx.sound('sparkle', { volume: 0.23, pitch: 0.82 });
}

export default defineEffect({
  id: 'light.pulse-wash',
  title: 'Pulsing light in a grey wash',
  category: 'light', kind: 'glow', objects: [],
  use: 'Place over a charging point or reward to let a bright pulse shine through a wash of grey mist.',
  find: {
    en: ['pulsing light in grey wash', 'gray haze glow', 'breathing silver light', 'pulsating mist', 'soft light pulse'],
    zh: ['灰雾中的脉冲光', '灰色光晕', '银色呼吸光', '朦胧闪光'],
  },
  events: ['charge.gather'], timing: 'loop', duration: 3, release: 0.6,
  extent: 2.2, extentMax: 2.9,
  params: {
    radius: { default: 2.2, min: 1.4, max: 2.9, about: 'Half span of the mist and its surrounding glints.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Number of whole beats in three seconds.' },
    depth: { default: 0.94, min: 0.35, max: 1, about: 'Contrast between each crest and the quiet interval.' },
    texture: { default: 0.84, min: 0.2, max: 1.1, about: 'Strength of the ripples along the mist edge.' },
    flare: { default: 0.91, min: 0.46, max: 1.03, about: 'Horizontal reach of the light spikes.' },
    count: { default: 9, min: 4, max: 14, about: 'Number of glints around the light.' },
    tint: { default: 0, min: 0, max: 1, about: 'Bring theme colours into the silver wash, with 0 for neutral mist and explicit recolours taking priority.' },
    mint: { default: 0, min: 0, max: 1, about: 'Round the glints into stamped coins, with 0 for plain glints.' },
    fleckSize: { default: 0.094, min: 0.062, max: 0.195, about: 'Size of each glint relative to the wash.' },
  },
  variants: {
    goldCoins: {
      about: 'A pulsing gold wash catches the faces of turning coins around a reward.',
      colors: ['#ffb622', '#93420a', '#ffda45', '#fff7c4'],
      params: { tint: 1,mint: 1, count: 7, fleckSize: 0.19, texture: 0.53 },
    },
    moonFog: {
      about: 'A wide, slow blue gleam for a pool of moonlit fog.',
      colors: ['#7096d8', '#252864', '#8cdffd', '#f0ffff'],
      params: { tint: 1,pulses: 1, texture: 1.1, count: 13, flare: 1.02 }, stretch: [1, 0.61],
    },
    ember: {
      about: 'A small red glow beats rapidly to mark a gathering charge.',
      colors: ['#e53b20', '#561126', '#ff9544', '#fff6b2'],
      params: { tint: 1,radius: 1.5, pulses: 4, count: 5, flare: 0.52, fleckSize: 0.105 },
    },
    grassNest: {
      about: 'A soft green glow pulses among scattered points of light over a grassy nest.',
      colors: ['#9ee34a', '#22461a', '#ffd24a', '#fff3ad'],
      params: { tint: 1, radius: 2, pulses: 2, depth: 0.95, texture: 1, flare: 0.52, count: 14, fleckSize: 0.17 },
    },
    tunnelMist: {
      about: 'A broad cold mist pulses slowly around a soft light down a hazy tunnel passage.',
      colors: ['#7d99ad', '#1a2838', '#a8dff0', '#f2fbff'],
      params: { tint: 1, radius: 2.9, pulses: 1, depth: 1, texture: 1.1, flare: 0.46, count: 4, fleckSize: 0.062 },
      stretch: [1, 1.22],
      glow: 1.25,
      parts: {
        wash: { size: 1.07 },
        light: { size: 0.62, glow: 1.7, stretch: [0.94, 0.68] },
        flecks: { size: 0.9, opacity: 0.7 },
      },
    },
    tunnelFlicker: {
      about: 'A warm yellow glow flickers fast and bright inside a dark tunnel.',
      colors: ['#ffee00', '#484000', '#ffdd00', '#fffde0'],
      params: { tint: 1, radius: 1.9, pulses: 4, depth: 1, texture: 0.65, flare: 0.6, count: 6, fleckSize: 0.075 },
      speed: 2.4,
      glow: 1.35,
      parts: {
        wash: { size: 0.98, opacity: 0.86, speed: 0.65 },
        light: { size: 0.72, glow: 1.8, speed: 1.5, stretch: [0.88, 1.05] },
        flecks: { size: 0.85, opacity: 0.75 },
      },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
