import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'trail.skydiver-merge',
  title: 'Skydiver vapor trails merging',
  category: 'trail',
  use: 'Place at the rendezvous of two skydivers as they bank inward and leave a single wake below them.',
  find: {
    en: ['skydiver vapor trails merging', 'skydiving formation', 'converging smoke trails', 'freefall wakes joining', 'twin contrails merge into one'],
    zh: ['跳伞尾迹汇合', '双人跳伞编队', '自由落体烟迹合流', '两道凝结尾迹合二为一'],
  },
  events: ['jump', 'dash'],
  timing: 'once', duration: 2.4, extent: 3.65, extentMax: 4.35,
  kind: 'trail', objects: ['divers'], elemental: true,
  params: {
    spread: { default: 2, min: 1.1, max: 2.85, about: 'Starting distance of each flyer from the centre line.' },
    reach: { default: 2.85, min: 2.15, max: 3.5, about: 'Distance above and below the meeting point.' },
    width: { default: 0.41, min: 0.26, max: 0.58, about: 'Width of each incoming vapor trail.' },
    bank: { default: 0.18, min: 0.03, max: 0.42, about: 'Fraction of the approach spent apart before turning in.' },
    dive: { default: 0.64, min: 0.49, max: 0.76, about: 'Fraction of the play spent diving before the vapor disperses.' },
    curl: { default: 0.12, min: 0.04, max: 0.23, about: 'Sideways roll of the trailing vapor.' },
    count: { default: 14, min: 7, max: 22, about: 'Number of detached condensation pockets along each arm.' },
  },
  variants: {
    tightPair: { about: 'Two close flyers draw a narrow, nearly straight pair of wakes.', params: { spread: 1.1, bank: 0.04, width: 0.27, curl: 0.05, count: 8 } },
    airShow: { about: 'Widely separated smoke plumes cut sharply inward in a display dive.', colors: ['#fa614a', '#427ff1', '#fff2ce'], params: { spread: 2.75, width: 0.54, bank: 0.4, dive: 0.72 } },
    highAltitude: { about: 'Long icy streamers fray in turbulent air behind a fast pass.', colors: ['#b2e6fb', '#6486bf', '#e3fbff'], params: { reach: 3.5, curl: 0.22, count: 21, dive: 0.5 } },
  },
  build(fx) {
    const { spread, reach, width, bank, dive, curl, count } = fx.p as Record<'spread' | 'reach' | 'width' | 'bank' | 'dive' | 'curl' | 'count', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const w = width * Math.sqrt(fx.intensity);
    const turn = (s: number) => 1 - smooth((s - bank) / (1 - bank));
    const drift = (s: number, u: number) => curl * (calm ? 0.22 : 1) * (Math.sin(9 * s - 5 * u + phase) + 0.35 * Math.sin(22 * s - 9 * u + phase));
    const front = (u: number) => calm ? 1.55 + 0.28 * smooth(u / dive) : Math.min(2, 2 * u / dive);
    const back = (u: number) => calm ? 0 : 2 * smooth((u - dive * 0.86) / (0.97 - dive * 0.86));
    const body = keys([0, 0], [0.1, 1], [dive, 1.08], [0.8, 0.86], [0.98, 0]);
    const lanes = [-1, 1, 0];
    for (const side of lanes) {
      // Both arms end at precisely the first sample of the common wake.
      const start = side === 0 ? 1 : 0;
      const local = (s: number) => Math.min(1, Math.max(0, s - start));
      const head = (u: number) => local(front(u));
      const tail = (u: number) => local(back(u));
      const x = (s: number, u: number) => side * spread * turn(s) + drift(s + start, u);
      const y = (s: number) => reach * (1 - start - s);
      const tone = side < 0 ? 'primary' : side > 0 ? 'secondary' : 'accent';
      const size = w * (side === 0 ? 1.48 : 1);
      const ripple = fx.rand.angle();
      const envelope = (s: number) => side ? 0.12 + 0.88 * smooth(s / (bank + 0.23)) : 1;
      const taper = (s: number) => envelope(s) * (1.12 - 0.32 * s) * (1 + 0.13 * Math.sin(31 * s + ripple) + 0.08 * Math.sin(55 * s + phase));
      const breadth = (u: number) => head(u) > tail(u) ? size * body(u) : 0;
      fx.ribbon({
        name: side ? 'wakes' : 'plume', head, tail, segments: 48,
        path: (s, u) => [x(s, u), y(s)], width: breadth, taper,
        color: side ? [tone, tone, 'accent'] : ['accent', 'primary', 'secondary'], alpha: fx.look.solid ? 1 : 0.78,
      });
      fx.ribbon({
        name: 'filaments', head, tail, segments: 48,
        path: (s, u) => [x(s, u) + size * 0.21 * Math.sin(14 * s - 6 * u + ripple) * Math.sin(Math.PI * s), y(s)],
        width: u => 0.37 * breadth(u), taper: s => envelope(s) * (0.78 + 0.22 * Math.cos(23 * s + ripple)),
        color: [tone, 'core', 'core', 'accent'], glow: 0.16,
      });
      // In the calm view the full fork is already present; leave out the shed vapor.
      const pockets = calm ? 0 : Math.ceil(count * fx.intensity * (side ? 1 : 1.25));
      for (let i = 0; i < pockets; i++) {
        const s = (i + 0.5 + 0.29 * Math.sin(fx.rand.angle())) / pockets;
        const u = (s + start) * dive / 2;
        const edge = Math.sin(fx.rand.angle()) > 0 ? -1 : 1;
        const scatter = 0.28 + 0.11 * Math.cos(fx.rand.angle());
        const radius = size * (0.27 + 0.11 * Math.sin(fx.rand.angle())) * (fx.look.solid ? (side ? 0.85 : 0.68) : 1.1);
        fx.sprites({
          name: 'mist', at: u * fx.duration, count: 1, sprite: 'puff',
          from: { shape: 'point', at: [x(s, u) + edge * scatter * size, y(s)] },
          dir: edge > 0 ? 0 : Math.PI, speed: [0.04, 0.12], gravity: -0.18,
          life: Math.min(0.91 - u, 0.41 + 0.06 * Math.sin(fx.rand.angle())) * fx.duration,
          size: radius, sizeOver: keys([0, 0], [0.24, 1], [0.5, 1.2], [1, 0]),
          color: [tone, tone, 'accent'], alpha: fx.look.solid ? 0.88 : 0.56,
        });
      }
    }

    // The flyers tuck into a close pair, rather than crossing or becoming one figure.
    const suit = keys([0, 0], [0.055, 1], [dive - 0.06, 1], [dive + 0.045, 0]);
    for (const side of [-1, 1]) {
      const cx = (u: number) => side * (0.32 + (spread - 0.32) * turn(front(u))) + drift(front(u), u);
      const cy = (u: number) => reach * (1 - front(u)) - 0.21;
      const lean = (u: number) => side * 0.54 * Math.sin(Math.PI * Math.min(1, front(u)));
      const suitColor = side < 0 ? 'secondary' : 'primary';
      for (const limb of [-1, 1]) {
        fx.ribbon({ name: 'divers', segments: 7, width: u => 0.106 * suit(u), taper: s => 1.2 - 0.48 * s,
          path: (s, u) => [cx(u) + suit(u) * (limb * (0.26 * (1 - s) ** 4 + 0.15 * s * s) + lean(u) * (s - 0.3) * 0.49), cy(u) + ((s - 0.3) * 0.49 + 0.12 * (1 - s) ** 6) * suit(u)],
          color: ['core', suitColor, suitColor] });
      }
      fx.shape(disc, { name: 'divers', pos: u => [cx(u), cy(u) - 0.17 * suit(u)],
        size: u => 0.18 * suit(u), color: suitColor, color2: 'core', p: { hole: -0.1, radius: 0.65, bloom: 0.1 } });
    }
    fx.sound('hit', { at: dive * fx.duration / 2, volume: 0.12, pitch: 0.7 });
  },
});
