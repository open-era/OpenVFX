import { defineEffect, keys } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'cosmic.comet-halo',
  title: 'Pulsing comet halo',
  category: 'cosmic',
  use: 'Attach to the head of a passing comet and aim along its flight to pulse the coma and stream dust behind it.',
  find: {
    en: ['pulsing comet halo', 'comet with a breathing coma', 'glowing comet nucleus', 'pulsating comet aura', 'forked ion tail'],
    zh: ['脉动彗星光环', '呼吸般的彗发', '发光彗核', '分叉彗尾', '绿色彗星光晕'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 2.65, extentMax: 3.95, center: [-0.8, 0.22], elemental: true,
  kind: 'glow', objects: ['nucleus'],
  params: {
    radius: { default: 0.83, min: 0.57, max: 1.1, about: 'Radius of the luminous envelope around the head at rest.' },
    beats: { default: 3, min: 1, max: 5, about: 'Whole pulses of the coma in each three-second cycle.' },
    swell: { default: 0.42, min: 0.15, max: 0.62, about: 'Expansion of the envelope as a fraction of its resting radius.' },
    rim: { default: 0.08, min: 0.045, max: 0.145, about: 'Thickness of the luminous rim relative to the envelope.' },
    heart: { default: 0.27, min: 0.16, max: 0.36, about: 'Radius of the hot nucleus in effect units.' },
    length: { default: 3.18, min: 2.1, max: 4.42, about: 'Reach of the long, straight ion tail behind the nucleus.' },
    fan: { default: 0.87, min: 0.38, max: 1.42, about: 'Distance the dust tail peels away from the ion tail.' },
    dust: { default: 52, min: 18, max: 98, about: 'Grains shed from the head each second.' },
  },
  variants: {
    green: {
      about: 'A pulsing green comet halo with a broad emerald rim and a bright lime dust fan.',
      colors: ['#29ed72', '#09865d', '#bcff72', '#eaffd8'], params: { swell: 0.55, rim: 0.11, fan: 1.14, dust: 74 },
    },
    iceNeedle: {
      about: 'A compact icy head trails a long narrow blue streamer on a slow beat.',
      colors: ['#61daff', '#4055cd', '#abeaff'], params: { radius: 0.61, beats: 2, length: 4.15, fan: 0.42, heart: 0.18 },
    },
    ember: {
      about: 'A short red comet sheds a dense golden spray with a rapidly beating corona.',
      colors: ['#ff643b', '#bc2053', '#ffbf46'], params: { length: 2.24, heart: 0.35, beats: 5, fan: 1.38, dust: 94 },
    },
  },
  build(fx) {
    const { radius, beats, swell, rim, heart, length, fan, dust } = fx.p as Record<
      'radius' | 'beats' | 'swell' | 'rim' | 'heart' | 'length' | 'fan' | 'dust', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const tau = 2 * Math.PI;
    const phase = fx.rand.range(0, tau);
    const cadence = calm ? 1 : Math.round(beats);
    const pulse = (u: number) => {
      const t = 0.5 - 0.5 * Math.cos(tau * cadence * u);
      return calm ? 0.36 + 0.22 * t : t * t;
    };
    const shell = (u: number) => k * radius * (1 + swell * pulse(u));
    const close = { size: keys([0, 1], [0.18, 0.9], [0.72, 0], [1, 0]) };
    const quench = {
      size: keys([0, 1], [0.4, 0], [1, 0]),
      alpha: keys([0, 1], [0.2, 1], [0.4, 0], [1, 0]),
    };

    // The dust stream bends away from the straighter ion tail. Each crest takes time to reach the tips.
    for (let i = 0; i < 3; i++) {
      const bend = i === 0 ? 1 : i === 1 ? -0.23 : 0.54;
      const reach = i === 0 ? 0.84 : i === 1 ? 1 : 0.7;
      const thickness = i === 0 ? 0.48 : i === 1 ? 0.25 : 0.105;
      fx.ribbon({
        name: i === 1 ? 'ionTail' : 'dustFan', segments: 38, head: 1, tail: 0, close: quench,
        path: (s, u) => {
          const t = 1 - s;
          const wave = Math.sin(phase + tau * (u - 1.32 * t) + i);
          return [-k * length * reach * t, k * t * (fan * bend * t + (calm ? 0.018 : 0.088) * wave)];
        },
        width: u => k * thickness * (0.66 + heart) * (1 + 0.32 * pulse(u - 0.07)),
        taper: s => Math.sin(Math.PI * s) ** 0.78 * (0.58 + 0.72 * s) + 0.26 * s,
        color: i === 0 ? ['secondary', 'secondary', 'primary'] : i === 1 ? ['secondary', 'accent', 'core'] : ['accent', 'primary'],
        alpha: soft ? 0.69 : 1, glow: 0.48,
      });
    }
    fx.field({
      name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [0.68, 1],
      from3d: { shape: 'sphere', r: k * radius * 0.72 }, dir: Math.PI - 0.13, spread: 0.63,
      speed: [k * length * 0.49, k * length * 0.98], drag: 0.32, dragZ: 0.22,
      flow: { strength: k * 0.12, scale: 1.8, z: k * 0.32 },
      size: [0.052 * k, 0.108 * k], sizeOver: keys([0, 0.2], [0.16, 1], [0.6, 0.81], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.76, close: quench,
    });
    if (soft) fx.shape(glow, {
      name: 'coma', size: u => 1.46 * shell(u), color: 'primary', p: { radius: 0.99, power: 1.55 },
      alpha: u => 0.51 + 0.39 * pulse(u), glow: 0.8, close,
    });
    fx.shape(ring, {
      name: 'halo', size: u => (soft ? 1.54 : 1.29) * shell(u), color: 'primary', color2: 'accent',
      p: {
        radius: soft ? 0.62 : 0.74,
        width: u => rim * (soft ? 0.84 : 1) * (1 + pulse(u) * 0.62) + 0.058 * fx.look.solid + 0.26 * fx.look.outline,
        bloom: 1.04,
      }, glow: 0.52, close,
    });
    // A bow of compressed light hugs the leading side and curls back into the wake.
    fx.ribbon({
      name: 'bow', segments: 44, head: 1, tail: 0, close: quench,
      path: (s, u) => {
        const a = (s - 0.5) * 4.5;
        const r = shell(u) * 0.76;
        return [r * (Math.cos(a) - 0.19 * a * a), r * Math.sin(a)];
      },
      width: u => shell(u) * (0.082 + 0.44 * rim + 0.064 * pulse(u)),
      taper: s => Math.sin(Math.PI * s) ** 1.3,
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0.49,
    });
    fx.shape(disc, {
      name: 'coma', size: u => k * heart * 2.94 * (1 + 0.32 * pulse(u)),
      color: 'accent', color2: 'secondary', p: { radius: 0.55, hole: -0.2, bloom: 0.72 }, glow: 0.6, close,
    });
    fx.shape(disc, {
      name: 'nucleus', size: u => k * heart * (1.78 + 0.42 * pulse(u)),
      color: 'core', color2: 'accent', p: { radius: 0.54, hole: -0.2, bloom: 0.7 }, glow: 0.72, close,
    });
    fx.shape(burst, {
      name: 'nucleus', size: u => k * heart * (1.9 + 0.93 * pulse(u)), rot: phase * 0.17,
      color: 'core', p: { spikes: 4, sharp: 3.6, inner: 0.14, jitter: 0.14 }, glow: 0.84, close,
    });
    fx.sound('sparkle', { volume: 0.18, pitch: 0.82 });
  },
});
