import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Closing, Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { tetherGround } from '../../shapes/horse-tether.ts';

type Params = 'span' | 'postHeight' | 'sag' | 'sway' | 'ripple' | 'thickness' | 'twists' | 'gusts' | 'drop' | 'dust';

/** Seamless loop period: a whole number of drawings at 15 and 12 frames a second. */
const PERIOD = 3;
/** Clean release after stop(): every layer shrinks and fades out before it ends. */
const RELEASE = 0.56;
/** The tether ties around each post at this share of the post's height. */
const TIE = 0.72;

/** Half profile of each timber post: square shaft with a chamfered cap, local height 0..1. */
const POST_OUTLINE: readonly Vec2[] = [
  [-0.095, 0], [0.095, 0], [0.095, 0.84], [0.090, 0.885], [0.073, 0.93], [0.044, 0.968], [0, 1],
  [-0.044, 0.968], [-0.073, 0.93], [-0.090, 0.885], [-0.095, 0.84],
];

/** A U-shaped horseshoe outline, open upward, local height 0..1. */
function shoeOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const steps = 12;
  const from = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  for (let i = 0; i <= steps; i += 1) {
    const a = from + (sweep * i) / steps;
    pts.push([0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)]);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const a = from + (sweep * i) / steps;
    pts.push([0.3 * Math.cos(a), 0.5 + 0.3 * Math.sin(a)]);
  }
  return pts;
}

const POST_SOLID = { kind: 'extrude' as const, outline: POST_OUTLINE, depth: 0.16, bevel: 0.008 };
const SHOE_SOLID = { kind: 'extrude' as const, outline: shoeOutline(), depth: 0.17, bevel: 0.02 };

/**
 * Shared builder for the full loop and its calm version. All lengths scale with the square root of intensity,
 * and the movement of the tether and halter is damped in `calm`.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, postHeight, sag, sway, ripple, thickness, twists, gusts, drop, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const waveK = calm ? 0.34 : 1;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const half = (span * 0.5) * k;
  const H = postHeight * k;
  const W = thickness * k;
  const L = drop * k;
  const n = Math.max(1, Math.round(gusts));
  const waves = Math.max(4, Math.round(twists));
  const phi = fx.rand.next() * TAU;
  const twistPhase = fx.rand.next() * TAU;

  // The release: everything fades and shrinks before it ends (flat themes turn the fade into shrinking).
  const closeAll: Closing = {
    size: keys([0, 1], [0.16, 1], [0.84, 0]),
    alpha: keys([0, 1], [0.2, 1], [0.86, 0]),
  };

  // Floor-mark dependencies: post foot shadows follow the posts, the tether shadow follows the tether.
  const postsOn = !fx.partOff('posts');
  const tetherOn = !fx.partOff('tether');

  // ---- Layout: two timber hitching posts on the ground, the tether tied around them near the top.
  const tieY = H * TIE;
  const hx = 0.095 * H;
  const hz = 0.08 * H;
  const gap = W * 0.36 + 0.005 * k;
  const wx = hx + gap;
  const wz = hz + gap;
  const xL = -half + wx;
  const xR = half - wx;
  const sagF = sag * k;
  const bowZ = (0.15 + 0.2 * sway) * k;
  const xSway = sway * 0.65 * k * waveK;
  const zSway = sway * k * waveK;
  const yRipple = ripple * k * waveK;

  const pin = (s: number): number => Math.sin(Math.PI * clamp01(s));

  /** Centreline of the tether span between the posts: [right, height, toward viewer]. */
  const tetherAt = (s: number, u: number): [number, number, number] => {
    const q = clamp01(s);
    const p = pin(q);
    const ph = TAU * n * u + phi;
    const x = xL + (xR - xL) * q + xSway * p * Math.sin(ph - 1.9 * q);
    const y = tieY - sagF * 4 * q * (1 - q) + yRipple * p * Math.sin(ph - 2.7 * q + 0.6);
    const z = bowZ * 4 * q * (1 - q)
      + zSway * p * (0.78 * Math.sin(ph - 2.2 * q) + 0.22 * Math.sin(2 * ph + 3.1 * q));
    return [x, y, z];
  };

  /** The bright twisted strand riding around the tether's surface. */
  const rB = W * 0.28;
  const braidAt = (s: number, u: number): [number, number, number] => {
    const [x, y, z] = tetherAt(s, u);
    const ang = TAU * waves * s + twistPhase + 0.3 * Math.sin(TAU * n * u + phi - 3 * s);
    return [x, y + rB * Math.cos(ang), z + rB * Math.sin(ang)];
  };

  // ---- Halter frame hanging from the tether's middle: lead, crown, cheeks and noseband loop.
  const pendX = sway * 0.7 * k * waveK;
  const pendZ = sway * 1.0 * k * waveK;
  const halterAt = (u: number, lx: number, ly: number, lz = 0): [number, number, number] => {
    const [mx, my, mz] = tetherAt(0.5, u);
    const ph = TAU * n * u + phi;
    const ax = pendX * Math.sin(ph - 0.8);
    const az = pendZ * Math.sin(ph - 1.35);
    const cX = Math.cos(ax), sX = Math.sin(ax);
    const cZ = Math.cos(az), sZ = Math.sin(az);
    const x1 = lx * cX - ly * sX;
    const y1 = lx * sX + ly * cX;
    const y2 = y1 * cZ - lz * sZ;
    const z2 = y1 * sZ + lz * cZ;
    return [mx + x1, my + y2, mz + z2];
  };
  const leadLen = 0.16 * L;
  const cheekDrop = 0.58 * L;
  const noseRx = 0.42 * L;
  const noseRy = 0.24 * L;
  const attachA = 0.62;
  const noseCy = -(leadLen + cheekDrop + noseRy);
  const attachX = noseRx * Math.cos(attachA);
  const attachY = noseCy + noseRy * Math.sin(attachA);

  // Right cheek and the noseband loop, one continuous strap.
  const rightHalter = (s: number, u: number): [number, number, number] => {
    if (s <= 0.26) {
      const t = s / 0.26;
      return halterAt(u, attachX * t + 0.045 * L * Math.sin(Math.PI * t), -leadLen + (attachY + leadLen) * t);
    }
    const t = (s - 0.26) / 0.74;
    const a = attachA - TAU * t;
    return halterAt(u, noseRx * Math.cos(a), noseCy + noseRy * Math.sin(a));
  };
  // Lead strap from the tether knot down to the crown, then the left cheek.
  const leftHalter = (s: number, u: number): [number, number, number] => {
    if (s <= 0.34) {
      const t = s / 0.34;
      return halterAt(u, 0.012 * L * Math.sin(Math.PI * t), -leadLen * t);
    }
    const t = (s - 0.34) / 0.66;
    return halterAt(u, -attachX * t - 0.045 * L * Math.sin(Math.PI * t), -leadLen + (attachY + leadLen) * t);
  };

  // ---- Floor marks: packed earth, post foot shadows and the tether's shadow, all on the ground plane.
  const groundHalfW = half + 0.36 * k;
  const groundHalfD = 0.44 * k;
  fx.shape(tetherGround, {
    name: 'ground', space: 'ground', pos: [0, 0, 0.004],
    size: [groundHalfW, groundHalfD],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : 0.82, glow: 0,
    p: {
      halfU: half / groundHalfW,
      bandU: (half - 0.04 * k) / groundHalfW,
      liftV: (u) => (0.02 * k - tetherAt(0.5, u)[2] * 0.5) / groundHalfD,
      foot: postsOn ? 1 : 0, band: tetherOn ? 1 : 0, flat: flat ? 1 : 0,
    },
    close: closeAll,
  });

  // ---- Two timber posts standing on the yard, with a nailed horseshoe on each front face.
  fx.mesh({
    name: 'posts', geometry: POST_SOLID, size: H, count: 2, variation: 0, radius: half,
    pos: [0, 0, 0], color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.35, emissive: 0.14, fallback: 'none', close: closeAll,
  });
  const shoeSize = 0.4 * k;
  fx.mesh({
    name: 'posts', geometry: SHOE_SOLID, size: shoeSize, count: 2, variation: 0, radius: half,
    pos: [0, -(hz + shoeSize * 0.085 + 0.012 * k), H * 0.38],
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.5, emissive: 0.2, fallback: 'none', close: closeAll,
  });

  // ---- Wrap coils around the posts, and the free end of the tether hanging from the right post.
  const sq = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.62;
  const wrapAt = (cx: number, a: number, y: number): [number, number, number] =>
    [cx + wx * sq(Math.cos(a)), y, wz * sq(Math.sin(a))];
  fx.ribbon({
    name: 'tether', segments: 22, width: W, taper: () => 1,
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    path: (s) => wrapAt(-half, TAU * 2.1 * (s - 1), tieY + 0.13 * k * (s - 1)),
    glow: 0.12, close: closeAll,
  });
  const tailLen = 0.42 * k;
  const tailSwayX = sway * 0.55 * k * waveK;
  const tailSwayZ = sway * 0.85 * k * waveK;
  fx.ribbon({
    name: 'tether', segments: 34, width: W,
    taper: (s) => 1 - 0.48 * clamp01((s - 0.94) / 0.06) ** 2,
    color: ['secondary', 'primary', 'secondary', 'primary', 'accent'],
    path: (s, u) => {
      if (s <= 0.8) {
        const t = s / 0.8;
        return wrapAt(half, Math.PI + TAU * 2.5 * t, tieY - 0.14 * k * t);
      }
      const t = (s - 0.8) / 0.2;
      const ph = TAU * n * u + phi;
      return [
        half + wx + (0.045 * k + tailSwayX * Math.sin(ph - 1.5)) * t * t,
        tieY - 0.14 * k - tailLen * t + 0.02 * k * Math.sin(ph - 2.4) * t * t,
        tailSwayZ * Math.sin(ph - 1.85) * t ** 1.5,
      ];
    },
    glow: 0.12, close: closeAll,
  });

  // ---- The tether itself: a dark braided body, a lit crown, and a bright strand spiralling around it.
  fx.ribbon({
    name: 'tether', segments: 40, width: W, taper: () => 1, color: 'secondary',
    path: tetherAt, glow: 0.14, close: closeAll,
  });
  fx.ribbon({
    name: 'tether', segments: 40, width: W * 0.62, taper: () => 1, color: 'primary',
    path: tetherAt, glow: 0.18, close: closeAll,
  });
  fx.ribbon({
    name: 'tether', segments: 40, width: W * 0.52, taper: () => 1, color: 'accent',
    path: braidAt, glow: 0.3, close: closeAll,
  });
  // Tie ring knot at the middle of the tether, where the halter's lead hangs.
  fx.shape(disc, {
    name: 'tether', pos: (u) => tetherAt(0.5, u), size: 0.09 * k,
    color: 'primary', color2: 'core', glow: soft ? 0.3 : 0.05,
    p: { radius: 0.72, hole: -0.12, bloom: 0 }, close: closeAll,
  });

  // ---- The hanging horse halter: cheeks, noseband loop, crown ring.
  const strapW = W * 0.58;
  fx.ribbon({
    name: 'halter', segments: 30, width: strapW, taper: () => 1,
    color: ['secondary', 'primary', 'primary'],
    path: leftHalter, glow: 0.16, close: closeAll,
  });
  fx.ribbon({
    name: 'halter', segments: 36, width: strapW, taper: () => 1,
    color: ['primary', 'accent', 'accent', 'primary'],
    path: rightHalter, glow: 0.16, close: closeAll,
  });
  fx.shape(ring, {
    name: 'halter', pos: (u) => halterAt(u, 0, -leadLen), size: 0.08 * k,
    color: 'accent', color2: 'core', glow: soft ? 0.42 : 0.05,
    p: { radius: 0.62, width: 0.26, bloom: 0 }, close: closeAll,
  });

  // ---- Dust and pollen motes drifting across the yard in three dimensions, on the game's wind.
  fx.field({
    name: 'motes', sprite: 'mote', rate: dust * fx.intensity * (calm ? 0.45 : 1),
    life: [1, 1.5],
    from3d: { shape: 'box', at: [0, tieY * 0.92, 0.1 * k], w: Math.max(1.2, (xR - xL) * 0.98), h: H * 0.55, d: 0.8 * k },
    dir: 0.32, spread: 1.5, speed: [0.1, 0.34], gravity: -0.12, drag: 0.7,
    size: [0.022 * k, 0.052 * k],
    sizeOver: keys([0, 0.25], [0.25, 1], [0.75, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.7, 0.9], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.85,
    flow: { strength: calm ? 0.03 : 0.1, scale: 0.8, scroll: 0.45, z: 0.05 },
    close: closeAll,
  });

  fx.sound('wind', { loop: true, volume: 0.2, pitch: 0.78 });
  fx.sound('whoosh', { at: PERIOD * 0.42, volume: 0.11, pitch: 0.58 });
}

export default defineEffect({
  id: 'ambient.horse-tether',
  title: 'Horse tether swaying between posts',
  category: 'ambient',
  use: 'Place at ground level between two hitching posts to hang a swaying horse tie line and halter in the breeze.',
  find: {
    en: ['horse tether swaying between posts', 'hitching line swaying between two posts', 'horse tie rope in a breeze', 'hitching post tether and halter', 'tied lead rope swaying by stable posts'],
    zh: ['马匹拴绳在两柱间摇摆', '拴马绳随风晃动', '拴马桩和笼头摇摆', '两柱间的马缰绳', '马场拴马绳'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0.16,
  center: [0, 0.62], extent: 2, extentMax: 2.45,
  kind: 'cord', objects: ['posts', 'ground', 'halter'],
  params: {
    span: { default: 3.2, min: 2.4, max: 4.1, about: 'Distance between the two hitching posts in units.' },
    postHeight: { default: 1.95, min: 1.7, max: 2.35, about: 'Height of each timber post.' },
    sag: { default: 0.42, min: 0.18, max: 0.46, about: 'How far the middle of the tether hangs below the tie points.' },
    sway: { default: 0.3, min: 0.1, max: 0.46, about: 'How far the tether and halter swing out of line in the breeze.' },
    ripple: { default: 0.055, min: 0.02, max: 0.075, about: 'Height of the small waves running along the tether.' },
    thickness: { default: 0.125, min: 0.085, max: 0.17, about: 'Thickness of the braided tether rope.' },
    twists: { default: 16, min: 8, max: 28, about: 'Number of turns the bright strand winds around the tether, rounded to a whole number.' },
    gusts: { default: 1, min: 1, max: 3, about: 'Sway cycles per loop, rounded to a whole number.' },
    drop: { default: 0.5, min: 0.3, max: 0.52, about: 'Length of the horse halter hanging below the tether.' },
    dust: { default: 14, min: 4, max: 34, about: 'Dust motes drifting across the yard per second.' },
  },
  variants: {
    stormGust: {
      about: 'A stiff cold squall whips the tether and halter sideways while grey dust streams across the yard.',
      colors: ['#8fa6b8', '#34475e', '#d6ecff', '#ffffff'],
      speed: 1.25, params: { sway: 0.44, ripple: 0.075, sag: 0.46, dust: 30, twists: 12, drop: 0.42 },
    },
    sunnyYard: {
      about: 'A warm golden breeze barely rocks the rope over sunbaked earth in a quiet stable yard.',
      colors: ['#e6b25a', '#7c4826', '#ffe38a', '#fff8e6'],
      speed: 0.8, params: { sway: 0.15, ripple: 0.032, sag: 0.34, drop: 0.51, dust: 26, postHeight: 1.85 },
    },
    heavyTimber: {
      about: 'Tall thick timber posts carry a heavy braided hawser in slow, weighty sway.',
      colors: ['#c98b52', '#5f3820', '#ffd27a', '#fff2cc'],
      speed: 0.72, params: { span: 3.95, postHeight: 2.32, thickness: 0.16, twists: 10, sag: 0.45, sway: 0.22, drop: 0.48 },
    },
    bareLine: {
      about: 'A thick bare tether and its ground shadow sway between the invisible posts in bright dust.',
      colors: ['#8cc9e8', '#2f4d70', '#ffd27a', '#f3fbff'],
      params: { thickness: 0.165, twists: 10, dust: 34, sway: 0.38, sag: 0.28, drop: 0.3 },
      parts: { posts: { off: true }, halter: { off: true } },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
