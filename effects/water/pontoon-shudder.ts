import { defineEffect } from '../../core/index.ts';
import { pontoon } from '../../shapes/pontoon-shudder.ts';

export default defineEffect({
  id: 'water.pontoon-shudder', category: 'water', title: 'Pontoon shudder with spreading ripples',
  use: 'Place at the waterline when a boat bumps a floating dock or a heavy landing rocks a raft.',
  find: {
    en: ['pontoon shudder with spreading ripples', 'floating dock rocks', 'raft impact waves', 'landing stage shakes', 'water rings around a platform'],
    zh: ['浮桥震动泛起涟漪', '浮码头摇晃', '木筏晃动', '水波向外扩散'],
  },
  events: ['water.splash', 'hit.heavy'], elemental: true,
  timing: 'once', duration: 1.6, extent: 3.1, extentMax: 4,
  kind: 'rings', objects: ['pontoon'],
  params: {
    size: { default: 1.25, min: .88, max: 1.52, about: 'Half length of the floating stage at rest.' },
    boards: { default: 7, min: 4, max: 11, about: 'Number of planks across the deck.' },
    roll: { default: .24, min: .08, max: .41, about: 'Initial rocking angle in radians.' },
    beats: { default: 3.5, min: 2, max: 5, about: 'Number of oscillations as the pontoon settles.' },
    radius: { default: 2.93, min: 2.17, max: 3.82, about: 'Outside reach of the leading ripple.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of crests leaving the floats.' },
    depth: { default: .44, min: .3, max: .65, about: 'Water ring depth relative to its breadth.' },
    width: { default: .106, min: .07, max: .165, about: 'Thickness of the curved water lips.' },
    spray: { default: 9, min: 3, max: 18, about: 'Drops kicked out at each end of the dock.' },
  },
  variants: {
    ferryBump: { about: 'A broad ferry landing rolls hard and throws a thick train of waves.',
      params: { size: 1.5, roll: .39, width: .155, radius: 3.75, count: 4, spray: 16 }, speed: .84 },
    quietMooring: { about: 'A small raft rocks gently twice in a sheltered inlet.',
      params: { size: .92, roll: .09, beats: 2, count: 2, radius: 2.29, width: .07, spray: 3 }, colors: ['#53c4bd', '#175674', '#ffd681'] },
    wakeOnly: { about: 'Low, closely spaced rings spread around an existing dock without drawing the platform.',
      objects: false, params: { count: 5, depth: .32, width: .085, spray: 6 } },
  },
  build(fx) {
    const { size, boards, roll, beats, radius, count, depth, width, spray } = fx.p as Record<
      'size' | 'boards' | 'roll' | 'beats' | 'radius' | 'count' | 'depth' | 'width' | 'spray', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const hand = Math.sin(phase) > 0 ? 1 : -1;
    const waves = calm ? 2 : Math.round(count);
    const length = k * size;
    const rocking = (u: number) => hand * roll * (calm ? .22 : 1) * Math.sin(6.283 * (calm ? 1 : beats) * u) * (1 - u) ** 3;
    // Successive crests lose energy. Shorter, bright arcs ride on the outside of each broken wave.
    for (let i = 0; i < waves; i++) {
      const t = i / (waves - 1);
      const at = .025 + .49 * t;
      const dur = 1.19 - .15 * t;
      const start = .79 * length;
      const end = k * radius * (1 - .2 * t) * (calm ? .85 : 1);
      const phi = phase + i * 1.93;
      for (let j = 0; j < 4; j++) {
        const angle = j * Math.PI / 2 + phi * .19;
        const sweep = 1.43 + fx.rand.next() * .13;
        for (const lip of [false, true]) {
          fx.ribbon({
            name: lip ? 'foam' : 'ripples', space: 'ground', at, dur, segments: lip ? 7 : 13,
            head: 1, tail: 0, glow: lip ? .35 : .04,
            color: lip ? ['primary', 'core', 'primary'] : ['secondary', 'primary', 'accent', 'secondary'],
            taper: s => Math.sin(Math.PI * s) ** .32,
            width: u => k * width * (lip ? .98 : 2.35) * (1 - .16 * t) * Math.min(1, 12 * u) * (1 - u ** 2.4),
            path: (s, u) => {
              const a = angle + (lip ? .14 + s * .57 : s) * sweep + .08 * u;
              const r = start + (end - start) * (1 - (1 - u) ** 1.65)
                + k * (.028 * Math.sin(5 * a + phi + u * 3) + .013 * Math.cos(12 * a - phi))
                + (lip ? width * k * .84 * (1 - u ** 2) : 0);
              return [r * Math.cos(a), depth * r * Math.sin(a)];
            },
          });
        }
      }
    }
    const settle = (u: number) => {
      const v = Math.max(0, (u - .65) / .35);
      return 1 - v * v * (3 - 2 * v);
    };
    fx.shape(pontoon, {
      name: 'pontoon', dur: 1.26, size: u => length * settle(u),
      rot: rocking, pos: u => [length * .52 * rocking(u), length * (.21 * settle(u) - .46 * Math.abs(rocking(u)))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { boards: Math.round(boards) },
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'spray', at: side === hand ? .14 : .045, from: { shape: 'point', at: [side * .74 * length, -.08 * length] },
        sprite: 'mote', count: spray * fx.intensity, life: [.28, .54], size: [.045, .089],
        sizeOver: u => 1 - u * u, color: ['core', 'primary', 'accent'], glow: .32,
        dir: Math.PI / 2 - side * .8, spread: 1.24, speed: [1.65 * k, (calm ? 2.3 : 4.1) * k],
        drag: 2.1, gravity: 10 * k, velocityStretch: .32,
      });
    }
    fx.feel({ shake: roll * .48 });
    fx.sound('hit', { volume: .48, pitch: .74 });
    fx.sound('pop', { at: .17, volume: .26, pitch: .8 });
  },
});
