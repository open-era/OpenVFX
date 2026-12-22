import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

type Controls = 'turns' | 'travel' | 'height' | 'width' | 'separation' | 'memory' | 'glints' | 'tipSize';

function draw(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const turns = Math.round(p.turns);
  const pitch = p.travel / turns;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const lean = 0.15 + 0.14 * fx.rand.next();
  const run = 0.73;
  const band = p.width * k;

  // The pivot travels steadily across the stage. The hand sweeps past it and
  // doubles back once per step, opening a loop above each crossing.
  function hand(s: number, lift = 0): Vec2 {
    const a = TAU * turns * s;
    const swing = Math.sin(a);
    const arch = Math.sin(Math.PI * s);
    const reach = (0.83 + 0.17 * arch) * p.height;
    return [
      (s - 0.5) * p.travel + (0.54 * pitch + lift * 0.45) * swing,
      (0.24 * arch - 0.1) * p.height - (reach + lift) * Math.cos(a) + lean * swing + lift * 0.4,
    ];
  }
  const head = (u: number) => calm ? 1 : clamp01(u / run);
  const tail = (u: number) => calm ? 0 : clamp01((u - p.memory) / (0.965 - p.memory)) ** 1.45;
  const weight = calm ? keys([0, 0], [0.24, 1], [0.62, 1], [0.94, 0])
    : keys([0, 0], [0.065, 1], [0.72, 1], [0.86, 0.65], [0.965, 0]);
  function strand(lift: number) {
    return (s: number, u: number) => {
      const end = head(u);
      const start = tail(u);
      return hand(start + (end - start) * s, lift * (1 - s * s * s));
    };
  }
  const taper = (s: number) => (1 - (1 - s) ** 5) * (1.03 - 0.32 * s ** 6);
  const alpha = keys([0, 0], [0.04, 1], [soft ? 0.77 : 0.86, 1], [0.95, 0]);
  const segments = 32 * turns;
  const path = strand(0);
  fx.ribbon({
    name: 'echo', path: strand(p.separation), segments, alpha, taper,
    width: u => 0.65 * band * weight(u), color: ['secondary', 'accent', 'accent'], glow: 0.62,
  });
  fx.ribbon({
    name: 'sash', path, segments, alpha, taper,
    width: u => band * weight(u), color: ['secondary', 'secondary', 'primary', 'primary'], glow: 0.42,
  });
  fx.ribbon({
    name: 'silk', path, segments, alpha, taper: s => s * (1.45 - 0.55 * s),
    width: u => band * weight(u) * (soft ? 0.36 : 0.29),
    color: ['accent', 'primary', fx.recoloured('silk', true) ? 'primary' : 'core'], glow: 0.85,
  });

  const tip = (u: number) => hand(head(u));
  const shine = calm ? weight : keys([0, 0], [0.055, 1], [run, 1], [0.81, 0.58], [0.89, 0]);
  const radius = (u: number) => shine(u) * p.tipSize * k;
  fx.shape(disc, {
    name: 'tip', pos: tip, size: u => radius(u) * (soft ? 1.45 : 0.57),
    color: 'primary', color2: 'accent', glow: 0.7,
    p: { hole: -0.1, radius: soft ? 0.3 : 0.87, bloom: soft ? 1 : 0 },
  });
  fx.shape(burst, {
    name: 'tip', pos: tip, size: radius, rot: u => calm ? lean : lean + head(u) * Math.PI,
    color: fx.recoloured('tip', true) ? 'primary' : 'core', color2: 'primary', glow: 0.96,
    p: { spikes: 4, inner: 0.22, jitter: 0, sharp: 2.3 },
  });

  for (let i = 0; i < turns; i++) {
    const crest = (i + 0.5) / turns;
    const at = (calm ? 0.22 + crest * 0.27 : run * crest) * fx.duration;
    fx.sprites({
      name: 'glints', sprite: 'flare', count: p.glints * fx.intensity, at,
      from: { shape: 'disc', at: hand(crest, p.separation * 0.7), r: 0.14 + p.separation * 0.72 },
      life: [0.28, 0.48], dir: 2.36, spread: 2.8, drag: 3, speed: calm ? 0 : [1.1, 2.35], gravity: 1.5,
      size: [0.078 * k, 0.16 * k], sizeOver: keys([0, 0.35], [0.14, 1], [0.48, 0.8], [1, 0]),
      color: ['primary', 'accent', 'secondary'], glow: 0.8,
    });
    fx.sound('whoosh', { at: run * fx.duration * i / turns, volume: 0.19, pitch: 0.93 + i * 0.13 });
  }
  fx.sound('sparkle', { at: run * fx.duration, volume: 0.32, pitch: 1.15 });
}

export default defineEffect({
  id: 'trail.chain-turn-ribbons',
  title: 'Chain turn light ribbons',
  category: 'trail',
  use: 'Place midway along a dancer’s traveling chain turns to leave linked loops of light behind each spin.',
  find: {
    en: ['chain turns leave light ribbons', 'chaîné turns', 'traveling ballet spins', 'looping dance trail', 'linked light ribbons'],
    zh: ['连续平转光带', '芭蕾舞连续旋转', '舞蹈光轨', '连环旋转拖尾'],
  },
  events: ['dash', 'combo'], kind: 'trail', objects: [], elemental: true,
  timing: 'once', duration: 1.8, extent: 2.85, extentMax: 3.65,
  params: {
    turns: { default: 3, min: 2, max: 4, about: 'Number of linked turns across the stage.' },
    travel: { default: 5, min: 3.9, max: 6.3, about: 'Distance between the first and final pivots.' },
    height: { default: 0.94, min: 0.58, max: 1.32, about: 'Vertical reach of the sweeping hand.' },
    width: { default: 0.19, min: 0.12, max: 0.27, about: 'Width of the luminous sash.' },
    separation: { default: 0.25, min: 0.12, max: 0.42, about: 'How far the echo opens away from the sash.' },
    memory: { default: 0.61, min: 0.28, max: 0.7, about: 'Fraction of the play before the first loop unwinds.' },
    glints: { default: 5, min: 2, max: 10, about: 'Glints released from the crown of each turn.' },
    tipSize: { default: 0.32, min: 0.19, max: 0.46, about: 'Radius of the guiding star at the tip.' },
  },
  variants: {
    waltz: { about: 'Two slow, high loops linger like silk in a ballroom dance.', speed: 0.8, params: { turns: 2, height: 1.25, memory: 0.65, width: 0.24 } },
    quickstep: { about: 'Four low, close turns make a rapid footwork flourish.', speed: 1.28, params: { turns: 4, height: 0.62, width: 0.13, memory: 0.34 } },
    firebird: { about: 'A wide gold and scarlet fan of glints marks a solo finale.', colors: ['#ff8030', '#d52656', '#ffe065'], params: { separation: 0.4, glints: 10, tipSize: 0.44 } },
    backtrack: { about: 'The linked loops sweep back along their own track, as a rider reverses around a loop.', reverse: true, speed: 0.86, colors: ['#1f8fff', '#6636f5', '#62d4ff'], params: { height: 1.08, width: 0.23, separation: 0.4, memory: 0.62, glints: 8, tipSize: 0.4 } },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
