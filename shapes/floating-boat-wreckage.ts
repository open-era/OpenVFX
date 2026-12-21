import { defineShape } from '../core/index.ts';

/** Draws nothing: the 2D face of a mesh that carries its own artwork in the parent's 2D drawing. */
export const inkless = defineShape({
  name: 'inkless',
  about: 'An empty fallback for a solid detail whose look is already painted by its parent drawing.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    return vec4(0.0);
  }`,
});

export const hullWake = defineShape({
  name: 'hull-wake',
  about: 'A curled waterline travelling with a piece of the boat.',
  params: { swell: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float d = abs(length(uv*vec2(1.0, 3.7)) - 0.77 - 0.085*p_swell) - 0.105;
    return vec4(mix(c0,c1,0.5+0.5*uv.x), fillw(0.35*d,0.08));
  }`,
});

export const brokenBow = defineShape({
  name: 'broken-bow',
  about: 'Sheared hull with a raised prow, a bright gunwale and a pair of inset portholes.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    float prow = max(0.0, uv.x + 0.05);
    float rail = 0.24 + 0.33 * prow * prow;
    float keel = -0.37 + 0.42 * max(0.0, uv.x - 0.16);
    float tear = -0.73 + 0.18 * abs(fract(uv.y * 4.5) * 2.0 - 1.0);
    float d = max(max(uv.y - rail, keel - uv.y), max(tear - uv.x, uv.x - 0.65 - 0.52 * uv.y));
    float stripe = rail - uv.y;
    vec3 col = mix(c1, c0, 0.28 + 0.5 * smoothstep(-0.35, 0.24, uv.y));
    col = mix(col, c1, fillw(abs(stripe - 0.13) - 0.034, 0.1));
    col = mix(col, c2, fillw(stripe - 0.09, 0.14));
    float port = length(vec2(abs(uv.x + 0.02) - 0.24, uv.y + 0.026 - 0.08 * uv.x));
    col = mix(col, c2, fillw(port - 0.116, 0.2));
    col = mix(col, c1 * 0.55, fillw(port - 0.077, 0.15));
    return vec4(inked(col, d), fillw(d, 0.45));
  }`,
});

export const shipsHelm = defineShape({
  name: 'ships-helm',
  about: 'Eight knobbed spokes, a thick outer rim and a bright axle cap.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    vec2 q = abs(uv);
    q = vec2(max(q.x,q.y), min(q.x,q.y));
    vec2 f = vec2(max(q.x, (q.x+q.y)*0.707107), min(q.y,(q.x-q.y)*0.707107));
    float spoke = max(f.y - 0.057, f.x - 0.86);
    float grip = length(f - vec2(0.843, 0.0)) - 0.088;
    float rim = abs(r - 0.59) - 0.095;
    float d = min(min(spoke, grip), min(rim, r-0.204));
    vec3 col = mix(c1, c0, fillw(min(rim,grip), 0.18));
    col = mix(col, c2, fillw(min(abs(r-0.62)-0.027, r-0.132), 0.1));
    return vec4(inked(col, d), fillw(d, 0.22));
  }`,
});

export const floePrism = defineShape({
  name: 'floe-prism',
  about: 'A double-ended ice prism with three cut faces and a passing reflection.',
  params: { gleam: 0, tilt: 0, wake: 0.85 },
  glsl: `vec4 shape(vec2 point) {
    vec2 flow = vec2(point.x, (point.y + 0.52)*3.25);
    float ring = max(abs(length(flow) - 0.84*p_wake) - 0.122, 0.13 - abs(flow.y + 0.35*flow.x));
    vec2 uv = rot2(p_tilt) * point;
    float x = uv.x + 0.05 * uv.y;
    float d = max(abs(x)-0.51, max(0.76*abs(x) + 0.66*uv.y - 0.58, 0.57*abs(x)-0.78*uv.y-0.64));
    float ridge = x + 0.11 - uv.y*0.1;
    float crown = uv.y - 0.16 - 0.47 * abs(ridge);
    vec3 col = mix(c1, c0, fillw(ridge, 0.15));
    col = mix(col, c2, fillw(-crown, 0.32));
    col = mix(col, c1, 0.5 * fillw(uv.y + 0.38 + 0.32*abs(ridge), 0.2));
    col = mix(col, c2, fillw(abs(ridge) - 0.033, 0.1));
    col = mix(col, c2, 0.65 * fillw(abs(uv.y - x*0.52 - p_gleam) - 0.065, 0.14));
    float body = fillw(d, 0.46);
    vec3 water = mix(c1, c0, 0.5 + 0.5 * flow.x);
    return vec4(mix(water, inked(col,d), body), max(body, fillw(0.35 * ring, 0.09)));
  }`,
});

/* ---- Solid geometry for the wreck props ----
 * Local axes are right (x), away (y), up (z). The 2D floor hosts foreshorten height by cos 30 deg, so every
 * solid's up axis is authored H = 1/sqrt(0.75) times the drawing height; the 2D view then keeps its drawn size.
 */
type Pt = readonly [number, number];
const H = 1 / Math.sqrt(0.75);
const TAU = Math.PI * 2;

/** Broken bow silhouette traced from the 2D drawing: jagged tear, rising prow rail, slanted break and keel. */
function tearX(y: number): number {
  const f = (((y * 4.5) % 1) + 1) % 1;
  return -0.73 + 0.18 * Math.abs(f * 2 - 1);
}
function railY(x: number): number {
  const p = Math.max(0, x + 0.05);
  return 0.24 + 0.33 * p * p;
}
const BOW_OUTLINE: readonly Pt[] = [
  ...[-0.37, -0.27, -0.17, -0.07, 0.03, 0.13, 0.24].map((y): Pt => [tearX(y), y]),
  [0.0, railY(0)], [0.2, railY(0.2)], [0.4, railY(0.4)], [0.6, railY(0.6)], [0.8, railY(0.8)],
  [0.9447, 0.5667], [0.5407, -0.2101],
  [0.40, -0.2692], [0.25, -0.3322], [0.16, -0.37],
].map(([x, y]): Pt => [x, y * H]);

/** Sheared hull slab with the drawn bow outline, extruded through the beam. */
export const BOW_SOLID = { kind: 'extrude' as const, outline: BOW_OUTLINE, depth: 0.46, bevel: 0 };

/** A flat ring outline at a local (right, up) centre: outer arc, hairline slit, then the inner arc back. */
function circleRing(cx: number, cz: number, outer: number, inner: number, n: number, gap: number): Pt[] {
  const a0 = -Math.PI / 2 + gap / 2;
  const sweep = TAU - gap;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([cx + Math.cos(a) * outer, (cz + Math.sin(a) * outer) * H]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([cx + Math.cos(a) * inner, (cz + Math.sin(a) * inner) * H]);
  }
  return pts;
}

/** Porthole rings through the hull beam: thicker than the hull so the eyelet stands proud on both faces. */
export const BOW_PORT_A = {
  kind: 'extrude' as const, outline: circleRing(0.22, -0.0084, 0.116, 0.077, 10, 0.014), depth: 0.5, bevel: 0,
};
export const BOW_PORT_B = {
  kind: 'extrude' as const, outline: circleRing(-0.26, -0.0468, 0.116, 0.077, 10, 0.014), depth: 0.5, bevel: 0,
};

/** Rim ring around the wheel hub. */
const RIM_OUTLINE = circleRing(0, 0, 0.685, 0.495, 16, 0.008);

/** Radius of the star-shaped wheel outline (hub disk, eight spokes and round handle knobs) at angle d from a spoke. */
function starRadius(d: number): number {
  const ad = Math.abs(d);
  const hub = 0.204;
  let r = hub;
  if (ad < 1e-6) return 0.931;
  const rect = Math.min(0.057 / Math.sin(ad), 0.86 / Math.cos(ad));
  if (rect >= Math.sqrt(hub * hub - 0.057 * 0.057)) r = Math.max(r, rect);
  const perp = 0.843 * Math.sin(ad);
  if (perp <= 0.088) r = Math.max(r, 0.843 * Math.cos(ad) + Math.sqrt(0.088 * 0.088 - perp * perp));
  return r;
}

/** Spokes, hub and handle knobs as one simple star-shaped outline around the axle. */
function starOutline(): Pt[] {
  const deltas = [-Math.PI / 8, -0.26, -0.17, -0.09, -0.035, 0, 0.035, 0.09, 0.17, 0.26];
  const pts: Pt[] = [];
  for (let k = 0; k < 8; k += 1) {
    const base = (k / 8) * TAU;
    for (const d of deltas) {
      const a = base + d;
      const r = starRadius(d);
      pts.push([Math.cos(a) * r, Math.sin(a) * r * H]);
    }
  }
  return pts;
}

export const HELM_RIM = { kind: 'extrude' as const, outline: RIM_OUTLINE, depth: 0.12, bevel: 0 };
export const HELM_STAR = { kind: 'extrude' as const, outline: starOutline(), depth: 0.09, bevel: 0 };
