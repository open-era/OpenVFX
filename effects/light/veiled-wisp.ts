import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { pleatedSilk, silkLens } from '../../shapes/veiled-wisp.ts';

type Controls = 'span' | 'folds' | 'curl' | 'bend' | 'radius' | 'travel' | 'count' | 'linger';

export default defineEffect({
  id: 'light.veiled-wisp', title: 'Wisp bending light behind fabric', category: 'light',
  use: 'Centre on a hanging veil to reveal a passing spirit by the way its light bends the weave.',
  find: {
    en: ['wisp bending light behind fabric', 'spirit light through pleated silk', 'refracting curtain', 'ghostly light behind cloth'],
    zh: ['布幕后扭曲光线的幽光', '纱帘后的精灵光', '透过丝绸的灵火', '布褶光线折射'],
  },
  kind: 'glow', objects: ['fabric', 'threads'], events: ['teleport.out'], needs: ['scene-image'],
  timing: 'once', duration: 2.6, extent: 2, extentMax: 2.65, elemental: true,
  params: {
    span: { default: 2, min: 1.45, max: 2.65, about: 'Half-width of the hanging silk in units.' },
    folds: { default: 5, min: 3, max: 7, about: 'Number of deep pleats across the fabric.' },
    curl: { default: 0.31, min: 0.12, max: 0.46, about: 'Height of the undulation in the winding trail.' },
    bend: { default: 0.82, min: 0.24, max: 1.18, about: 'Strength of the refraction around the wisp.' },
    radius: { default: 0.21, min: 0.14, max: 0.29, about: 'Radius of the luminous head in units.' },
    travel: { default: 0.59, min: 0.38, max: 0.72, about: 'Share of the cloth crossed by the light.' },
    count: { default: 24, min: 8, max: 48, about: 'Number of drifting flecks shed by the wisp.' },
    linger: { default: 0.38, min: 0.23, max: 0.55, about: 'Fraction of the passage held in the tail.' },
  },
  variants: {
    silk: { about: 'A fine gold filament slips quickly through tightly gathered red silk.', colors: ['#ec6844', '#711d48', '#ffdb6a'], params: { folds: 7, radius: 0.14, linger: 0.51 }, speed: 1.36 },
    spectre: { about: 'A broad, slow ghost light bows the fabric into a deep lens.', colors: ['#60dbc6', '#323577', '#adffec'], params: { radius: 0.29, bend: 1.16, folds: 3, count: 42 }, speed: 0.71 },
    curtain: { about: 'A low, long sweep travels the width of a stage curtain.', params: { span: 2.65, curl: 0.13, travel: 0.72, linger: 0.55, count: 10 }, stretch: [1.1, 0.82] },
  },
  build(fx) {
    const { span, folds, curl, bend, radius, travel, count, linger } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 0.24 : 1;
    const open = keys([0, 0], [0.12, 1], [0.76, 1], [0.85, 0.69], [0.92, 0]);
    const shine = keys([0, 0], [0.07, 0], [0.2, 1], [0.68, 1], [0.88, 0]);
    const track = (t: number): [number, number, number] => {
      const a = 7.7 * t + phase * 0.28;
      const z = -0.36 - 0.26 * Math.cos(a);
      return [span * travel * (2 * t - 1) * calm, curl * Math.sin(a) * calm + 0.27 * (t - 0.5), z];
    };
    const progress = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, u / 0.89));
    const depth = (u: number) => 1 + 0.55 * track(progress(u))[2];
    const x = (u: number) => track(progress(u))[0] * open(u) * k;
    const y = (u: number) => track(progress(u))[1] * open(u) * k;
    const size = [(u: number) => span * k * open(u), (u: number) => 1.65 * k * open(u)] as const;
    const optics = {
      x: (u: number) => track(progress(u))[0] / span, y: (u: number) => track(progress(u))[1] / 1.65,
      lens: (u: number) => (0.32 + 1.5 * radius) * depth(u), bend: (u: number) => bend * shine(u),
      phase, folds, shine, sway: (u: number) => 2.8 * calm * u,
    };
    fx.post(silkLens, { name: 'refraction', anchored: true, fallback: 'none',
      p: { x, y, radius: u => span * k * optics.lens(u), bend: optics.bend } });
    fx.shape(pleatedSilk, { name: 'fabric', size, color: 'secondary', color2: 'primary', color3: 'accent', p: optics });

    // Project the suspended filament onto the silk; deeper loops spread less light.
    for (const lane of [-1, 0, 1]) {
      fx.ribbon({ name: lane === 0 ? 'filament' : 'refraction', segments: 44,
        tail: keys([0, 0], [0.69, 0], [0.88, 1]), alpha: shine,
        path(s, u) {
          const t = Math.max(0, progress(u) - (1 - s) * linger);
          const [px, py, z] = track(t);
          const twist = lane * (0.18 + 0.12 * z) * Math.sin(7 * s + 4 * t) * (1 - s);
          return [k * open(u) * px, k * open(u) * (py + twist)];
        },
        width: u => k * radius * (lane === 0 ? 1.38 : 0.49) * depth(u) * shine(u),
        taper: s => Math.pow(s, 0.55), color: lane === 0 ? ['accent', 'core', 'core'] : ['primary', 'accent'], glow: 0.63,
      });
    }
    fx.shape(disc, { name: 'wisp', pos: u => [x(u), y(u)], size: u => k * radius * 1.65 * depth(u) * shine(u),
      color: 'accent', color2: 'core', glow: 0.82, p: { radius: 0.72, hole: -0.35, bloom: 1.3 } });
    for (let i = 0; i < 6; i++) {
      const u = 0.17 + 0.1 * i;
      fx.field({ name: 'flecks', at: u * fx.duration, emit: 0.18, life: [0.24, 0.5], count: count * fx.intensity / 6,
        from3d: { shape: 'sphere', at: [x(u), y(u), k * track(progress(u))[2]], r: radius * k },
        sprite: 'mote', size: [0.042 * k, 0.08 * k], sizeOver: keys([0, 0], [0.23, 1], [1, 0]),
        speed: [0.22, 0.65], drag: 1.1, gravity: -0.53, color: ['core', 'accent', 'primary'], glow: 0.69 });
    }
    fx.shape(pleatedSilk, { name: 'threads', size, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...optics, front: 1 } });
    fx.sound('sweep', { at: 0.2, volume: 0.16, pitch: 0.73 });
  },
});
