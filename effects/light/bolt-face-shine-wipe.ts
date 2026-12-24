import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Params = 'size' | 'bandWidth' | 'slant' | 'sweepTime' | 'echo' | 'glint' | 'sparks';

const DUR = 1;
const SWEEP_AT = 0.08;
// The hex head is built from a circumradius-1 outline and scaled by its size parameter.
const BASE_R = 0.85;
// Half the height of the upright hexagon (cos 30), and the front face of the head along the depth axis.
const HEX_HALF_H = 0.8660254;
const FACE_Z = 0.25;
// The wiping band's line across the face is centred here (normalised to R), where the face is widest.
const BAND_YC = 0.75;
const BAND_MIN = 0.14;
const BAND_MAX = 1.36;

/** Flat-top hexagon outline (circumradius 1, right and up) for the solid bolt head. */
const HEX: readonly Vec2[] = [[1, 0], [0.5, HEX_HALF_H], [-0.5, HEX_HALF_H], [-1, 0], [-0.5, -HEX_HALF_H], [0.5, -HEX_HALF_H]];

/** Closed regular polygon outline of radius r for the round solid flange and shank. */
function circleOutline(r: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Flat-top hexagon outline of a given circumradius. */
function hexOutline(r: number): Vec2[] {
  return HEX.map(([x, y]) => [x * r, y * r] as Vec2);
}

const HEX_SOLID = { kind: 'extrude' as const, outline: HEX, depth: 0.5, bevel: 0.075 };
const CHAMFER_SOLID = { kind: 'extrude' as const, outline: hexOutline(1.16), depth: 0.34, bevel: 0.07 };
const FLANGE_SOLID = { kind: 'extrude' as const, outline: circleOutline(1.3, 16), depth: 0.14, bevel: 0.03 };
const SHANK_SOLID = { kind: 'extrude' as const, outline: circleOutline(0.52, 12), depth: 0.5, bevel: 0.035 };

/** Half-width of the hex face at height y (R units) as the 2D projection draws it (squashed 0.866 vertically). */
function half2d(y: number): number {
  if (y <= 0 || y >= 1.5) return -1;
  return y >= 0.75 ? 1 - ((y - 0.75) / 0.75) * 0.5 : 0.5 + (y / 0.75) * 0.5;
}

/** Half-width of the hex face at height y (R units) in the 3D floor view, where the head stands upright. */
function half3d(y: number): number {
  const ly = Math.abs(y - HEX_HALF_H);
  if (ly >= HEX_HALF_H) return -1;
  return 1 - (0.5 * ly) / HEX_HALF_H;
}

/**
 * Clip the band's vertical span to the hex face at a given horizontal centre xc (R units) and half-width,
 * in both the 2D projection and the 3D upright view, so the sheen never spills off the face.
 */
function spanAt(xc: number, halfW: number, tanS: number): [number, number] {
  const cosS = Math.cos(Math.atan(tanS));
  const room = halfW / cosS + 0.03;
  const fit = (y: number): boolean => {
    const lim = Math.min(half2d(y), half3d(y));
    return lim > 0 && Math.abs(xc + tanS * (y - BAND_YC)) + room <= lim;
  };
  let top = BAND_MAX;
  if (!fit(top)) {
    let lo = BAND_YC, hi = BAND_MAX;
    for (let i = 0; i < 22; i += 1) {
      const mid = (lo + hi) / 2;
      if (fit(mid)) lo = mid; else hi = mid;
    }
    top = lo;
  }
  let bot = BAND_MIN;
  if (!fit(bot)) {
    let lo = BAND_MIN, hi = BAND_YC;
    for (let i = 0; i < 22; i += 1) {
      const mid = (lo + hi) / 2;
      if (fit(mid)) hi = mid; else lo = mid;
    }
    bot = hi;
  }
  return [bot, top];
}

/** Shared builder for the normal and reduced-motion plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, bandWidth, slant, sweepTime, echo, glint, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = BASE_R * size * k;
  const soft = fx.look.edge > 0.2;
  // Small seeded variation so two plays never draw the same sheen line or star turn.
  const drift = fx.rand.range(-0.05, 0.05) * R;
  const lean = fx.rand.range(-0.03, 0.03);
  const spin0 = fx.rand.range(-0.5, 0.5);

  // The upright bolt stands on the floor at the origin: it pops in fast and shrinks away cleanly before the end.
  const pop = (u: number): number => {
    const t = u * DUR;
    return ease.outCubic(clamp01(t / 0.08)) * (1 - ease.in(clamp01((t - 0.78) / 0.14)));
  };
  const faceHeight = (s: number): number => HEX_HALF_H * R * s;
  const push = (depth: number) => (u: number): Vec3 => [0, depth * R * pop(u), faceHeight(pop(u))];

  // ---- 1. The glint pool on the floor at the bolt's foot, drawn first so the bolt stands on it.
  const sweepGlow = (u: number): number => {
    const t = u * DUR;
    const p = clamp01((t - SWEEP_AT) / sweepTime);
    return 1 + 0.32 * Math.sin(Math.PI * p);
  };
  fx.shape(soft ? glow : ring, {
    name: 'floorGlow', space: 'ground', pos: [0, 0, 0.012], dur: DUR,
    size: [(u) => 0.82 * R * pop(u) * sweepGlow(u), (u) => 0.3 * R * pop(u) * sweepGlow(u)],
    color: 'secondary', color2: 'accent', glow: soft ? 0.55 : 0.12,
    alpha: soft ? (u) => 0.62 * pop(u) * (0.8 + 0.2 * Math.sin(Math.PI * clamp01((u * DUR - SWEEP_AT) / sweepTime))) : 1,
    p: soft ? { radius: 1, power: 2 } : { radius: 0.82, width: 0.1, bloom: 0.3 },
  });

  // ---- 2. The bolt head: a solid extruded hex prism facing the viewer on a chamfered hex collar, a round flange
  // and a short shank behind it.
  fx.mesh({
    name: 'bolt', dur: DUR, geometry: SHANK_SOLID, size: (u) => R * pop(u), pos: push(0.55),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: soft ? 0.1 : 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'bolt', dur: DUR, geometry: FLANGE_SOLID, size: (u) => R * pop(u), pos: push(0.3),
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.62, emissive: soft ? 0.14 : 0.07, fallback: 'none',
  });
  fx.mesh({
    name: 'bolt', dur: DUR, geometry: CHAMFER_SOLID, size: (u) => R * pop(u), pos: push(0.1),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: soft ? 0.14 : 0.07, fallback: 'none',
  });
  fx.mesh({
    name: 'bolt', dur: DUR, geometry: HEX_SOLID, size: (u) => R * pop(u), pos: push(0),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.72, emissive: soft ? 0.18 : 0.08, fallback: 'none',
  });

  // ---- 3. The shine wipe: a glossy diagonal band that crosses the hex face left to right, clipped to the head.
  const yc = BAND_YC * R;
  const reach = 0.58 * R;
  const tanS = Math.tan(slant + lean);
  const sweepX = (u: number): number => -reach + 2 * reach * ease.inOut(clamp01(u));
  const env = keys([0, 0], [0.11, 1], [0.82, 0.95], [1, 0]);
  const taper = (s: number): number => Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp01(s))));
  const W = bandWidth * R;
  const bandPoint = (s: number, u: number, xc: number, halfW: number): Vec3 => {
    const span = spanAt(xc / R, halfW / R, tanS);
    const y = (span[0] + (span[1] - span[0]) * s) * R + drift;
    const x = xc + tanS * (y - yc);
    const z = R * (FACE_Z + 0.03 + 0.09 * Math.sin(Math.PI * s)) + 0.02 * R * Math.sin(Math.PI * u);
    return [x, y, z];
  };
  const bandPath = (s: number, u: number): Vec3 => bandPoint(s, u, sweepX(u), 0.5 * W * env(u));

  fx.ribbon({
    name: 'sheen', at: SWEEP_AT, dur: sweepTime, segments: 20,
    path: bandPath, width: (u) => W * env(u), taper,
    color: ['secondary', 'accent', 'secondary'], glow: 0.85,
  });
  fx.ribbon({
    name: 'sheen', at: SWEEP_AT, dur: sweepTime, segments: 20,
    path: bandPath, width: (u) => W * 0.34 * env(u), taper,
    color: ['accent', 'core', 'accent'], glow: 1,
  });
  if (echo > 0.02) {
    const gap = (0.22 + 0.08 * echo) * R;
    const echoW = W * 0.28 * echo;
    const echoAt = SWEEP_AT + 0.02;
    const echoPath = (s: number, u: number): Vec3 => {
      const [x, y, z] = bandPoint(s, u, sweepX(u) - gap, 0.5 * echoW * env(u));
      return [x, y, z - 0.03 * R];
    };
    fx.ribbon({
      name: 'sheen', at: echoAt, dur: sweepTime, segments: 18,
      path: echoPath, width: (u) => echoW * env(u), taper,
      color: ['accent', 'core', 'accent'], glow: 0.75,
    });
  }

  // ---- 4. The glint star riding the upper part of the wiping band, with a soft halo in the soft themes.
  const starR = glint * R * 0.62;
  const starAt = SWEEP_AT + sweepTime * 0.08;
  const starDur = sweepTime * 0.88;
  const pulse = keys([0, 0], [0.22, 1], [0.5, 0.8], [0.78, 0.45], [1, 0]);
  const starPos = (u: number): Vec3 => {
    const local = clamp01((u * starDur + starAt - SWEEP_AT) / sweepTime);
    const [x, y, z] = bandPath(0.74, local);
    return [x + 0.08 * R, y, z + 0.05 * R];
  };
  const starTurn = (u: number): number => spin0 + u * 0.7;
  fx.shape(burst, {
    name: 'glint', at: starAt, dur: starDur, pos: starPos, facing: 'upright', rot: starTurn,
    size: (u) => starR * pulse(u) * (calm ? 0.85 : 1), color: 'core', color2: 'accent', glow: 0.95,
    p: { radius: 0.95, spikes: 4, sharp: 2, inner: 0.15, jitter: 0 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'glint', at: starAt, dur: starDur, pos: starPos, facing: 'upright',
      size: (u) => starR * 1.6 * pulse(u), color: 'primary', color2: 'core', glow: 0.9,
      alpha: (u) => 0.55 * pulse(u), p: { radius: 1, power: 2 },
    });
  }

  // ---- 5. Bright flecks shed from the face in space as the band crosses it (from3d box at the face).
  const flat = fx.look.solid > 0;
  const sparkCount = Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.55 : 1)));
  const sparkSize = flat ? 0.68 : 1;
  fx.field({
    name: 'sparks', at: SWEEP_AT, emit: sweepTime * 0.7, count: sparkCount, sprite: 'spark',
    from3d: { shape: 'box', w: 0.45 * R, h: 0.85 * R, d: 0.12 * R, at: [0, 0.78 * R + drift, R * (FACE_Z + 0.08)] },
    dir: 0.05, spread: 1.05, tilt: 0.14, speed: [R * 1.6, R * 3.8], gravity: 4.2, gravityZ: -0.5,
    drag: 2.4, dragZ: 1.8, life: [0.12, 0.23], size: [0.075 * R * sparkSize, 0.11 * R * sparkSize], sizeOver: fall(0.22),
    alphaOver: fall(0.45), aspect: [1.3, 2.1], color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
  });

  // ---- 6. A short light at the face that travels with the wipe in the 3D scene.
  fx.light({
    name: 'sheen', at: SWEEP_AT, dur: sweepTime, color: 'accent',
    pos: [0, 0.78 * R, 0.5 * R], intensity: (u) => 1.1 * env(u), radius: 3.2 * R,
  });

  fx.sound('sweep', { at: SWEEP_AT, volume: 0.42, pitch: 1.08 });
  fx.sound('sparkle', { at: starAt + starDur * 0.42, volume: 0.22, pitch: 1.32 });
}

export default defineEffect({
  id: 'light.bolt-face-shine-wipe',
  title: 'Bolt face shine wipe',
  category: 'light',
  use: 'Place on a hex bolt head when a bright sheen wipes across its face to show a fastener polished, tightened or ready.',
  find: {
    en: ['bolt face shine wipe', 'hex bolt sheen', 'fastener shine sweep', 'metal bolt face glint', 'bolt head shiny wipe'],
    zh: ['螺栓面扫光', '六角螺栓反光', '螺栓面光泽划过', '金属螺栓闪光'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.78],
  extent: 1.25,
  extentMax: 1.55,
  kind: 'sweep',
  objects: ['bolt'],
  elemental: true,
  params: {
    size: { default: 1, min: 0.72, max: 1.24, about: 'Size of the hex bolt head.' },
    bandWidth: { default: 0.44, min: 0.2, max: 0.58, about: 'Width of the sweeping sheen band as a share of the bolt face.' },
    slant: { default: 0.3, min: 0, max: 0.46, about: 'Diagonal slant of the wiping band in radians.' },
    sweepTime: { default: 0.46, min: 0.28, max: 0.62, about: 'Seconds the sheen takes to cross the face.' },
    echo: { default: 0.6, min: 0, max: 1, about: 'Strength of the thin trailing echo stripe; 0 for none.' },
    glint: { default: 0.52, min: 0.22, max: 0.85, about: 'Size of the four-point glint star.' },
    sparks: { default: 8, min: 3, max: 18, about: 'Number of bright flecks thrown off the face.' },
  },
  variants: {
    quickGlint: {
      about: 'A small, fast wipe with a narrow band and only a few flecks of light.',
      scale: 0.85, params: { sweepTime: 0.28, bandWidth: 0.24, glint: 0.4, sparks: 3, echo: 0.15 },
    },
    doubleStripe: {
      about: 'A wide diagonal wipe that leaves a bright companion stripe trailing behind it.',
      params: { bandWidth: 0.54, slant: 0.46, echo: 1, sweepTime: 0.52 },
    },
    heavyBolt: {
      about: 'A big slow heavy bolt with a broad sheen and a dense shower of sparks.',
      scale: 1.15, params: { size: 1.2, sweepTime: 0.62, bandWidth: 0.56, glint: 0.78, sparks: 18 },
    },
    gilded: {
      about: 'A polished golden brass bolt with a warm double shine and a large star glint.',
      colors: ['#ffcf5a', '#8a4a12', '#fff2b0', '#fffbe6'],
      params: { echo: 0.9, glint: 0.72, bandWidth: 0.52 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
