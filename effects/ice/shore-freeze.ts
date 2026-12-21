import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { shoreIce } from '../../shapes/shore-freeze.ts';

type Params = 'radius' | 'freezeTime' | 'lobes' | 'jagged' | 'rim' | 'fringe' | 'cracks' | 'glints' | 'mist';

const UP = Math.PI / 2;
const DURATION = 2.9;
const HOLD = 0.5; // seconds the sealed sheet holds before thawing
const END_GAP = 0.04; // the thaw finishes just before the play ends
const UV_SHORE = 0.78; // the shape's quad is radius / UV_SHORE, so the shoreline sits inside the quad

/** Both versions share one builder; `calm` is the reduced-motion one: steady closing with smaller glints and no shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, freezeTime, lobes, jagged, rim, fringe, cracks, glints, mist } = fx.p;
  const R = radius;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const quad = R / UV_SHORE;
  const s = Math.sqrt(R / 3);
  const thawStart = freezeTime + HOLD;
  const thawEnd = DURATION - END_GAP;
  const solid = flat ? 1 : 0;

  // Freeze progress: fast out of the shore, easing into the last seal at the centre.
  const spreadP = (u: number): number => {
    const t = u * DURATION;
    if (t >= freezeTime) return 1;
    const x = clamp01(t / Math.max(0.05, freezeTime));
    return 0.2 * x + 0.8 * ease.out(x);
  };
  // Thaw progress: the open water hole grows back out from the centre until the ice hugs the shore and vanishes.
  const meltP = (u: number): number => {
    const t = u * DURATION;
    if (t <= thawStart) return 0;
    if (t >= thawEnd) return 1;
    return ease.inOut(clamp01((t - thawStart) / Math.max(0.1, thawEnd - thawStart)));
  };
  // Drop the quad to zero size once the thaw ends, so flat themes keep nothing on the last frame.
  const iceSize = (u: number): number => (meltP(u) >= 0.999 ? 0 : quad);

  // ---- 1. The ice sheet itself, growing from the irregular shoreline inward.
  fx.shape(shoreIce, {
    name: 'sheet',
    space: 'ground',
    at: 0,
    dur: DURATION,
    size: iceSize,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.32 : 0,
    p: { mode: 0, spread: spreadP, melt: meltP, lobes, jagged, rim, phase, solid },
  });

  // ---- 2. Bright fracture lines opening across the ice behind the advancing front.
  fx.shape(shoreIce, {
    name: 'cracks',
    space: 'ground',
    at: 0,
    dur: DURATION,
    size: iceSize,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.72 : 0.12,
    p: { mode: 2, spread: spreadP, melt: meltP, lobes, jagged, cracks, phase, solid },
  });

  // ---- 3. The crystalline freeze front: jagged ice needles thrust inward from the closing edge.
  fx.shape(shoreIce, {
    name: 'front',
    space: 'ground',
    at: 0,
    dur: DURATION,
    size: iceSize,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.9 : 0.16,
    p: { mode: 1, spread: spreadP, melt: meltP, lobes, jagged, fringe, phase, solid },
  });

  // ---- 4. Crisp ice glints sparking across the surface as it freezes, and one bright flash when it seals.
  fx.sprites({
    name: 'glints',
    space: 'ground',
    at: 0.05,
    sprite: 'flare',
    count: Math.max(2, Math.round(glints * n)),
    emit: Math.max(0.2, freezeTime * 0.95),
    life: [0.2, 0.42],
    from: { shape: 'disc', r: R * 0.58 },
    speed: [0, 0.14],
    drag: 2.2,
    size: [0.11 * s, 0.21 * s],
    sizeOver: bump(0.3),
    alphaOver: fade(0.12, 0.5),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.35,
  });
  const sealPeak = 0.4 * s * (calm ? 0.65 : 1);
  fx.shape(burst, {
    name: 'glints',
    space: 'ground',
    at: Math.max(0, freezeTime - 0.03),
    dur: 0.44,
    size: (u) => sealPeak * bump(0.28)(u),
    color: 'core',
    color2: 'accent',
    glow: soft ? 1.15 : 0.3,
    p: { spikes: 4, jitter: 0, inner: 0.16, sharp: 2.6 },
  });

  // ---- 5. Cold mist puffs and fine frost motes hanging low over the freezing water.
  if (mist > 0) {
    const mistCount = Math.max(1, Math.round(mist * n));
    const emit = Math.max(0.25, Math.min(freezeTime + 0.35, DURATION - 1.4));
    if (soft) {
      fx.sprites({
        name: 'mist',
        space: 'ground',
        at: 0.12,
        sprite: 'puff',
        count: mistCount * 0.5,
        emit,
        life: [0.7, 1.1],
        from: { shape: 'disc', r: R * 0.56 },
        dir: UP,
        spread: 1.4,
        speed: [0.12, 0.34],
        gravity: -0.45,
        drag: 1.3,
        size: [0.48 * s, 0.78 * s],
        sizeOver: keys([0, 0.3], [0.26, 1], [0.8, 1.15], [1, 0.12]),
        rot: [0, TAU],
        spin: [-0.3, 0.3],
        wobble: { amp: 0.1, freq: 1.1 },
        color: ['core', 'primary', 'secondary'],
        alpha: 0.3,
        alphaOver: fade(0.2, 0.45),
        glow: 0.55,
      });
    }
    fx.sprites({
      name: 'mist',
      space: 'ground',
      at: 0.1,
      sprite: 'mote',
      count: mistCount,
      emit,
      life: [0.65, 1.05],
      from: { shape: 'disc', r: R * 0.58 },
      dir: UP,
      spread: 1.2,
      speed: [0.18, 0.5],
      gravity: -0.6,
      drag: 1.15,
      size: [0.07 * s, 0.125 * s],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.78, 0.85], [1, 0]),
      alphaOver: fade(0.14, 0.4),
      wobble: { amp: 0.09, freq: 1.6 },
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 1 : 0.3,
    });
  }

  // ---- 6. Cold ground light, a small settle at the seal and icy sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: DURATION,
    color: 'primary',
    intensity: (u) => (0.3 + 0.85 * spreadP(u)) * (1 - meltP(u)),
    radius: R * 1.6 + 1,
  });
  if (!calm) fx.feel({ at: freezeTime, shake: 0.06 });
  fx.sound('whoosh', { at: 0, pitch: 1.25, volume: 0.34 });
  fx.sound('charge', { at: 0.06, pitch: 1.5, volume: 0.34 });
  fx.sound('sparkle', { at: Math.min(freezeTime * 0.55, DURATION - 1), pitch: 1.55, volume: 0.4 });
  fx.sound('chime', { at: Math.min(freezeTime, DURATION - 0.3), pitch: 1.75, volume: 0.48 });
  fx.sound('drip', { at: thawStart + 0.15, pitch: 1.4, volume: 0.25 });
  fx.sound('shimmer', { at: thawStart + 0.3, pitch: 1.1, volume: 0.3 });
}

export default defineEffect({
  id: 'ice.shore-freeze',
  title: 'Shore freeze',
  category: 'ice',
  use: 'Ice creeps inward from the shore of a pond or pool until it seals at the centre, then thaws back out to the banks; place it on the water in a ground view.',
  find: {
    en: ['ice spreading inward from shore', 'ice creeping in from the shore', 'pond freezing from the banks', 'lake surface icing over', 'shore ice closing in', 'water freezing inward'],
    zh: ['冰从岸边向内蔓延', '岸边结冰', '池塘冰封', '湖面结冰', '冰面合拢'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.4,
  extentMax: 5.5,
  elemental: true,
  kind: 'creep',
  objects: [],
  params: {
    radius: { default: 3, min: 1.4, max: 4.5, about: 'Size of the pond or pool being sealed, in units; 3 is a broad pond.' },
    freezeTime: { default: 1.2, min: 0.45, max: 1.8, about: 'Seconds the ice takes to close from the shore to the centre.' },
    lobes: { default: 5, min: 2, max: 9, about: 'Number of bays and points around the shoreline; rounded to a whole number.' },
    jagged: { default: 1, min: 0.2, max: 1.8, about: 'How irregular the shoreline and the wandering freeze front are.' },
    rim: { default: 0.14, min: 0.06, max: 0.28, about: 'Thickness of the bright slush bank along the shore.' },
    fringe: { default: 1, min: 0.25, max: 2, about: 'Length of the ice needles thrust inward from the freezing front.' },
    cracks: { default: 1, min: 0.35, max: 2.2, about: 'Weight and brightness of the fracture lines opening across the ice.' },
    glints: { default: 18, min: 4, max: 30, about: 'Number of ice sparkles flashing over the surface as it freezes.' },
    mist: { default: 16, min: 0, max: 36, about: 'Amount of cold mist and rising frost motes over the water, 0 for none.' },
  },
  variants: {
    glacier: {
      about: 'A vast slow deep-blue glacier freeze with a thick shore bank, long ice needles, heavy cracks and thick cold mist.',
      colors: ['#7fe0ff', '#1240a8', '#d8fbff'],
      params: { radius: 4.2, freezeTime: 1.65, rim: 0.26, fringe: 1.7, cracks: 1.6, jagged: 1.3, glints: 22, mist: 30 },
    },
    flashFreeze: {
      about: 'A snapping quick freeze that seals the pond in half a second with a bright needle fringe and a burst of sparkles.',
      params: { freezeTime: 0.5, fringe: 1.5, glints: 24, cracks: 1.3, mist: 8 },
    },
    mini: {
      about: 'A small knobbly frozen puddle that closes quickly with only a handful of glints and a thin wisp of mist.',
      params: { radius: 1.7, freezeTime: 0.8, lobes: 3, jagged: 1.3, rim: 0.2, fringe: 0.9, cracks: 0.8, glints: 8, mist: 6 },
      volume: 0.7,
    },
    moonlit: {
      about: 'Cold violet night ice: a moonlit pond sealing under many starry glints and hanging mist.',
      colors: ['#7f9dff', '#2a2470', '#e6c9ff'],
      params: { cracks: 1.5, glints: 28, mist: 26, fringe: 1.15, jagged: 1.2 },
      pitch: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
