import { clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const DURATION = 1.2;
/** Pieces the stroke is cut into for the specks, so each is shed only once the brush has passed it. */
const PIECES = 6;
/** The bead's radius inside its quad (the disc shape's own). */
const DISC = 0.55;

export default defineEffect({
  id: 'slash.chinese-crafts',
  title: 'Cobalt Brush Stroke',
  category: 'slash',
  use: 'A brush draws one bold line of blue pigment across the scene: place it at the middle of the stroke and play it for a painted slash, a signature mark or a spell drawn in ink.',
  find: {
    en: ['brush stroke', 'ink stroke', 'cobalt brush', 'blue and white', 'calligraphy', 'painted line', 'ink slash', 'pigment bleed', 'porcelain painting'],
    zh: ['毛笔', '青花', '笔触', '墨迹', '书法', '水墨斩击', '青花瓷'],
  },
  events: ['attack.slash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  // At the longest stroke, with the thickest bleed and its flick.
  extentMax: 4,
  source: 'chinese-crafts/brush-loaded-with-cobalt',
  params: {
    length: { default: 3.2, min: 1.5, max: 6, about: 'Length of the stroke in units, from where the brush lands to where it lifts.' },
    load: { default: 1, min: 0.5, max: 2, about: 'How much pigment the brush carries: the thickness of the line and the size of the dark bead at its tip.' },
    bleed: { default: 1, min: 0.2, max: 2.5, about: 'How wide the soft halo spreads on each side of the line as the pigment sinks into the glaze.' },
    arc: { default: 0.35, min: -1, max: 1, about: 'How far the stroke bows and flicks up at its end: 0 is a straight line, negative bows the other way.' },
    pace: { default: 0.5, min: 0.25, max: 0.8, about: 'Share of the effect the brush takes to draw the line: 0.25 is a quick stroke, 0.8 a slow, careful one.' },
    taper: { default: 0.5, min: 0, max: 1, about: 'How much the line thins from the loaded start to the lifted end: 0 an even line, 1 almost a point.' },
    drops: { default: 5, min: 0, max: 16, about: 'Drops of pigment flicked off the brush as it lifts; 0 for none.' },
    specks: { default: 10, min: 0, max: 30, about: 'Specks of pigment that settle in the glaze beside the line; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A loaded brush: a thick, slowly drawn line with a wide soft bloom and heavy drops.',
      params: { load: 1.8, bleed: 2, pace: 0.7, drops: 10, taper: 0.3 },
    },
    fine: {
      about: 'A fine liner: a thin, quick, straight hair line with almost no bloom.',
      params: { load: 0.8, bleed: 0.5, pace: 0.3, arc: 0.1, drops: 0, specks: 6 },
    },
    celadon: {
      about: 'Green celadon glaze: a soft jade-coloured stroke with a wide, pale bloom.',
      colors: ['#3fae8c', '#c8f0dc', '#ffffff', '#1f6f5a'], params: { bleed: 1.8, taper: 0.7 },
    },
    cinnabar: {
      about: 'Red cinnabar seal ink: a short, bold, upward-flicking stroke with flung drops.',
      colors: ['#d8321e', '#7a1208', '#ffd9a0', '#ff7a3a'], params: { length: 2, arc: 0.9, drops: 12, load: 1.4 },
    },
    swift: {
      about: 'A single quick stroke that bows hard the other way, for a fast, low slash.',
      speed: 1.5, params: { pace: 0.3, arc: -0.8, drops: 8, bleed: 0.6 },
    },
  },
  build(fx) {
    const { length: L, load, bleed, arc, pace, taper, drops, specks } = fx.p;
    const half = L / 2;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const chunk = Math.min(1.6, fx.look.chunk);
    const k = fx.intensity;
    // The stroke path, from where the brush lands (s 0) to where it lifts (s 1): a long bow with a flick up at the end.
    const bow = L * 0.16 * arc;
    const point = (s: number): [number, number] => {
      const flick = Math.max(0, (s - 0.8) / 0.2);
      return [lerp(-half, half, s), bow * Math.sin(Math.PI * s) + L * 0.08 * arc * flick * flick];
    };
    const bowZ = L * (0.22 + 0.08 * Math.abs(arc));
    const zTilt = fx.rand.range(-0.08, 0.08) * L;
    const point3 = (s: number): [number, number, number] => {
      const [x, y] = point(s);
      const flick = Math.max(0, (s - 0.8) / 0.2);
      const z = bowZ * (Math.sin(Math.PI * s) - 0.35) + zTilt * (s - 0.5) - L * 0.06 * arc * flick * flick;
      return [x, y, z];
    };
    const path = (s: number): [number, number, number] => point3(s);
    // The brush: eased, quick off the mark and slowing as it lifts.
    const drawn = (u: number): number => ease.outCubic(clamp01(u / pace));
    const drawnLate = (u: number): number => ease.outCubic(clamp01((u - 0.06) / pace));
    // The line dries where it stands, then is wiped away from its start so it leaves by closing up, never by fading.
    const wipe = keys([0, 0], [0.72, 0], [0.96, 1]);
    const w = 0.2 * load * chunk;
    const thin = keys([0, 1], [0.8, 1], [1, 0.5]);

    // The bloom: the pigment sinking into the glaze either side of the line, a wider band that spreads after the
    // brush has passed and soaks away with it.
    fx.ribbon({
      name: 'bleed', path: (s) => { const [x, y, z] = path(s); return [x, y, z - 0.04 * load]; }, head: drawnLate, tail: wipe,
      width: (u) => w * (flat ? 1.25 + bleed * 0.55 * ease.out(clamp01(u / (pace + 0.25))) : 1.6 + bleed * 2.2 * ease.out(clamp01(u / (pace + 0.25)))) * thin(u),
      taper: (s) => Math.min(1, s * 12) * (1 - 0.35 * s * taper), color: 'secondary', alpha: soft ? 0.38 : 1, glow: 0.6, segments: 32,
    });
    // The line itself, dark and loaded where the brush lands and thinning toward the lift.
    fx.ribbon({
      name: 'stroke', path: (s) => path(s), head: drawn, tail: wipe, width: (u) => w * thin(u),
      taper: (s) => Math.min(1, 0.45 + s * 14) * Math.max(0.12, 1 - 0.85 * taper * s ** 1.3) * (s > 0.97 ? 0.5 : 1),
      color: ['secondary', 'primary', 'accent'], alpha: 1, glow: 0.5, segments: 32,
    });
    // A thin bright line on the wet pigment.
    fx.ribbon({
      name: 'stroke', path: (s) => { const [x, y, z] = point3(s); return [x, y + w * 0.18, z + w * 0.28]; }, head: drawn, tail: wipe, width: (u) => w * 0.22 * thin(u),
      taper: (s) => Math.min(1, s * 10) * Math.max(0.1, 1 - 0.9 * taper * s ** 1.3), color: 'core', alpha: soft ? 0.8 : 1, glow: 0.8, segments: 32,
    });

    // The bead of pigment on the tip of the brush, riding the line's leading end, and gone as the brush lifts.
    const beadAt = (u: number): [number, number, number] => point3(drawn(u));
    const bead = keys([0, 0.6], [0.05, 1], [pace, 0.85], [Math.min(0.95, pace + 0.12), 0]);
    fx.shape(disc, {
      name: 'bead', pos: beadAt, size: (u) => (0.2 * load * chunk * bead(u)) / DISC, color: 'primary', color2: 'core', glow: 0.7,
      alpha: 1, p: { radius: DISC, hole: 0, bloom: 1 },
    });

    // Pigment flicked off the tip as the brush lifts: real drops that fall.
    if (drops > 0) {
      const [ex, ey, ez] = point3(1);
      fx.sprites({
        name: 'drops', sprite: 'drop', count: drops * k, at: pace * DURATION * 0.92, emit: 0.06, life: [0.3, 0.55],
        from: { shape: 'disc', r: 0.08, at: [ex, ey] }, dir: Math.PI * (0.3 + 0.1 * Math.sign(arc || 1)), spread: 1.3, speed: [1.6, 4.2], drag: 1.2, gravity: 7,
        size: [0.04 * load * chunk, 0.09 * load * chunk], sizeOver: fall(0.3), color: ['primary', 'accent'], glow: 0.7,
        depthOffset: (p) => ez + (p.r[3] - 0.5) * 0.85 * (0.25 + 0.75 * p.u),
      });
    }
    // Specks settle in the glaze beside the line, a piece at a time once the brush has passed.
    if (specks > 0) {
      for (let i = 0; i < PIECES; i++) {
        const s0 = i / PIECES;
        const s1 = (i + 1) / PIECES;
        const sz = point3((s0 + s1) / 2)[2];
        const n = Math.round((specks * (i + 1)) / PIECES) - Math.round((specks * i) / PIECES);
        const at = pace * DURATION * (1 - (1 - s1) ** (1 / 3)) + 0.04;
        fx.sprites({
          name: 'specks', sprite: 'mote', count: n * k, at, emit: 0.08, life: [0.25, 0.45],
          from: { shape: 'line', from: point(s0), to: point(s1) }, dir: Math.PI / 2, spread: Math.PI * 2, speed: [0.15, 0.5 * (0.5 + bleed)], drag: 3,
          size: [0.03 * chunk, 0.06 * chunk], sizeOver: keys([0, 0.4], [0.25, 1], [0.8, 0.8], [1, 0]), color: ['accent', 'primary', 'secondary'], glow: 0.6,
          depthOffset: (p) => sz + (p.r[3] - 0.5) * 0.4 * (0.2 + 0.8 * p.u),
        });
      }
    }
    fx.sound('sweep', { volume: 0.4 });
  },
});
