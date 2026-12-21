import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { beaconPole, poleWave } from '../../shapes/pole-wave.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function pulse(fx: Builder, calm: boolean) {
  const { radius, depth, width, height, count, roughness, travel } = fx.p as Record<'radius' | 'depth' | 'width' | 'height' | 'count' | 'roughness' | 'travel', number>;
  const k = Math.sqrt(fx.intensity);
  const box = (radius + 1.8 * width) * k;
  const reach = radius * k / box;
  const advance = (u: number) => calm ? 0.61 + 0.16 * u : 0.08 + 0.92 * ease.out(u);
  const band = width * k / box * (1 + 0.26 * fx.look.solid);
  const rough = roughness;
  const waveTime = 0.86 * travel;
  const phase = (u: number) => (calm ? 0.35 : 3.6) * u;
  const fade = keys([0, 0.6], [0.12, 1], [0.54, 1], [0.94, 0], [1, 0]);

  fx.shape(poleWave, {
    name: 'wave', space: 'ground', dur: waveTime, size: box,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.46 * (1 - rough),
    p: { radius: u => reach * advance(u), width: u => band * (1.2 - 0.42 * u),
      depth, phase, fade, rough, wake: 0 },
  });
  fx.shape(poleWave, {
    name: 'wake', space: 'ground', at: 0.075 * travel, dur: waveTime, size: box,
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.28 * (1 - rough),
    p: { radius: u => reach * advance(u) * (0.76 + 0.17 * u), width: 0.61 * band,
      depth, phase: u => 1.6 - phase(u), fade: keys([0, 0.5], [0.18, 1], [0.56, 1], [1, 0]), rough, wake: 0.82 },
  });

  const shaft = height * k / 0.93;
  fx.shape(beaconPole, {
    name: 'pole', dur: 0.74 + 0.22 * travel, size: shaft, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { gauge: 0.079 * k / shaft, height: keys([0, 0.93], [0.68, 0.93], [0.94, 0], [1, 0]),
      shine: fall(0.12) }, alpha: fall(0.75),
  });
  fx.sprites({
    name: 'flecks', sprite: rough > 0.52 ? 'puff' : 'mote', at: 0.045, count: count * fx.intensity,
    life: [0.38, 0.78], speed: calm ? [0.28, 0.65] : [1.2 * k, 3.3 * k], drag: 2.8,
    gravity: -0.55, size: [0.05 + 0.035 * rough, 0.09 + 0.085 * rough],
    sizeOver: keys([0, 0.3], [0.18, 1], [0.54, 0.74], [1, 0]), alphaOver: fall(0.45),
    color: ['core', 'accent', 'secondary'], glow: 0.72 * (1 - rough),
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'light.pole-ring',
  title: 'Expanding light ring around a pole',
  category: 'light',
  use: 'Place at the foot of a checkpoint pole to send a low ring of light across the ground when it activates.',
  find: {
    en: ['expanding light ring around pole', 'checkpoint pole pulse', 'glowing ripple around post', 'beacon base shockwave'],
    zh: ['立杆周围扩散的光环', '检查点光波', '柱脚发光涟漪', '信标圆环'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration: 1.12,
  extent: 2.36, extentMax: 3.3, center: [0, 0.38],
  kind: 'rings', objects: ['pole'],
  params: {
    radius: { default: 2.05, min: 1.36, max: 2.68, about: 'Outer reach of the light front from the post.' },
    depth: { default: 0.4, min: 0.25, max: 0.68, about: 'Depth of the oval as seen from above the ground.' },
    width: { default: 0.16, min: 0.09, max: 0.29, about: 'Thickness of the moving band and its trailing rim.' },
    height: { default: 1.96, min: 1.32, max: 2.5, about: 'Height of the removable pole above its socket.' },
    count: { default: 17, min: 6, max: 36, about: 'Number of loose flecks kicked off the foot.' },
    roughness: { default: 0.06, min: 0, max: 1, about: 'Surface breakup from a smooth light edge to coarse rolling dust.' },
    travel: { default: 1, min: 0.65, max: 1.12, about: 'Time multiplier for the wave and its wake.' },
  },
  variants: {
    tanDust: { about: 'A broad tan dust ring rolls out from the pole on a dry track.',
      colors: ['#d7ac73', '#94603c', '#f1ca91', '#ffe2b2'], glow: 0, speed: 0.86,
      params: { roughness: 1, width: 0.28, depth: 0.32, count: 27, travel: 1.12 } },
    frost: { about: 'A narrow blue ripple races away from a tall frozen marker.',
      colors: ['#46dafa', '#3658ae', '#b3fffc'], params: { width: 0.1, height: 2.35, travel: 0.7, count: 32, depth: 0.56 } },
    alarm: { about: 'A compact amber band without a wake marks a short warning post.',
      colors: ['#ff8429', '#a21745', '#ffe357'], params: { radius: 1.45, height: 1.4, width: 0.23, depth: 0.49 },
      parts: { wake: { off: true } } },
    softGroup: { about: 'A wide soft lavender aura ring spreads out from under a group with no pole or flecks.',
      colors: ['#dcd0ff', '#8a7bb0', '#f4ecff', '#cfc0f0'], glow: 0.32, opacity: 0.9, speed: 0.95,
      params: { radius: 2.6, depth: 0.58, width: 0.29, roughness: 1, count: 6, travel: 1.12 },
      parts: { pole: { off: true }, flecks: { off: true } } },
  },
  build(fx) { pulse(fx, false); },
  reduced(fx) { pulse(fx, true); },
});
