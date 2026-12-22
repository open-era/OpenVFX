import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { slotDashBorder, slotFrameFlat } from '../../shapes/save-slot-dash-border.ts';

type Knob =
  | 'spanX'
  | 'spanY'
  | 'corner'
  | 'thickness'
  | 'dashes'
  | 'duty'
  | 'crawl'
  | 'chase'
  | 'sparks'
  | 'sparkSize';

/** Three seconds: a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps), so the crawl never stutters. */
const DURATION = 3;
/** Seconds the border and its sparkles take to collapse away after stop(). */
const RELEASE = 0.45;
const HALF_PI = Math.PI / 2;

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  tone: Role;
}

interface SparkState {
  list: Spark[];
  carry: number;
}

/**
 * One point on a rounded rectangle's outline, walking counterclockwise from the middle of its top edge by arc
 * length s. Used for the sparkle births on the border path.
 */
function rrAt(hw: number, hh: number, r: number, s: number): [number, number] {
  const A = hw - r;
  const B = hh - r;
  const q = r * HALF_PI;
  const P = 4 * A + 4 * B + 4 * q;
  let t = ((s % P) + P) % P;
  if (t <= A) return [-t, hh];
  t -= A;
  if (t <= q) {
    const a = HALF_PI + t / r;
    return [-A + r * Math.cos(a), B + r * Math.sin(a)];
  }
  t -= q;
  if (t <= 2 * B) return [-hw, B - t];
  t -= 2 * B;
  if (t <= q) {
    const a = Math.PI + t / r;
    return [-A + r * Math.cos(a), -B + r * Math.sin(a)];
  }
  t -= q;
  if (t <= 2 * A) return [-A + t, -hh];
  t -= 2 * A;
  if (t <= q) {
    const a = 1.5 * Math.PI + t / r;
    return [A + r * Math.cos(a), -B + r * Math.sin(a)];
  }
  t -= q;
  if (t <= 2 * B) return [hw, -B + t];
  t -= 2 * B;
  if (t <= q) {
    const a = t / r;
    return [A + r * Math.cos(a), B + r * Math.sin(a)];
  }
  t -= q;
  return [A - t, hh];
}

/** Evenly ordered points (counterclockwise) around a rounded rectangle, corners subdivided into `seg` steps. */
function sampleLoop(hw: number, hh: number, r: number, seg: number): [number, number][] {
  const A = hw - r;
  const B = hh - r;
  const pts: [number, number][] = [[0, hh], [-A, hh]];
  for (let k = 1; k <= seg; k += 1) {
    const a = HALF_PI + (k * HALF_PI) / seg;
    pts.push([-A + r * Math.cos(a), B + r * Math.sin(a)]);
  }
  pts.push([-hw, -B]);
  for (let k = 1; k <= seg; k += 1) {
    const a = Math.PI + (k * HALF_PI) / seg;
    pts.push([-A + r * Math.cos(a), -B + r * Math.sin(a)]);
  }
  pts.push([A, -hh]);
  for (let k = 1; k <= seg; k += 1) {
    const a = 1.5 * Math.PI + (k * HALF_PI) / seg;
    pts.push([A + r * Math.cos(a), -B + r * Math.sin(a)]);
  }
  pts.push([hw, B]);
  for (let k = 1; k <= seg; k += 1) {
    const a = (k * HALF_PI) / seg;
    pts.push([A + r * Math.cos(a), B + r * Math.sin(a)]);
  }
  return pts;
}

/**
 * A beveled rounded-rectangle frame rail as one solid: front and back faces, chamfered rims and inner and outer
 * walls, in the authors' local axes (x right, y up, z toward the viewer). Both open ends get flat caps none: the
 * ring is closed around its perimeter.
 */
function frameSolid(outerW: number, outerH: number, rOut: number, innerW: number, innerH: number, rIn: number, depth: number, bevel: number, seg: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const h = depth * 0.5;
  const hb = h - bevel;
  const outerFull = sampleLoop(outerW, outerH, rOut, seg);
  const outerIn = sampleLoop(outerW - bevel, outerH - bevel, rOut - bevel, seg);
  const innerFull = sampleLoop(innerW, innerH, rIn, seg);
  const innerOut = sampleLoop(innerW + bevel, innerH + bevel, rIn + bevel, seg);
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (loop: [number, number][], z: number): number => {
    const base = positions.length / 3;
    for (const [x, y] of loop) positions.push(x, y, z);
    return base;
  };
  const aO = add(outerIn, h);
  const bO = add(outerFull, hb);
  const cO = add(outerFull, -hb);
  const dO = add(outerIn, -h);
  const aI = add(innerOut, h);
  const bI = add(innerFull, hb);
  const cI = add(innerFull, -hb);
  const dI = add(innerOut, -h);
  const n = outerFull.length;
  const quad = (a: number, b: number, c: number, d: number): void => {
    indices.push(a, b, c, a, c, d);
  };
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    quad(aO + i, aO + j, aI + j, aI + i);
    quad(dO + i, dI + i, dI + j, dO + j);
    quad(aO + i, bO + i, bO + j, aO + j);
    quad(bO + i, cO + i, cO + j, bO + j);
    quad(cO + i, dO + i, dO + j, cO + j);
    quad(aI + i, aI + j, bI + j, bI + i);
    quad(bI + i, bI + j, cI + j, cI + i);
    quad(cI + i, cI + j, dI + j, dI + i);
  }
  return { kind: 'custom', positions, indices };
}

/** Shared builder for the held play and the calmer reduced-motion play. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = p.spanX * k;
  const H = p.spanY * k;
  const thickness = p.thickness * k;
  const corner = Math.max(Math.min(p.corner * k, Math.min(W, H) * 0.45), thickness * 0.75);
  const rail = thickness * 0.5 + 0.055 * k;
  const depth = Math.max(0.1, thickness * 1.6) * k;
  const bevel = Math.min(depth * 0.22, 0.05 * k);
  const count = Math.max(4, Math.min(48, Math.round(p.dashes)));
  const crawl = p.crawl * (calm ? 0.35 : 1);
  const phase = fx.rand.next();
  const chasePhase = fx.rand.next();
  const collapse = keys([0, 1], [0.14, 1.04], [0.72, 0], [1, 0]);

  // Frame rail solid: outer edge around the border path, inner edge with tighter corners so each corner holds a boss.
  const outerW = W + rail;
  const outerH = H + rail;
  const rOut = corner + rail;
  const innerW = Math.max(0.08 * k, W - rail);
  const innerH = Math.max(0.08 * k, H - rail);
  const rIn = Math.min(Math.max(0.025 * k, corner - rail * 2.6), innerW * 0.8, innerH * 0.8);
  const solid = frameSolid(outerW, outerH, rOut, innerW, innerH, rIn, depth, bevel, 4);

  // Quad half-sizes: each shape quad matches the area it draws around the effect centre.
  const frameW = outerW + bevel * 2.2 + 0.01 * k;
  const frameH = outerH + bevel * 2.2 + 0.01 * k;
  // The quad margin holds the whole halo: half the dash plus 2.8 half-thicknesses of glow, with a little slack.
  const glowMargin = thickness * 1.9 + 0.035 * k;
  const dashW = W + glowMargin;
  const dashH = H + glowMargin;
  const dashZ = depth * 0.5 + 0.035 * k;

  // 1. The save-slot frame: a real solid rail with beveled faces and raised corner bosses, standing upright in space.
  fx.mesh({
    name: 'slotFrame',
    space: 'view',
    geometry: solid,
    size: 1,
    count: 1,
    variation: 0,
    pos: [0, 0, 0],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.78,
    emissive: 0.16,
    close: { size: collapse },
    fallback: {
      shape: slotFrameFlat,
      spec: {
        size: [frameW, frameH],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: 0.42,
        close: { size: collapse },
        p: {
          hw: outerW,
          hh: outerH,
          rOut,
          hwIn: innerW,
          hhIn: innerH,
          rIn,
          bevel,
          bloom: 0.85,
        },
      },
    },
  });

  // 2. The crawling dashes: upright on the frame's front face, wrapping all four edges and rounded corners.
  fx.shape(slotDashBorder, {
    name: 'dashes',
    pos: [0, 0, dashZ],
    facing: 'upright',
    size: [dashW, dashH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.68,
    close: { size: collapse },
    p: {
      hw: W,
      hh: H,
      corner,
      thick: thickness * 0.5,
      count,
      duty: p.duty,
      speed: (crawl * count) / DURATION,
      offset: phase,
      chase: p.chase,
      chaseOffset: chasePhase,
      chaseSpeed: (calm ? 0.8 : 1.0 + 1.15 * p.crawl) / DURATION,
      bloom: 0.95,
    },
  });

  // 3. Sparkles lifting off the border into space: born on the rounded-rectangle path, drifting outward, up and
  // forward toward the viewer, then settling under the game's gravity and wind.
  const pathP = 4 * (W - corner + (H - corner)) + TAU * corner;
  const sparkRate = p.sparks * fx.intensity * (calm ? 0.55 : 1);
  const sparkSize = p.sparkSize * k;
  const drift = calm ? 0.35 : 1;
  fx.sim<SparkState>({
    name: 'sparks',
    facing: 'upright',
    init: (rng) => ({ list: [], carry: rng.next() }),
    step(state, dt, _t, rng, io) {
      if (!io.stopped && sparkRate > 0) {
        state.carry += sparkRate * io.density * dt;
        while (state.carry >= 1) {
          state.carry -= 1;
          if (state.list.length < 40) {
            const s = rng.next() * pathP;
            const [px, py] = rrAt(W, H, corner, s);
            const [ax, ay] = rrAt(W, H, corner, s + 0.04);
            const [bx, by] = rrAt(W, H, corner, s - 0.04);
            const tl = Math.hypot(ax - bx, ay - by) || 1;
            const tx = (ax - bx) / tl;
            const ty = (ay - by) / tl;
            const nx = ty;
            const ny = -tx;
            const out = (0.05 + rng.next() * 0.24) * drift;
            const along = (rng.next() - 0.5) * 0.34 * drift;
            const roll = rng.next();
            const tone: Role = roll < 0.45 ? 'core' : roll < 0.78 ? 'accent' : 'primary';
            state.list.push({
              x: px, y: py, z: dashZ + (rng.next() - 0.5) * 0.06,
              vx: nx * out + tx * along,
              vy: ny * out + ty * along + (0.16 + rng.next() * 0.2) * drift,
              vz: (0.08 + rng.next() * 0.3) * drift,
              age: 0, life: 0.2 + rng.next() * 0.16,
              size: sparkSize * (0.55 + rng.next() * 0.45),
              rot: rng.next() * TAU, spin: (rng.next() - 0.5) * 5 * drift, tone,
            });
          }
        }
      }
      const g = 0.5 * io.gravity;
      const damp = Math.exp(-2.4 * dt);
      for (let i = 0; i < state.list.length; i += 1) {
        const q = state.list[i]!;
        q.age += dt;
        q.vx += io.wind * dt;
        q.vy -= g * dt;
        q.vx *= damp; q.vy *= damp; q.vz *= damp;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        q.rot += q.spin * dt;
        if (io.floor && q.y < io.floor.y) {
          q.y = io.floor.y;
          q.vy = Math.abs(q.vy) * io.floor.bounce;
          q.vx *= 1 - io.floor.friction;
        }
      }
      if (state.list.length > 0) state.list = state.list.filter((q) => q.age < q.life);
    },
    draw(state, pen) {
      const flat = fx.look.solid > 0;
      for (let i = 0; i < state.list.length; i += 1) {
        const q = state.list[i]!;
        const f = clamp01(q.age / q.life);
        const swell = Math.sin(Math.PI * f);
        const size = flat ? q.size * swell : q.size * (0.55 + 0.45 * swell);
        const alpha = flat ? 1 : clamp01(f * 8) * clamp01((1 - f) * 4);
        pen.mark({ x: q.x, y: q.y, z: q.z, size, sprite: 'flare', color: q.tone, alpha, rot: q.rot, glow: 0.9 });
      }
    },
  });

  // 4. A soft light glow at the frame's front, pulsing with the chase so hosts with lighting spill colour.
  fx.light({
    name: 'frameGlow',
    color: 'primary',
    pos: [0, 0, dashZ],
    radius: Math.max(outerW, outerH) * 1.55,
    intensity: (u) => (0.55 + 0.3 * Math.sin(TAU * (u * 2) + phase * TAU)) * (calm ? 0.7 : 1),
    close: { alpha: keys([0, 1], [0.2, 1], [0.78, 0], [1, 0]) },
  });

  fx.sound('shimmer', { loop: true, volume: calm ? 0.12 : 0.2, pitch: 1.12 });
}

export default defineEffect({
  id: 'ui.save-slot-dash-border',
  title: 'Crawling dashed save slot border',
  category: 'ui',
  kind: 'rim',
  objects: ['slotFrame'],
  use: 'Play it centred on a focused save slot so crawling dashes trace its rectangular edges and corners; stop it when the slot loses focus.',
  find: {
    en: [
      'crawling dashed save slot border',
      'marching dashes around a save slot',
      'dashed rectangle border',
      'marching ants slot frame',
      'crawling dash outline',
      'save slot highlight border',
    ],
    zh: ['存档槽流动虚线边框', '爬行虚线矩形', '跑马灯存档框', '虚线描边选择框', '存档框高亮'],
  },
  events: ['ui.target'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  attack: 0.22,
  extent: 1.4,
  extentMax: 1.78,
  elemental: true,
  params: {
    spanX: { default: 1.1, min: 0.7, max: 1.45, about: 'Half-width of the save-slot border in units.' },
    spanY: { default: 0.78, min: 0.5, max: 1.1, about: 'Half-height of the save-slot border in units.' },
    corner: { default: 0.2, min: 0.04, max: 0.42, about: 'Corner radius where the dashes turn around each save-slot corner; clamped to fit the slot.' },
    thickness: { default: 0.095, min: 0.05, max: 0.13, about: 'Width of the crawling dashes and of the frame rail around them, in units.' },
    dashes: { default: 16, min: 8, max: 30, about: 'Number of dashes marching around the border; rounded to a whole number.' },
    duty: { default: 0.55, min: 0.3, max: 0.8, about: 'Share of each dash spacing that is filled with light, from 0.3 short ticks to 0.8 long bars.' },
    crawl: { default: 1, min: 0.25, max: 2.5, about: 'Clockwise laps the dashes make around the border each cycle.' },
    chase: { default: 0.9, min: 0, max: 1.5, about: 'Strength of the bright chase glow sweeping around the dashes; 0 for plain dashes.' },
    sparks: { default: 22, min: 0, max: 40, about: 'Sparkles lifting off the border each second; 0 for none.' },
    sparkSize: { default: 0.082, min: 0.055, max: 0.12, about: 'Half-width of the largest border sparkle in units.' },
  },
  variants: {
    warning: {
      about: 'Thick amber hazard dashes race clockwise around a chunky slot border with a strong chase glow and busy sparks.',
      colors: ['#ffb347', '#7a2a12', '#fff2b8'],
      params: { dashes: 10, duty: 0.68, thickness: 0.12, crawl: 1.8, chase: 1.35, sparks: 26, sparkSize: 0.104, corner: 0.12 },
    },
    quiet: {
      about: 'A slim, steady pale-blue dashed border with many short careful ticks and only a few slow sparks.',
      colors: ['#9fd8ff', '#3b5b96', '#dff3ff'],
      params: { dashes: 24, duty: 0.32, thickness: 0.055, crawl: 0.5, chase: 0.2, sparks: 4, sparkSize: 0.06, corner: 0.1 },
    },
    gilded: {
      about: 'A gilded emerald save-slot frame with slow gold dashes and abundant rising sparkles.',
      colors: ['#ffd35c', '#2f8f5b', '#fff6c9'],
      params: { dashes: 14, duty: 0.62, thickness: 0.105, corner: 0.3, crawl: 0.8, chase: 0.8, sparks: 32, sparkSize: 0.098 },
    },
    sharpClassic: {
      about: 'A sharp-cornered classic slot with narrow tight mint dashes crawling quickly and a few light sparks.',
      colors: ['#8cf2d0', '#1f625c', '#e8fff8'],
      params: { corner: 0.04, dashes: 20, duty: 0.48, thickness: 0.075, crawl: 1.5, chase: 0.45, sparks: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
