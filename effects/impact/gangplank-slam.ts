import { defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { boardingDeck, boardingTimber } from '../../shapes/gangplank-slam.ts';

export default defineEffect({
  id: 'impact.gangplank-slam', category: 'impact', title: 'Spiked gangplank slam',
  use: 'Place at the bite point on the receiving deck as a hinged boarding bridge crashes down.',
  find: {
    en: ['spiked gangplank slams onto deck', 'boarding ramp swings down', 'boarding bridge spikes bite into wood', 'ship gangway drops'],
    zh: ['带刺跳板砸上甲板', '接舷桥落下', '登船板尖刺钉入木板'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.18,
  center: [-0.9, 1.36], extent: 2.65, extentMax: 3.25,
  kind: 'sweep', objects: ['deck', 'plank', 'teeth'],
  params: {
    length: { default: 3, min: 2.4, max: 3.55, about: 'Length from hinge to iron nose.' },
    breadth: { default: 1, min: 0.7, max: 1.35, about: 'Width of the walkway across the hinge pin.' },
    angle: { default: 1.12, min: 0.62, max: 1.42, about: 'Starting angle above the deck in radians.' },
    strike: { default: 0.42, min: 0.3, max: 0.54, about: 'Seconds until the teeth hit the boards.' },
    teeth: { default: 4, min: 2, max: 6, about: 'Number of barbs along the underside of the nose.' },
    bite: { default: 0.44, min: 0.28, max: 0.62, about: 'Length of the iron teeth beneath the rail.' },
    chips: { default: 18, min: 7, max: 34, about: 'Number of wooden splinters kicked up.' },
    throw: { default: 4.1, min: 2.6, max: 5.2, about: 'Launch speed of the fastest splinters.' },
  },
  variants: {
    raider: { about: 'A short, narrow two-fanged ramp for a quick boarding action.', params: { length: 2.45, breadth: 0.72, teeth: 2, strike: 0.31, angle: 0.83, chips: 9 }, colors: ['#d98e4e', '#64322e', '#f4dfae'] },
    siege: { about: 'A broad, steep bridge with six long iron teeth lands in a shower of timber.', params: { length: 3.5, breadth: 1.34, teeth: 6, bite: 0.59, angle: 1.32, chips: 32, strike: 0.53 }, colors: ['#b57c45', '#483944', '#e5b673'] },
    frozen: { about: 'A low blue ramp punches through a brittle frost-covered deck.', params: { angle: 0.64, chips: 31, throw: 5, bite: 0.33 }, colors: ['#8fdaf2', '#364e97', '#dafefa'] },
  },
  build(fx) {
    const { length, breadth, angle, strike, teeth, bite, chips, throw: speed } = fx.p as Record<
      'length' | 'breadth' | 'angle' | 'strike' | 'teeth' | 'bite' | 'chips' | 'throw', number>;
    const grain = fx.rand.angle();
    const calm = fx.reduced ? 0.36 : 1;
    const hinge = 0.46 - length;
    const height = 0.13 + bite * 0.58;
    const raised = calm * (angle + 0.04 * Math.sin(grain));
    const turn = (u: number) => {
      const t = u * 1.18 - strike;
      if (t < 0) return raised * (1 - ((t + strike) / strike) ** 2.45);
      return calm * 0.072 * Math.sin(t * 43) * Math.exp(-t * 16);
    };
    const close = (u: number) => 1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.62) / 0.29)));
    const point = (x: number, y: number, u: number): [number, number] => {
      const a = turn(u), c = Math.cos(a), s = Math.sin(a), k = close(u);
      return [k * (hinge + x * c - y * s), k * (height + x * s + y * c)];
    };
    const jolt = (u: number) => {
      const t = Math.max(0, u * 1.18 - strike);
      return calm * 0.093 * Math.sin(53 * t) * Math.exp(-t * 13);
    };
    fx.shape(boardingDeck, {
      name: 'deck', space: 'ground', size: [u => 1.38 * close(u), u => 0.61 * breadth * close(u)],
      pos: u => [0, -jolt(u)], color: 'secondary', color2: 'primary', color3: 'accent', p: { grain },
    });
    fx.shape(ring, {
      name: 'shock', space: 'ground', at: strike, dur: 0.33, size: [1.46, 0.78 * breadth],
      color: 'accent', color2: 'primary', glow: 0.37, alpha: u => 1 - u * u,
      p: { radius: u => 0.12 + 0.8 * ease.outCubic(u), width: u => 0.13 * (1 - u) },
    });
    const count = Math.round(teeth);
    for (let i = 0; i < count; ++i) {
      const x = length - 0.91 + i * 0.82 / (count - 1);
      fx.ribbon({
        name: 'teeth', dur: 1.18 * 0.91, path: (s, u) => point(x + s * 0.065, -0.09 - bite * s, u * 0.91),
        segments: 4, width: u => close(u * 0.91) * Math.min(0.21, 0.88 / count), taper: s => 1 - s * 0.96,
        color: ['secondary', 'accent', 'core'],
      });
    }
    fx.shape(boardingTimber, {
      name: 'plank', pos: u => point(length / 2, 0, u), rot: turn,
      size: [u => (length / 2 + 0.66) * close(u), u => 0.92 * close(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        run: length, grain,
        dx: u => breadth * (-0.27 * Math.cos(turn(u)) + 0.42 * Math.sin(turn(u))),
        dy: u => breadth * (0.27 * Math.sin(turn(u)) + 0.42 * Math.cos(turn(u))),
      },
    });
    for (let i = 0; i < 2; ++i) {
      const reach = length + 0.28 - i * 0.19;
      fx.ribbon({
        name: 'swing', segments: 16, at: strike * 0.33, dur: strike * 0.67 + 0.08,
        path: s => {
          const a = raised * (1 - s) * 0.91;
          return [hinge + reach * Math.cos(a), height + reach * Math.sin(a)];
        },
        head: u => Math.min(1, 1.48 * u * u), tail: u => u ** 3,
        width: u => (0.115 - i * 0.04) * calm * Math.sin(Math.PI * u), taper: s => 0.3 + 0.7 * s,
        color: ['secondary', 'primary', 'core'], glow: 0.54,
      });
    }
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'splinters', at: strike, sprite: 'shard', count: chips * 0.5 * fx.intensity, emit: 0.042,
        from: { shape: 'box', at: [0.27 * side, 0.09], w: 0.45, h: 0.1 },
        flight: { from3d: { shape: 'sphere', at: [0.27 * side, 0.09, 0], r: breadth * 0.23 }, tilt: 0.29 * side, dragZ: 1.4 },
        dir: Math.PI / 2 - side * 0.65, spread: 1.16,
        speed: [speed * 0.7 * calm, speed * calm], gravity: 9 * calm, drag: 1.12, spin: [-11, 11],
        life: [0.26, 0.54], size: [0.058, 0.10], aspect: [1.55, 3.1], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary', 'secondary'],
      });
    }
    fx.feel({ at: strike, shake: 0.24, hitstop: 37 });
    fx.sound('hit', { at: strike, pitch: 0.68, volume: 0.94 });
    fx.sound('hit', { at: strike + 0.071, pitch: 1.35, volume: 0.32 });
  },
});
