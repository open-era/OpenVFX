import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { doughTwist } from '../../shapes/dough-twist-wave.ts';

const duration = 1.9;

export default defineEffect({
  id: 'nature.dough-twist-wave',
  title: 'Swelling wave along twisted dough',
  category: 'nature',
  use: 'Center on a dough twist to send a soft bulge from left to right as the braid proofs.',
  find: {
    en: ['swelling wave along twisted dough', 'braided bread rising', 'traveling bulge in pastry', 'proofing dough twist'],
    zh: ['麻花面团波浪膨胀', '辫子面包发酵', '沿扭绞面团移动的鼓包'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.65, extentMax: 3.4,
  kind: 'deform', objects: ['dough'],
  params: {
    length: { default: 5, min: 3.8, max: 6.4, about: 'Length of the twisted roll in units.' },
    thickness: { default: 1.38, min: 1, max: 1.7, about: 'Vertical scale of the two plump strands.' },
    turns: { default: 2.8, min: 1.7, max: 4.2, about: 'Full turns of each strand around the other.' },
    swell: { default: 1, min: 0.48, max: 1.15, about: 'Extra thickness at the crest relative to the resting twist.' },
    span: { default: 0.33, min: 0.21, max: 0.53, about: 'Breadth of the swelling wave relative to the roll.' },
    travel: { default: 1.18, min: 0.77, max: 1.29, about: 'Seconds for the swell to cross the dough.' },
    flour: { default: 18, min: 8, max: 36, about: 'Number of grains of flour dislodged by the swell.' },
  },
  variants: {
    brioche: { about: 'A short golden braid with a broad, slow rise.', colors: ['#eda64a', '#8d4026', '#ffe7a5', '#fff7df'],
      params: { length: 4.1, thickness: 1.65, turns: 1.8, span: 0.5, travel: 1.29 } },
    cinnamon: { about: 'A long cinnamon twist with a tight ripple and a light dusting of flour.',
      colors: ['#ce693e', '#592228', '#ffc37a', '#fbead2'], params: { length: 6.1, thickness: 1.1, turns: 4, span: 0.22, flour: 9 } },
    quickRise: { about: 'An extra high, fast puff that throws off a shower of flour.',
      params: { travel: 0.8, swell: 1.15, flour: 35, thickness: 1.56, turns: 2.1 }, speed: 1.25 },
  },
  build(fx) {
    const { length, thickness, turns, swell, span, travel, flour } = fx.p as Record<
      'length' | 'thickness' | 'turns' | 'swell' | 'span' | 'travel' | 'flour', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const reach = calm ? 0.32 : 1.13;
    const start = 0.18;
    const phase = fx.rand.next() * Math.PI;
    const half = length / 1.92;
    const progress = (u: number) => clamp01((u * duration - start) / travel);
    const envelope = (u: number) => ease.smooth(clamp01(u / 0.1)) * ease.smooth(clamp01((0.95 - u) / 0.15));
    const size = [(u: number) => k * half * envelope(u), (u: number) => k * thickness * envelope(u)] as const;
    const p = {
      turns, phase, span: calm ? span * 1.35 : span, cap: 0.22 * thickness / half,
      front: (u: number) => reach * (2 * progress(u) - 1),
      swell: (u: number) => swell * (calm ? 0.55 : 1) * ease.smooth(clamp01(progress(u) * 7)) *
        ease.smooth(clamp01(7 * (1 - progress(u)))),
    };
    fx.shape(doughTwist, { name: 'dough', size, color: 'primary', color2: 'secondary', color3: 'accent', p });
    fx.shape(doughTwist, { name: 'crest', size, color: 'accent', color2: 'core',
      p: { ...p, crest: 1 }, glow: 0.18 });

    // Grains break loose at successive points along the upper helix, not all at the origin.
    for (let i = 0; i < 5; i++) {
      const s = 0.18 + i * 0.16;
      const x = reach * (2 * s - 1);
      const angle = x * Math.PI * turns + phase;
      const radius = 0.213 * thickness * (1 + swell * (calm ? 0.55 : 1));
      const winding = radius * 0.74 / (1 + 0.52 * swell * (calm ? 0.55 : 1));
      const y = radius * (1 + 0.21 * swell * (calm ? 0.55 : 1)) + winding * Math.abs(Math.sin(angle));
      const z = winding * Math.cos(angle) * Math.sign(Math.sin(angle));
      fx.field({ name: 'flour', at: start + travel * s, count: Math.ceil(flour * fx.intensity / 5),
        emit: 0.055, life: [0.19, 0.37], sprite: 'mote',
        from3d: { shape: 'sphere', at: [x * half * k, y * k, z * k], r: radius * 0.24 * k },
        dir: 1.3, spread: 1.9, tilt: 0.28, speed: calm ? [0.35, 0.7] : [0.85, 2.05], gravity: 6,
        size: [0.036 * k, 0.078 * k], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'] });
    }
    fx.sound('sweep', { at: start, volume: 0.3, pitch: 0.82 });
    fx.sound('hit', { at: start + travel * 0.87, volume: 0.17, pitch: 1.24 });
  },
});
