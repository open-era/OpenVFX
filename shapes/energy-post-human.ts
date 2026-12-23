// Shapes for a body scan: the outline of a head, a lattice of neurons that lights up as a ring crosses it, and the
// cradle of rings itself.
//
// All three share one idea of time. A ring starts at the left of the head and crosses to the right once per pass;
// `passes` whole passes fit in a layer period, so a loop closes with no jump, and ring k trails ring 0 by k * gap
// of a pass. Everything reads U (layer time 0..1), never T or SEED, so a looping layer shows no seam.
import { defineShape } from '../core/define.ts';

/** Where a ring is, 0 (entering at the left) to 1 (gone at the right), as GLSL. Shared by the lattice and the rings. */
const SWEEP = `
float scanPass(float lag) {
  float passes = max(1.0, floor(p_passes + 0.5));
  float t = p_still >= 0.0 ? p_still : U * passes;
  return fract(t - lag);
}`;

/** The outline of a head, drawn as an ellipse line with a faint pool of light inside it. */
export const scanHead = defineShape({
  name: 'scan-head',
  about:
    'The outline of a sleeping head, an ellipse: c0 line, c1 the faint light inside it. hx and hy are its half-width and ' +
    'half-height as fractions of the quad half-size; width is the line width.',
  params: { hx: 0.8, hy: 0.58, width: 0.02, fill: 0.14, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 r = vec2(p_hx, p_hy);
  float k0 = length(uv / r);
  float k1 = length(uv / (r * r));
  float d = k0 * (k0 - 1.0) / max(k1, 1e-4);
  float w = p_width * 0.5;
  float line = stroke(d, w);
  float lit = EDGE * p_bloom * 0.5 * halo(abs(d), w * 4.0 + 0.04);
  // The pool inside is the only see-through paint: it is left out of flat themes (EDGE under 0.2), where it would
  // only be a grey patch or a checkerboard.
  float pool = p_fill * EDGE * (1.0 - smoothstep(0.0, 1.0, k0)) * step(0.2, EDGE) * (1.0 - step(0.0, d));
  float a = max(line, max(lit, pool));
  vec3 rgb = mix(c1, c0, clamp(max(line, lit * 2.0), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * The neuron lattice of one layer of the head. A jittered grid of nodes joined by links, inside the head's ellipse,
 * shown only where a ring has crossed: hot (c1) right behind the ring, then cooling to c0 and on to c2, dimmer all
 * the way, and gone `echo` of a pass later. Flat themes have no see-through paint: there the dimness is thinner lines.
 */
export const scanLattice = defineShape({
  name: 'scan-lattice',
  about:
    'Neurons and links inside a head ellipse, lit where a ring has just crossed: c1 hot behind the ring, c0 fresh, c2 ' +
    'a cooler, dimmer copy left behind. Distances are fractions of the quad half-size.',
  params: {
    hx: 0.8, hy: 0.58,
    /** Half of the span the ring crosses. */
    reach: 0.92,
    /** Size of one grid cell. */
    cell: 0.3,
    /** How far nodes stray from their grid points, 0..1. */
    jitter: 0.8,
    /** Link width (half), in quad half-size units. */
    line: 0.012,
    /** Node radius as a multiple of the link width. */
    node: 1.8,
    /** A different layout per layer. */
    seed: 0,
    /** Passes per period, rounded. */
    passes: 1,
    /** How far behind the ring the copy lasts, as a share of a pass. */
    echo: 0.7,
    /** Where in its pass this layer's ring is, as a lag in passes. */
    lag: 0,
    /** 0..1: when 0 or more, hold the scan at this moment instead of running it (reduced motion). */
    still: -1,
    /** 1 for flat themes: no see-through paint. */
    solid: 0,
  },
  glsl: `${SWEEP}
vec2 scanNode(vec2 id) {
  vec2 h = vec2(hash21(id + p_seed * 1.7), hash21(id.yx * 1.37 + p_seed * 3.1 + 7.3));
  return id + 0.5 + (h - 0.5) * 0.85 * p_jitter;
}
float scanSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 r = vec2(p_hx, p_hy);
  float k0 = length(uv / r);
  float k1 = length(uv / (r * r));
  float dHead = k0 * (k0 - 1.0) / max(k1, 1e-4);
  float inside = step(dHead, 0.0);
  float edgeT = clamp(-dHead / 0.1, 0.0, 1.0);

  // How long ago a ring crossed this point, as a share of a pass: 0 right behind the ring, near 1 just ahead of it.
  float s = scanPass(p_lag);
  float xn = uv.x / p_reach * 0.5 + 0.5;
  float age = fract(s - xn);
  float hot = exp(-age * 26.0);
  float keep = 1.0 - smoothstep(p_echo - 0.3, p_echo, age);
  float bri = max(hot, 0.62 * keep * (1.0 - 0.4 * age));
  inside *= step(0.03, bri);

  // The lattice: nodes on a jittered grid, each joined to its right, upper and one diagonal neighbour.
  vec2 g = uv / p_cell + vec2(p_seed * 0.37, p_seed * 0.71);
  vec2 base = floor(g);
  float best = 1e3;
  float nearD = 1e3;
  float nodeSize = 1.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 id = base + vec2(float(i), float(j));
      vec2 a = scanNode(id);
      float dn = length(g - a);
      float h = hash21(id * 1.7 + p_seed + 3.1);
      if (dn < nearD) { nearD = dn; nodeSize = 0.65 + 0.7 * h; }
      if (h > 0.1) best = min(best, scanSeg(g, a, scanNode(id + vec2(1.0, 0.0))));
      if (fract(h * 7.3) > 0.1) best = min(best, scanSeg(g, a, scanNode(id + vec2(0.0, 1.0))));
      if (fract(h * 13.1) > 0.45) best = min(best, scanSeg(g, a, scanNode(id + vec2(fract(h * 3.7) > 0.5 ? 1.0 : -1.0, 1.0))));
    }
  }
  float dLine = best * p_cell;
  float dNode = nearD * p_cell;

  // Soft themes keep the dimness in the paint; flat ones turn it into thinner links, cut off under about a pixel.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Flat: links are never thinner than about a pixel (pixel art: one and a half art pixels); a dim or edge link is
  // dropped instead, so what is drawn is always solid.
  float w = mix(p_line, max(p_line, 0.75 * px), S);
  float rn = p_line * p_node * nodeSize * (1.0 + 0.7 * hot);
  rn = mix(rn, max(rn, 1.1 * px), S);
  float flatOn = step(0.16, bri) * step(0.12, edgeT);
  float cutL = mix(1.0, flatOn, S);
  float cutN = mix(1.0, flatOn, S);
  float lineA = max(stroke(dLine, w), (1.0 - S) * EDGE * 0.45 * halo(dLine, w * 4.0)) * cutL;
  float nodeA = max(fill(dNode - rn), (1.0 - S) * EDGE * 0.5 * halo(max(dNode - rn, 0.0), rn * 2.5 + 0.02)) * cutN;
  float soft = mix(bri * edgeT, 1.0, S);

  vec3 cool = mix(c0, c2, smoothstep(0.03, 0.55, age));
  vec3 lineC = mix(cool, c1, hot * 0.85);
  vec3 nodeC = mix(lineC, c1, 0.5 + 0.5 * hot);
  float cover = max(lineA, nodeA);
  vec3 rgb = mix(lineC, nodeC, clamp(nodeA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, clamp(cover * soft, 0.0, 1.0) * inside);
}`,
});

/**
 * The cradle: `n` tall elliptical rings, each a ring of light seen at an angle, crossing from left to right one
 * behind the other. They shrink away at both ends of the pass, so the loop closes unseen.
 */
export const scanRings = defineShape({
  name: 'scan-rings',
  about:
    'A cradle of tall elliptical rings crossing left to right, each trailing the one before by gap of a pass: c0 the ' +
    'band, c1 its hot centre line. reach is half of the span they cross; ew and eh the ring half-width and half-height.',
  params: {
    reach: 0.92, ew: 0.11, eh: 0.72, width: 0.035,
    n: 3, gap: 0.2, passes: 1, still: -1, solid: 0, bloom: 1,
  },
  glsl: `${SWEEP}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cover = 0.0;
  float hotMix = 0.0;
  int count = int(floor(p_n + 0.5));
  for (int k = 0; k < 5; k++) {
    float used = step(float(k) + 0.5, float(count));
    float s = scanPass(float(k) * p_gap);
    // Ends of the pass: the ring swells in and shrinks away. Fully gone at both ends, so the wrap is not seen.
    float env = smoothstep(0.0, 0.07, s) * (1.0 - smoothstep(0.93, 1.0, s));
    used *= step(0.02, env);
    float cx = mix(-p_reach, p_reach, s);
    vec2 r = vec2(p_ew, p_eh) * sqrt(max(env, 0.02));
    vec2 q = uv - vec2(cx, 0.0);
    float k0 = length(q / r);
    float k1 = length(q / (r * r));
    float d = k0 * (k0 - 1.0) / max(k1, 1e-4);
    // The band is thicker on the lower (near) half of the ring, as a ring tipped toward us would be.
    float front = 0.5 - 0.5 * clamp(q.y / r.y, -1.0, 1.0);
    float wSoft = p_width * 0.5 * (0.72 + 0.4 * front);
    // Flat: a band as wide as a pixel at least, all the way round, gone while it is still swelling in or shrinking away.
    float w = mix(wSoft, max(p_width * 0.5, 0.75 * px), S);
    float on = used * mix(1.0, step(0.3, env), S);
    float line = stroke(d, w) * on;
    float lit = (1.0 - S) * EDGE * p_bloom * 0.55 * halo(abs(d), w * 3.5 + 0.02) * env * used;
    float a = max(line, lit);
    float core = stroke(d, w * 0.35) * on;
    cover = max(cover, a);
    hotMix = max(hotMix, max(core, lit * 0.8));
  }
  vec3 rgb = mix(c0, c1, clamp(hotMix, 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
