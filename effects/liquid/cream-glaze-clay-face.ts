import { clamp01, defineEffect, fade } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glazeFace, glazePool } from '../../shapes/cream-glaze-face.ts';

type P = 'stature' | 'girth' | 'coat' | 'pour' | 'tongues' | 'gloss' | 'drips' | 'pool';

const DUR = 3.0;
/** Wall-clock time when the pour lands and the glaze starts to sweep down the face. */
const T0 = 0.1;
/** Design-space height of the crown and of the neck edge the coat stops at. */
const CROWN = 2.34;
const COAT_END = 0.66;
const FRONT_TOP = 2.44;
const FRONT_BOTTOM = 0.60;

const ss = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Radius of the sculpted clay bust at design height y, matching the lathe profile and the painted shape. */
function bustR(y: number): number {
  let r = mix(0.74, 0.28, ss(0.34, 0.66, y));
  r = mix(r, 0.255, ss(0.58, 0.86, y));
  r = mix(r, 0.565, ss(0.86, 1.42, y));
  r = mix(r, 0.49, ss(1.84, 2.16, y));
  r = mix(r, 0.0, ss(2.16, 2.34, y));
  return Math.max(r, 0);
}

function headProfile(g: number): readonly Vec2[] {
  const ys = [0, 0.14, 0.3, 0.48, 0.64, 0.8, 0.94, 1.08, 1.24, 1.44, 1.68, 1.9, 2.08, 2.22];
  const pts: Vec2[] = ys.map((y) => [bustR(y) * g, y]);
  pts.push([0, CROWN]);
  return pts;
}

function coatProfile(g: number): readonly Vec2[] {
  const ys = [COAT_END, 0.78, 0.94, 1.08, 1.24, 1.44, 1.68, 1.9, 2.08, 2.22];
  const pts: Vec2[] = ys.map((y, i) => [bustR(y) * g + (i === 0 ? 0.048 : 0.030), y]);
  pts.push([0, 2.36]);
  return pts;
}

function oval(rx: number, ry: number, n: number): readonly Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * rx, Math.sin(a) * ry]);
  }
  return pts;
}

function noseOutline(g: number): readonly Vec2[] {
  const pts: [number, number][] = [
    [-0.075, 0.21], [0.075, 0.21], [0.088, 0.03], [0.145, -0.12], [0.10, -0.20],
    [0, -0.22], [-0.10, -0.20], [-0.145, -0.12], [-0.088, 0.03],
  ];
  return pts.map(([x, y]) => [x * g, y]);
}

function browOutline(g: number): readonly Vec2[] {
  const top: [number, number][] = [[-0.34, 0.055], [-0.18, 0.098], [0, 0.112], [0.18, 0.098], [0.34, 0.055]];
  const low: [number, number][] = [[0.35, -0.028], [0.18, 0.014], [0, 0.028], [-0.18, 0.014], [-0.35, -0.028]];
  return [...top, ...low].map(([x, y]) => [x * g, y]);
}

// The whole sculpture (clay bust, coat, pour, drips and pool) in one builder so the reduced-motion
// version can never drift from the ordinary one.
function pourGlaze(fx: Fx<P>, calm: boolean): void {
  const { stature, girth, coat, pour, tongues, gloss, drips, pool } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const S = stature * k;
  const g = girth;
  const phase = fx.rand.range(0, Math.PI * 2);
  const seedShift = fx.rand.range(-0.03, 0.03);

  // The whole sculpture grows in gently and gathers back out at the end, so the play ends empty.
  const grow = (u: number): number => {
    if (u < 0.12) return mix(0.90, 1, smooth(u / 0.12));
    if (u < 0.86) return 1;
    return 1 - smooth((u - 0.86) / 0.115);
  };
  const frontAt = (t: number): number => mix(FRONT_TOP, FRONT_BOTTOM, smooth((t - T0) / coat));
  const coatErode = (t: number, delay: number): number => {
    const q = clamp01((t - T0 - delay) / coat);
    return 0.94 * (1 - smooth((q - 0.14) / 0.86));
  };

  // Painted 2D projection shared by both fallback cards (clay, then glaze).
  const paintBase = {
    color: 'primary' as const,
    color2: 'secondary' as const,
    color3: 'accent' as const,
    glow: 0,
  };
  const cardW = (u: number): number => 0.80 * g * S * grow(u);
  const cardH = (u: number): number => 1.25 * S * grow(u);
  const cardSize = [cardW, cardH] as const;
  const cardPos = (u: number): Vec2 => [0, 1.15 * S * grow(u)];
  const frontCurve = (u: number): number => frontAt(u * DUR);

  // ---- the clay bust: lathe head, then modelled extruded features, all real 3D solids ----
  const headGeo = { kind: 'lathe' as const, profile: headProfile(g), segments: 12 };
  fx.mesh({
    name: 'clay',
    geometry: headGeo,
    size: (u) => S * grow(u),
    pos: [0, 0, 0],
    variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.32, emissive: soft ? 0.04 : 0.01,
    fallback: {
      shape: glazeFace,
      spec: { ...paintBase, size: cardSize, pos: cardPos, p: { layer: 0, front: frontCurve, tongues, depth: 0.2, gloss, phase } },
    },
  });

  const awayAt = (xDes: number, yDes: number, extra: number): number => {
    const rr = bustR(yDes) * g + extra;
    const xx = xDes * g;
    return -Math.sqrt(Math.max(0.0005, rr * rr - xx * xx));
  };
  const placeFeature = (u: number, xDes: number, yDes: number, away: number): Vec3 => {
    const q = S * grow(u);
    return [xDes * g * q, away * q, yDes * q];
  };
  const hiddenCard = { ...paintBase, size: 0.01, pos: [0, 0] as readonly [number, number], p: { layer: -1, front: frontCurve, gloss } };

  // Clays reliefs: nose, brow ridge, closed eyelids (two copies), lips.
  type Relief = { kind: 'extrude'; outline: readonly Vec2[]; depth: number; bevel?: number };
  const clayFeature = (geo: Relief, xDes: number, yDes: number, relief: number, depth: number, multi: boolean) => {
    const away = awayAt(xDes, yDes, 0) - relief + depth / 2;
    fx.mesh({
      name: 'clay',
      geometry: geo,
      size: (u) => S * grow(u),
      pos: (u) => placeFeature(u, xDes, yDes, away),
      count: multi ? 2 : 1,
      radius: multi ? (u) => xDes * g * S * grow(u) : 0,
      variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.3, emissive: soft ? 0.03 : 0.01,
      fallback: { shape: glazeFace, spec: hiddenCard },
    });
  };
  const noseGeo = { kind: 'extrude' as const, outline: noseOutline(g), depth: 0.28, bevel: 0.028 };
  const browGeo = { kind: 'extrude' as const, outline: browOutline(g), depth: 0.12, bevel: 0.024 };
  const eyeGeo = { kind: 'extrude' as const, outline: oval(0.115 * g, 0.052, 8), depth: 0.10, bevel: 0.014 };
  const lipGeo = { kind: 'extrude' as const, outline: oval(0.145 * g, 0.058, 8), depth: 0.11, bevel: 0.016 };
  clayFeature(noseGeo, 0, 1.52, 0.038, 0.28, false);
  clayFeature(browGeo, 0, 1.80, 0.032, 0.12, false);
  clayFeature(eyeGeo, 0.20, 1.65, 0.030, 0.10, true);
  clayFeature(lipGeo, 0, 1.215, 0.036, 0.11, false);

  // ---- the cream glaze coat: a lathe shell and matching relief copies that cure over the clay ----
  fx.mesh({
    name: 'glaze',
    geometry: { kind: 'lathe', profile: coatProfile(g), segments: 12 },
    size: (u) => S * grow(u),
    pos: [0, 0, 0],
    variation: 0,
    erode: (u) => coatErode(u * DUR, 0),
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.55 * gloss, emissive: soft ? 0.18 * gloss : 0.03,
    fallback: {
      shape: glazeFace,
      spec: {
        ...paintBase, color: 'core', color2: 'accent', color3: 'primary',
        size: cardSize, pos: cardPos,
        p: { layer: 1, front: frontCurve, tongues, depth: 0.2 * (0.6 + 0.2 * tongues), gloss, phase },
      },
    },
  });
  const glazeFeature = (geo: Relief, xDes: number, yDes: number, relief: number, depth: number, multi: boolean) => {
    const away = awayAt(xDes, yDes, 0.030) - relief + depth / 2;
    fx.mesh({
      name: 'glaze',
      geometry: geo,
      size: (u) => S * grow(u),
      pos: (u) => placeFeature(u, xDes, yDes, away),
      count: multi ? 2 : 1,
      radius: multi ? (u) => xDes * g * S * grow(u) : 0,
      variation: 0,
      erode: (u) => coatErode(u * DUR, 0.08),
      color: 'core', color2: 'accent', color3: 'primary',
      rim: 0.55 * gloss, emissive: soft ? 0.16 * gloss : 0.03,
      fallback: { shape: glazeFace, spec: hiddenCard },
    });
  };
  glazeFeature(noseGeo, 0, 1.52, 0.024, 0.28, false);
  glazeFeature(browGeo, 0, 1.80, 0.022, 0.12, false);
  glazeFeature(eyeGeo, 0.20, 1.65, 0.022, 0.10, true);
  glazeFeature(lipGeo, 0, 1.215, 0.026, 0.11, false);

  // ---- the pour: a thick stream falling from above onto the crown ----
  const pourDur = 0.95;
  const pourPath = (s: number, u: number): Vec3 => {
    const gv = grow(clamp01((u * pourDur) / DUR));
    const y = mix(2.98, 2.30, s) * S * gv;
    const x = (0.07 * Math.sin(s * 2.6 + 0.5) + seedShift) * S * gv;
    const z = (0.06 + 0.05 * s) * S * gv;
    return [x, y, z];
  };
  fx.ribbon({
    name: 'pour',
    at: 0,
    dur: pourDur,
    segments: 10,
    path: pourPath,
    head: (u) => smooth(clamp01(u / 0.14)),
    tail: (u) => smooth(clamp01((u - 0.42) / 0.44)),
    width: (u) => 0.26 * pour * S * (0.82 + 0.3 * smooth(clamp01(u / 0.3))) * (1 - smooth(clamp01((u - 0.70) / 0.28))),
    taper: (s) => 0.55 + 0.6 * s,
    color: ['accent', 'core'],
    alpha: 1,
    glow: soft ? 0.35 : 0.05,
  });

  // ---- thick runnels sliding down the face in front of the advancing coat ----
  const runnelDefs = [
    { x: -0.24, y0: 1.84 },
    { x: 0.02, y0: 1.90 },
    { x: 0.23, y0: 1.80 },
  ];
  for (let i = 0; i < runnelDefs.length; i += 1) {
    const def = runnelDefs[i]!;
    const xi = def.x + fx.rand.range(-0.035, 0.035);
    const y0 = def.y0 + fx.rand.range(-0.03, 0.03);
    const y1 = 1.03;
    const ph = fx.rand.range(0, Math.PI * 2);
    const start = Math.max(0.16, T0 + coat * ((FRONT_TOP - y0) / (FRONT_TOP - FRONT_BOTTOM)) - 0.05);
    const dur = calm ? 0.8 : 0.66;
    const width = (0.062 + 0.026 * pour) * pour * S;
    const runnelPath = (s: number, u: number): Vec3 => {
      const gv = grow(clamp01((start + u * dur) / DUR));
      const y = mix(y0, y1, s);
      const xd = xi + Math.sin(s * 4.2 + ph) * 0.026 * Math.sin(Math.PI * Math.min(1, s * 1.02));
      const zc = Math.sqrt(Math.max(0.002, bustR(y) * bustR(y) - xd * xd)) * g + 0.038;
      return [xd * g * S * gv, y * S * gv, zc * S * gv];
    };
    fx.ribbon({
      name: 'runnels',
      at: start,
      dur,
      segments: 12,
      path: runnelPath,
      head: (u) => smooth(clamp01(u / 0.6)),
      tail: (u) => smooth(clamp01((u - 0.34) / 0.52)),
      width: (u) => width * (0.85 + 0.25 * smooth(clamp01(u / 0.3))) * (1 - smooth(clamp01((u - 0.72) / 0.26))),
      taper: (s) => 0.55 + 0.55 * Math.sin(Math.PI * Math.min(1, s * 0.98 + 0.01)) + 0.22 * s,
      color: ['accent', 'core'],
      alpha: 1,
      glow: soft ? 0.3 : 0.04,
    });
  }

  // ---- drops falling from the chin and jaw into the pool below ----
  const dripStart = Math.min(1.2, T0 + coat * 0.72);
  const dripDur = Math.max(0.3, 1.92 - dripStart);
  fx.sprites({
    name: 'drips',
    sprite: 'mote',
    at: dripStart,
    dur: dripDur,
    rate: drips * 1.25 * fx.intensity * (calm ? 0.6 : 1),
    life: [0.42, 0.58],
    from: { shape: 'box', w: 0.52 * g * S, h: 0.05 * S, at: [0, 1.05 * S] },
    flight: { from3d: { shape: 'sphere', at: [0, 1.05 * S, 0.34 * S], r: 0.22 * S } },
    dir: -Math.PI / 2,
    spread: 0.55,
    speed: [0.05, 0.45],
    gravity: 7.6,
    drag: 0.12,
    size: [0.038 * pour * S, 0.075 * pour * S],
    aspect: [1.1, 2.0],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.08, 0.18),
    glow: soft ? 0.3 : 0.05,
    each(p) {
      if (p.y < 0.045 * S) p.alpha = 0;
    },
  });

  // ---- the cream pool gathering on the floor around the bust foot ----
  const Rpool = 1.15 * pool * S;
  fx.shape(glazePool, {
    name: 'pool',
    space: 'ground',
    pos: [0, 0, 0.012],
    size: [
      (u) => {
        const t = u * DUR;
        return Rpool * smooth((t - 0.5) / 1.3) * grow(u);
      },
      (u) => {
        const t = u * DUR;
        return 0.58 * Rpool * smooth((t - 0.5) / 1.3) * grow(u);
      },
    ],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.12 : 0.02,
    p: { phase, gloss },
  });

  // A soft wet sheen on the glazed face for hosts with lighting.
  fx.light({
    name: 'glaze',
    pos: [0, 1.55 * S, 0.85 * S],
    color: 'core',
    intensity: (u) => (soft ? 0.85 : 0.45) * smooth(u * DUR / 0.5) * (1 - smooth((u * DUR - 2.35) / 0.4)),
    radius: 3.2 * S,
  });

  fx.sound('sweep', { at: 0.04, volume: 0.28, pitch: 0.74 });
  fx.sound('bubble', { at: Math.max(0.3, dripStart), volume: 0.16, pitch: 0.66 });
  fx.sound('drip', { at: dripStart + 0.42, volume: 0.28, pitch: 0.85 });
  fx.sound('shimmer', { at: Math.min(2.2, T0 + coat + 0.35), volume: 0.2, pitch: 1.08 });
}

export default defineEffect({
  id: 'liquid.cream-glaze-clay-face',
  title: 'Cream glaze coats a clay face',
  category: 'liquid',
  use: 'Play around a sculpted clay face bust standing on the floor as thick cream glaze pours over its crown, runs down the brow, nose and chin, and pools at its feet.',
  find: {
    en: ['cream glaze coating clay face', 'white glaze poured over a clay face', 'glossy cream glaze on a clay bust', 'glaze running down a sculpted face', 'ceramic glaze drips down a portrait head', 'clay face covered in cream glaze'],
    zh: ['奶油釉涂满泥人脸', '釉料流下陶土人脸', '给泥塑人脸上釉', '奶油色釉面泥像', '釉浆淋在泥人脸上', '陶艺泥人脸施釉'],
  },
  events: ['achievement', 'reward.big'],
  timing: 'once',
  duration: DUR,
  extent: 2.0,
  extentMax: 2.7,
  center: [0, 1.15],
  kind: 'creep',
  objects: ['clay'],
  params: {
    stature: { default: 1, min: 0.82, max: 1.26, about: 'Overall height of the clay face bust and its glaze.' },
    girth: { default: 1, min: 0.85, max: 1.2, about: 'Width of the sculpted head, shoulders and facial features.' },
    coat: { default: 1.3, min: 1.0, max: 1.8, about: 'Seconds for the cream glaze to run from the crown down to the neck.' },
    pour: { default: 1, min: 0.65, max: 1.5, about: 'Thickness of the pouring stream, the runnels and the falling drops.' },
    tongues: { default: 4, min: 2, max: 6, about: 'Number of drip tongues hanging at the advancing glaze front.' },
    gloss: { default: 1, min: 0.55, max: 1.5, about: 'Width of the wet reflections on the glaze and the pool.' },
    drips: { default: 12, min: 4, max: 26, about: 'Drops falling from the chin into the pool while the glaze runs.' },
    pool: { default: 1, min: 0.5, max: 1.5, about: 'How far the cream pool spreads around the foot of the bust.' },
  },
  variants: {
    thickCream: {
      about: 'A slow, heavy double-cream glaze with few wide tongues, a big shine and only a few drips.',
      colors: ['#b96f48', '#7d4630', '#efd9b2', '#fffbf2'],
      params: { coat: 1.75, tongues: 2, pour: 1.4, gloss: 1.35, drips: 6, pool: 1.25 },
    },
    honeyGlaze: {
      about: 'A quick, runny amber honey glaze with many narrow tongues, a wide pool and lots of drips.',
      colors: ['#9c5a2a', '#5e3018', '#e8a63c', '#fff0c2'],
      params: { coat: 1.0, tongues: 6, pour: 0.8, gloss: 0.8, drips: 22, pool: 1.35 },
    },
    celadon: {
      about: 'A pale jade glaze creeping slowly over a warm terracotta bust with a broad glossy pool.',
      colors: ['#b46a48', '#7a412c', '#9fdcd2', '#f4fffc'],
      params: { coat: 1.6, tongues: 5, gloss: 0.65, drips: 9, pool: 1.5, girth: 1.1 },
    },
  },
  build(fx) { pourGlaze(fx, false); },
  reduced(fx) { pourGlaze(fx, true); },
});
