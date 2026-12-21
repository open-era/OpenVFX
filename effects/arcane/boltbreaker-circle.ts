import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { boltbreakerSeal } from '../../shapes/boltbreaker-seal.ts';

export default defineEffect({
  id: 'arcane.boltbreaker-circle',
  title: 'Boltbreaker circle',
  category: 'arcane',
  use: 'Place the impact point on a magic barrier to show a bolt flying in from the left and breaking against its rune ring.',
  find: {
    en: ['magic circle shatters incoming bolt', 'rune barrier destroys projectile', 'spell interception', 'bolt fragments on ward', 'magic missile blocked'],
    zh: ['魔法阵击碎来袭的魔法弹', '符文结界拦截飞弹', '法术格挡', '能量箭撞碎'],
  },
  events: ['shield.hit', 'hit.blocked'],
  timing: 'once', duration: 1.05, extent: 2.55, extentMax: 3.4,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.04, min: 0.72, max: 1.38, about: 'Radius of the standing rune circle in units.' },
    runes: { default: 12, min: 6, max: 18, about: 'Number of forked letters around the seal.' },
    stroke: { default: 0.041, min: 0.026, max: 0.058, about: 'Weight of the engraved lines relative to the circle.' },
    flight: { default: 0.32, min: 0.23, max: 0.41, about: 'Seconds until the bolt strikes the rim.' },
    length: { default: 1.24, min: 0.76, max: 1.65, about: 'Length of the incoming tapered bolt in units.' },
    width: { default: 0.32, min: 0.2, max: 0.46, about: 'Width of the bolt at its shoulders in units.' },
    count: { default: 15, min: 6, max: 30, about: 'Number of tumbling fragments in the back spray.' },
    speed: { default: 7.3, min: 4.5, max: 9.3, about: 'Fastest fragment speed in units per second.' },
    spread: { default: 2.7, min: 1.3, max: 3.5, about: 'Opening angle of the fragment fan in radians.' },
  },
  variants: {
    frost: {
      about: 'A broad ice ward splinters a heavy bolt into a dense fan of blue glass.',
      colors: ['#53c8ff', '#4462c8', '#abfff9'], params: { radius: 1.28, count: 28, spread: 3.35, width: 0.42 },
    },
    quickParry: {
      about: 'A compact six-rune parry snaps a short dart into a few fast chips.',
      speed: 1.32, params: { radius: 0.76, runes: 6, length: 0.8, count: 8, speed: 8.7, flight: 0.24 },
    },
    sunSeal: {
      about: 'A heavy gold seal splits a long lance into a narrow shower of cinders.',
      colors: ['#ffb922', '#e55b23', '#fff59a'], params: { stroke: 0.054, length: 1.6, runes: 16, spread: 1.45, flight: 0.39 },
    },
  },
  build(fx) {
    const { radius, runes, stroke, flight, length, width, count, speed, spread } = fx.p as
      Record<'radius' | 'runes' | 'stroke' | 'flight' | 'length' | 'width' | 'count' | 'speed' | 'spread', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const life = flight + 0.56;
    const hit = flight / life;
    const swell = keys([0, 0.55], [hit * 0.5, 1], [hit, 1], [hit + 0.08, calm ? 1 : 1.07],
      [hit + 0.21, 1], [0.71, 1], [0.84, 0.63], [0.97, 0]);
    // Anchor the ward's near edge while it recoils. Late in the release it folds into its own eye.
    fx.shape(boltbreakerSeal, {
      name: 'ward', dur: life, size: u => radius * swell(u) / 0.86,
      pos: u => [radius * Math.max(1, swell(u)), 0], color: 'primary', color2: 'accent', color3: 'secondary',
      alpha: fall(fx.look.solid > 0 ? 0.94 : 0.75), glow: 0.6,
      p: { turn: u => phase + (calm ? 0 : 0.52 * u), runes: Math.round(runes), width: stroke,
        wave: u => (u * life - flight) * 14 - 0.55 },
    });

    // The tail feeds into the contact point for another beat after the nose breaks.
    const dartLife = flight + 0.085;
    const reach = calm ? 0.74 : 1.55;
    const tip = (u: number) => -reach * (1 - Math.min(1, u * dartLife / flight));
    const collapse = fall(flight / dartLife);
    const shaft = (u: number) => length * Math.min(1, 0.42 + u * 1.35) * collapse(u);
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'bolt', dur: dartLife, segments: 12, color: ['secondary', 'primary', 'accent'], glow: 0.72,
        path: (s, u) => [tip(u) - shaft(u) * (0.91 - s * 0.81),
          side * width * (0.61 - 0.46 * s) * collapse(u)],
        width: u => width * 0.28 * collapse(u), taper: keys([0, 0], [0.68, 1], [1, 0.2]),
      });
    }
    for (const inner of [false, true]) {
      fx.ribbon({
        name: 'bolt', dur: dartLife, segments: 20, path: (s, u) => [tip(u) - shaft(u) * (1 - s), 0],
        width: u => width * (inner ? 0.48 : 1.22) * collapse(u),
        taper: keys([0, 0], [0.62, 0.56], [0.7, 0.45], [0.74, 1], [1, 0]),
        color: inner ? ['primary', 'core'] : ['secondary', 'accent'], glow: inner ? 1 : 0.45,
      });
    }
    fx.shape(burst, {
      name: 'fracture', at: flight, dur: 0.19, size: u => (0.46 + width) * k * (0.34 + 0.66 * ease.outExpo(u)) * fall(0.36)(u),
      rot: phase, color: 'accent', color2: 'core', glow: 0.95,
      p: { spikes: 8, sharp: 1.65, inner: ramp(0.36, 0.08), jitter: 0.35 },
    });
    // Leading splinters escape wide; the last pieces peel off the disintegrating shaft.
    const kick = speed * (calm ? 0.5 : 1);
    fx.sprites({
      name: 'shards', sprite: 'shard', at: flight, emit: 0.065, count: count * fx.intensity,
      from: { shape: 'point', at: [-0.07, 0] }, dir: Math.PI, spread, speed: [kick * 0.44, kick], drag: 3.3,
      gravity: 4.2, life: [0.32, 0.54], spin: [-10, 10], size: [0.084, 0.155], aspect: [1.5, 2.8],
      sizeOver: fall(0.42), color: ['accent', 'primary', 'secondary'], glow: 0.68,
    });
    fx.sprites({
      name: 'shards', sprite: 'shard', at: flight + 0.04, count: Math.ceil(count / 3) * fx.intensity,
      dir: Math.PI, spread: spread * 0.86, speed: [kick * 0.62, kick * 0.94], drag: 2.9, gravity: 3.5,
      life: [0.33, 0.48], spin: [-6, 6], size: [0.075, 0.13], aspect: [1.8, 2.6],
      sizeOver: fall(0.35), color: ['core', 'accent', 'primary'], glow: 0.88,
    });
    // Two streams strip away from the upper and lower barbs as the shaft collapses.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'impactSparks', sprite: 'spark', at: flight + 0.025, emit: 0.04, life: [0.14, 0.3],
        from: { shape: 'point', at: [-length * 0.18, side * width * 0.25] },
        count: count * 0.36 * fx.intensity, dir: Math.PI - side * spread * 0.31, spread: spread * 0.38,
        speed: [kick * 0.75, kick * 1.32], drag: 5, gravity: 2, size: [0.046, 0.078],
        aspect: [2.3, 4.2], sizeOver: fall(0.21), color: ['core', 'accent', 'secondary'], glow: 0.9,
      });
    }
    fx.signal('blocked', flight);
    fx.feel({ at: flight, shake: 0.12, hitstop: 34 });
    fx.sound('hit', { at: flight, pitch: 1.38 });
  },
});
