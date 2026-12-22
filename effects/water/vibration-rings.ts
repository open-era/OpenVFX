import { clamp01, defineEffect, keys, type Fx } from '../../core/index.ts';
import { waterVibrationFace } from '../../shapes/water-vibration-rings.ts';

type Param = 'count' | 'radius' | 'width' | 'interval' | 'roughness' | 'glintAngle';

function waves(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const count = calm ? 2 : Math.round(p.count);
  const gap = calm ? 0.32 : p.interval;
  const size = p.radius * Math.sqrt(fx.intensity) * (calm ? 0.78 : 1);
  const phase = fx.rand.angle();
  const flat = fx.look.solid > 0;
  const life = fx.duration - (count - 1) * gap - 0.08;

  for (let i = 0; i < count; i++) {
    const strength = 1 - 0.29*i/(count - 1);
    const at = gap * i;
    // A damped train of crests travels at a shared speed, losing energy to the water.
    const radius = (u: number) => calm
      ? 0.22 + 0.45*u
      : 0.048 + 0.84*u*(1.38 - 0.38*u);
    const width = (u: number) => p.width * Math.sqrt(strength) * (1 - 0.34*u) * clamp01(0.45 + 9*u);
    const contour = {
      radius, width, phase: phase + i*0.46, light: p.glintAngle*2,
      bend: (u: number) => p.roughness * (calm ? 0.3 : 1) * clamp01(5*u),
      loss: keys([0, 0], [0.45, 0.02], [0.68, 0.43], [0.81, 0.74], [0.96, 1.18]),
    };
    const wave = {
      at, dur: life, size, space: 'ground' as const,
      alpha: flat ? 1 : keys([0, 0.45], [0.06, 1], [0.57, Math.sqrt(strength)], [0.95, 0]),
    };
    fx.shape(waterVibrationFace, {
      ...wave, name: 'troughs', p: { ...contour, side: -1 },
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    });
    fx.shape(waterVibrationFace, {
      ...wave, name: 'crests', p: { ...contour, side: 0 },
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.18,
    });
    // Only the first few waves rise high enough to catch the sharp reflection.
    if (i < 4) {
      fx.shape(waterVibrationFace, {
        ...wave, name: 'reflections', p: { ...contour, side: 1 },
        color: 'accent', color2: 'core', color3: 'core', glow: 0.35,
      });
    }
  }
  fx.sound('pop', { pitch: 0.69, volume: 0.36 });
  fx.sound('pop', { at: gap, pitch: 0.81, volume: 0.18 });
}

export default defineEffect({
  id: 'water.vibration-rings',
  title: 'Water rings from vibration',
  category: 'water',
  use: 'Place on still water where a tremor or heavy footstep sends concentric ripples across the surface.',
  find: {
    en: ['expanding water rings from vibration', 'concentric water ripples', 'tremor in a puddle', 'pond surface waves'],
    zh: ['振动产生的水波纹', '同心涟漪', '水面震动', '扩散水环'],
  },
  events: ['water.splash', 'footstep'],
  timing: 'once',
  duration: 2.1,
  extent: 2.6,
  extentMax: 3.7,
  elemental: true,
  kind: 'rings',
  objects: [],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of crests sent out by the vibration.' },
    radius: { default: 2.8, min: 1.8, max: 4, about: 'Reach of the expanding waves in world units.' },
    width: { default: 0.052, min: 0.029, max: 0.077, about: 'Thickness of each crest relative to the reach.' },
    interval: { default: 0.19, min: 0.14, max: 0.25, about: 'Seconds between successive wave fronts.' },
    roughness: { default: 0.009, min: 0.001, max: 0.026, about: 'How far surface currents bend the rings.' },
    glintAngle: { default: 0.62, min: -0.5, max: 1.9, about: 'Angle of reflected light across the surface in radians.' },
  },
  variants: {
    oily: {
      about: 'Broad, slow rings split into turquoise, violet and gold along an oily film.',
      colors: ['#2be5ce', '#522189', '#ff68bd', '#ffe28d'], speed: 0.78,
      params: { width: 0.077, roughness: 0.023, interval: 0.23, count: 3 },
    },
    tremor: {
      about: 'A rapid train of fine waves warns of approaching footsteps.',
      speed: 1.25, params: { count: 6, width: 0.035, interval: 0.145, roughness: 0.003 },
    },
    puddle: {
      about: 'Two small uneven rings spread through a shallow puddle.',
      params: { count: 2, radius: 1.9, roughness: 0.019, width: 0.068, interval: 0.25 },
    },
    tableDistortion: {
      about: 'A small, quick, glassy distortion ring expands across a table after a light tap.',
      colors: ['#5a6e85', '#1e2733', '#9fb4c9', '#eef5fc'],
      scale: 0.8, speed: 1.85, glow: 0.25,
      params: { count: 2, radius: 2.1, width: 0.048, interval: 0.14, roughness: 0.001, glintAngle: 0.45 },
    },
    paddleRipple: {
      about: 'Smooth, unhurried water ripple rings spread outward where a paddle dips into calm water.',
      colors: ['#2c9ab7', '#0a3954', '#93e5f0', '#f0feff'],
      speed: 0.82,
      params: { count: 2, radius: 2.75, width: 0.058, interval: 0.24, roughness: 0.004, glintAngle: 1.15 },
    },
    saltRipple: {
      about: 'Pale, fine rings radiate outward across still water from a dissolving grain of salt.',
      colors: ['#c9e9f1', '#7cb5c9', '#ecfafd', '#ffffff'], saturation: 0.95, glow: 0.3,
      speed: 1, params: { count: 5, radius: 2.25, width: 0.034, interval: 0.165, roughness: 0.005, glintAngle: 0.95 },
    },
  },
  build(fx) { waves(fx, false); },
  reduced(fx) { waves(fx, true); },
});
