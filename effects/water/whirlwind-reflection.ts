import { defineEffect } from '../../core/index.ts';
import { eddyMirror } from '../../shapes/eddy-mirror.ts';

const tau = 2 * Math.PI;
const arch = (s: number) => Math.sin(Math.PI * s);
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'water.whirlwind-reflection', title: 'Whirlwind bending a water reflection', category: 'water',
  use: 'Place at the waterline where a passing whirlwind twists the reflected light on a pond.',
  find: {
    en: ['small whirlwind bending water reflection', 'tiny waterspout', 'pond mirror distortion', 'wind vortex over rippling water'],
    zh: ['小旋风扭曲水面倒影', '水上龙卷风', '湖面涡旋', '风吹水波倒影'],
  },
  timing: 'once', duration: 2.4, extent: 1.64, extentMax: 2.16, center: [0, 0.23],
  events: ['water.splash'], kind: 'reflect', objects: [], elemental: true, needs: ['scene-image'],
  params: {
    radius: { default: 1.38, min: 0.9, max: 1.88, about: 'Outer reach of the ripples and refracted scene.' },
    height: { default: 1.48, min: 0.95, max: 1.96, about: 'Height of the wind funnel above the water.' },
    mouth: { default: 0.68, min: 0.4, max: 0.91, about: 'Radius of the flared lip of the whirlwind.' },
    turns: { default: 3.6, min: 1.8, max: 5, about: 'Rotations during the gust.' },
    bend: { default: 0.76, min: 0.22, max: 1.22, about: 'How far the eddy pulls the reflection sideways.' },
    bands: { default: 12, min: 7, max: 17, about: 'Number of reflected strips of light on the water.' },
    thickness: { default: 0.12, min: 0.08, max: 0.17, about: 'Width of the curling wind bands.' },
    spray: { default: 40, min: 16, max: 70, about: 'Droplets lifted from the eye of the vortex.' },
  },
  variants: {
    skimmer: { about: 'A low, wide gust skims the surface of a shallow pond.', params: { height: 0.99, mouth: 0.86, radius: 1.8, bend: 1.1 } },
    needle: { about: 'A tall, narrow spout spins up a fine thread of spray.', params: { height: 1.92, mouth: 0.44, turns: 4.8, thickness: 0.084, spray: 66 } },
    moonlit: { about: 'A slow silver eddy catches long reflections in the moonlight.', colors: ['#8acaff', '#4857b5', '#cdf7ff'], speed: 0.72, params: { turns: 2, bands: 17, bend: 0.38, spray: 19 } },
  },
  build(fx) {
    const { radius, height, mouth, turns, bend, bands, thickness, spray } = fx.p as Record<
      'radius' | 'height' | 'mouth' | 'turns' | 'bend' | 'bands' | 'thickness' | 'spray', number>;
    const k = Math.sqrt(fx.intensity);
    const seed = fx.rand.angle();
    const lean = fx.rand.range(0.1, 0.23) * fx.rand.sign();
    const phase = (u: number) => seed + tau * (fx.reduced ? 0.32 : turns) * u * (1.32 - 0.32 * u);
    const wind = (u: number) => smooth(u / 0.21) * smooth((0.88 - u) / 0.24);
    const water = (u: number) => smooth(u / 0.15) * smooth((0.97 - u) / 0.31);
    const pull = bend * (fx.reduced ? 0.22 : 1);
    const reach = radius * k;

    fx.post(eddyMirror, { name: 'reflection', anchored: true, fallback: 'none',
      p: { reach, turn: u => pull * wind(u), phase }, alpha: water });

    // Inverted slivers of the funnel. Longer waves lag the eye, so the image
    // first curls sideways and then straightens from the waterline outwards.
    const strips = Math.round(bands);
    for (let i = 0; i < strips; i++) {
      const h = (i + 0.5) / strips;
      const jitter = fx.rand.range(-0.09, 0.09);
      const span = fx.rand.range(0.63, 1.06) * mouth * (0.24 + h * 0.66);
      fx.ribbon({ name: 'reflection', space: 'ground', segments: 7,
        head: u => 1 - 0.5 * smooth((u - 0.78) / 0.18), tail: u => 0.5 * smooth((u - 0.78) / 0.18),
        path: (s, u) => {
          const x = 2 * s - 1;
          const wave = phase(u) - 7 * h;
          const slip = pull * wind(u) * (0.28 * Math.sin(wave) * arch(h) + 0.085 * Math.sin(3 * wave));
          const image = 0.38 + 0.62 * wind(Math.max(0, u - h * 0.048));
          return [k * ((lean * h + jitter + span * x) * image + slip),
            k * (-height * 0.74 * h * image + 0.033 * Math.sin(wave + 3 * x) + slip * x * 0.24)];
        },
        width: u => k * height * 0.94 / strips * (1 - 0.28 * h) * water(u) * (0.86 + 0.14 * Math.cos(phase(u) - 9 * h)),
        taper: s => Math.sqrt(arch(s)), color: i % 3 === 0 ? ['secondary', 'accent', 'secondary'] : ['secondary', 'primary', 'secondary'],
        glow: 0.08,
      });
    }

    // Open crests travel outward in opposing pairs across the water plane.
    for (let i = 0; i < 6; i++) {
      const ring = Math.floor(i / 2);
      const offset = (i % 2) * Math.PI + 0.47 * ring + seed;
      fx.ribbon({ name: 'ripples', space: 'ground', segments: 20,
        head: u => 1 - 0.5 * smooth((u - 0.72) / 0.21), tail: u => 0.5 * smooth((u - 0.72) / 0.21),
        path: (s, u) => {
          const a = offset + 2.64 * s + 0.34 * phase(u);
          const r = reach * (0.14 + 0.28 * ring + 0.23 * smooth(u / 0.9) + 0.045 * s);
          return [r * Math.cos(a), 0.34 * r * Math.sin(a)];
        },
        width: u => k * (0.087 - 0.014 * ring) * water(u) * smooth((u - ring * 0.056) / 0.16),
        taper: arch, color: i % 2 ? ['primary', 'core', 'accent'] : ['secondary', 'accent', 'primary'], glow: 0.28,
      });
    }

    // Project a widening helix, including its near and far arcs, onto the ribbon plane.
    for (let i = 0; i < 3; i++) {
      const offset = i === 0 ? 0 : i === 1 ? 0.86 : 3.1;
      fx.ribbon({ name: i === 2 ? 'filament' : 'funnel', segments: 56, head: 1, tail: u => smooth((u - 0.75) / 0.13),
        path: (s, u) => {
          const rise = s * (0.42 + 0.58 * wind(u));
          const a = offset + phase(u) - tau * (1.97 * s - 0.24 * s * s);
          const r = mouth * (0.12 + 0.88 * rise ** 1.55) * (i === 2 ? 1.14 : 1);
          const depth = r * Math.sin(a);
          return [k * (r * Math.cos(a) + lean * rise + 0.08 * Math.sin(phase(u) * 0.5 + 5 * s) * rise),
            k * (height * rise + depth * 0.27)];
        },
        taper: s => Math.sqrt(arch(s)) * (0.54 + 0.92 * s),
        width: u => k * thickness * (i === 2 ? 0.54 : i === 1 ? 0.85 : 1.56) * wind(u),
        color: i === 2 ? ['accent', 'core', 'primary'] : i === 1 ? ['secondary', 'accent', 'primary'] : ['primary', 'core', 'accent'],
        glow: 0.27,
      });
    }
    fx.field({ name: 'spray', at: 0.21, emit: 1.32, count: spray * fx.intensity,
      from3d: { shape: 'cone', r: 0.27 * k, h: 0.26 * k }, sprite: 'mote', life: [0.26, 0.56],
      speed: [0.55 * k, 1.72 * k], gravity: 4.2 * k, drag: 0.95, dragZ: 0.72,
      size: [0.025 * k, 0.056 * k], sizeOver: u => arch(u), color: ['accent', 'core', 'primary'], glow: 0.4,
    });
    fx.sound('wind', { volume: 0.32, pitch: 1.18 });
    fx.sound('water', { at: 0.19, volume: 0.24 });
  },
});
