import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

const DURATION = 2.8;
/** Height of the tangle centre above the floor origin, in effect units. */
const CY = 1.15;
/** Perspective focal distance that projects the 3D strands into the 2D view. */
const FOCUS = 4.5;
/** Seconds for the strands to whip out and wrap around the tangle. */
const T_GROW = 0.62;
const T_BACK0 = 2.06;
const T_BACK = 0.62;
/** Finite difference step for the highlight ribbon's tangent. */
const EPS = 0.008;
/** Mesh height of a falling crystal that lands on the tangle's 2D centre in the floor view. */
const FALL_H = CY / 0.866;

type Knob = 'strands' | 'radius' | 'thickness' | 'coilTurns' | 'twistStripes' | 'spin' | 'glints' | 'crystals' | 'dust';

interface Strand {
  dir: number;
  phase: number;
  tilt: number;
  tiltDrift: number;
  yaw: number;
  precess: number;
  phaseR: number;
  lobes: number;
  scale: number;
  lay: number;
  colour: readonly Role[];
}

const PALETTES: readonly (readonly Role[])[] = [
  ['primary', 'accent', 'secondary'],
  ['accent', 'secondary', 'primary'],
  ['secondary', 'primary', 'accent'],
  ['primary', 'secondary', 'accent'],
  ['accent', 'primary', 'secondary'],
];

function build(fx: Fx<Knob>): void {
  const { strands, radius, thickness, coilTurns, twistStripes, spin, glints, crystals, dust } = fx.p as Record<Knob, number>;
  const calm = Boolean(fx.reduced);
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const W = thickness * k;
  const n = Math.max(1, Math.round(strands));
  const tw = Math.max(1, Math.round(twistStripes));
  const drive = (calm ? 0.25 : 1) * spin;
  const lightDim = fx.look.backdrop === 'light' ? 0.55 : 1;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const growAt = (t: number): number => ease.outCubic(clamp01(t / T_GROW));
  const backAt = (t: number): number => ease.inOut(clamp01((t - T_BACK0) / T_BACK));
  const head = (u: number): number => growAt(u * DURATION);
  const tail = (u: number): number => backAt(u * DURATION);
  const envAt = (u: number): number => growAt(u * DURATION) * (1 - backAt(u * DURATION));
  const pulseAt = (t: number): number => Math.exp(-Math.pow((t - 0.16) / 0.18, 2));

  // Each strand is designed in space: a coil wrapped on a tilted ring that precesses and wobbles around
  // the tangle centre. The 2D paths are its perspective projection; the tilt, yaw and depth are seeded per play.
  const list: Strand[] = [];
  for (let i = 0; i < n; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    list.push({
      dir,
      phase: fx.rand.range(0, TAU),
      tilt: -0.95 + (1.9 * (i + 0.5)) / n + fx.rand.range(-0.18, 0.18),
      tiltDrift: fx.rand.range(0.18, 0.34),
      yaw: fx.rand.range(0, TAU),
      precess: fx.rand.range(0.7, 1.5) * dir,
      phaseR: fx.rand.range(0, TAU),
      lobes: 1 + (i % 3) * 0.5,
      scale: fx.rand.range(0.74, 1),
      lay: fx.rand.range(0, TAU),
      colour: PALETTES[i % PALETTES.length] as readonly Role[],
    });
  }

  const local3 = (st: Strand, s: number, t: number): [number, number, number] => {
    const theta = TAU * coilTurns * s * st.dir + st.phase + st.dir * drive * 1.8 * t;
    const env = 0.16 + 0.84 * Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.62);
    const rad = R * st.scale * env * (0.76 + 0.24 * Math.sin(TAU * 1.5 * st.lobes * s + st.phaseR + 2.4 * drive * t));
    const x = rad * Math.cos(theta);
    const y = rad * Math.sin(theta);
    const tilt = st.tilt + st.tiltDrift * Math.sin(1.25 * drive * t + st.phaseR);
    const y1 = y * Math.cos(tilt);
    const z1 = y * Math.sin(tilt);
    const yaw = st.yaw + st.precess * drive * 1.5 * t + 0.35 * drive * Math.sin(1.4 * t + st.phaseR);
    const cb = Math.cos(yaw);
    const sb = Math.sin(yaw);
    const x2 = x * cb + z1 * sb;
    const z2 = -x * sb + z1 * cb;
    const yy = y1 + 0.1 * R * Math.sin(TAU * 1.1 * s + st.phase + 2.1 * drive * t);
    return [x2, yy, z2];
  };

  const point = (st: Strand, s: number, t: number): [number, number] => {
    const [x, y, z] = local3(st, s, t);
    const persp = FOCUS / (FOCUS - z);
    return [x * persp, CY + y * persp];
  };

  // 1. The tangling sugar strands: glossy pink ropes that whip out of the core, wrap and cross, then reel in.
  const segMain = 32;
  const segSheen = Math.min(28, Math.max(14, Math.round(tw * 2)));
  for (let i = 0; i < list.length; i += 1) {
    const st = list[i] as Strand;
    const pathMain = (s: number, u: number): [number, number] => point(st, s, u * DURATION);
    fx.ribbon({
      name: 'strands', segments: segMain, color: st.colour, width: W, head, tail, glow: 0.26,
      taper: (q) => 0.2 + 0.8 * Math.pow(Math.max(0, Math.sin(Math.PI * q)), 0.5),
      path: pathMain,
    });

    // The candy-cane gloss: a pale ribbon that snakes around the rope in a fixed twist, alternating its width.
    let uSheen = 0;
    const twistAt = (s: number): number => TAU * tw * s + st.lay;
    const pathSheen = (s: number, u: number): [number, number] => {
      uSheen = u;
      const t = u * DURATION;
      const a = point(st, Math.max(0, s - EPS), t);
      const b = point(st, Math.min(1, s + EPS), t);
      const c = point(st, s, t);
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const len = Math.hypot(tx, ty) || 1;
      const off = W * 0.34 * Math.sin(twistAt(s));
      return [c[0] - (ty / len) * off, c[1] + (tx / len) * off];
    };
    fx.ribbon({
      name: 'sheen', segments: segSheen, color: 'core', width: W * 0.46, head, tail, glow: 0.65,
      taper: (q) => {
        const s = tail(uSheen) + q * (head(uSheen) - tail(uSheen));
        return 0.08 + 0.92 * Math.pow(0.5 + 0.5 * Math.cos(twistAt(s)), 1.5);
      },
      path: pathSheen,
    });
  }

  // 2. Sugar crystals shed off the tangle: small faceted chunks that tumble down to the floor.
  const crystalCount = Math.round(crystals * fx.intensity);
  if (crystalCount > 0) {
    const fallCount = Math.max(1, Math.round(crystalCount * 0.6));
    const restCount = Math.max(1, Math.round(crystalCount * 0.5));
    fx.mesh({
      name: 'crystals', geometry: 'shards', at: 0.24, dur: 0.86, count: fallCount,
      pos: [0, 0, FALL_H],
      radius: (u) => (0.14 + 0.5 * ease.outCubic(clamp01(u / 0.35))) * R,
      size: (u) => {
        const base = (0.098 + 0.03 * R) * (1.08 - 0.08 * u);
        return base * (1 - ease.inCubic(clamp01((u - 0.88) / 0.12)));
      },
      speed: 0.16 * R, lift: 0.45, gravity: 5.6, spin: 5.5, variation: 0.35,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0.3,
      fallback: {
        shape: disc,
        spec: {
          name: 'crystals', at: 0.24, dur: 0.86, pos: [0, CY], color: 'accent', color2: 'primary',
          size: (u) => (0.5 * R + 0.12) * (0.4 + 0.6 * Math.sin(Math.PI * clamp01(u))),
          alpha: 0.75,
          p: { radius: 0.7, hole: -0.1 },
        },
      },
    });
    fx.mesh({
      name: 'crystals', geometry: 'shards', at: 0.42, dur: 2.24, count: restCount,
      pos: [0, 0, 0.03],
      radius: (u) => (0.3 + 0.54 * ease.outCubic(clamp01(u / 0.5))) * R,
      size: (u) => {
        const base = 0.084 + 0.022 * R;
        const rise = 0.35 + 0.65 * ease.outCubic(clamp01(u / 0.14));
        return base * rise * (1 - ease.inCubic(clamp01((u - 0.86) / 0.14)));
      },
      speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0.45,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.6, emissive: 0.26,
      fallback: {
        shape: ring,
        spec: {
          name: 'crystals', at: 0.42, dur: 2.24, pos: [0, 0], color: 'accent', color2: 'primary',
          size: (u) => (0.82 + 0.26 * ease.outCubic(clamp01(u / 0.5))) * R * (1 - ease.inCubic(clamp01((u - 0.86) / 0.14))),
          alpha: 0.8,
          p: { radius: (u) => 0.18 + 0.72 * ease.outCubic(clamp01(u / 0.6)), width: 0.12 },
        },
      },
    });
  }

  // 3. Fine sugar dust drifting through the volume around the tangle (from3d so 3D hosts get the full cloud).
  const dustCount = Math.round(dust * fx.intensity);
  if (dustCount > 0) {
    fx.field({
      name: 'dust', sprite: 'mote', count: dustCount, at: 0.12, dur: 2.36, emit: 1.5,
      life: [0.55, 1.05],
      from: { shape: 'disc', r: 0.6 * R, at: [0, CY] },
      from3d: { shape: 'sphere', r: 0.62 * R, at: [0, CY, 0] },
      speed: [0.08 * R, 0.42 * R], drag: 1.7, gravity: 0.42,
      flow: { strength: 0.16 * R, scale: 0.55 * R, scroll: 0.9, z: 0.12 },
      size: [0.028 * k, 0.062 * k], sizeOver: keys([0, 0.5], [0.2, 1], [1, 0.42]),
      color: ['secondary', 'primary', 'accent'],
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.8], [1, 0]), glow: 0.55,
    });
  }

  // 4. Twinkling sugar glints scattered through the tangle.
  const glintCount = Math.round(glints * fx.intensity);
  if (glintCount > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', count: glintCount, at: 0.22, dur: 2.2, emit: 1.62,
      life: [0.3, 0.6],
      from: { shape: 'disc', r: 0.78 * R, at: [0, CY] },
      speed: [0.06 * R, 0.32 * R], drag: 1.6,
      size: [0.055 * k, 0.13 * k], sizeOver: keys([0, 0.35], [0.2, 1], [0.55, 0.9], [1, 0.28]),
      aspect: [0.85, 1.25], rot: [0, TAU], spin: [-2.4, 2.4],
      color: ['primary', 'accent', 'secondary'],
      alphaOver: keys([0, 0], [0.18, 1], [0.55, 0.85], [1, 0]), glow: 0.9, depth: 1.1 * R,
    });
  }

  // 5. A pool of pink sugar light spilled on the floor below the tangle (ground layer).
  const poolGrow = (t: number): number => 0.5 + 0.5 * ease.outCubic(clamp01(t / 0.7));
  const poolFade = (t: number): number => 1 - ease.inOut(clamp01((t - T_BACK0) / T_BACK));
  const flatPoolX = (u: number): number => {
    const t = u * DURATION;
    return (0.62 * R + 0.26) * poolGrow(t) * poolFade(t);
  };
  const flatPoolY = (u: number): number => {
    const t = u * DURATION;
    return (0.34 * R + 0.14) * poolGrow(t) * poolFade(t);
  };
  const softPoolX = (u: number): number => {
    const t = u * DURATION;
    return (0.66 * R + 0.28) * (0.62 + 0.38 * poolGrow(t)) * (0.45 + 0.55 * poolFade(t));
  };
  const softPoolY = (u: number): number => {
    const t = u * DURATION;
    return (0.4 * R + 0.18) * (0.62 + 0.38 * poolGrow(t)) * (0.45 + 0.55 * poolFade(t));
  };
  if (flat) {
    // Flat styles draw a crisp disc that grows and shrinks by size: no half-transparent checkerboard.
    fx.shape(disc, {
      name: 'glow', space: 'ground', pos: [0, 0],
      size: [flatPoolX, flatPoolY],
      color: 'secondary', color2: 'primary', glow: 0.35, alpha: 0.62,
      p: { radius: (u) => poolGrow(u * DURATION) * poolFade(u * DURATION), hole: -0.1, bloom: 0.7 },
    });
  } else {
    fx.shape(glow, {
      name: 'glow', space: 'ground', pos: [0, 0],
      size: [softPoolX, softPoolY],
      color: 'secondary', color2: 'primary', glow: 0.5,
      alpha: (u) => {
        const t = u * DURATION;
        return 0.46 * ease.outCubic(clamp01(t / 0.5)) * poolFade(t);
      },
      p: { radius: 1, power: 2.1 },
    });
  }

  // 6. Soft halo and point light at the tangle in soft styles; flat styles get the pool and glints instead.
  if (soft) {
    fx.shape(glow, {
      name: 'glow', pos: [0, CY],
      size: () => 1.05 * R + 0.22,
      color: 'primary', color2: 'core', glow: 0.45,
      alpha: (u) => {
        const t = u * DURATION;
        const f = 1 - ease.inOut(clamp01((t - T_BACK0) / T_BACK));
        return (0.12 + 0.4 * pulseAt(t)) * envAt(u) * f * lightDim;
      },
      p: { radius: 1, power: 1.9 },
    });
  }
  fx.light({
    name: 'glow', pos: [0, CY], color: 'accent', radius: 2.1 * R + 0.4,
    intensity: (u) => {
      const t = u * DURATION;
      return (0.35 + 0.75 * pulseAt(t)) * envAt(u);
    },
  });

  fx.sound('pop', { at: 0.02, pitch: 1.25, volume: 0.35 });
  fx.sound('whoosh', { at: 0.08, pitch: 1.2, volume: 0.3 });
  fx.sound('sparkle', { at: 0.35, volume: 0.42 });
  fx.sound('shimmer', { at: 1.15, volume: 0.3 });
  fx.sound('sweep', { at: T_BACK0, pitch: 1.35, volume: 0.22 });
}

export default defineEffect({
  id: 'liquid.pink-sugar-tangle',
  title: 'Tangling pink sugar strands',
  category: 'liquid',
  kind: 'cord',
  objects: [],
  use: 'Play it at a candy spell, a sweet trap or a sugar prop: glossy pink pulled-sugar strands whip out, coil and tangle around each other above a pooled pink glow while crystals tumble to the floor.',
  find: {
    en: ['tangling pink sugar strands', 'pink sugar tangle', 'tangled candy threads', 'spinning sugar strands', 'coiling pink taffy', 'sugar strand knot', 'cotton candy tangle'],
    zh: ['缠结的粉色糖丝', '粉色糖丝缠绕', '糖果丝纠缠', '粉色糖线打结', '糖丝团'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.45,
  center: [0, 0.68],
  params: {
    strands: { default: 5, min: 3, max: 6, about: 'Number of sugar strands that whip out and tangle.' },
    radius: { default: 1, min: 0.7, max: 1.45, about: 'Reach of the tangle from its centre, in units.' },
    thickness: { default: 0.15, min: 0.08, max: 0.24, about: 'Width of each pulled-sugar strand, in units.' },
    coilTurns: { default: 2, min: 1, max: 3, about: 'How many times each strand wraps around the tangle.' },
    twistStripes: { default: 9, min: 4, max: 16, about: 'Number of glossy candy-twist stripes along each strand.' },
    spin: { default: 1, min: 0.4, max: 1.8, about: 'How fast the tangle turns and precesses.' },
    glints: { default: 16, min: 0, max: 32, about: 'Sparkling sugar glints twinkling in the tangle: 0 for none.' },
    crystals: { default: 10, min: 0, max: 20, about: 'Sugar crystal chunks shed off the strands onto the floor: 0 for none.' },
    dust: { default: 44, min: 0, max: 88, about: 'Fine sugar dust motes drifting around the tangle: 0 for none.' },
  },
  variants: {
    cottonCandy: {
      about: 'Airy spun cotton candy: more, thicker strands in pastel pink and sky blue, with a slow drift and plenty of dust.',
      colors: ['#ff8fd0', '#9a6bff', '#59c8f0', '#ffe6f7'],
      params: { strands: 6, coilTurns: 1.5, spin: 0.6, radius: 1.15, thickness: 0.2, dust: 76, glints: 22, crystals: 6 },
    },
    taffyPull: {
      about: 'Thick slow pulled taffy: a few broad, warm strands coiling lazily with fewer glints and crystals.',
      colors: ['#ff78b4', '#b02662', '#ffb347', '#fff2e2'],
      params: { strands: 4, thickness: 0.24, radius: 0.88, coilTurns: 1.5, twistStripes: 5, spin: 0.55, glints: 8, dust: 20, crystals: 5 },
    },
    rockCandy: {
      about: 'Glassy rock candy: slimmer violet-pink strands twisted fast, with lots of sharp glints and heavy crystal fallout.',
      colors: ['#ff7fc9', '#6b2bd6', '#7fe0ff', '#f7ecff'],
      params: { strands: 6, thickness: 0.11, coilTurns: 2.5, twistStripes: 14, spin: 1.55, glints: 28, crystals: 20, dust: 30 },
    },
    snap: {
      about: 'A quick, tight little whip of strands that snaps in and out in a flash.',
      colors: ['#ff5fa8', '#7a1f5c', '#ffcf5c', '#fff5f7'],
      params: { strands: 4, radius: 0.75, thickness: 0.12, coilTurns: 3, spin: 1.8, glints: 12, crystals: 4, dust: 24 },
      speed: 1.3,
    },
    sugarDrift: {
      about: 'Loose spun sugar threads drifting slowly: a few wide thin strands with no crystals and a cloud of twinkling glints and sugar dust.',
      colors: ['#ffb8ec', '#ff6fcf', '#a6eaff', '#fff7ff'],
      params: { strands: 3, radius: 1.45, thickness: 0.08, coilTurns: 1, twistStripes: 16, spin: 0.4, glints: 32, crystals: 0, dust: 88 },
      speed: 0.7,
      glow: 1.6,
      particleSize: 2,
    },
  },
  build,
  reduced(fx) {
    build(fx);
  },
});
