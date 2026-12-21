import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { tambourineHoop, tambourinePair, tambourineStar } from '../../shapes/tambourine-glints.ts';

type Control = 'radius' | 'band' | 'count' | 'plate' | 'throw' | 'beats' | 'reach' | 'tilt';
const tau = Math.PI * 2;

function shake(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, band, count, plate, throw: travel, beats, reach, tilt } = fx.p as Record<Control, number>;
    const n = Math.round(count);
    const k = radius * Math.sqrt(fx.intensity);
    // Reserve one bay for the player's thumb, down on the near edge of the drum.
    const offset = -Math.PI / 2 + fx.rand.range(-0.25, 0.25);
    const phase = fx.rand.range(-0.32, 0.32);
    const envelope = keys([0, 0.58], [0.09, 1.04], [0.16, 1], [0.74, 1], [0.82, 0.94], [0.94, 0], [1, 0]);
    const size = (u: number) => k * envelope(u);
    const beat = (u: number) => phase + tau * (calm ? 0.65 : beats) * u;
    const strength = (u: number) => travel * (calm ? 0.12 : 1) * (1 - u ** 3);
    const angle = (u: number) => tilt + strength(u) * 0.82 * Math.sin(beat(u) - 0.58);
    const centre = (u: number) => [size(u) * strength(u) * Math.sin(beat(u)), size(u) * strength(u) * 0.41 * Math.cos(beat(u))] as const;
    const depth = 0.78;
    fx.shape(tambourineHoop, {
      name: 'frame', pos: centre, size: [u => size(u) * 1.28, u => size(u) * 1.28 * depth], rot: angle,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { band, pairs: n + 1, turn: offset },
    });
    for (let i = 0; i < n; i++) {
      const a = offset + tau * (i + 1) / (n + 1);
      const dx = Math.cos(a), dy = depth * Math.sin(a);
      const tangent = Math.atan2(depth * Math.cos(a), -Math.sin(a));
      const lag = fx.rand.range(-0.28, 0.28);
      // The projected gap between neighbouring pins is shortest on the sides.
      const spacing = Math.hypot(Math.sin(a), depth * Math.cos(a));
      const span = plate * Math.min(1, 9.3 * spacing / (n + 1)) * fx.rand.range(0.96, 1.04);
      const chatter = (u: number) => (calm ? 0.1 : 1) * Math.sin(beat(u) * 2 + lag + a);
      const gleam = (u: number) => calm ? 0.37 + 0.16 * Math.cos(tau * u + a) :
        Math.max(0, Math.cos(beat(u) - a * 2 + lag)) ** 2;
      const pivot = (u: number, edge: number) => {
        const [x, y] = centre(u);
        const c = Math.cos(angle(u)), s = Math.sin(angle(u));
        const t = tangent + angle(u);
        const along = span * edge * (0.88 * gleam(u) - 0.48);
        const across = span * edge * (0.30 + 0.07 * chatter(u) + along / span * 0.16 * chatter(u));
        return [x + size(u) * (dx * c - dy * s + along * Math.cos(t) - across * Math.sin(t)),
          y + size(u) * (dx * s + dy * c + along * Math.sin(t) + across * Math.cos(t))] as const;
      };
      fx.shape(tambourinePair, {
        name: 'jingles', pos: u => pivot(u, 0), size: u => size(u) * span, rot: u => angle(u) + tangent,
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { gap: u => 0.30 + 0.07 * chatter(u), rock: u => 0.16 * chatter(u), gleam },
      });
      // Every plate reflects the moving light, but only the spaced, polished
      // pairs throw long rays. Leave clear metal between adjacent bright stars.
      if (Math.floor((i + 1) * 5 / n) !== Math.floor(i * 5 / n)) {
        fx.shape(tambourineStar, {
          name: 'glints', pos: u => pivot(u, 1), size: u => size(u) * reach * gleam(u),
          rot: u => 0.24 + lag + 0.28 * gleam(u), color: 'accent', color2: 'secondary', color3: 'core', glow: 0.73,
        });
      }
    }
    for (let i = 0; i < beats * 0.78; i++) {
      fx.sound('sparkle', { at: fx.duration * (i + 0.17) / beats, volume: i === 0 ? 0.21 : 0.12, pitch: i % 2 ? 1.63 : 1.38 });
    }
  };
}

export default defineEffect({
  id: 'light.tambourine-glints', category: 'light', title: 'Tambourine glints',
  use: 'Play at the centre of a tambourine on a rhythm cue to shake its frame and catch the light on the metal jingles.',
  find: {
    en: ['metal glints on shaking tambourine', 'tambourine jingle sparkle', 'shimmering percussion discs', 'shaking hand drum reflections'],
    zh: ['摇晃的铃鼓金属闪光', '手鼓铜片反光', '铃鼓亮片闪烁', '打击乐器高光'],
  },
  events: ['pickup.item'], timing: 'once', duration: 1.12, extent: 2.06, extentMax: 2.93,
  kind: 'glints', objects: ['frame', 'jingles'],
  params: {
    radius: { default: 1.14, min: 0.78, max: 1.42, about: 'Radius to the row of metal pairs in the frame.' },
    band: { default: 0.17, min: 0.12, max: 0.22, about: 'Half width of the drum frame relative to its radius.' },
    count: { default: 8, min: 5, max: 10, about: 'Number of pairs of jingles pinned around the hoop.' },
    plate: { default: 0.29, min: 0.22, max: 0.34, about: 'Size of each metal pair relative to the frame radius.' },
    throw: { default: 0.18, min: 0.07, max: 0.27, about: 'Sideways travel in radii on a shake.' },
    beats: { default: 3, min: 1.5, max: 4, about: 'Number of shakes over the cue.' },
    reach: { default: 0.49, min: 0.3, max: 0.68, about: 'Length of the reflected star points in frame radii.' },
    tilt: { default: -0.29, min: -0.85, max: 0.8, about: 'Inclination of the hoop in radians.' },
  },
  variants: {
    brass: { about: 'A wide lacquered frame and five large brass pairs catch a slow beat.', colors: ['#d36a33', '#602138', '#ffc453', '#fff6bd'], params: { count: 5, plate: 0.34, band: 0.22, beats: 1.8, tilt: 0.53 } },
    silverRoll: { about: 'A fast roll of ten silver jingles on a narrow blue frame.', colors: ['#3478bf', '#182351', '#afdcfa', '#ffffff'], params: { count: 10, band: 0.125, beats: 4, throw: 0.26, reach: 0.35 } },
    pocket: { about: 'Six tiny pairs give a quick pink wink for a rhythm pickup.', colors: ['#d43a72', '#541364', '#ffacbc', '#fff3ea'], speed: 1.35, params: { radius: 0.8, count: 6, throw: 0.1, reach: 0.67, tilt: -0.78 } },
  },
  build: shake(false), reduced: shake(true),
});
