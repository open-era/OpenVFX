import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';
import { ring } from '../../shapes/basic.ts';
import { plungingSpire } from '../../shapes/plunging-spire.ts';

export default defineEffect({
  id: 'destruction.crystal-tower-splash',
  title: 'Crystal tower shatters on water',
  category: 'destruction',
  use: 'Place at the waterline where a descending crystal tower breaks into shards and throws up a crown of spray.',
  find: {
    en: ['shattering crystal tower hits water', 'crystal spire splashes into a lake', 'falling quartz pillar breaks apart', 'crystal obelisk water impact'],
    zh: ['水晶塔落水碎裂', '水晶尖塔坠入湖中', '晶柱入水飞溅', '水晶塔撞击水面'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.5, center: [0, 1.16], extent: 3.55, extentMax: 4.4,
  elemental: true, kind: 'debris', objects: ['tower'],
  params: {
    height: { default: 2.5, min: 1.85, max: 3.05, about: 'Height of the tallest point above the base in units.' },
    breadth: { default: 0.82, min: 0.56, max: 1.05, about: 'Half-width of the crystal cluster in units.' },
    plunge: { default: 0.27, min: 0.17, max: 0.38, about: 'Seconds until the foot reaches the surface.' },
    shards: { default: 32, min: 16, max: 60, about: 'Number of fragments torn from the tower.' },
    throw: { default: 3.6, min: 2.2, max: 4.6, about: 'Fastest outward throw of crystal in units per second.' },
    spray: { default: 1.26, min: 0.85, max: 1.62, about: 'Scale of the splash crown and its spray.' },
    radius: { default: 2.2, min: 1.5, max: 2.85, about: 'Outer reach of the water ripples in units.' },
  },
  variants: {
    glacier: { about: 'A broad blue ice tower smashes into a high wall of foam.', colors: ['#44ceec', '#2352ae', '#bfefff'], params: { breadth: 1.05, spray: 1.62, shards: 54, radius: 2.7 } },
    needle: { about: 'A slender violet needle plunges quickly and fires long splinters to either side.', colors: ['#a681ff', '#542bbf', '#ffb0f2'], params: { height: 3, breadth: 0.56, plunge: 0.18, shards: 20, throw: 4.5, spray: 0.9 } },
    shallows: { about: 'A small, low cluster breaks in a shallow pool with little spray.', scale: 0.75, params: { height: 1.85, plunge: 0.37, throw: 2.3, spray: 0.86, radius: 1.55 } },
  },
  build(fx) {
    const { height, breadth, plunge, shards, throw: speed, spray, radius } = fx.p as Record<
      'height' | 'breadth' | 'plunge' | 'shards' | 'throw' | 'spray' | 'radius', number>;
    const calm = fx.reduced ? 0.62 : 1;
    const cleave = 0.32;
    const life = plunge + cleave;
    const seam = fx.rand.range(-0.058, 0.058);
    const half = height / 1.89;
    const drop = (u: number) => clamp01(u * life / plunge);
    const broken = (u: number) => clamp01((u * life - plunge) / cleave);

    // A still waterline gives the descending foot a target before the first wave.
    fx.shape(ring, {
      name: 'surface', space: 'ground', dur: plunge + 0.36, size: [radius * 0.7, radius * 0.11],
      color: 'secondary', color2: 'primary', glow: 0.22, alpha: fall(0.56),
      p: { radius: ramp(0.69, 0.88), width: 0.12, bloom: 0.2 },
    });
    // Broken reflections flatten and spread as the foot meets the water.
    for (let i = 0; i < 5; i++) {
      const offset = fx.rand.range(-0.15, 0.15);
      const span = (0.54 - 0.083 * i) * breadth;
      fx.ribbon({
        name: 'surface', space: 'ground', dur: plunge + 0.26, segments: 12,
        path: (s, u) => [offset + (2 * s - 1) * (span + 0.46 * u * u), -0.075 * i + 0.015 * Math.sin(6 * s + 8 * u + i)],
        width: u => (0.068 - i * 0.007) * (1 - u ** 4), taper: s => Math.sin(Math.PI * s) ** 0.45,
        color: i % 2 ? ['secondary', 'accent', 'primary'] : ['primary', 'secondary', 'primary'], glow: 0.27,
      });
    }
    for (let i = 0; i < 2; i++) {
      const reach = radius * (1 - 0.24 * i);
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: plunge + i * 0.155, dur: 0.94 - 0.09 * i,
        size: [reach, reach * 0.205], color: i ? 'accent' : 'primary', color2: 'secondary',
        alpha: fall(0.48), glow: 0.32,
        p: { radius: ramp(0.14, 0.94, ease.outCubic), width: ramp(0.17, 0.018, ease.out), bloom: 0.3 },
      });
    }

    // Keep the contact point tied to the sound, even if the game sets a crosswind.
    fx.shape(plungingSpire, {
      name: 'tower', dur: life, size: [breadth, half],
      pos: u => [0, half * 0.94 + calm * 0.79 * (1 - drop(u) ** 2) - 0.29 * height * broken(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.17,
      p: { seam, glint: ramp(1.2, -1.4), fracture: u => -1.25 + 0.22 * drop(u) + 2.22 * broken(u) },
    });

    // Four successive pairs break free at the moving fault, not all at the waterline.
    for (let i = 0; i < 4; i++) {
      const level = (i + 0.35) / 4;
      for (const side of [-1, 1]) {
        const launch = speed * calm * fx.rand.range(0.85, 1.05);
        const angle = fx.rand.range(0.32, 0.69);
        fx.sprites({
          name: 'splinters', sprite: 'shard', at: plunge + level * cleave * 0.76 + fx.rand.range(0, 0.032), emit: 0.085,
          count: shards * fx.intensity / 8, life: [0.31, 0.39 + level * 0.27],
          from: { shape: 'point', at: [side * breadth * (0.32 - 0.23 * level), height * 0.71 * level] },
          dir: side > 0 ? angle : Math.PI - angle, spread: 0.88, speed: [0.43 * launch, launch],
          gravity: 9.5, drag: 1.15, spin: [-10 * calm, 10 * calm],
          size: [0.077, 0.145 + level * 0.062 * fx.look.edge], aspect: [1.4, 2.65], sizeOver: fall(0.5),
          color: i % 2 ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'secondary'], glow: 0.38,
        });
      }
    }
    fx.shape(splash, {
      name: 'waterCrown', at: plunge, dur: 0.64, pos: [0, 0.69 * spray * calm], size: [spray, spray * calm],
      color: 'core', color2: 'primary', color3: 'secondary', p: { age: u => u },
      glow: 0.38, alpha: fall(0.74),
    });
    for (const side of [-1, 1]) {
      const jet = spray * calm;
      fx.sprites({
        name: 'waterDroplets', at: plunge + 0.025, emit: 0.115, count: 12 * fx.intensity,
        from: { shape: 'point', at: [side * 0.26 * spray, 0.06] }, sprite: 'mote',
        dir: side > 0 ? 1.01 : Math.PI - 1.01, spread: 0.92,
        speed: [2.35 * jet, 4.35 * jet], gravity: 13 * jet, drag: 1.45,
        life: [0.33, 0.56], size: [0.035, 0.074], sizeOver: fall(0.44),
        color: ['core', 'primary', 'accent'], glow: 0.49, velocityStretch: 0.22,
      });
      const arc = fx.rand.range(0.62, 0.91) * spray * calm;
      fx.ribbon({
        name: 'foam', at: plunge + 0.035, dur: 0.55, segments: 18,
        path: (s, u) => [side * spray * (0.08 + s * (0.83 + u * 0.47)), arc * 4 * s * (1 - s) * (1 - u * 0.72)],
        head: ramp(0.04, 1, ease.outCubic), tail: u => u ** 2,
        width: keys([0, 0], [0.23, 0.15 * spray], [1, 0]), taper: s => 1 - 0.82 * s,
        color: ['secondary', 'primary', 'core'], glow: 0.35,
      });
    }
    fx.signal('hit', plunge);
    fx.feel({ at: plunge, shake: 0.22, hitstop: 35 });
    fx.sound('hit', { at: plunge, pitch: 0.76 });
    fx.sound('hit', { at: plunge + 0.105, volume: 0.35, pitch: 1.72 });
  },
});
