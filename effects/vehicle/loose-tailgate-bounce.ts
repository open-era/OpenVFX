import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tailgateClank, tailgatePanel, truckBedRear } from '../../shapes/vehicle-loose-tailgate-bounce.ts';

type Params = 'height' | 'bedLength' | 'ajar' | 'swing' | 'bounces' | 'damping' | 'rattle' | 'dust' | 'line';

/** Two seconds: a whole number of drawings at 15 and 12 a second, so the rattle loops cleanly. */
const PERIOD = 2;
/** Seconds into the period when a bump in the road throws the loose gate outward. */
const BUMP = 0.1;
/** Length of the rattling bounce sequence, leaving a quiet stretch around the period boundary. */
const ACTIVE = 1.3;
const RELEASE = 0.45;
/** Hinge pin position in effect units (y up, the truck faces -x). */
const HX = 0.19;
const HY = -0.1;
/** Seconds a slam's clink star stays lit. */
const PULSE = 0.22;

/** Smoothstep between two edges. */
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function buildTailgate(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const height = fx.p.height;
  const bedLength = fx.p.bedLength;
  const line = fx.p.line;
  // A loose hinge never sits quite the same way twice: a little seeded posture and timing per play.
  const rest = Math.max(0, fx.p.ajar + fx.rand.range(-0.025, 0.025));
  const swing = fx.p.swing * (calm ? 0.4 : 1);
  const bounces = Math.max(1, Math.min(5, Math.round(fx.p.bounces)));
  const tau = ACTIVE / bounces;
  const t0 = BUMP + fx.rand.range(-0.02, 0.02);
  const decay = 0.25 * fx.p.damping;
  const weight = (m: number): number => Math.exp(-decay * m);

  // The gate's swing from the rest angle (closed against its loose stop) out to rest + swing * weight, then back.
  const angleAt = (t: number): number => {
    let tt = t % PERIOD;
    if (tt < 0) tt += PERIOD;
    if (tt <= t0 || tt >= t0 + ACTIVE - 1e-9) return rest;
    const local = tt - t0;
    const m = Math.min(bounces - 1, Math.floor(local / tau));
    const inSwing = local - m * tau;
    const s = Math.sin(Math.PI * clamp01(inSwing / tau));
    return rest + swing * weight(m) * Math.pow(Math.max(0, s), 0.82);
  };

  // Each bounce ends in a slap against the frame at the rest angle, weighted by the decay.
  const slams: { t: number; w: number }[] = [];
  for (let m = 1; m <= bounces; m += 1) slams.push({ t: t0 + m * tau, w: weight(m - 1) });

  // Clink star strength: a quick pop at every slap, larger for the first ones.
  const clankAt = (t: number): number => {
    let tt = t % PERIOD;
    if (tt < 0) tt += PERIOD;
    let best = 0;
    for (const slam of slams) {
      const local = tt - slam.t;
      if (local >= 0 && local <= PULSE) {
        const x = local / PULSE;
        const env = smooth(0, 0.2, x) * (1 - smooth(0.24, 1, x));
        best = Math.max(best, slam.w * env);
      }
    }
    return best;
  };

  const closeShow = keys([0, 1], [0.2, 1], [0.34, 0]);
  const closeAlpha = keys([0, 1], [0.2, 1], [0.36, 0]);
  const closeSize = keys([0, 1], [0.22, 1], [0.36, 0]);

  // ---- 1. Truck bed seen from the side: chassis, wheel, ribbed side wall, top rail, rear post and hinge bracket.
  const left = 0.1 - bedLength - 0.05;
  const right = 0.41;
  const bottom = -0.99;
  const top = 0.96;
  const bedCx = (left + right) / 2;
  const bedCy = (bottom + top) / 2;
  const bedW = (right - left) / 2;
  const bedH = (top - bottom) / 2;
  fx.shape(truckBedRear, {
    name: 'bed',
    pos: [bedCx, bedCy],
    size: [bedW, bedH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.2 : 0.65,
    p: { bl: bedLength, lw: line, cx: bedCx, cy: bedCy, show: 1 },
    close: { p: { show: closeShow }, alpha: closeAlpha },
  });

  // ---- 2. The loose tailgate panel, swinging on its hinge; its quad is fitted around the whole reachable sweep.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const maxAng = rest + swing + 0.02;
  for (let i = 0; i <= 12; i += 1) {
    const a = (maxAng * i) / 12;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (const lx of [-0.15, 0.079]) {
      for (const ly of [0, height]) {
        const x = HX + lx * ca + ly * sa;
        const y = HY - lx * sa + ly * ca;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const gateCx = (minX + maxX) / 2;
  const gateCy = (minY + maxY) / 2;
  const gateW = (maxX - minX) / 2 + 0.07;
  const gateH = (maxY - minY) / 2 + 0.07;
  fx.shape(tailgatePanel, {
    name: 'tailgate',
    pos: [gateCx, gateCy],
    size: [gateW, gateH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.2 : 0.65,
    p: {
      hx: HX,
      hy: HY,
      len: height,
      angle: (u) => angleAt(u * PERIOD),
      lw: line,
      cx: gateCx,
      cy: gateCy,
      show: 1,
    },
    close: { p: { show: closeShow }, alpha: closeAlpha },
  });

  // ---- 3. A bright arc sweeping from the rest position out to the gate's top corner, pinched to nothing at rest.
  const swingW = 0.185 * Math.sqrt(n) * (calm ? 0.75 : 1);
  fx.ribbon({
    name: 'swing',
    segments: 16,
    path: (s, u) => {
      const t = u * PERIOD;
      const a1 = angleAt(t);
      const phi = rest + (a1 - rest) * s;
      return [HX + height * Math.sin(phi), HY + height * Math.cos(phi)];
    },
    width: (u) => {
      const t = u * PERIOD;
      const d = clamp01((angleAt(t) - rest) / Math.max(0.05, swing));
      return swingW * Math.sqrt(d);
    },
    taper: (s) => 0.3 + 0.7 * s,
    color: ['accent', 'primary', 'core'],
    alpha: 1,
    glow: flat ? 0.25 : 1,
    close: { size: closeSize, alpha: closeAlpha },
  });

  // ---- 4. Metallic clink star popping at the latch corner whenever the gate slaps the frame.
  fx.shape(tailgateClank, {
    name: 'clank',
    pos: [0.17, 0.87],
    size: (u) => Math.max(0, 0.44 * clankAt(u * PERIOD)),
    color: 'core',
    color2: 'accent',
    glow: flat ? 0.25 : 0.9,
    p: { arms: 6 },
    close: { size: closeSize },
  });

  // ---- 5. Sparks knocked off the loose latch and post at each slap, falling under real gravity.
  if (fx.p.rattle > 0) {
    for (const slam of slams) {
      const count = Math.max(1, Math.round(fx.p.rattle * slam.w)) * n;
      fx.sprites({
        name: 'rattle',
        at: slam.t,
        sprite: 'spark',
        count,
        emit: 0.05,
        life: [0.22, 0.48],
        from: { shape: 'box', w: 0.12, h: 0.5, at: [0.17, 0.62] },
        dir: 0.85,
        spread: 1.7,
        speed: calm ? [1, 2.2] : [1.6, 3.8],
        gravity: 8.5,
        drag: 1.7,
        size: [0.055, 0.095],
        aspect: [1.8, 3.2],
        rot: 'velocity',
        sizeOver: flat
          ? keys([0, 0.5], [0.22, 1], [0.8, 0.55], [1, 0])
          : keys([0, 0.2], [0.14, 1], [1, 0.35]),
        alphaOver: flat ? undefined : keys([0, 0], [0.06, 1], [0.55, 1], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: 1,
        close: { size: keys([0, 1], [0.34, 0]) },
      });
    }
  }

  // ---- 6. Dust shaken off the bed floor beside the hinge with each slap, drifting up and thinning away.
  if (fx.p.dust > 0) {
    for (const slam of slams) {
      const count = Math.max(1, Math.round(fx.p.dust * slam.w)) * n;
      fx.sprites({
        name: 'dust',
        at: slam.t,
        sprite: 'puff',
        count,
        emit: 0.08,
        life: [0.36, 0.56],
        from: { shape: 'box', w: 0.34, h: 0.08, at: [0.16, -0.31] },
        dir: 1.15,
        spread: 1.4,
        speed: calm ? [0.3, 0.8] : [0.5, 1.5],
        gravity: -0.35,
        drag: 2.4,
        size: [0.15, 0.28],
        sizeOver: flat
          ? keys([0, 0.42], [0.32, 1], [0.8, 0.6], [1, 0])
          : keys([0, 0.35], [0.28, 1], [1, 0.85]),
        alpha: flat ? 1 : 0.85,
        alphaOver: flat ? undefined : keys([0, 0], [0.14, 1], [1, 0]),
        color: ['secondary', 'primary'],
        glow: 0.25,
        close: { size: keys([0, 1], [0.34, 0]) },
      });
    }
  }

  // ---- Sounds and a small shake at the slaps. A calm play keeps the sounds and drops the shake.
  for (let i = 0; i < slams.length; i += 1) {
    const slam = slams[i]!;
    fx.sound(i === 0 ? 'heavy' : 'click', { at: slam.t, volume: Math.min(0.9, 0.32 + 0.55 * slam.w), pitch: 1.35 - i * 0.05 });
    if (!calm && slam.w > 0.12) fx.feel({ at: slam.t, shake: 0.13 * slam.w, zoom: 0.012 * slam.w });
  }
}

export default defineEffect({
  id: 'vehicle.loose-tailgate-bounce',
  title: 'Loose tailgate bounce',
  category: 'vehicle',
  kind: 'jolt',
  objects: ['bed', 'tailgate'],
  use: 'Play at the rear corner of a truck bed seen from the side while a loose tailgate bounces and rattles on its bottom hinge over a rough road; stop it when the road smooths out.',
  find: {
    en: ['loose tailgate bounce', 'tailgate bouncing', 'loose truck tailgate', 'pickup tailgate rattle', 'gate rattling on hinges', 'bouncing tailgate', 'loose rear gate', 'truck bed gate'],
    zh: ['松动的卡车尾门弹跳', '尾门晃动', '松动尾门', '皮卡尾门', '后挡板弹跳', '尾门铰链响'],
  },
  events: ['world.quake'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.05,
  extent: 1.9,
  center: [-0.5, 0.05],
  extentMax: 2.2,
  params: {
    height: { default: 1.05, min: 0.85, max: 1.35, about: 'Length of the tailgate panel from its hinge, in units: 0.85 a low gate, 1.35 a tall one.' },
    bedLength: { default: 1.95, min: 1.1, max: 2.6, about: 'Length of the truck bed side wall shown ahead of the gate, in units.' },
    ajar: { default: 0.07, min: 0, max: 0.2, about: 'How far the loose gate hangs open at rest, in radians: 0 for shut flush against the frame, 0.2 hanging wide.' },
    swing: { default: 0.42, min: 0.18, max: 0.62, about: 'How far the gate swings outward on each bounce, in radians.' },
    bounces: { default: 3, min: 1, max: 5, about: 'Slaps of the gate per jolt, rounded to a whole number: 1 is a single hard slam, 5 a longer rattle.' },
    damping: { default: 2.2, min: 0.8, max: 5, about: 'How quickly the later slaps shrink away: 0.8 rings on, 5 settles almost at once.' },
    rattle: { default: 12, min: 0, max: 30, about: 'Metal sparks knocked off the latch at the strongest slap; 0 for none.' },
    dust: { default: 8, min: 0, max: 20, about: 'Dust puffs shaken from the bed floor at the strongest slap; 0 for none.' },
    line: { default: 1, min: 0.6, max: 2, about: 'Weight of the outlines, ribs and panel seams: 0.6 a fine line, 2 a heavy one.' },
  },
  variants: {
    bigRig: {
      about: 'A long heavy hauler with a tall gate on a long bed, slow deep slaps and a thick cloud of dust.',
      colors: ['#9fb3c8', '#3c4b5c', '#ffb347', '#fff3d6'],
      speed: 0.85,
      params: { bedLength: 2.5, height: 1.32, ajar: 0.12, swing: 0.5, bounces: 2, damping: 1.4, rattle: 20, dust: 16 },
    },
    brisk: {
      about: 'A light delivery van with a short low gate chattering in quick small taps and almost no sparks.',
      speed: 1.25,
      params: { bedLength: 1.25, height: 0.86, ajar: 0.04, swing: 0.34, bounces: 5, damping: 2.6, rattle: 7, dust: 4 },
    },
    rusted: {
      about: 'A rusty farm truck in warm rust colours whose loose gate hangs wide and flops through long dusty bounces.',
      colors: ['#c96a3a', '#6e3320', '#ffd08a', '#ffe9c9'],
      params: { ajar: 0.18, swing: 0.58, bounces: 4, damping: 1.5, rattle: 16, dust: 18, height: 1.15 },
    },
    mini: {
      about: 'A tiny pickup drawn at toy size, bouncing briskly with a short bed and a handful of sparks.',
      scale: 0.62,
      params: { bedLength: 1.3, height: 0.9, swing: 0.42, bounces: 3, damping: 2, rattle: 9, dust: 6 },
    },
  },
  build(fx) {
    buildTailgate(fx, false);
  },
  reduced(fx) {
    buildTailgate(fx, true);
  },
});
