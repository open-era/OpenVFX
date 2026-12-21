// Shapes for a machine bay: the cradle that lifts a sleeping machine, and the floor doors it rises through.
// Both are drawn in units (the quad's SIZE), so a plate is as wide in the world as its `width` says.
import { defineShape } from '../core/define.ts';

/**
 * A side view of a steel lifting cradle carrying a machine lying on it, held by up to eight clamps. `release` counts the
 * clamps let go: clamp i swings open as release goes from i to i + 1, so a rising count frees them one at a time.
 * c0 is the steel, c1 the lit edges, c2 the clamps, hazard stripes and the machine's eye. The plate is `width` units
 * from its middle to either end and sits 0.6 units below the quad's centre.
 */
export const mechaCradle = defineShape({
  name: 'mecha-cradle',
  about: 'A steel lifting cradle with a machine lying on it and up to eight clamps that release one at a time (release counts them). c0 steel, c1 lit edge, c2 clamps and eye.',
  params: { width: 1.1, release: 0, n: 4, wake: 0, dark: 0.75, rim: 1, bloom: 1 },
  glsl: `float mcBox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// A band just inside an outline, in units. off keeps it clear of a theme's ink line.
float mcLit(float d, float off, float w) {
  float inside = -d - off;
  float lip = step(0.0, inside) * (1.0 - smoothstep(0.0, w, inside));
  return max(lip, EDGE * (1.0 - smoothstep(0.0, w * 0.8, -d)));
}

vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float W = p_width;
  float s = W / 1.1;
  float sq = sqrt(s);
  float off = uStyle.z * 0.22 * 0.5 * SIZE.y;
  // The cradle: a slab with an under-frame.
  float dPlate = min(mcBox(q, vec2(0.0, -0.6), vec2(W, 0.11), 0.05), mcBox(q, vec2(0.0, -0.8), vec2(W * 0.5, 0.07), 0.03));
  // The machine, lying along the plate: a long torso, a head at the left, shoulders, a back gun and legs.
  float dM = mcBox(q, vec2(0.0, -0.27), vec2(0.72 * s, 0.2), 0.08);
  dM = min(dM, mcBox(q, vec2(-0.5 * s, -0.04), vec2(0.17 * s, 0.17), 0.05));
  dM = min(dM, mcBox(q, vec2(-0.92 * s, -0.2), vec2(0.15 * sq, 0.15), 0.06));
  dM = min(dM, mcBox(q, vec2(0.22 * s, 0.1), vec2(0.24 * s, 0.07), 0.03));
  dM = min(dM, mcBox(q, vec2(1.0 * s, -0.36), vec2(0.28 * s, 0.09), 0.035));
  float dEye = mcBox(q, vec2(-0.95 * s, -0.19), vec2(0.08 * sq, 0.03), 0.012);
  // The clamps: posts on the plate with a hook over the machine, each swinging outward when its turn comes.
  float dC = 1e3;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_n);
    float t = p_n > 1.5 ? fi / (p_n - 1.0) : 0.5;
    float cx = mix(-0.8, 0.8, t) * W;
    float side = cx < 0.0 ? 1.0 : -1.0;
    float th = side * 1.25 * smoothstep(fi, fi + 1.0, p_release);
    float c = cos(th);
    float sn = sin(th);
    vec2 r = q - vec2(cx, -0.49);
    vec2 l = vec2(c * r.x + sn * r.y, -sn * r.x + c * r.y);
    float arm = mcBox(l, vec2(0.0, 0.1), vec2(0.035, 0.1), 0.015);
    float hook = mcBox(l, vec2(side * 0.055, 0.19), vec2(0.075, 0.03), 0.012);
    dC = min(dC, mix(1e3, min(arm, hook), on));
  }
  float d = min(min(dPlate, dM), dC);
  float dn = d / SIZE.y;
  float cover = max(fill(dn), EDGE * 0.35 * p_bloom * halo(max(dn, 0.0), 0.09));
  vec3 col;
  if (dC < 0.0) {
    col = mix(c2, c1, mcLit(dC, off, 0.025) * 0.5);
  } else if (dM < 0.0) {
    col = mix(c0 * p_dark, c1, clamp(mcLit(dM, off, 0.05) * p_rim, 0.0, 1.0));
    float eye = step(dEye, 0.0);
    col = mix(col, c2, eye * (0.3 + 0.7 * p_wake));
  } else {
    float stripes = step(0.5, fract((q.x + q.y) * 3.5));
    float band = step(q.y, -0.625) * step(-0.69, q.y) * step(dPlate, -0.0);
    col = mix(mix(c0, c1, 0.3 * EDGE), c2 * 0.9, stripes * band);
    col = mix(col, c1, clamp(mcLit(dPlate, off, 0.03) * p_rim * step(-0.6, q.y), 0.0, 1.0));
  }
  return vec4(inked(col, dn * 2.0), cover);
}`,
});

// ---- solid cradle and machine parts, built at width 1.1 (the default `width`; `size` scales them with the parameter)

/** An extruded solid: a [right, up] outline swept through `depth` along the away axis. */
interface ExtrudeSolid {
  kind: 'extrude';
  outline: [number, number][];
  depth: number;
  bevel: number;
}

interface Outline {
  pts: [number, number][];
  to(x: number, y: number): Outline;
  arc(cx: number, cy: number, r: number, a0: number, a1: number, steps?: number): Outline;
}

/** A counterclockwise [right, up] outline traced point by point. */
function outline(x: number, y: number): Outline {
  const pts: [number, number][] = [[x, y]];
  const out: Outline = {
    pts,
    to(nx, ny) {
      const last = pts[pts.length - 1]!;
      if (Math.hypot(nx - last[0], ny - last[1]) > 1e-6) pts.push([nx, ny]);
      return out;
    },
    arc(cx, cy, r, a0, a1, steps = 2) {
      for (let i = 1; i <= steps; i += 1) {
        const a = a0 + ((a1 - a0) * i) / steps;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      return out;
    },
  };
  return out;
}

/** A rounded rectangle [right, up] outline, counterclockwise, with the closing point left off. */
function roundRect(cx: number, cy: number, hx: number, hy: number, r: number, steps = 2): [number, number][] {
  const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy;
  return outline(x0 + r, y0)
    .to(x1 - r, y0)
    .arc(x1 - r, y0 + r, r, -Math.PI / 2, 0, steps)
    .to(x1, y1 - r)
    .arc(x1 - r, y1 - r, r, 0, Math.PI / 2, steps)
    .to(x0 + r, y1)
    .arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, steps)
    .to(x0, y0 + r)
    .arc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, steps)
    .pts.slice(0, -1);
}

/** The bed: the wide plate slab with its under-frame hanging below, one simple outline. */
function bedOutline(): [number, number][] {
  const x0 = -1.1, x1 = 1.1, y0 = -0.11, y1 = 0.11, r = 0.05;
  const ux = 0.55, uy = -0.25, ur = 0.03;
  return outline(x0 + r, y0)
    .to(-ux, y0)
    .to(-ux, uy + ur)
    .arc(-ux + ur, uy + ur, ur, Math.PI, Math.PI * 1.5, 2)
    .to(ux - ur, uy)
    .arc(ux - ur, uy + ur, ur, Math.PI * 1.5, Math.PI * 2, 2)
    .to(ux, y0)
    .to(x1 - r, y0)
    .arc(x1 - r, y0 + r, r, -Math.PI / 2, 0, 2)
    .to(x1, y1 - r)
    .arc(x1 - r, y1 - r, r, 0, Math.PI / 2, 2)
    .to(x0 + r, y1)
    .arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, 2)
    .to(x0, y0 + r)
    .arc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, 2)
    .pts.slice(0, -1);
}

/** The machine body: long torso, shoulder block on the left, leg block on the right, one simple outline. */
function bodyOutline(): [number, number][] {
  const tx = 0.72, ty0 = 0.13, ty1 = 0.53, tr = 0.05;
  const sx0 = -0.67, sx1 = -0.33, sy1 = 0.73, sr = 0.04;
  const lx1 = 1.28, ly0 = 0.21, ly1 = 0.33, lr = 0.035;
  return outline(-tx + tr, ty0)
    .to(tx - tr, ty0)
    .arc(tx - tr, ty0 + tr, tr, -Math.PI / 2, 0, 2)
    .to(tx, ly0)
    .to(lx1 - lr, ly0)
    .arc(lx1 - lr, ly0 + lr, lr, -Math.PI / 2, 0, 2)
    .to(lx1, ly1 - lr)
    .arc(lx1 - lr, ly1 - lr, lr, 0, Math.PI / 2, 2)
    .to(tx, ly1)
    .to(tx, ty1 - tr)
    .arc(tx - tr, ty1 - tr, tr, 0, Math.PI / 2, 2)
    .to(sx1, ty1)
    .to(sx1, sy1 - sr)
    .arc(sx1 - sr, sy1 - sr, sr, 0, Math.PI / 2, 2)
    .to(sx0 + sr, sy1)
    .arc(sx0 + sr, sy1 - sr, sr, Math.PI / 2, Math.PI, 2)
    .to(sx0, ty1)
    .arc(sx0, ty1 - tr, tr, Math.PI / 2, Math.PI, 2)
    .to(-tx, ty0 + tr)
    .arc(-tx + tr, ty0 + tr, tr, Math.PI, Math.PI * 1.5, 2)
    .pts.slice(0, -1);
}

/** One clamp standing on the plate top (pivot at its base): a post with a hook reaching over the machine. */
function clampOutline(side: number): [number, number][] {
  const ax0 = -0.035, ax1 = 0.035, ay1 = 0.2, ar = 0.015;
  const hx0 = -0.02, hx1 = 0.13, hy0 = 0.16, hy1 = 0.22, hr = 0.012;
  const pts = outline(ax0 + ar, 0)
    .to(ax1 - ar, 0)
    .arc(ax1 - ar, ar, ar, -Math.PI / 2, 0, 2)
    .to(ax1, hy0)
    .to(hx1 - hr, hy0)
    .arc(hx1 - hr, hy0 + hr, hr, -Math.PI / 2, 0, 2)
    .to(hx1, hy1 - hr)
    .arc(hx1 - hr, hy1 - hr, hr, 0, Math.PI / 2, 2)
    .to(hx0 + hr, hy1)
    .arc(hx0 + hr, hy1 - hr, hr, Math.PI / 2, Math.PI, 2)
    .to(hx0, ay1)
    .arc(ax0 + ar, ay1 - ar, ar, Math.PI / 2, Math.PI, 2)
    .to(ax0, ar)
    .arc(ax0 + ar, ar, ar, Math.PI, Math.PI * 1.5, 2)
    .pts.slice(0, -1);
  if (side > 0) return pts;
  return pts.map(([x, y]): [number, number] => [-x, y]).reverse();
}

/** The cradle plate with its under-frame, a deep slab: origin at the plate's middle. */
export const mechaBed: ExtrudeSolid = { kind: 'extrude', outline: bedOutline(), depth: 1.0, bevel: 0.02 };
/** The machine body (torso, shoulders, legs): a thick solid lying on the plate. */
export const mechaBody: ExtrudeSolid = { kind: 'extrude', outline: bodyOutline(), depth: 0.56, bevel: 0.02 };
/** The machine's head block at the left end. */
export const mechaHead: ExtrudeSolid = { kind: 'extrude', outline: roundRect(-0.92, 0.4, 0.15, 0.15, 0.06, 2), depth: 0.34, bevel: 0.02 };
/** The back gun rail on top of the torso. */
export const mechaGun: ExtrudeSolid = { kind: 'extrude', outline: roundRect(0.22, 0.7, 0.24, 0.07, 0.03, 2), depth: 0.2, bevel: 0.015 };
/** The eye: a short bar wrapping the head's front and back. */
export const mechaEye: ExtrudeSolid = { kind: 'extrude', outline: roundRect(-0.95, 0.41, 0.08, 0.03, 0.012, 2), depth: 0.4, bevel: 0.006 };
/** A left clamp bracket (post and hook reaching right), pivoted at its foot; spans the plate's depth. */
export const mechaClampL: ExtrudeSolid = { kind: 'extrude', outline: clampOutline(1), depth: 1.02, bevel: 0 };
/** A right clamp bracket (post and hook reaching left), pivoted at its foot; spans the plate's depth. */
export const mechaClampR: ExtrudeSolid = { kind: 'extrude', outline: clampOutline(-1), depth: 1.02, bevel: 0 };

/**
 * Two floor doors that slide apart from the middle (`open` 0 shut, 1 fully apart) over a dark slot with a lit lip.
 * c0 is the steel, c1 the lit edge and the slot's lip, c2 the chevrons on the doors' inner ends. The doors' top is at
 * the quad's centre line, so the quad's middle is the floor.
 */
export const mechaHatch = defineShape({
  name: 'mecha-hatch',
  about: 'Two floor doors that slide apart over a dark slot: c0 steel, c1 edge and lip, c2 chevrons. open 0 shut, 1 apart.',
  params: { open: 0, dark: 0.5, bloom: 1 },
  glsl: `float mhBox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float o = clamp(p_open, 0.0, 1.0);
  float shift = 0.47 + 1.15 * o;
  float dL = mhBox(q, vec2(-shift, -0.07), vec2(0.47, 0.07), 0.02);
  float dR = mhBox(q, vec2(shift, -0.07), vec2(0.47, 0.07), 0.02);
  float dDoor = min(dL, dR);
  float dSlot = mhBox(q, vec2(0.0, -0.07), vec2(0.94, 0.07), 0.02);
  float dn = min(dDoor, dSlot) / SIZE.y;
  float cover = max(fill(dn), EDGE * 0.3 * p_bloom * halo(max(dn, 0.0), 0.12));
  float ink = uStyle.z * 0.22 * SIZE.y;
  vec3 col;
  if (dDoor < 0.0) {
    float chev = step(0.5, fract((abs(q.x) + q.y) * 4.0));
    float inner = step(abs(q.x), shift - 0.28) * step(0.0, -dDoor - ink);
    col = mix(c0 * (0.5 + 0.5 * p_dark), c2 * 0.9, chev * inner);
    col = mix(col, c1, step(0.0, -dDoor - ink) * (1.0 - smoothstep(0.0, 0.025, -dDoor - ink)));
  } else {
    col = mix(c0 * 0.18, c1, (1.0 - smoothstep(0.0, 0.03, -dSlot)) * o);
  }
  return vec4(inked(col, dn * 2.0), cover);
}`,
});
