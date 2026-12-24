import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

const UP = Math.PI / 2;
// The whole play, in seconds.
const DUR = 3.6;
// How much of a syllable the held vowel takes; the rest of it is the consonant that snaps the disc shut.
const HOLD = 0.62;
// Where the first lantern blooms: just past the lips, which are at the origin.
const MOUTH = 0.9;
// Margin that keeps the quad of a ring larger than its glow, so it is never cut off by the quad's edge.
const ROOM = 1.25;

export default defineEffect({
  id: 'arcane.sound-magic',
  title: 'Vowel lanterns',
  category: 'arcane',
  kind: 'glow',
  objects: [],
  use: 'A singer or caster holds a sung vowel: a warm disc of light blooms past the lips, snaps into a small ring that drifts up and dissolves. Play it at the mouth, facing right.',
  find: {
    en: ['vowel lantern', 'sung spell', 'song magic', 'singing', 'bard', 'sound magic', 'voice', 'chant', 'lantern bloom', 'sing'],
    zh: ['歌声魔法', '元音灯笼', '吟唱', '歌唱', '声音魔法', '吟游诗人', '光环绽放'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 2.9,
  center: [1.8, 0.9],
  extentMax: 4.2,
  source: 'sound-magic/vowel-lantern-bloom',
  params: {
    vowels: { default: 4, min: 1, max: 6, about: 'Sung vowels: each blooms a disc that snaps into a ring. Rounded to a whole number; more vowels come faster.' },
    bloom: { default: 1, min: 0.5, max: 1.3, about: 'Radius of each blooming disc, as a share of the usual size.' },
    fade: { default: 0.9, min: 0.4, max: 1.3, about: 'Seconds a ring drifts and takes to dissolve.' },
    rise: { default: 1.4, min: 0.6, max: 2, about: 'How high each ring drifts, in units.' },
    stride: { default: 0.35, min: 0, max: 0.4, about: 'How far each next vowel blooms past the one before, in units; 0 stacks them on one spot.' },
    snap: { default: 0.55, min: 0.3, max: 0.85, about: 'Size of the ring a disc snaps into, as a share of the disc.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Width of the rings, as a share of the usual width.' },
    motes: { default: 22, min: 0, max: 50, about: 'Specks that shake loose from the dissolving rings per second; 0 for none.' },
  },
  variants: {
    choir: {
      about: 'A full choir: six small quick discs in a long row, with plenty of specks.',
      colors: ['#9fd2ff', '#6a7dff', '#e8e0ff', '#ffffff'], params: { vowels: 6, bloom: 0.7, stride: 0.4, motes: 40, fade: 0.6 },
    },
    lullaby: {
      about: 'A slow lullaby: three soft rose discs and thick rings that drift high and linger.',
      colors: ['#ff9ec4', '#b06bff', '#ffd9a8', '#fff3f6'], params: { vowels: 3, fade: 1.3, rise: 2, thickness: 1.6, motes: 12 },
    },
    bellow: {
      about: 'A bellowed note: three huge amber discs snapping into tight rings, no specks.',
      colors: ['#e07b00', '#d6280a', '#ffc24a', '#fff2c8'], params: { vowels: 3, bloom: 1.3, snap: 0.4, thickness: 1.2, motes: 0 }, parts: { halo: { off: true } },
    },
    whisper: {
      about: 'A whispered verse: small sea-green discs, fine rings and a mist of specks.',
      scale: 0.8, colors: ['#1fae8a', '#0b7f86', '#7ff0cf', '#e8fff6'], params: { bloom: 0.7, thickness: 0.8, motes: 50, rise: 2 },
    },
  },
  build(fx) {
    const n = Math.max(1, Math.round(fx.p.vowels));
    const R = fx.p.bloom;
    const life = fx.p.fade;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;
    const pix = fx.look.theme.pixel > 0;
    // One syllable: a held vowel (the disc swelling) and the consonant that closes it. With more vowels they come faster,
    // and the last ring is always gone by the end of the play.
    const period = Math.min(0.9, (DUR - 0.12 - life) / (n - 1 + HOLD));
    const hold = HOLD * period;
    const spot = (i: number): [number, number] => [MOUTH + fx.p.stride * i, 0.12 * Math.sin(i * 2.3)];
    // Rising pieces are in the accent and the core, the discs in the main colour: a game's list shows all of them.
    const ringPaint: Role = 'accent';

    // The glow of the voice: a warm pool at the mouth that swells with the first vowel and breathes out as the last ring goes.
    const last = (n - 1) * period + hold + life;
    if (soft) {
      fx.shape(glow, {
        name: 'halo', pos: [MOUTH + fx.p.stride * (n - 1) * 0.5, 0.3], size: [1.6 + fx.p.stride * (n - 1) * 0.5 + R, 1.6 * R + 0.3],
        color: 'secondary', color2: 'primary', glow: 1, dur: Math.min(DUR - 0.05, last), alpha: (u) => 0.45 * fade(0.2, 0.45)(u), p: { power: 1.8 },
      });
    }

    for (let i = 0; i < n; i += 1) {
      const [x, y] = spot(i);
      const t0 = i * period;
      // The vowel: a disc that swells open, holds, and is snapped shut at the consonant. It leaves by shrinking, solid, so
      // flat themes show no ghost.
      fx.shape(disc, {
        name: 'bloom', at: t0, dur: hold, pos: [x, y],
        size: (u) => 1.05 * R * keys([0, 0], [0.5, 1], [0.84, 1.06], [1, 0])(u),
        color: 'primary', color2: 'core', glow: 0.9, alpha: 1, p: { radius: 0.8, hole: -1, bloom: 1 },
      });
      // The consonant: a thin ring leaves the disc at its closing size and drifts upward, thinning away.
      const r0 = Math.max(0.3, fx.p.snap) * 0.8 * 1.05 * R;
      const width = 0.2 * fx.p.thickness;
      if (flat) {
        fx.shape(solidRing, {
          name: 'rings', at: t0 + hold, dur: life, pos: (u) => [x, y + fx.p.rise * ease.outCubic(u)], size: r0 * 1.1,
          color: ringPaint, color2: 'secondary', glow: 0,
          p: { radius: 0.8, width: (u) => width * Math.sqrt(chunk) * 1.5 * (1 - ease.in(Math.max(0, (u - 0.25) / 0.75))) },
        });
      } else {
        fx.shape(ring, {
          name: 'rings', at: t0 + hold, dur: life, pos: (u) => [x, y + fx.p.rise * ease.outCubic(u)], size: r0 * ROOM,
          color: ringPaint, color2: 'secondary', glow: 0.9, alpha: keys([0, 1], [0.5, 0.85], [1, 0]),
          p: { radius: (0.9 - 0.12 * ease.out(1)) / ROOM, width: (u) => (1.5 * width * (1 - 0.6 * u)) / ROOM, bloom: 1.2 },
        });
      }
    }

    // Specks shaken loose from the rings as they dissolve, rising on from the row of discs.
    const from = hold;
    const span = Math.min((n - 1) * period + life * 0.7, DUR - 0.65 - from);
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * fx.intensity, at: from, dur: span, life: [0.35, 0.6],
      from: { shape: 'line', from: [MOUTH, 0.2], to: [MOUTH + fx.p.stride * (n - 1), 0.2 + 0.6 * fx.p.rise] },
      dir: UP, spread: 0.7, speed: [0.3, 0.9], gravity: -0.6, drag: 0.8,
      sizeOver: pix ? keys([0, 1], [0.7, 0.8], [1, 0]) : bump(0.3), alphaOver: pix ? undefined : fade(0.15, 0.5),
      color: ['secondary', 'accent', 'core'], size: [0.07, 0.13], glow: 1,
    });

    fx.light({
      name: 'halo', pos: [MOUTH + 0.5, 0.4], color: 'primary', radius: 3.5,
      intensity: (u) => 0.9 * fade(0.1, 0.4)(u), dur: Math.min(DUR - 0.05, last),
    });

    fx.sound('sparkle', { volume: 0.7 });
    fx.sound('rise', { at: hold, volume: 0.35 });
  },
});
