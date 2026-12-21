import { defineEffect, ease } from '../../core/index.ts';
import { wingPrint } from '../../shapes/wing-print.ts';

export default defineEffect({
  id: 'trail.wing-afterimages',
  title: 'Fading wing afterimages',
  category: 'trail',
  use: 'Play at the midpoint of a winged jump to leave successive pairs of feathered silhouettes hanging in the air.',
  find: {
    en: ['fading wing silhouette afterimage trail', 'ghost wings', 'angel wing echoes', 'wingbeat trail', 'feathered double jump', 'spectral wings'],
    zh: ['翅膀残影渐隐', '羽翼拖影', '天使之翼', '振翅余影', '二段跳羽翼', '幻影翅膀'],
  },
  events: ['jump', 'dash'],
  timing: 'once', duration: 1.45, extent: 2.53, extentMax: 3.15,
  kind: 'echo', objects: [], elemental: true,
  params: {
    copies: { default: 3, min: 2, max: 6, about: 'Wing impressions left along the climb.' },
    span: { default: 1.53, min: 1.13, max: 1.76, about: 'Half the spread of the leading wings.' },
    climb: { default: 2.7, min: 1.95, max: 3.18, about: 'Vertical distance between the first and last wingbeats.' },
    drift: { default: 1.18, min: -1.8, max: 1.8, about: 'Sideways travel during the jump, negative to lean left.' },
    travel: { default: 0.63, min: 0.46, max: 0.76, about: 'Seconds taken to ascend through the impressions.' },
    linger: { default: 0.77, min: 0.54, max: 0.92, about: 'Seconds for the oldest imprint to vanish.' },
    beat: { default: 0.19, min: 0.06, max: 0.27, about: 'Wingtip flex during each stroke.' },
    plume: { default: 1, min: 0.75, max: 1.04, about: 'Length of the outer flight feathers.' },
  },
  variants: {
    ascent: { about: 'Broad gilded wings climb straight up with two distinct echoes.', colors: ['#ffbd41', '#e47539', '#fff8be'], params: { drift: 0, climb: 3.15, copies: 2, span: 1.73, beat: 0.26 } },
    twilight: { about: 'A slow leftward bank leaves a dense violet fan of folded feathers.', colors: ['#ac8aff', '#6849c8', '#ffb4f6'], speed: 0.8, params: { drift: -1.73, copies: 6, plume: 0.79, linger: 0.91, beat: 0.09 } },
    swift: { about: 'Small turquoise wings dart diagonally away with a short wake.', colors: ['#24ecd2', '#138ebf', '#dfff98'], speed: 1.35, params: { drift: 1.8, span: 1.15, travel: 0.47, linger: 0.56, climb: 2, copies: 3 } },
  },
  build(fx) {
    const { copies, span, climb, drift, travel, linger, beat, plume } = fx.p as Record<
      'copies' | 'span' | 'climb' | 'drift' | 'travel' | 'linger' | 'beat' | 'plume', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const n = calm ? 2 : Math.round(copies);
    const phase = fx.rand.range(-0.55, 0.55);
    const bow = fx.rand.range(-0.19, 0.19);
    const position = (s: number): [number, number, number] => [
      k * (drift * (s - 0.5) + bow * Math.sin(Math.PI * s)), k * climb * (s - 0.5),
      // The jump arcs forward through depth as it climbs, so each impression hangs at its own distance.
      k * (0.95 * (s - 0.5) + 0.22 * Math.sin(Math.PI * s)),
    ];
    const flex = (s: number) => beat * (calm ? 0.24 : Math.cos(phase + 4 * Math.PI * s));
    const spread = (s: number) => 1.16 * k * span * (0.76 + 0.24 * s);
    const height = 0.76;
    // Each wingbeat banks the panels in space: they turn about the vertical and tip with the stroke.
    // Only the 3D scene reads this; flat views keep the planar drawing.
    const turn = drift / 1.8;
    const bank = (s: number, side: number): [number, number, number] => {
      const wave = phase + 4 * Math.PI * s;
      const yaw = 0.1 - 0.15 * turn + side * (0.28 + 0.1 * Math.cos(wave));
      const pitch = -0.08 + side * (0.14 + 0.08 * Math.sin(wave));
      const cp = Math.cos(pitch);
      return [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
    };
    const leadYaw = -0.1 - 0.15 * turn;
    const leadTilt = 0.16;
    const leadFacing: [number, number, number] = [
      Math.sin(leadYaw) * Math.cos(leadTilt), Math.sin(leadTilt), Math.cos(leadYaw) * Math.cos(leadTilt),
    ];
    // Expose at equal distances rather than equal times as the last stroke eases to rest.
    for (let i = 0; i < n; i++) {
      const s = i / n;
      const at = calm ? 0 : travel * (1 - Math.sqrt(1 - s));
      const dur = linger * (1 - 0.12 * s);
      const size = (u: number) => spread(s) * (flat ? 0.84 * (1 - u ** 1.6) : 0.92 - 0.16 * u);
      fx.shape(wingPrint, {
        name: i % 2 ? 'echoes' : 'traces', at, dur, pos: position(s), facing: bank(s, i % 2 ? 1 : -1),
        size: [size, u => height * size(u)],
        color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'accent', glow: 0.24,
        alpha: flat ? 1 : u => 0.83 * Math.min(1, 16 * u) * (1 - u) ** 1.12,
        p: { beat: flex(s), plume, weight: u => flat ? 1.04 - 0.12 * u : 1 - 0.21 * u },
      });
    }
    const dur = 1.31;
    const progress = (u: number) => calm ? 0.91 : ease.out(Math.min(1, u * dur / travel));
    const fade = (u: number) => 1 - Math.max(0, (u * dur - travel) / (dur - travel)) ** 1.4;
    const size = (u: number) => spread(progress(u)) * (flat ? fade(u) : 0.83 + 0.17 * fade(u)) * ease.outCubic(Math.min(1, 13 * u));
    fx.shape(wingPrint, {
      name: 'wings', dur, pos: u => position(progress(u)), facing: leadFacing, size: [size, u => height * size(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.33,
      alpha: flat ? 1 : u => fade(u) ** 1.6,
      p: { beat: u => flex(progress(u)) * fade(u), plume, weight: u => 0.68 + 0.44 * fade(u) },
    });
    fx.sound('hit', { pitch: 0.78, volume: 0.18 });
  },
});
