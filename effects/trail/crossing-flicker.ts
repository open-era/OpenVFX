import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Params =
  | 'trails'
  | 'radius'
  | 'weave'
  | 'width'
  | 'tailLength'
  | 'flicker'
  | 'orbSize'
  | 'sparks'
  | 'speed';

const DURATION = 2;

const TRAIL_PAINTS: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'core'],
  ['accent', 'primary', 'core'],
  ['secondary', 'accent', 'core'],
];

const ORB_ROLES: readonly Role[] = ['primary', 'accent', 'secondary'];

const SPARK_PAINTS: readonly (readonly Role[])[] = [
  ['core', 'primary', 'secondary'],
  ['core', 'accent', 'primary'],
  ['core', 'secondary', 'accent'],
];

/** Both normal and reduced-motion versions share one builder so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.trails);
  const R = fx.p.radius;
  const weave = fx.p.weave;
  const baseW = fx.p.width;
  const arcSpan = fx.p.tailLength * TAU;
  const flickAmt = calm ? fx.p.flicker * 0.25 : fx.p.flicker;
  const orbR = fx.p.orbSize;
  const sparkRate = fx.p.sparks;
  const cycles = Math.round(fx.p.speed);
  const k = Math.pow(fx.intensity, 0.25);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunkBoost = 1 + (fx.look.chunk - 1) * 0.65;
  const phase0 = fx.rand.angle();
  const rot0 = fx.rand.angle();

  // Clean collapse curves over the release so flat themes leave zero ghosting or checkerboards.
  const collapse = keys([0, 1], [0.22, 1.06], [0.58, 0], [1, 0]);
  const flatFade = keys([0, 1], [0.58, 1], [0.68, 0], [1, 0]);
  const softFade = keys([0, 1], [0.38, 0.88], [0.68, 0], [1, 0]);
  const spriteClose = keys([0, 1], [0.34, 0], [1, 0]);

  const headAngle = (i: number, u: number): number => {
    // Space trails evenly across half a cycle (mod pi) moving together so no two heads ever collide at the centre.
    const phi = phase0 + (i / count) * Math.PI;
    const sweep = calm ? 0.28 * Math.sin(TAU * u) : TAU * cycles * u;
    return phi + sweep;
  };

  const pointOnTrail = (i: number, s: number, u: number): Vec2 => {
    const rot = rot0 + (i / count) * Math.PI;
    const chiral = i % 2 === 0 ? 1 : -1;
    const a = headAngle(i, u) - (1 - s) * arcSpan;
    const lx = R * Math.cos(a);
    const ly = R * weave * chiral * Math.sin(2 * a);
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    return [lx * c - ly * sn, lx * sn + ly * c];
  };

  // Out-of-phase periodic shimmer (< 3 Hz) so individual trails flicker vividly without whole-frame strobing.
  const flickWave = (i: number, u: number): number => {
    const a = Math.sin(2 * TAU * u + i * 2.094 + phase0);
    const b = Math.sin(5 * TAU * u + i * 3.77 + phase0 * 1.3);
    return 0.5 + 0.5 * (0.52 * a + 0.48 * b);
  };

  const ribbonTaper = (s: number): number => Math.pow(s, 0.62) * Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * s)), 0.28);
  const segments = Math.min(36, Math.max(22, Math.round(18 + fx.p.tailLength * 24)));
  const coreRecoloured = fx.recoloured('flickerCore', true);
  const orbRecoloured = fx.recoloured('orbs', true);
  const crossRecoloured = fx.recoloured('crossings', true);
  const moteRecoloured = fx.recoloured('motes', true);
  const sparkRecoloured = fx.recoloured('sparks', true);

  // ---- 1. Crossing glowing trail ribbons and flickering hot inner filaments
  for (let i = 0; i < count; i += 1) {
    const paint = TRAIL_PAINTS[i % TRAIL_PAINTS.length] ?? TRAIL_PAINTS[0]!;
    const path = (s: number, u: number): Vec2 => pointOnTrail(i, s, u);
    const trailGain = (u: number): number => 1 - flickAmt * 0.74 * (1 - flickWave(i, u));
    const coreGain = (u: number): number => 1 - flickAmt * 0.86 * (1 - Math.pow(flickWave(i, u), 1.5));
    const coreTaper = (s: number): number => {
      const ripple = 0.5 + 0.5 * Math.sin(s * 4.5 * TAU + i * 1.9);
      return ribbonTaper(s) * (1 - flickAmt * 0.52 * (1 - ripple));
    };

    if (soft) {
      fx.ribbon({
        name: 'trails',
        path,
        width: (u) => baseW * 2.4 * k * (0.52 + 0.72 * trailGain(u)),
        taper: ribbonTaper,
        color: paint,
        alpha: (u) => 0.18 + 0.36 * trailGain(u),
        glow: 1,
        segments,
        close: { size: collapse, alpha: softFade },
      });
    }

    fx.ribbon({
      name: 'trails',
      path,
      width: (u) => baseW * chunkBoost * k * (0.56 + 0.64 * trailGain(u)),
      taper: ribbonTaper,
      color: paint,
      alpha: flat ? 1 : (u) => 0.44 + 0.56 * trailGain(u),
      glow: soft ? 0.92 : 0,
      segments,
      close: { size: collapse, alpha: flat ? flatFade : softFade },
    });

    fx.ribbon({
      name: 'flickerCore',
      path,
      tail: (u) => 0.06 + 0.22 * flickAmt * (1 - flickWave(i, u)),
      width: (u) => baseW * chunkBoost * 0.52 * k * (0.34 + 0.92 * coreGain(u)),
      taper: coreTaper,
      color: coreRecoloured ? ['secondary', 'primary'] : ['primary', 'core'],
      alpha: flat ? 1 : (u) => 0.38 + 0.62 * coreGain(u),
      glow: soft ? 1 : 0,
      segments,
      close: { size: collapse, alpha: flat ? flatFade : softFade },
    });
  }

  // ---- 2. Central crossing flare pulsing as trails sweep across the intersection
  const crossHeat = (u: number): number => {
    let peak = 0;
    for (let i = 0; i < count; i += 1) {
      const prox = 1 - Math.abs(Math.cos(headAngle(i, u)));
      const h = prox * prox * prox;
      if (h > peak) peak = h;
    }
    return peak;
  };
  const crossScale = Math.sqrt(R / 1.55) * k;

  if (soft) {
    fx.shape(glow, {
      name: 'crossings',
      size: (u) => (0.42 + 0.36 * crossHeat(u) * (0.4 + 0.6 * flickAmt)) * crossScale,
      color: 'accent',
      color2: crossRecoloured ? 'primary' : 'core',
      alpha: (u) => 0.22 + 0.34 * crossHeat(u),
      glow: 0.9,
      p: { power: 2.2 },
      close: { size: collapse, alpha: softFade },
    });
  }

  fx.shape(burst, {
    name: 'crossings',
    size: (u) => (0.24 + 0.3 * crossHeat(u) * (0.45 + 0.55 * flickAmt)) * crossScale * (flat ? 1.15 : 1),
    rot: (u) => rot0 + (calm ? 0.15 * Math.sin(TAU * u) : TAU * u * 0.5),
    color: 'accent',
    color2: crossRecoloured ? 'primary' : 'core',
    alpha: flat ? 1 : (u) => 0.48 + 0.48 * crossHeat(u),
    glow: soft ? 0.9 : 0,
    p: { radius: 0.9, spikes: 4, sharp: 2.3, inner: 0.17, jitter: 0.14 },
    close: { size: collapse, alpha: flat ? flatFade : softFade },
  });

  fx.light({
    name: 'crossings',
    color: 'primary',
    intensity: (u) => (0.65 + 0.6 * crossHeat(u)) * fx.intensity,
    radius: R * 1.4,
    close: { alpha: keys([0, 1], [0.5, 0], [1, 0]) },
  });

  // ---- 3. Glowing orbs / comet heads riding the front tip of each crossing trail
  for (let i = 0; i < count; i += 1) {
    const role = ORB_ROLES[i % ORB_ROLES.length] ?? 'primary';
    const headPos = (u: number): Vec2 => pointOnTrail(i, 1, u);
    const orbPulse = (u: number): number => 1 - flickAmt * 0.28 * (1 - flickWave(i, u));

    if (soft) {
      fx.shape(glow, {
        name: 'orbs',
        pos: headPos,
        size: (u) => orbR * 2.35 * k * orbPulse(u),
        color: role,
        color2: orbRecoloured ? 'primary' : 'core',
        alpha: (u) => 0.45 + 0.42 * orbPulse(u),
        glow: 1,
        p: { power: 2.0 },
        close: { size: collapse, alpha: softFade },
      });
    }

    fx.shape(disc, {
      name: 'orbs',
      pos: headPos,
      size: (u) => orbR * 1.72 * (flat ? 1.1 : 1) * k * orbPulse(u),
      color: role,
      color2: orbRecoloured ? 'primary' : 'core',
      alpha: flat ? 1 : 0.96,
      glow: soft ? 0.88 : 0,
      p: { hole: -0.1, radius: 0.56, bloom: soft ? 0.85 : 0 },
      close: { size: collapse, alpha: flat ? flatFade : softFade },
    });
  }

  // ---- 4. Crossing spark sprays shed along each trail's axis (life <= 0.5 s divides 2 s period)
  if (sparkRate > 0) {
    const perTrailRate = (sparkRate / count) * fx.intensity;
    for (let i = 0; i < count; i += 1) {
      const rot = rot0 + (i / count) * Math.PI;
      const sign = i % 2 === 0 ? 1 : -1;
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      const span = R * 0.72;
      const paint = sparkRecoloured
        ? (['primary', 'secondary'] as const)
        : (SPARK_PAINTS[i % SPARK_PAINTS.length] ?? SPARK_PAINTS[0]!);

      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        rate: perTrailRate,
        life: [0.24, 0.5],
        from: { shape: 'line', from: [-span * c, -span * sn], to: [span * c, span * sn] },
        dir: sign > 0 ? rot : rot + Math.PI,
        spread: 0.85,
        speed: calm ? [0.4, 0.9] : [1.0, 2.25],
        gravity: 1.35,
        drag: 1.9,
        size: [0.065 * k, 0.115 * k],
        aspect: [1.8, 3.6],
        sizeOver: pix ? keys([0, 0.55], [0.18, 1], [0.76, 0.75], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.75, 0.7], [1, 0]),
        alphaOver: pix ? undefined : fade(0.08, 0.34),
        color: paint,
        glow: 0.95,
        each: (p) => {
          const tw = 0.5 + 0.5 * Math.sin(p.age * 16 + p.r[0] * TAU);
          p.alpha *= 1 - flickAmt * 0.58 * (1 - tw);
        },
        close: { size: spriteClose },
      });
    }
  }

  // ---- 5. Buoyant flickering motes drifting gently through the crossing zone
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: (calm ? 6 : 12) * fx.intensity,
    life: [0.28, 0.5],
    from: { shape: 'ring', r: R * 0.52 },
    speed: [0.25, 0.75],
    gravity: -0.95,
    drag: 1.1,
    wobble: calm ? undefined : { amp: 0.08, freq: 2.5 },
    size: [0.06 * k, 0.105 * k],
    sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.75, 0.78], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.75, 0.75], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.36),
    color: moteRecoloured ? ['primary', 'secondary'] : ['accent', 'secondary', 'primary'],
    glow: 0.95,
    each: (p) => {
      const tw = 0.5 + 0.5 * Math.sin(p.age * 14 + p.r[1] * TAU);
      p.alpha *= 1 - flickAmt * 0.48 * (1 - tw);
    },
    close: { size: spriteClose },
  });

  // ---- 6. Sound
  fx.sound('whoosh', { volume: 0.34, pitch: 1.25 });
  fx.sound('sparkle', { at: 0.06, volume: 0.28, pitch: 1.18, loop: true });
  fx.sound('sweep', { when: 'stop', volume: 0.24, pitch: 1.55 });
}

export default defineEffect({
  id: 'trail.crossing-flicker',
  title: 'Crossing flicker trails',
  category: 'trail',
  use: 'Place at a focal point, emitter, or casting zone to weave glowing flickering crossing trails continuously until stopped.',
  find: {
    en: [
      'crossing glowing trails flickering',
      'flickering light trails crossing',
      'criss crossing neon trails',
      'weaving glowing ribbons',
      'three balls spraying crossing trails',
      'orbiting light orbs with trails',
    ],
    zh: ['交叉闪烁发光拖尾', '交错光带闪烁', '三球喷射交叉拖尾', '交织流光轨迹'],
  },
  events: ['buff.speed', 'ambient.fireflies'],
  timing: 'sustained',
  duration: DURATION,
  attack: 0.08,
  release: 0.45,
  extent: 2.25,
  extentMax: 3.45,
  elemental: true,
  kind: 'trail',
  objects: [],
  params: {
    trails: { default: 3, min: 2, max: 5, about: 'Number of crossing glowing trails weaving across the space.' },
    radius: { default: 1.55, min: 0.9, max: 2.25, about: 'Outer reach of the crossing figure-eight paths, in units.' },
    weave: { default: 0.48, min: 0.22, max: 0.68, about: 'How wide each figure-eight loop bows out from its axis.' },
    width: { default: 0.16, min: 0.08, max: 0.25, about: 'Thickness of each glowing trail ribbon, in units.' },
    tailLength: { default: 0.42, min: 0.2, max: 0.72, about: 'Share of the loop spanned by each trailing ribbon.' },
    flicker: { default: 0.65, min: 0, max: 1, about: 'Strength of the trail width and shimmer flicker, or 0 for steady ribbons.' },
    orbSize: { default: 0.13, min: 0.07, max: 0.34, about: 'Radius of the glowing orb riding the front of each trail.' },
    sparks: { default: 26, min: 0, max: 60, about: 'Flickering sparks sprayed per second along the crossing paths, or 0 for none.' },
    speed: { default: 1, min: 1, max: 3, about: 'Full crossing loops completed per two seconds, rounded to a whole number.' },
  },
  variants: {
    orbSpray: {
      about: 'Three bright glowing balls spraying dense crossing spark trails and ribbons across the space.',
      colors: ['#ff9e2c', '#e63b60', '#5ce8ff'],
      params: { trails: 3, orbSize: 0.34, sparks: 60, width: 0.13, weave: 0.52, tailLength: 0.5, flicker: 0.35, speed: 3 },
    },
    fireflyWeb: {
      about: 'Five thin, rapid lime and gold trails flickering brightly with delicate glints.',
      colors: ['#d8ff4a', '#26b872', '#fff07c'],
      params: { trails: 5, radius: 1.9, width: 0.085, tailLength: 0.34, flicker: 0.95, orbSize: 0.08, sparks: 42, speed: 2 },
    },
    twinArcs: {
      about: 'Two broad violet and cyan ribbons sweeping slowly in a clean wide figure-eight.',
      colors: ['#7c5cff', '#26d4ff', '#ff70c8'],
      params: { trails: 2, radius: 1.85, weave: 0.62, width: 0.22, tailLength: 0.64, flicker: 0.25, orbSize: 0.19, sparks: 8, speed: 1 },
    },
    solarPulse: {
      about: 'Four tight crimson and amber ribbons pulsing rapidly in a compact blazing knot.',
      colors: ['#ff4522', '#ffae19', '#ffe866'],
      scale: 0.85,
      params: { trails: 4, radius: 1.25, weave: 0.34, width: 0.19, tailLength: 0.56, flicker: 0.85, orbSize: 0.24, sparks: 46, speed: 3 },
    },
    doorwayCross: {
      about: 'Two bright gold and cyan trails crossing briskly in a tight glowing X across a doorway or threshold.',
      colors: ['#fff0a8', '#ff9924', '#22eeff'],
      glow: 1.15,
      intensity: 1.1,
      parts: { motes: { off: true } },
      params: { trails: 2, radius: 1.4, weave: 0.28, width: 0.13, tailLength: 0.36, flicker: 0.2, orbSize: 0.15, sparks: 18, speed: 3 },
    },
    plasmaBoundary: {
      about: 'Long flattened band of intensely flickering cyan and magenta plasma ribbons forming an energy boundary.',
      colors: ['#2ce0ff', '#9933ff', '#ff2ea6'],
      glow: 1.05,
      stretch: [1.85, 0.2],
      parts: { orbs: { off: true }, crossings: { off: true } },
      params: { trails: 5, radius: 1.35, weave: 0.22, width: 0.12, tailLength: 0.72, flicker: 1, orbSize: 0.07, sparks: 36, speed: 3 },
    },
    throwArcs: {
      about: 'Three separate bright orb heads thrown in short orange, magenta and cyan arcs that cross in flight.',
      colors: ['#ff7a00', '#1fe8ff', '#ff36c8'],
      parts: { crossings: { off: true }, motes: { off: true } },
      params: { trails: 3, radius: 1.9, weave: 0.66, width: 0.1, tailLength: 0.2, flicker: 0.05, orbSize: 0.26, sparks: 30, speed: 2 },
    },
    dottedBeams: {
      about: 'Two straight crossing beams made of bright spark dots shed showers of sparks where they meet at the centre.',
      colors: ['#e8fbff', '#3fd2ff', '#b06bff'],
      glow: 1.15,
      intensity: 1.4,
      density: 1.7,
      particleSize: 0.7,
      parts: { trails: { off: true }, flickerCore: { off: true }, orbs: { off: true }, crossings: { size: 0.85 } },
      params: { trails: 2, radius: 2.25, weave: 0.5, width: 0.1, tailLength: 0.36, flicker: 0.85, orbSize: 0.12, sparks: 60, speed: 2 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
