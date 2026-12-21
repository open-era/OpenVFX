import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { frogBody, frogLimb } from '../../shapes/frog-somersault.ts';

type Strand = {
  phase: number;
  wobblePhase: number;
  slip: number;
  bulge: number;
  loops: number;
  harm: number;
  behind: boolean;
};

function build(fx: Fx) {
  const { size: frogSize, height, distance, flips, strands, coils, splash, droplets, spread } = fx.p as Record<
    'size' | 'height' | 'distance' | 'flips' | 'strands' | 'coils' | 'splash' | 'droplets' | 'spread', number>;

  const k = Math.sqrt(fx.intensity);
  const s = frogSize * k;
  const side = fx.rand.sign();
  const calm = fx.reduced ? 0.55 : 1;

  const air = 1.08;
  const settleDur = 0.62;
  const bodyDur = air + settleDur;
  const tangleDur = 1.86;
  const restY = 0.94 * s;
  const arc = height * s * calm;
  const landX = side * distance * s * calm;

  const center = (t: number): [number, number] => {
    const q = clamp01(t / air);
    const x = landX * q;
    if (t <= air) return [x, restY + arc * 4 * q * (1 - q)];
    const st = clamp01((t - air) / settleDur);
    const dip = Math.sin(Math.PI * clamp01(st * 1.5)) * 0.10 * s;
    return [x, restY - dip];
  };

  const turnAt = (t: number): number => {
    const u = clamp01(t / air);
    return -side * TAU * flips * (u * 0.55 + ease.smooth(u) * 0.45);
  };

  const tuckAt = (t: number): number => {
    const q = clamp01(t / air);
    return t <= air ? Math.sin(Math.PI * q) ** 1.1 : 0;
  };

  const stAt = (t: number): number => clamp01((t - air) / settleDur);
  const squashY = keys([0, 1], [0.18, 0.66], [0.42, 1.05], [0.62, 0.98], [1, 1]);
  const squashX = keys([0, 1], [0.18, 1.22], [0.42, 0.97], [0.62, 1.01], [1, 1]);
  const bodyFade = (u: number) => clamp01((bodyDur - u * bodyDur) / 0.26);

  const spl = splash * k;
  const shadowOwn = fx.recoloured('shadow', true);

  // Ground shadow that shrinks as the frog climbs and peels out with it at the end.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: bodyDur, glow: 0,
    pos: u => [center(u * bodyDur)[0], 0],
    size: u => {
      const t = u * bodyDur;
      const lift = t <= air ? Math.sin(Math.PI * clamp01(t / air)) : 0;
      const pulse = t > air ? Math.sin(Math.PI * clamp01((t - air) / 0.22)) : 0;
      return 0.74 * s * (1 - 0.52 * lift) * (1 + 0.24 * pulse);
    },
    color: shadowOwn ? 'primary' : 'dark',
    color2: shadowOwn ? 'secondary' : 'dark',
    alpha: u => 0.5 * clamp01((bodyDur - u * bodyDur) / 0.3),
    p: { radius: 0.86, hole: -0.1, bloom: 0 },
  });

  // Landing ripple on the ground plane.
  fx.shape(ring, {
    name: 'splash', space: 'ground', at: air, dur: 0.74, glow: 0.35,
    pos: [landX, 0],
    size: spl * 1.7,
    color: 'primary', color2: 'core',
    alpha: u => clamp01((1 - u) / 0.22),
    p: {
      radius: u => 0.08 + 0.54 * ease.outCubic(u),
      width: u => 0.14 * (1 - 0.85 * u) + 0.02,
      bloom: 0.5,
    },
  });
  fx.shape(ring, {
    name: 'splash', space: 'ground', at: air + 0.09, dur: 0.6, glow: 0.3,
    pos: [landX, 0],
    size: spl * 1.45,
    color: 'secondary', color2: 'core',
    alpha: u => clamp01((1 - u) / 0.25),
    p: {
      radius: u => 0.08 + 0.54 * ease.outCubic(u),
      width: u => 0.11 * (1 - 0.8 * u) + 0.02,
      bloom: 0.45,
    },
  });

  // The tangled cords that wrap the frog.
  const nStrands = Math.max(1, Math.round(strands));
  const loopR = (0.88 + 0.04 * coils) * s;
  const tangleW = 0.075 * s;
  const list: Strand[] = [];
  for (let j = 0; j < nStrands; j += 1) {
    list.push({
      phase: fx.rand.range(0, TAU),
      wobblePhase: fx.rand.range(0, TAU),
      slip: fx.rand.range(0.55, 1.05) * (j % 2 ? 1 : -1),
      bulge: fx.rand.range(0.86, 1.08),
      loops: coils * fx.rand.range(0.76, 1.34),
      harm: fx.rand.range(0.7, 1.4),
      behind: j % 3 !== 2,
    });
  }
  const addLoop = (st: Strand) => {
    fx.ribbon({
      name: 'tangle', at: 0, dur: tangleDur, segments: 26,
      width: u => tangleW * ease.outCubic(clamp01(u / 0.07)) * clamp01((1 - u) / 0.22),
      taper: q => 0.25 + 0.75 * Math.sin(Math.PI * q) ** 0.45,
      color: st.behind
        ? ['secondary', 'accent', 'primary', 'accent', 'secondary']
        : ['primary', 'accent', 'secondary', 'accent', 'primary'],
      glow: 0.2,
      path: (q, u) => {
        const t = u * tangleDur;
        const [cx, cy] = center(t);
        const drop = ease.smooth(clamp01((t - air) / 0.4));
        const frameA = turnAt(t) * 0.88 + st.slip * t * calm;
        const phi = TAU * st.loops * q + st.phase;
        const wob = 1 + 0.20 * calm * Math.sin(TAU * (0.9 + 0.25 * st.harm) * t + st.wobblePhase);
        const curl = 0.88 + 0.20 * Math.sin(phi * 1.5 + st.wobblePhase + 2.1 * t * calm);
        const rr = loopR * st.bulge * wob * curl * (1 + 0.10 * drop);
        const lx = Math.cos(phi) * rr + loopR * 0.18 * Math.sin(TAU * 0.7 * t * calm + st.phase);
        const ly = Math.sin(phi) * rr * (0.82 - 0.42 * drop) + loopR * 0.16 * Math.cos(TAU * 0.55 * t * calm + st.wobblePhase);
        const c = Math.cos(frameA);
        const sn = Math.sin(frameA);
        const ex = cx + 0.16 * s * drop * Math.cos(st.phase);
        const gy = cy * (1 - drop) + (0.17 + 0.06 * Math.sin(st.phase)) * s * drop;
        return [ex + lx * c - ly * sn, gy + lx * sn + ly * c];
      },
    });
  };
  const streamPhase = fx.rand.range(0, TAU);
  const streamPhase2 = fx.rand.range(0, TAU);
  const streamW = 0.075 * s;
  const addStreamer = () => {
    fx.ribbon({
      name: 'tangle', at: 0, dur: tangleDur, segments: 28,
      width: u => streamW * ease.outCubic(clamp01(u / 0.08)) * clamp01((1 - u) / 0.24),
      taper: q => 0.35 + 0.65 * Math.sin(Math.PI * q) ** 0.5,
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      glow: 0.2,
      path: (q, u) => {
        const t = u * tangleDur;
        const ts = Math.max(0, t - 0.62 * (1 - q));
        const [bx, by] = center(Math.min(ts, bodyDur));
        const amp = 0.17 * s * calm * (0.35 + 0.65 * Math.sin(Math.PI * q));
        const a1 = TAU * 2.6 * q + streamPhase + 3.4 * t * calm;
        const a2 = TAU * 2.1 * q + streamPhase2 - 2.8 * t * calm;
        return [bx + amp * Math.sin(a1), by + amp * Math.cos(a2)];
      },
    });
  };

  for (const st of list) if (st.behind) addLoop(st);
  addStreamer();

  // The articulated frog: far limbs, body, then near limbs.
  const limbPose = (t: number, hx: number, hy: number, rel: number, half: number, lean: number) => {
    const [cx, cy] = center(t);
    const a = turnAt(t);
    const rot = a + rel + lean;
    const hipLocal = -0.60 * half;
    return {
      pos: [
        cx + (Math.cos(a) * hx - Math.sin(a) * hy) * s - Math.cos(rot) * hipLocal,
        cy + (Math.sin(a) * hx + Math.cos(a) * hy) * s - Math.sin(rot) * hipLocal,
      ] as [number, number],
      rot,
    };
  };
  const addLimb = (hind: boolean, far: boolean) => {
    const half = (hind ? 0.78 : 0.48) * s;
    const hx = hind ? -0.34 : 0.24;
    const hy = hind ? -0.12 : -0.06;
    const lean = far ? (hind ? 0.16 : 0.22) : 0;
    const relBase = hind ? -0.86 : -1.25;
    const relTuck = hind ? 0.40 : 0.45;
    const relAt = (t: number) => relBase + (relTuck - relBase) * tuckAt(t);
    fx.shape(frogLimb, {
      name: 'frog', at: 0, dur: bodyDur, glow: 0.12,
      pos: u => limbPose(u * bodyDur, hx, hy, relAt(u * bodyDur), half, lean).pos,
      rot: u => limbPose(u * bodyDur, hx, hy, relAt(u * bodyDur), half, lean).rot,
      size: half,
      color: far ? 'secondary' : 'primary',
      color2: far ? 'primary' : 'secondary',
      color3: 'accent',
      alpha: bodyFade,
      p: {
        thick: hind ? 0.34 : 0.25,
        knee: u => (hind ? 0.42 : 0.28) + (hind ? 0.42 : 0.32) * tuckAt(u * bodyDur),
        web: hind ? 0.85 : 0.5,
      },
    });
  };
  addLimb(true, true);
  addLimb(false, true);
  fx.shape(frogBody, {
    name: 'frog', at: 0, dur: bodyDur, glow: 0.12,
    pos: u => center(u * bodyDur),
    rot: u => turnAt(u * bodyDur),
    size: [
      u => squashX(stAt(u * bodyDur)) * 1.02 * s,
      u => squashY(stAt(u * bodyDur)) * 0.92 * s,
    ],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: bodyFade,
    p: {
      tuck: u => tuckAt(u * bodyDur),
      throat: u => 0.15 + 0.25 * tuckAt(u * bodyDur),
    },
  });
  addLimb(false, false);
  addLimb(true, false);
  for (const st of list) if (!st.behind) addLoop(st);

  // Splash crown on the floor: a solid 3D torus on 3D hosts, a ring shape elsewhere.
  fx.mesh({
    name: 'splash', geometry: 'ring3', at: air, dur: 0.8, pos: [landX, 0, 0],
    size: u => spl * (0.55 + 0.75 * ease.outCubic(clamp01(u / 0.5))) * (1 - ease.inCubic(clamp01((u - 0.42) / 0.58))),
    variation: 0.12, color: 'primary', color2: 'secondary', color3: 'core',
    emissive: 0.35, rim: 0.55,
    alpha: 1,
    fallback: {
      shape: ring,
      spec: {
        name: 'splash', at: air, dur: 0.8,
        size: spl * 1.45,
        color: 'primary', color2: 'core',
        alpha: u => 1 - clamp01((u - 0.7) / 0.3),
        p: {
          radius: u => 0.08 + 0.54 * ease.outCubic(u),
          width: u => 0.16 * (1 - 0.8 * u) + 0.02,
          bloom: 0.45,
        },
      },
    },
  });

  // Water droplets flung up in a 3D fan from the landing point.
  fx.field({
    name: 'droplets', sprite: 'mote', at: air, count: droplets * fx.intensity, emit: 0.06,
    from3d: { shape: 'sphere', at: [landX, 0.10 * s, 0], r: 0.20 * s },
    from: { shape: 'disc', at: [landX, 0.10 * s], r: 0.20 * s },
    dir: Math.PI / 2, spread,
    speed: [1.9 * k, 4.5 * k], gravity: 7.4, drag: 0.9,
    life: [0.34, 0.64], size: [0.030 * s, 0.070 * s], sizeOver: u => 1 - 0.6 * u * u,
    color: ['core', 'primary', 'secondary'], glow: 0.45,
    alphaOver: u => 1 - u * u * u,
  });

  // Mud flecks kicked out across the ground around the splash.
  fx.field({
    name: 'flecks', sprite: 'shard', at: air, count: Math.max(4, Math.round(droplets * 0.4)) * fx.intensity, emit: 0.05,
    from3d: { shape: 'box', at: [landX, 0.07 * s, 0], w: 0.62 * s, h: 0.06 * s, d: 0.42 * s },
    from: { shape: 'box', at: [landX, 0.07 * s], w: 0.62 * s, h: 0.06 * s },
    dir: Math.PI / 2, spread: spread * 1.15,
    speed: [1.4 * k, 3.6 * k], gravity: 8.2, drag: 0.5,
    life: [0.30, 0.56], size: [0.022 * s, 0.046 * s], aspect: [1.4, 2.3], spin: [-9, 9],
    sizeOver: u => 1 - u * u,
    color: ['secondary', 'primary', 'accent'], glow: 0,
    alphaOver: u => 1 - u * u * u,
  });

  fx.light({
    name: 'splash', at: air, color: 'primary', radius: 2.2 * spl, pos: [landX, 0.25 * s],
    intensity: u => 0.8 * (1 - u) * (1 - u),
  });
  fx.feel({ at: air, shake: 0.16, zoom: 0.02, hitstop: 16 });
  fx.sound('whoosh', { at: 0.02, pitch: 1.12, volume: 0.45 });
  fx.sound('splash', { at: air, pitch: 1.08, volume: 0.55 });
  fx.sound('pop', { at: air + 0.03, pitch: 0.82, volume: 0.28 });
}

export default defineEffect({
  id: 'nature.tangled-frog-somersault',
  title: 'Tangled frog somersault',
  category: 'nature',
  use: 'Play when a frog character leaps, somersaults and lands in a tangle of cords, or as a playful jump effect for a pond creature.',
  find: {
    en: ['tangled frog somersault', 'frog somersault', 'frog flip', 'tangled frog leap', 'tumbling frog'],
    zh: ['缠绕的青蛙翻筋斗', '青蛙翻跟头', '青蛙翻滚', '缠住的青蛙空翻'],
  },
  events: ['jump', 'land', 'water.splash'],
  timing: 'once',
  duration: 2,
  center: [0, 1.55],
  extent: 3.0,
  extentMax: 4.9,
  kind: 'figure',
  objects: ['frog'],
  params: {
    size: { default: 1, min: 0.75, max: 1.25, about: 'Scale of the frog and the tangle around it.' },
    height: { default: 1.9, min: 0.9, max: 2.6, about: 'Height of the leaping arc in units.' },
    distance: { default: 1.05, min: 0.25, max: 1.5, about: 'Horizontal travel of the somersault in units.' },
    flips: { default: 1, min: 1, max: 2, about: 'Full somersaults turned in the air.' },
    strands: { default: 4, min: 3, max: 6, about: 'Tangled cords wrapped around the frog.' },
    coils: { default: 1.7, min: 1, max: 2.6, about: 'Loops each cord winds around the frog.' },
    splash: { default: 1, min: 0.5, max: 1.4, about: 'Reach of the landing ripple and splash crown.' },
    droplets: { default: 26, min: 8, max: 52, about: 'Water droplets thrown up at the landing.' },
    spread: { default: 1.5, min: 0.5, max: 2.4, about: 'Fan width of the landing splash in radians.' },
  },
  variants: {
    pond: {
      about: 'A low, long leap into a broad splash with heavy tangled cords, for a frog belly-flopping into a pond.',
      colors: ['#2f9e44', '#0b6b3a', '#d8f3a5'],
      params: { height: 1.1, distance: 1.4, coils: 2.4, splash: 1.35, droplets: 40, spread: 2.1, size: 0.95 },
    },
    highDive: {
      about: 'A high double somersault with a neat narrow splash, for a showy trick jump.',
      colors: ['#1c7ed6', '#0b4a8f', '#c5f6ff'],
      params: { height: 2.5, distance: 0.55, flips: 2, strands: 5, coils: 1.2, splash: 0.7, droplets: 18, spread: 0.9, size: 1.05 },
    },
    tinyHop: {
      about: 'A miniature hop with tight coils and a small splash, for a small creature jumping in place.',
      colors: ['#e8590c', '#8f3a0a', '#ffe066'],
      params: { size: 0.78, height: 0.95, distance: 0.4, flips: 1, strands: 3, coils: 2.4, splash: 0.55, droplets: 12, spread: 1.0 },
    },
  },
  build,
  reduced: build,
});
