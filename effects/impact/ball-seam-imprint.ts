import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec3 } from '../../core/index.ts';
import { ballSeamNet } from '../../shapes/ball-seam-net.ts';

// 3D-first: the net is a lattice of cords in space (vertical and horizontal ribbons on the plane z = 0 whose
// centres bend back in z and pinch toward the impact as it dents), the ball is a solid turned sphere flying in
// from the viewer side (+z) with raised seam bands around it, and the seam imprint is a set of glowing seam
// ribbons riding the deformed net surface. The dust is a spatial field from3d. The 2D view is the projection
// of that same scene onto x/y; z carries the bulge, the approach and the seam print's standing off the cords.

const DURATION = 1.7;
const NET_HALF_W = 1.16;
const NET_HALF_H = 0.94;
const BALL_R = 0.3;
const START_X = -0.58;
const START_Y = 0.62;
const START_Z = 1.4;
const REBOUND_X = 0.42;
const REBOUND_Y = 1.05;
const REBOUND_Z = 0.95;
const IMPRINT_SCALE = 1.72;
const SEAM_RADIUS = 1.016;

type Knob = 'netSize' | 'depth' | 'tension' | 'cells' | 'ballSize' | 'rebound' | 'seamWidth' | 'seamBow' | 'imprintLife' | 'spin' | 'dust' | 'cordWidth';

const BALL_STEPS = 9;
const BALL_PROFILE: readonly (readonly [number, number])[] = Array.from({ length: BALL_STEPS + 1 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / BALL_STEPS;
  return [Number(Math.cos(a).toFixed(4)), Number(Math.sin(a).toFixed(4))] as const;
});
const BALL_SOLID: MeshSpec['geometry'] = { kind: 'lathe', profile: BALL_PROFILE, segments: 18 };

/** Raised seam bands around the unit sphere: two meridians at +/-lambda and the equator. */
function seamSolid(bow: number, half: number): MeshSpec['geometry'] {
  const lambda = Math.asin(Math.min(0.98, Math.max(0.05, bow)));
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const addBand = (point: (t: number) => Vec3): void => {
    const n = 22;
    const base = positions.length / 3;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU;
      const p = point(t);
      const p0 = point(t - 0.02);
      const p1 = point(t + 0.02);
      let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      const px = p[0], py = p[1], pz = p[2];
      let bx = py * tz - pz * ty, by = pz * tx - px * tz, bz = px * ty - py * tx;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl; by /= bl; bz /= bl;
      for (const sgn of [-1, 1] as const) {
        positions.push(px * SEAM_RADIUS + sgn * half * bx, py * SEAM_RADIUS + sgn * half * by, pz * SEAM_RADIUS + sgn * half * bz);
        normals.push(px, py, pz);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2, b = a + 1;
      const c = base + ((i + 1) % n) * 2, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  };
  // Local axes of a view-space solid: x right, y up, z toward the viewer. Poles on the up axis.
  for (const sgn of [-1, 1] as const) {
    const s = sgn;
    addBand((t) => [s * Math.sin(lambda) * Math.cos(t), Math.sin(t), Math.cos(lambda) * Math.cos(t)]);
  }
  addBand((t) => [Math.sin(t), 0, Math.cos(t)]);
  return { kind: 'custom', positions, indices, normals };
}

function make(fx: Fx, calm: boolean): void {
  const p = fx.p as Record<Knob, number>;
  const netSize = p.netSize, depth = p.depth, tension = p.tension, cells = p.cells, ballSize = p.ballSize;
  const rebound = p.rebound, seamWidth = p.seamWidth, seamBow = p.seamBow, imprintLife = p.imprintLife;
  const spin = p.spin, dust = p.dust, cordWidth = p.cordWidth;

  const W = NET_HALF_W * netSize;
  const H = NET_HALF_H * netSize;
  const R = Math.max(W, H) * 1.08;
  const rb = BALL_R * ballSize;
  const Dmax = 0.52 * depth;
  const tc = calm ? 0.24 : 0.3;
  const press = calm ? 0.22 : 0.1;
  const hold = calm ? 0.12 : 0.03;
  const letGo = tc + press + hold;
  const flight = calm ? 0.9 : 0.98;
  const ballEnd = Math.min(DURATION * 0.94, letGo + flight);
  const freq = (calm ? 0.85 : 1.85) * Math.sqrt(tension);
  const decay = 2.5 + 1.8 * tension + (calm ? 2.6 : 0);
  const pinchMax = 0.26 * depth;
  const bow = Math.max(0.18, Math.min(0.86, 0.56 * seamBow));
  const Ri = rb * IMPRINT_SCALE;
  const seamHalf = 0.085 * seamWidth;
  const imprintW0 = 0.095 * seamWidth;
  const cordW = 0.062 * cordWidth;
  const spinPhase = fx.rand.range(0, TAU);
  const ripplePhase = fx.rand.range(0, TAU);
  const startJx = fx.rand.range(-0.08, 0.02);
  const startJy = fx.rand.range(0.02, 0.1);

  const dent = (t: number): number => {
    if (t < tc) return 0;
    if (t < tc + press) return Dmax * ease.outCubic((t - tc) / press);
    if (t < letGo) return Dmax;
    const s = t - letGo;
    if (s > 1.3) return 0;
    return Dmax * Math.cos(TAU * freq * s) * Math.exp(-decay * s);
  };

  const waveAmp = 0.3 * Dmax * (calm ? 0.3 : 1);
  const waveK = 6.2 / Math.max(0.8, netSize);
  const waveW = (calm ? 7 : 15) * Math.sqrt(tension);
  const ripple = (r0: number, t: number): number => {
    if (t <= tc) return 0;
    const s = t - tc;
    const env = Math.min(1, s / 0.07) * Math.exp(-(calm ? 3.2 : 2.4) * s);
    return waveAmp * Math.sin(waveW * s - waveK * r0 + ripplePhase) * env;
  };

  const netPoint = (x0: number, y0: number, t: number): Vec3 => {
    const r0 = Math.hypot(x0, y0);
    const u = Math.min(1, r0 / R);
    const f = Math.pow(1 - u * u, 1.5);
    const d = dent(t);
    const pinch = pinchMax * (d / Dmax) * f;
    const rip = ripple(r0, t) * f;
    const s = 1 - pinch;
    const px = r0 > 1e-5 ? x0 / r0 : 0;
    const py = r0 > 1e-5 ? y0 / r0 : 0;
    return [x0 * s + px * rip * 0.5, y0 * s + py * rip * 0.5, -d * f + rip];
  };

  const netFade = (t: number): number => {
    const u = t / DURATION;
    const rise = clamp01(u / 0.045);
    const fall = 1 - ease.inOut(clamp01((u - 0.8) / 0.08));
    return rise * fall;
  };
  const netWidth = (t: number): number => cordW * netFade(t) * (1 + 0.16 * Math.abs(dent(t) / Dmax));

  const ballAt = (t: number): Vec3 => {
    if (t < tc) {
      const e = ease.in(clamp01(t / tc));
      return [lerp(START_X + startJx, 0, e), lerp(START_Y + startJy, 0, e), lerp(START_Z, rb, e)];
    }
    if (t < letGo) return [0, 0, rb - dent(t)];
    const s = clamp01((t - letGo) / flight);
    const e = ease.outCubic(s);
    const k = calm ? 0.55 : 1;
    return [REBOUND_X * rebound * k * e, REBOUND_Y * rebound * k * e, rb - Dmax + REBOUND_Z * rebound * k * e];
  };

  const ballScale = (t: number): number => {
    if (t >= ballEnd) return 0;
    const bz = ballAt(t)[2];
    const grow = Math.max(0.6, 1 + 0.1 * bz);
    const shrinkStart = letGo + (ballEnd - letGo) * (calm ? 0.7 : 0.58);
    const out = 1 - ease.in(clamp01((t - shrinkStart) / Math.max(0.05, ballEnd - shrinkStart)));
    return rb * grow * out;
  };

  const spinAngle = (t: number): number => spinPhase + spin * (calm ? 0.28 : 1) * t;

  const imprintEnd = Math.min(DURATION * 0.88, letGo + 0.12 + 0.86 * imprintLife * (calm ? 1.15 : 1));
  const imprintFade = (t: number): number => {
    if (t <= tc) return 0;
    const rise = ease.out(clamp01((t - tc) / 0.08));
    const holdEnd = letGo + 0.08;
    const fall = 1 - ease.inOut(clamp01((t - holdEnd) / Math.max(0.12, imprintEnd - holdEnd)));
    return rise * fall;
  };
  const imprintWidth = (t: number): number => {
    const boost = 1 + 0.16 * Math.sin(Math.PI * clamp01((t - tc) / (letGo + 0.16 - tc)));
    return imprintW0 * imprintFade(t) * boost;
  };

  // ---- the net: cords as ribbons on the z = 0 plane that bend with the dent and its ripple
  const lines = Math.round(cells) + 1;
  for (let i = 0; i < lines; i++) {
    const f = lines > 1 ? (i / (lines - 1)) * 2 - 1 : 0;
    const x0 = f * W;
    fx.ribbon({
      name: 'net', dur: DURATION, segments: 16, taper: () => 1,
      width: (u: number) => netWidth(u * DURATION), alpha: (u: number) => netFade(u * DURATION), glow: 0.5,
      color: ['accent', 'primary', 'secondary'],
      path: (s: number, u: number): Vec3 => netPoint(x0, (2 * s - 1) * H, u * DURATION),
    });
    const y0 = f * H;
    fx.ribbon({
      name: 'net', dur: DURATION, segments: 16, taper: () => 1,
      width: (u: number) => netWidth(u * DURATION), alpha: (u: number) => netFade(u * DURATION), glow: 0.5,
      color: ['secondary', 'primary', 'accent'],
      path: (s: number, u: number): Vec3 => netPoint((2 * s - 1) * W, y0, u * DURATION),
    });
  }

  // ---- the seam imprint: the ball's seam pattern printed on the net surface (two meridian bows and equator)
  const printOn = (x0: number, y0: number, t: number): Vec3 => {
    const [x, y, z] = netPoint(x0, y0, t);
    return [x, y, z + 0.035];
  };
  // A closed oval seam (the two bowed meridians meeting at the poles) and the cross seams through it.
  const ovalPath = (s: number, u: number): Vec3 => {
    const th = TAU * s;
    return printOn(bow * Ri * Math.cos(th), Ri * Math.sin(th), u * DURATION);
  };
  const equatorPath = (s: number, u: number): Vec3 => printOn(Ri * (2 * s - 1), 0, u * DURATION);
  const uprightPath = (s: number, u: number): Vec3 => printOn(0, Ri * (2 * s - 1), u * DURATION);
  fx.ribbon({
    name: 'imprint', dur: DURATION, segments: 26, taper: () => 1,
    width: (u: number) => imprintWidth(u * DURATION), alpha: (u: number) => imprintFade(u * DURATION), glow: 0.75,
    color: ['accent', 'core', 'primary', 'core', 'accent'], path: ovalPath,
  });
  fx.ribbon({
    name: 'imprint', dur: DURATION, segments: 12, taper: () => 1,
    width: (u: number) => imprintWidth(u * DURATION), alpha: (u: number) => imprintFade(u * DURATION), glow: 0.75,
    color: ['primary', 'core', 'secondary'], path: equatorPath,
  });
  fx.ribbon({
    name: 'imprint', dur: DURATION, segments: 12, taper: () => 1,
    width: (u: number) => imprintWidth(u * DURATION), alpha: (u: number) => imprintFade(u * DURATION), glow: 0.75,
    color: ['secondary', 'core', 'accent'], path: uprightPath,
  });

  // ---- the ball: a solid turned sphere and its raised glowing seam bands, spinning about the view axis
  fx.mesh({
    name: 'ball', space: 'view', dur: DURATION, geometry: BALL_SOLID,
    size: (u: number) => ballScale(u * DURATION),
    pos: (u: number): Vec3 => ballAt(u * DURATION),
    rot: (u: number) => spinAngle(u * DURATION),
    variation: 0, color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.42, emissive: 0.14, alpha: 1, fallback: 'none',
  });
  fx.mesh({
    name: 'ball', space: 'view', dur: DURATION, geometry: seamSolid(bow, seamHalf),
    size: (u: number) => ballScale(u * DURATION),
    pos: (u: number): Vec3 => ballAt(u * DURATION),
    rot: (u: number) => spinAngle(u * DURATION),
    variation: 0, color: 'core', color2: 'accent', color3: 'core',
    rim: 0.85, emissive: 0.9, alpha: 1,
    fallback: {
      shape: ballSeamNet,
      spec: {
        name: 'ball', dur: DURATION,
        size: (u: number) => ballScale(u * DURATION),
        pos: (u: number): Vec3 => ballAt(u * DURATION),
        rot: (u: number) => spinAngle(u * DURATION),
        color: 'core', color2: 'accent', color3: 'primary', alpha: 1, glow: 0.45,
        p: { bow, width: seamHalf, glow: 0.4 },
      },
    },
  });

  // ---- dust shaken loose from the cords as the net snaps back, spread through the net in 3D
  const dustCount = Math.round(dust * fx.intensity * (calm ? 0.55 : 1));
  if (dustCount > 0) {
    fx.field({
      name: 'dust', sprite: 'mote', at: letGo, emit: calm ? 0.3 : 0.16, count: dustCount,
      life: [0.42, 0.85], from3d: { shape: 'box', w: W * 1.75, h: H * 1.65, d: 0.18, at: [0, 0, 0] },
      speed: [0.4, 1.9], gravity: 3, drag: 1.8, size: [0.035, 0.08], sizeOver: (u: number) => 1 - 0.85 * ease.out(u),
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.08, 0.55), glow: 0.8,
    });
  }

  fx.light({
    name: 'imprint', at: tc, dur: 0.36, color: 'accent',
    intensity: keys([0, 0.4], [0.12, 1.5], [1, 0]), radius: 3.2,
  });
  fx.feel({ at: tc, shake: calm ? 0.05 : 0.16, hitstop: calm ? 18 : 34 });
  fx.sound('whoosh', { at: 0.02, volume: 0.45, pitch: calm ? 0.8 : 1 });
  fx.sound('hit', { at: tc, volume: calm ? 0.6 : 0.9, pitch: calm ? 0.85 : 0.92 });
  fx.sound('whoosh', { at: letGo, volume: 0.55, pitch: calm ? 0.75 : 1.22 });
}

export default defineEffect({
  id: 'impact.ball-seam-imprint',
  title: 'Ball seam imprint on net',
  category: 'impact',
  use: 'Play where a ball strikes a net: the net dents and springs back while the ball\'s glowing seam pattern prints across it. Place it at the middle of the net.',
  find: {
    en: ['ball seam imprint on net', 'seam print on net', 'ball hits net seams', 'net dent seam mark', 'goal net seam print', 'seam lights stay on ball'],
    zh: ['球网接缝印', '球印在球网上', '球击球网回弹', '球缝印痕', '球网凹陷'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2.0,
  kind: 'deform',
  objects: ['net', 'ball'],
  elemental: true,
  params: {
    netSize: { default: 1, min: 0.75, max: 1.3, about: 'Half the width and height of the net in units.' },
    depth: { default: 1, min: 0.55, max: 1.45, about: 'How deep the net is pressed in by the ball.' },
    tension: { default: 1, min: 0.45, max: 1.8, about: 'How taut the net is: higher snaps back faster with quicker, shorter ripples.' },
    cells: { default: 3, min: 2, max: 4, about: 'How many mesh cells run across the net: 2 coarse, 4 fine.' },
    ballSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of the ball as a share of its usual radius.' },
    rebound: { default: 1, min: 0.55, max: 1.5, about: 'How far the ball flies off up and out after the hit.' },
    seamWidth: { default: 1, min: 0.6, max: 1.6, about: 'Thickness of the ball seams and of the seam print on the net.' },
    seamBow: { default: 1, min: 0.45, max: 1.5, about: 'How far the ball\'s curved seams bow out from its centre line.' },
    imprintLife: { default: 1, min: 0.5, max: 1.4, about: 'How long the seam print lingers on the net before it shrinks away.' },
    spin: { default: 2.2, min: 0, max: 5, about: 'How fast the ball turns as it flies, in radians a second; 0 for no spin.' },
    cordWidth: { default: 1, min: 0.6, max: 1.6, about: 'How thick the net\'s cords are, as a share of the usual width.' },
    dust: { default: 16, min: 0, max: 34, about: 'How many flecks of dust shake loose as the net snaps back; 0 for none.' },
  },
  variants: {
    softNet: {
      about: 'A loose slack net that swallows the ball deep and keeps the glowing seam print longer.',
      params: { tension: 0.45, depth: 1.4, cells: 2, imprintLife: 1.35, spin: 1.2, seamWidth: 1.2, cordWidth: 1.3 },
    },
    hotPrint: {
      about: 'A hard driven shot whose seam imprint burns wide and bright before the net snaps straight back.',
      colors: ['#ff7a3c', '#ffd56b', '#c0225e', '#fff1c9'],
      params: { tension: 1.6, seamWidth: 1.5, seamBow: 1.25, spin: 4.2, ballSize: 1.12, rebound: 1.25, dust: 26 },
    },
    miniNet: {
      about: 'A small training net with a light tap and a short quick print.',
      params: { netSize: 0.78, ballSize: 0.8, rebound: 0.6, cells: 2, dust: 6, imprintLife: 0.6, depth: 0.7 },
    },
    slowGiant: {
      about: 'A huge slow shot on a broad net, with the seam print spreading over the whole mesh.',
      params: { netSize: 1.28, ballSize: 1.28, rebound: 1.42, depth: 1.35, seamWidth: 1.35, spin: 1, cordWidth: 1.2 },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
