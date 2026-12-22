import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { HOOK_P, hookPeg, hookShadow, pegRail, plasterWall, wallFoot } from '../../shapes/wall-hook-shadow.ts';

type Param =
  | 'count' | 'span' | 'height' | 'hookSize' | 'length' | 'shrink' | 'stagger'
  | 'retractTime' | 'sway' | 'thickness' | 'softness' | 'shade' | 'dust';

const DUR = 2.8;
/** Hook size in effect units at intensity 1, hook size 1. */
const HSCALE = 0.78;

/** A point on the hook's cubic spine, in hook-local units (x right, y up, mount at 0, 0). */
function spineAt(t: number): [number, number] {
  const s = 1 - t;
  const a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
  return [
    a * HOOK_P.p0[0] + b * HOOK_P.p1[0] + c * HOOK_P.p2[0] + d * HOOK_P.p3[0],
    a * HOOK_P.p0[1] + b * HOOK_P.p1[1] + c * HOOK_P.p2[1] + d * HOOK_P.p3[1],
  ];
}

function spineDir(t: number): [number, number] {
  const s = 1 - t;
  const a = 3 * s * s, b = 6 * s * t, c = 3 * t * t;
  return [
    a * (HOOK_P.p1[0] - HOOK_P.p0[0]) + b * (HOOK_P.p2[0] - HOOK_P.p1[0]) + c * (HOOK_P.p3[0] - HOOK_P.p2[0]),
    a * (HOOK_P.p1[1] - HOOK_P.p0[1]) + b * (HOOK_P.p2[1] - HOOK_P.p1[1]) + c * (HOOK_P.p3[1] - HOOK_P.p2[1]),
  ];
}

/** Closed outline of a wall hook in the extrude plane [right, up]: a thick curved arm with a boss at the
 * mount and a rounder tip, measured from the mount at the origin. */
function hookOutline(thick: number, scale: number): [number, number][] {
  const steps = 12;
  const bossR = Math.max(HOOK_P.bossR, thick * 1.45);
  const tipR = Math.max(HOOK_P.tipR, thick * 1.22);
  const half = (t: number): number => thick
    + (bossR - thick) * Math.exp(-((t / 0.1) ** 2))
    + (tipR - thick) * Math.exp(-(((1 - t) / 0.1) ** 2));
  const side = (t: number, sign: number): [number, number] => {
    const p = spineAt(t), d = spineDir(t), len = Math.hypot(d[0], d[1]) || 1;
    const nx = -d[1] / len, ny = d[0] / len, w = half(t) * sign;
    return [(p[0] + nx * w) * scale, (p[1] + ny * w) * scale];
  };
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) pts.push(side(i / steps, 1));
  const p3 = spineAt(1), d1 = spineDir(1), l1 = Math.hypot(d1[0], d1[1]) || 1;
  const tx = d1[0] / l1, ty = d1[1] / l1, nx = -ty, ny = tx;
  for (let j = 1; j <= 3; j++) {
    const a = (j / 4) * Math.PI, c = Math.cos(a), s = Math.sin(a);
    pts.push([(p3[0] + (nx * c + tx * s) * tipR) * scale, (p3[1] + (ny * c + ty * s) * tipR) * scale]);
  }
  for (let i = steps; i >= 0; i--) pts.push(side(i / steps, -1));
  const p0 = spineAt(0), d0 = spineDir(0), l0 = Math.hypot(d0[0], d0[1]) || 1;
  const t0x = d0[0] / l0, t0y = d0[1] / l0, n0x = -t0y, n0y = t0x;
  for (let j = 1; j <= 3; j++) {
    const a = (j / 4) * Math.PI, c = Math.cos(a), s = Math.sin(a);
    pts.push([(p0[0] + (-n0x * c - t0x * s) * bossR) * scale, (p0[1] + (-n0y * c - t0y * s) * bossR) * scale]);
  }
  return pts;
}

/** A closed rounded rectangle in the extrude plane [right, up], standing on y0. */
function roundedRect(w: number, h: number, r: number, seg: number, y0 = 0): [number, number][] {
  const rr = Math.max(0.004, Math.min(r, w / 2 - 0.004, h / 2 - 0.004));
  const pts: [number, number][] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [w / 2 - rr, y0 + rr, -Math.PI / 2],
    [w / 2 - rr, y0 + h - rr, 0],
    [-w / 2 + rr, y0 + h - rr, Math.PI / 2],
    [-w / 2 + rr, y0 + rr, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return pts;
}

function buildScene(fx: Fx, calm: boolean): void {
  const {
    count, span, height, hookSize, length, shrink, stagger, retractTime,
    sway, thickness, softness, shade, dust,
  } = fx.p as Record<Param, number>;
  const n = Math.max(2, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  // The wall stands on the floor at the effect origin, its front face on the plane z = 0.
  const W = 0.5 * span * k;
  const H = height * k;
  const railY = 0.72 * H;
  const railW = 0.94 * W;
  const railH = 0.3 * k;
  const railD = 0.1 * k;
  const wallD = 0.22 * k;
  const hookD = 0.26 * k;
  const hscale = HSCALE * k * hookSize;
  const lenMax = length * 1.07;
  const swayC = calm ? sway * 0.12 : sway;
  const seed = fx.rand.range(0.1, 0.9);
  const env = (u: number): number => ease.outCubic(clamp01(u / 0.1)) * ease.smooth(clamp01((0.985 - u) / 0.17));
  // The cast shadow is thrown down and to the right of its hook, as a low light from the upper left would.
  const offX = 0.3 * hscale;
  const offY = -0.24 * hscale;
  // Keep hooks and their cast shadows on the wall: the shadow quad reaches (k + cx) of its stretch right of
  // its own mount and (k - cx) to the left.
  const A = W - 0.47 * hscale - 0.12;
  const B = W - 0.12 - 0.3 * hscale - 1.05 * lenMax * hscale;
  // Long shadows still have to end above the skirting when a low wall and a long stretch meet.
  const fitLen = Math.max(0.3, (railY + offY - 0.06) / (0.98 * hscale));

  // The wall slab: a thick solid standing on the floor. Its front face carries the plaster in 2D.
  fx.mesh({
    name: 'wall',
    geometry: { kind: 'extrude', outline: roundedRect(2 * W, H, 0.05 * k, 3), depth: wallD, bevel: 0.018 * k },
    size: env, pos: u => [0, 0.5 * wallD * env(u), 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.28, emissive: 0.05,
    fallback: {
      shape: plasterWall,
      spec: {
        name: 'wall', color: 'primary', color2: 'secondary', color3: 'accent',
        pos: u => [0, 0.5 * H * env(u)],
        size: [u => W * env(u), u => 0.5 * H * env(u)],
        p: { corner: 0.045, courses: 5, seed },
      },
    },
  });

  // Contact shadow on the floor at the foot of the wall, in front of it.
  fx.shape(wallFoot, {
    name: 'foot', space: 'ground', pos: u => [0, -0.27 * k * env(u), 0],
    size: [u => W * env(u), u => 0.3 * k * env(u)],
    color: 'secondary', color2: 'dark', color3: 'accent', glow: 0,
    p: { soft: 1, seed },
  });

  // A row of hooks along the rail, each with its own hook-shaped cast shadow on the wall below it.
  const hooks = Array.from({ length: n }, (_, i) => {
    const f = i / (n - 1);
    const x = -A + f * (A + B) + fx.rand.range(-0.02, 0.02) * k;
    const at = 0.12 + i * stagger;
    return {
      x,
      rot: fx.rand.range(-0.045, 0.045),
      len: Math.min(length * (1 + fx.rand.range(-0.06, 0.06)), fitLen),
      lean: 0.09 + fx.rand.range(-0.03, 0.03),
      at,
      dur: retractTime,
      i,
    };
  });

  // The hook-shaped shadows on the wall, drawn before the rail and hooks so they sit behind them in 2D.
  for (const h of hooks) {
    fx.shape(hookShadow, {
      name: 'shadows', at: h.at, dur: h.dur,
      pos: [h.x + offX + HOOK_P.cx * h.len * hscale, railY + offY + HOOK_P.cy * h.len * hscale, 0.02],
      facing: 'upright', size: HOOK_P.k * h.len * hscale,
      color: 'secondary', color2: 'primary', color3: 'dark', glow: 0,
      p: {
        scale: (u: number): number => (1 - shrink * ease.smooth(clamp01(u / 0.82))) * (1 - ease.in(clamp01((u - 0.8) / 0.2))),
        lean: (u: number): number => h.lean + swayC * Math.sin(Math.PI * clamp01(u * 0.95)),
        len: h.len, thick: thickness, soft: softness, shade,
      },
    });
  }

  // The wooden peg rail the hooks hang from, mounted flat on the wall.
  fx.mesh({
    name: 'rail',
    geometry: { kind: 'extrude', outline: roundedRect(2 * railW, railH, 0.12 * k, 2, -railH / 2), depth: railD, bevel: 0.012 * k },
    size: env, pos: u => [0, -0.5 * railD * env(u), railY * env(u)], variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.42, emissive: 0.06,
    fallback: {
      shape: pegRail,
      spec: {
        name: 'rail', color: 'accent', color2: 'secondary', color3: 'core',
        pos: u => [0, railY * env(u)],
        size: [u => railW * env(u), u => 0.5 * railH * env(u)],
        p: { seed },
      },
    },
  });

  // The metal hooks themselves, protruding from the rail into the room.
  for (const h of hooks) {
    const outline = hookOutline(thickness, hscale);
    fx.mesh({
      name: 'hooks',
      geometry: { kind: 'extrude', outline, depth: hookD, bevel: 0.011 * k },
      size: env, pos: u => [h.x * env(u), -(hookD / 2 + railD) * env(u), railY * env(u)], rot: h.rot, variation: 0,
      color: 'core', color2: 'secondary', color3: 'accent', rim: 0.5,
      emissive: 0.1,
      fallback: {
        shape: hookPeg,
        spec: {
          name: 'hooks', rot: h.rot, color: 'core', color2: 'secondary', color3: 'accent',
          pos: u => [(h.x + HOOK_P.cx * hscale) * env(u), (railY + HOOK_P.cy * hscale) * env(u)],
          size: u => HOOK_P.k * hscale * env(u),
          p: { thick: thickness },
        },
      },
    });
  }

  // A warm light standing off the wall, growing as the low light lifts away and the shadows fall back.
  fx.light({
    name: 'shadows', color: 'core',
    intensity: (u: number): number => 0.55 + 0.5 * ease.smooth(clamp01(u / 0.8)),
    radius: W * 1.7, pos: [-0.6 * k, railY + 0.4 * k, 1.1 * k],
  });

  // Dust motes drifting in the light in front of the wall.
  if (dust > 0) {
    fx.field({
      name: 'dust', sprite: 'mote', rate: dust * fx.intensity, dur: DUR - 1.5, life: [0.7, 1.4],
      from3d: { shape: 'box', w: W * 1.6, h: H * 0.8, d: 0.5 * k, at: [0, railY * 0.75, 0.32 * k] },
      dir: 0.35, spread: 1.1, speed: [0.03 * k, 0.14 * k], gravity: -0.035, gravityZ: 0.02, drag: 0.5,
      flow: { strength: 0.05, scale: 0.7, scroll: 0.35 },
      size: [0.025 * k, 0.055 * k], sizeOver: keys([0, 0.3], [0.3, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.55,
    });
  }

  fx.sound('wind', { volume: 0.12, pitch: 0.85 });
  for (const h of hooks) fx.sound('tick', { at: h.at + h.dur * 0.55, volume: 0.07, pitch: 0.78 + 0.05 * h.i });
}

export default defineEffect({
  id: 'shadow.wall-hook-shadows',
  title: 'Wall hook shadows shrinking in sequence',
  category: 'shadow',
  use: 'Place on a wall with a row of hooks when a low light lifts and their hook-shaped shadows pull back one after another along the wall.',
  find: {
    en: [
      'wall hook shadows shrinking sequentially', 'hook shaped shadows retracting along a wall', 'coat hook cast shadows pulling back',
      'row of wall hooks shadows shortening', 'hooks on a rail shrinking shadows',
    ],
    zh: ['墙上挂钩影子依次缩短', '成排挂钩投影逐个收回', '壁钩阴影依次收缩', '挂钩在墙上的影子退回', '木排钩投影缩短'],
  },
  events: ['checkpoint', 'level.start'],
  timing: 'once',
  duration: DUR,
  extent: 2.3,
  center: [0, 1.5],
  extentMax: 3.0,
  kind: 'shadow',
  objects: ['wall', 'rail', 'hooks'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of hooks along the rail, each with its own shadow.' },
    span: { default: 4.6, min: 3.2, max: 6.0, about: 'Width of the wall in units.' },
    height: { default: 3.0, min: 2.2, max: 3.6, about: 'Height of the wall in units.' },
    hookSize: { default: 1, min: 0.8, max: 1.25, about: 'Size of each hook relative to the rail.' },
    length: { default: 1.4, min: 0.8, max: 1.9, about: 'Initial cast length of each hook shadow in hook sizes.' },
    shrink: { default: 0.92, min: 0.45, max: 1, about: 'How far each shadow pulls back into its hook before it vanishes; 1 pulls it all the way.' },
    stagger: { default: 0.26, min: 0.05, max: 0.34, about: 'Seconds between one hook shadow starting to pull back and the next.' },
    retractTime: { default: 1.4, min: 0.7, max: 1.5, about: 'Seconds each hook shadow takes to pull back.' },
    sway: { default: 0.09, min: 0, max: 0.22, about: 'Sideways sway of each shadow as it pulls back in radians, 0 for still.' },
    thickness: { default: 0.095, min: 0.07, max: 0.115, about: 'Half-thickness of the hook arm in hook units.' },
    softness: { default: 0.32, min: 0.1, max: 0.65, about: 'Softness of the shadow penumbra.' },
    shade: { default: 0.8, min: 0.55, max: 0.95, about: 'Darkness of the shadows.' },
    dust: { default: 9, min: 0, max: 20, about: 'Dust motes drifting in the air before the wall per second; 0 for none.' },
  },
  variants: {
    lowSun: {
      about: 'Long amber evening shadows stretch far and pull back in a slow wave.',
      colors: ['#ffb46a', '#5b2f48', '#ffe6b0'],
      params: { length: 1.85, stagger: 0.3, retractTime: 1.45, sway: 0.18, shrink: 0.98, shade: 0.86 },
    },
    coatRack: {
      about: 'Four small hooks on a compact rail ripple their short shadows away in quick succession.',
      params: { count: 4, span: 3.4, height: 2.5, hookSize: 0.82, length: 1.05, stagger: 0.14, retractTime: 0.9, thickness: 0.08 },
    },
    heavyBrass: {
      about: 'Two large brass hooks on a tall wall lose their broad deep shadows one after the other.',
      colors: ['#ffd36b', '#6b3d26', '#fff3c4'],
      params: { count: 2, span: 4.4, height: 3.4, hookSize: 1.15, length: 1.75, stagger: 0.3, retractTime: 1.45, thickness: 0.11, shade: 0.9 },
    },
  },
  build(fx) { buildScene(fx, false); },
  reduced(fx) { buildScene(fx, true); },
});
