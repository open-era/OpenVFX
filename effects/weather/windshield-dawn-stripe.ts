import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Params = 'rise' | 'band' | 'slant' | 'shimmer' | 'waves' | 'sunSize' | 'glints' | 'climb';

// 3D-first design: a curved, raked glass pane stands upright on the ground at the origin facing the viewer.
// Everything happens on and just in front of that pane in its own depth: the dawn stripe and its hot core are
// ribbons laid on the curved glass surface (x across, y height, z toward the viewer), the reflected sun and its
// rays sit at the point on the pane the stripe climbs to, the glints drift in a shallow volume in front of the
// glass, and a warm pool of light lies on the floor at the pane's foot. The 2D view is the same design seen
// straight on.
const HALF_W = 1.35;
const HEIGHT = 2.2;
const FOOT = 0.06;
const SLAB = 0.045;

/** Depth toward the viewer of the curved, raked glass at [x, y]. */
function glassZ(x: number, y: number): number {
  const q = Math.max(-1, Math.min(1, x / HALF_W));
  return 0.02 + 0.3 * (1 - q * q) + 0.2 * (y / HEIGHT);
}

/** The closed glass slab: curved front and back faces and a rim, in [right, up, toward-viewer] units. */
function paneGeometry() {
  const cols = 8;
  const rows = 5;
  const positions: number[] = [];
  const indices: number[] = [];
  const vertex = (i: number, j: number, off: number): [number, number, number] => {
    const x = -HALF_W + (2 * HALF_W * i) / cols;
    const y = FOOT + ((HEIGHT - FOOT) * j) / rows;
    return [x, y, glassZ(x, y) - off];
  };
  for (const off of [0, SLAB]) {
    const base = positions.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) positions.push(...vertex(i, j, off));
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = base + j * (cols + 1) + i;
        const b = a + 1;
        const c = a + cols + 2;
        const d = a + cols + 1;
        if (off === 0) indices.push(a, b, c, a, c, d);
        else indices.push(a, c, b, a, d, c);
      }
    }
  }
  const front = (i: number, j: number): number => j * (cols + 1) + i;
  const back = (i: number, j: number): number => (rows + 1) * (cols + 1) + j * (cols + 1) + i;
  const edge = (a: number, b: number, c: number, d: number): void => {
    indices.push(a, b, c, a, c, d);
  };
  for (let i = 0; i < cols; i++) {
    edge(front(i, 0), back(i, 0), back(i + 1, 0), front(i + 1, 0));
    edge(front(i + 1, rows), back(i + 1, rows), back(i, rows), front(i, rows));
  }
  for (let j = 0; j < rows; j++) {
    edge(front(0, j), back(0, j), back(0, j + 1), front(0, j + 1));
    edge(front(cols, j + 1), back(cols, j + 1), back(cols, j), front(cols, j));
  }
  return { kind: 'custom' as const, positions, indices };
}

const PANE = paneGeometry();

/** One builder for the full-motion and calm versions so they cannot drift apart. */
function draw(fx: Fx<Params>, calm: boolean): void {
  const { rise, band, slant, shimmer, waves, sunSize, glints, climb: pace } = fx.p;
  const D = fx.duration;
  const phase = fx.rand.range(0, Math.PI * 2);
  const drift = fx.rand.range(-0.07, 0.07);

  // Warm sunrise light is painted with the fixed gold/ember roles until a game recolours the effect or that part;
  // recoloured, the three roles a game's list lands on are painted in turn. The glass takes the coolest role of
  // the theme so it stays a cool pane in every style, and follows the recolour of its own part when given one.
  const onDark = fx.look.backdrop !== 'light';
  const coolScore = (r: Role): number => fx.look.rgb[r][0] - fx.look.rgb[r][2];
  const cool = (['primary', 'secondary', 'accent'] as Role[]).sort((a, b) => coolScore(a) - coolScore(b));
  const glassOwn = fx.recoloured('windshield');
  const luma = (r: Role): number => 0.3 * fx.look.rgb[r][0] + 0.5 * fx.look.rgb[r][1] + 0.2 * fx.look.rgb[r][2];
  const coolA = cool[0] ?? 'secondary';
  const coolB = cool[1] ?? coolA;
  const darkCool: Role = coolScore(coolB) < 0 && luma(coolB) < luma(coolA) ? coolB : coolA;
  const glassA: Role = glassOwn ? 'secondary' : darkCool;
  const glassB: Role = glassOwn ? 'primary' : darkCool;
  const bandRec = fx.recoloured('stripe');
  const sunRec = fx.recoloured('sun');
  const glintRec = fx.recoloured('glints');
  const warmRec = fx.recoloured('warmth');
  const hot: Role = onDark ? 'core' : 'gold';
  const deep: Role = 'bad';
  const bright: Role = 'gold';
  const stripeStops: Role[] = bandRec
    ? ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary']
    : [deep, bright, hot, bright, deep];
  const coreStops: Role[] = bandRec ? ['primary', 'core', 'accent', 'core', 'primary'] : [bright, hot, bright];

  // 0 at the start up the glass to 1 at the top of the climb; the calm build just lifts a little and holds.
  const climb = (u: number): number => {
    if (calm) return 0.52 + 0.16 * ease.inOut(clamp01(u / 0.55));
    return ease.outCubic(clamp01(u / pace));
  };
  const presence = keys([0, 0], [0.08, 0.86], [pace, 1], [0.86, 0.82], [0.95, 0.24], [0.985, 0]);
  const stripeY = (u: number): number => 0.3 + rise * 1.58 * climb(u);
  const clampY = (y: number): number => Math.max(FOOT + 0.1, Math.min(HEIGHT - 0.14, y));
  const sunX = -0.26 + drift;
  const sunY = (u: number): number => clampY(stripeY(u) + 0.06);
  const paneFacing: [number, number, number] = [0, -0.09, 1];
  const paneTop = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.8) / 0.16));
  const flatStyle = fx.look.solid > 0;
  const haloP: Record<string, number> = flatStyle ? { radius: 0.82, hole: -0.1, bloom: 0.06 } : { radius: 1, power: 1.7 };
  const warmP: Record<string, number> = flatStyle ? { radius: 0.78, hole: -0.1, bloom: 0.06 } : { radius: 1, power: 1.7 };
  const stripeX = (s: number): number => -HALF_W * 0.97 + s * HALF_W * 1.94;
  const wave = (s: number, u: number, ph: number): number => {
    const amp = calm ? shimmer * 0.12 : shimmer;
    const t = calm ? 0 : u * 5;
    return amp * Math.sin(s * waves * Math.PI * 2 + phase + ph + t) * Math.sin(Math.PI * s);
  };
  const stripePath = (offY: number, ph: number, lift: number) => (s: number, u: number): [number, number, number] => {
    const x = stripeX(s);
    const y = clampY(stripeY(u) + slant * (s - 0.5) * 2 + offY + wave(s, u, ph));
    return [x, y, glassZ(x, y) + lift];
  };

  // The windshield: the object the dawn light lands on, standing upright in its own plane in the scene.
  fx.mesh({
    name: 'windshield', geometry: PANE, space: 'view', dur: D, size: paneTop, pos: [0, 0, 0],
    color: glassA, color2: glassB, color3: glassOwn ? 'accent' : bright, rim: 0.55, emissive: 0.06, fallback: 'none',
  });

  // Warm pool of dawn light on the floor at the foot of the pane: the only floor contact mark.
  fx.shape(flatStyle ? disc : glow, {
    name: 'warmth', space: 'ground', dur: D, pos: [0, -0.24, 0.015],
    size: [(u) => (flatStyle ? 0.86 : 1.3) * presence(u), (u) => (flatStyle ? 0.28 : 0.46) * presence(u)],
    color: warmRec ? 'secondary' : deep, color2: warmRec ? 'primary' : bright, alpha: (u) => (flatStyle ? 0.85 : 0.5) * presence(u), glow: 0.35,
    p: warmP,
  });

  // The reflected sun's soft halo on the glass and the rays around it.
  fx.shape(flatStyle ? disc : glow, {
    name: 'sun', dur: D, pos: (u) => [sunX, sunY(u), glassZ(sunX, sunY(u)) + 0.05], facing: paneFacing,
    size: (u) => sunSize * (flatStyle ? 1.2 : 2.3) * presence(u),
    color: sunRec ? 'primary' : bright, color2: sunRec ? 'accent' : hot, alpha: (u) => (flatStyle ? 0.95 : 0.78) * presence(u), glow: 1,
    p: haloP,
  });
  fx.shape(burst, {
    name: 'sun', dur: D, pos: (u) => [sunX, sunY(u), glassZ(sunX, sunY(u)) + 0.06], facing: paneFacing,
    size: (u) => sunSize * (flatStyle ? 1.5 : 1.45) * (0.55 + 0.45 * presence(u)), rot: (u) => (calm ? 0 : u * 0.5) + phase,
    color: sunRec ? 'accent' : bright, color2: sunRec ? 'primary' : deep, alpha: (u) => (flatStyle ? 0.9 : 0.5) * presence(u), glow: 0.8,
    p: { radius: 0.85, spikes: 12, sharp: 1.8, inner: 0.22, jitter: 0.6 },
  });

  // The dawn stripe: a broad band of sunrise light climbing up across the curved glass.
  fx.ribbon({
    name: 'stripe', dur: D, width: (u) => band * presence(u), alpha: presence, color: stripeStops,
    path: stripePath(0, 0, 0.04), taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.35), glow: 0.35, segments: 48,
  });
  // Its hot core line, a little brighter and slightly ahead of the wave.
  fx.ribbon({
    name: 'stripe', dur: D, width: (u) => band * 0.34 * presence(u), alpha: presence, color: coreStops,
    path: stripePath(-0.02, 0.5, 0.055), taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.5), glow: 0.7, segments: 48,
  });

  // The burning centre of the sun reflection, in front of the stripe.
  fx.shape(disc, {
    name: 'sun', dur: D, pos: (u) => [sunX, sunY(u), glassZ(sunX, sunY(u)) + 0.075], facing: paneFacing,
    size: (u) => sunSize * (0.5 + 0.22 * presence(u)) * presence(u),
    color: sunRec ? 'accent' : bright, color2: sunRec ? 'core' : hot, alpha: (u) => presence(u), glow: 0.85,
    p: { radius: 0.8, hole: -0.1, bloom: 0.45 },
  });

  // Small glints of warm light lifting in front of the curved glass: buoyant sprites spread across the pane and
  // kept just off its surface with a depth offset that follows the same curve the ribbons lie on.
  fx.sprites({
    name: 'glints', sprite: 'mote', dur: D, at: 0.1, count: glints * fx.intensity, emit: 1.35, life: [0.85, 1.5],
    from: { shape: 'box', w: 2, h: 0.55, at: [0, 0.52] },
    speed: calm ? [0.02, 0.06] : [0.04, 0.16], gravity: calm ? -0.07 : -0.32, drag: 0.7,
    size: [0.038, 0.085], aspect: [1, 1.5], sizeOver: fade(0.16, 0.32), alphaOver: fade(0.18, 0.34),
    color: glintRec ? ['core', 'accent', 'primary'] : [hot, bright, deep], glow: 0.9,
    depthOffset: (q: Readonly<Particle>) => glassZ(q.x, q.y) + 0.045 + (q.r[3] - 0.5) * 0.14,
  });

  fx.sound('rise', { at: 0.08, volume: 0.45 });
  fx.sound('shimmer', { at: 0.55, volume: 0.26 });
}

export default defineEffect({
  id: 'weather.windshield-dawn-stripe',
  title: 'Windshield dawn stripe',
  category: 'weather',
  use: 'Place at the foot of a windshield or glass panel when sunrise light climbs across it in warm orange bands.',
  find: {
    en: ['orange dawn stripe rises windshield', 'sunrise reflection climbing a windshield', 'dawn light rising across glass', 'warm reflection sweeping up a car window'],
    zh: ['橘色晨光沿挡风玻璃升起', '日出反光爬上挡风玻璃', '挡风玻璃上的晨光条', '橙色反光沿玻璃上升'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once',
  duration: 3.4,
  extent: 1.75,
  extentMax: 2.7,
  center: [0, 1.3],
  kind: 'reflect',
  objects: ['windshield'],
  params: {
    rise: { default: 0.8, min: 0.55, max: 0.95, about: 'How far up the glass the dawn stripe climbs.' },
    band: { default: 0.42, min: 0.2, max: 0.72, about: 'Thickness of the sunrise stripe in units.' },
    slant: { default: 0.22, min: -0.35, max: 0.45, about: 'Slope of the stripe from the left edge of the glass to the right.' },
    shimmer: { default: 0.05, min: 0.01, max: 0.12, about: 'Height of the waves along the stripe as it climbs.' },
    waves: { default: 2.6, min: 1, max: 5, about: 'Number of wave crests across the width of the stripe.' },
    sunSize: { default: 0.46, min: 0.26, max: 0.78, about: 'Radius of the reflected sun glowing on the glass.' },
    glints: { default: 70, min: 18, max: 140, about: 'Count of small glints drifting up in front of the glass.' },
    climb: { default: 0.72, min: 0.45, max: 0.85, about: 'Share of the play over which the stripe climbs the glass.' },
  },
  variants: {
    slowDawn: {
      about: 'A slow, broad sunrise with a large low sun and a thicker stripe.',
      speed: 0.72, params: { sunSize: 0.64, band: 0.56, shimmer: 0.04, climb: 0.84 },
    },
    quickGlint: {
      about: 'A quick, thin dart of sunrise chased by a shower of bright glints.',
      speed: 1.3, params: { band: 0.28, glints: 130, shimmer: 0.08, waves: 4, climb: 0.5 },
    },
    emberDusk: {
      about: 'A deeper crimson and gold sunset version of the climbing stripe.',
      colors: ['#ff2d55', '#ff9a3c', '#fff1b8'], params: { slant: -0.26, sunSize: 0.36, band: 0.5 },
    },
    bareGlass: {
      about: 'A sparse, still sunrise with only a faint stripe and small sun on the glass.',
      params: { glints: 18, shimmer: 0.015, waves: 1.2, band: 0.3, slant: -0.1, sunSize: 0.3 },
    },
  },
  build(fx) {
    draw(fx, false);
  },
  reduced(fx) {
    draw(fx, true);
  },
});
