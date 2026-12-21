import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { eveningHill, hillLightGroup } from '../../shapes/light-hill-lights.ts';

type Params = 'count' | 'span' | 'rise' | 'radius' | 'spill' | 'sweep' | 'thread' | 'twinkle';

// ---- 3D-first design: the ridge is a solid extruded hill standing on the floor in the three.js floor view,
// with the original drawn face placed upright on its front and the lights anchored at depth on that face.
// The flat hosts draw a solid's silhouette squashed vertically by 0.866 and shifted by its ground placement,
// so the outline is pre-stretched by 1/0.866 about a point chosen so its 2D silhouette sits a small margin
// inside the drawn hill (which is drawn over it in 2D). In 3D that stretch is invisible: the solid under the
// face only shows its depth and sides as the camera orbits.
const UNSQUASH = 1 / Math.sqrt(0.75);
/** Drawn crest height (effect units) of the hill shape at x = u (u in -1..1 across the span). */
const crestOf = (rise: number, u: number) => rise * ((1 - u * u) * (1 + 0.19 * Math.sin(4.8 * u + 0.5)) - 0.55);
/** Drawn body thickness below the crest once the hill is fully open. */
const thickOf = (rise: number, u: number) => Math.max(0, 1 - u * u) * (0.33 + rise * (0.85 + 0.19 * Math.sin(4.8 * u + 0.5)));
/** Lowest point of the drawn hill above the effect origin. */
const baseOf = (rise: number) => {
  let low = Infinity;
  for (let i = 0; i <= 400; i += 1) {
    const u = -1 + (2 * i) / 400;
    low = Math.min(low, crestOf(rise, u) - thickOf(rise, u));
  }
  return low;
};
/** Steady vertical offset so the default ridge's foot rests on floor height 0 in the floor view. */
const RIDGE_LIFT = -baseOf(1.15);

type RidgeSolid = { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number };
type RidgeLayout = { solid: RidgeSolid; py: number; depth: number; front: number };
const ridges = new Map<string, RidgeLayout>();

/** Solid hill cut from the drawn ridge outline, standing upright with its depth extruded toward the viewer. */
function ridgeLayout(span: number, rise: number): RidgeLayout {
  const key = `${span.toFixed(4)}|${rise.toFixed(4)}`;
  const cached = ridges.get(key);
  if (cached) return cached;
  const horizon = 0.55 * rise + 0.52;
  // Margins keep the flat silhouette clear of the drawn hill's soft antialiased rim (which is about 1.5 px
  // wide in any cell, plus the crest slope's share), so the solid never tints the drawn hill in 2D.
  const epsTop = 0.09 + 0.04 * rise;
  const epsBottom = 0.08 + 0.025 * rise;
  let peak = -Infinity;
  for (let i = 0; i <= 800; i += 1) peak = Math.max(peak, crestOf(rise, -1 + (2 * i) / 800));
  let low = Infinity;
  for (let i = 0; i <= 800; i += 1) {
    const u = -1 + (2 * i) / 800;
    low = Math.min(low, crestOf(rise, u) - thickOf(rise, u));
  }
  // Balanced so the solid sits inside the drawn face in 3D (top below the crest, foot above the drawn base).
  const shift = 0.5 * (0.134 * peak - epsTop + epsBottom + 0.134 * low);
  let edge = 0.5;
  let found = false;
  for (let i = 1; i <= 1000; i += 1) {
    const u = 1 - i / 1000;
    if (!found && thickOf(rise, u) >= epsTop + epsBottom + 0.02) { edge = u; found = true; }
  }
  const samples = 31;
  const outline: [number, number][] = [];
  for (let k = 0; k < samples; k += 1) {
    const u = -edge + (2 * edge * k) / (samples - 1);
    outline.push([span * u, UNSQUASH * (crestOf(rise, u) - epsTop - shift)]);
  }
  for (let k = samples - 1; k >= 0; k -= 1) {
    const u = -edge + (2 * edge * k) / (samples - 1);
    outline.push([span * u, UNSQUASH * (crestOf(rise, u) - thickOf(rise, u) + epsBottom - shift)]);
  }
  const depth = 0.9 * horizon + 0.1;
  // Away offset that places the flat silhouette inside the drawn hill and sets the solid's depth in 3D.
  const py = 2 * (shift + 0.134 * RIDGE_LIFT);
  const layout: RidgeLayout = { solid: { kind: 'extrude', outline, depth }, py, depth, front: depth / 2 - py };
  ridges.set(key, layout);
  return layout;
}

function illuminate(fx: Fx<Params>, calm: boolean) {
  const { span, rise, radius, spill, sweep, thread, twinkle } = fx.p;
  const count = Math.round(fx.p.count);
  const flat = fx.look.solid > 0;
  const strength = Math.sqrt(fx.intensity);
  const warm = (part: string): Role => fx.recoloured(part) ? 'primary' : 'gold';
  const crest = (x: number) => rise * ((1 - x*x) * (1 + 0.19*Math.sin(4.8*x + 0.5)) - 0.55);
  const horizon = 0.55 * rise + 0.52;
  const open = (u: number) => ease.outCubic(clamp01(u / 0.115)) * ease.smooth(clamp01((0.94-u)/0.19));
  const ridge = ridgeLayout(span, rise);
  const faceZ = ridge.front + 0.015;
  // The solid hillside ridge stands on the floor; its drawn face is the original shape on the solid's front, and in
  // 2D the solid's silhouette is tucked under that drawn face, so the 2D picture is unchanged.
  fx.mesh({
    name: 'hill', geometry: ridge.solid, pos: [0, ridge.py, RIDGE_LIFT], size: 1, count: 1, variation: 0, dur: fx.duration,
    color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.45, emissive: 0.12,
    alpha: u => ease.smooth(clamp01((open(u) - 0.995) / 0.005)),
    fallback: 'none',
  });
  fx.shape(eveningHill, {
    name: 'hill', dur: fx.duration, pos: [0, RIDGE_LIFT, faceZ], facing: 'upright', size: [span / 0.96, horizon],
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { rise: rise / horizon, depth: 0.33 / horizon, open, shade: fx.recoloured('hill') ? 1 : 0.5 },
    alpha: u => flat ? (open(u) > 0.015 ? 1 : 0) : open(u),
  });

  const spacing = span * 1.68 / (count - 1);
  const lamps = Array.from({ length: count }, (_, i) => {
    const s = i / (count - 1);
    const x = (2*s - 1)*0.84;
    const phase = fx.rand.next();
    const variation = 1 + (phase - 0.5)*0.36*(1-thread);
    const r = Math.min(radius * variation * (0.7 + 0.3*strength) * (1+0.5*thread), spacing * 0.43);
    const pos: Vec2 = [span*x, crest(x) + r * 0.18*(1-thread)];
    const at = 0.12 + s * sweep * (calm ? 0.18 : 1);
    const gain = (t: number) => {
      const flicker = Math.sin(TAU * (phase + t * (0.6 + phase*0.35)));
      const on = clamp01(t / (calm ? 0.5 : 0.23));
      const off = ease.smooth(clamp01((2.91 - (1-s)*0.37 - at - t) / 0.54));
      return (calm ? ease.smooth(on) : ease.outBack(on)) * off * (1 + (calm ? 0.02 : 0.10)*twinkle*flicker);
    };
    return { pos, r, at, gain, phase };
  });

  // Each batch shares a bounding box; the shader evaluates up to four lamps in it.
  const passes = ['spill', 'lights', 'glints'] as const;
  for (const [pass, name] of passes.entries()) {
    for (let start = 0; start < count; start += 4) {
      const batch = lamps.slice(start, start+4);
      const xs = batch.map(l => l.pos[0]);
      const ys = batch.map(l => l.pos[1]);
      const x = (Math.min(...xs) + Math.max(...xs))/2;
      const y = (Math.min(...ys) + Math.max(...ys))/2;
      const reach = pass === 0 ? spill*(flat ? 0.74 : 1) : pass === 1 ? 1 : 2.35*twinkle;
      const pad = Math.max(0.01, Math.max(...batch.map(l => l.r))*reach*1.32);
      const h = Math.max(...ys)-y + pad;
      const w = Math.max(...xs)-x + pad;
      const p: Record<string, number | ((u: number) => number)> = { thread, pass };
      batch.forEach(({ pos, at, gain, r, phase }, i) => {
        p[`x${i}`] = (pos[0]-x)/h;
        p[`y${i}`] = (pos[1]-y)/h;
        p[`r${i}`] = u => {
          const t = u*fx.duration-at;
          const base = r*gain(t)/h;
          if (pass !== 2) return base*reach;
          const spark = Math.max(0,1-Math.abs(t-0.19)/0.22);
          const shimmer = Math.max(0,1-Math.abs(t+at-1.3-phase*0.95)/0.38);
          return base*twinkle*(calm ? 0.86 : 2.35*spark + 1.95*shimmer);
        };
      });
      fx.shape(hillLightGroup, {
        name, pos: [x, y + RIDGE_LIFT, faceZ + 0.02 + pass * 0.013], size: [w,h], dur: fx.duration, p,
        color: pass === 0 ? warm(name) : pass === 1 ? 'accent' : 'core',
        color2: pass === 0 ? 'secondary' : warm(name), color3: 'core',
        glow: flat ? 0 : pass === 0 ? 0.72 : pass === 1 ? 0.3 : 0.6,
        alpha: u => u < 0.91 && (pass !== 2 || twinkle > 0) ? 1 : 0,
      });
    }
  }
  fx.sound('sparkle', { at: 0.12, pitch: 0.82, volume: 0.26 });
  fx.sound('sparkle', { at: lamps[count-1]!.at, pitch: 1.17, volume: 0.18 });
}

export default defineEffect({
  id: 'light.hill-lights',
  title: 'Row of warm hill lights',
  category: 'light',
  use: 'Place at the centre of a distant ridge to light a hillside path one lamp at a time at dusk.',
  find: {
    en: ['row of warm hill lights', 'golden lights along a ridge', 'hillside lights at dusk', 'lamps turning on in sequence'],
    zh: ['山坡上的一排暖灯', '山脊灯火', '黄昏山路亮灯', '依次点亮的灯光'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 3.2, extent: 3.25, extentMax: 4.45, center: [0, RIDGE_LIFT],
  kind: 'lamprow', objects: ['hill'],
  params: {
    count: { default: 9, min: 5, max: 13, about: 'Number of lights along the crest.' },
    span: { default: 2.85, min: 2.1, max: 3.55, about: 'Half the width of the hillside.' },
    rise: { default: 1.15, min: 0, max: 1.65, about: 'Height of the crest above its ends, with 0 for a straight row.' },
    radius: { default: 0.19, min: 0.13, max: 0.26, about: 'Size of each light, limited by the space to its neighbours.' },
    spill: { default: 3.25, min: 2.3, max: 4.2, about: 'Reach of the surrounding light in lamp radii.' },
    sweep: { default: 1.04, min: 0.36, max: 1.74, about: 'Seconds from the first ignition to the last.' },
    thread: { default: 0, min: 0, max: 1, about: 'Stretch round lights into short, slanting stitches.' },
    twinkle: { default: 1, min: 0, max: 1.5, about: 'Strength of the little star glints, 0 for none.' },
  },
  variants: {
    stitches: {
      about: 'A straight row of slanted thread stitches lights up from left to right on a seam.',
      params: { rise: 0, thread: 1, count: 10, sweep: 1.62, radius: 0.24, spill: 2.3, twinkle: 0.48 },
      parts: { hill: { off: true } }, colors: ['#ffce71', '#c44727', '#fff1bc'],
    },
    alpine: {
      about: 'Five large icy beacons catch the light high on a steep mountain pass.',
      params: { count: 5, rise: 1.64, radius: 0.26, spill: 4, sweep: 0.64 },
      colors: ['#7bfaff', '#283479', '#5377d3'],
    },
    embankment: {
      about: 'A low, densely lit riverbank turns on almost all at once beneath a rosy sky.',
      params: { count: 13, rise: 0.45, radius: 0.14, sweep: 0.38, twinkle: 0.3 },
      colors: ['#ff983d', '#603457', '#e05958'], speed: 0.75,
    },
    stringLights: {
      about: 'A straight string of small warm bulbs switches on one after another from left to right.',
      params: { count: 13, rise: 0, radius: 0.15, spill: 2.8, sweep: 1.7, twinkle: 0.35 },
      parts: { hill: { off: true } }, colors: ['#ffd76a', '#9a3b2d', '#fff4d0'],
    },
  },
  build: fx => illuminate(fx, false),
  reduced: fx => illuminate(fx, true),
});
