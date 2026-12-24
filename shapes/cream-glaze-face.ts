import { defineShape } from '../core/define.ts';

// The painted projection of the sculpted clay bust and the cream glaze running down its face.
// Layer 0 paints the bare clay (also the 2D fallback of the lathe head), layer 1 the coating film that
// advances from the crown to the neck, and a negative layer draws nothing (used to silence the flat
// silhouettes of the 3D facial relief meshes, whose work the layer 0 card already carries).
export const glazeFace = defineShape({
  name: 'cream-glaze-face',
  about: 'A sculpted clay bust with painted features, then a glossy cream glaze sweeping down the face with drip tongues and wet highlights.',
  params: {
    layer: 0,
    front: 2.6,
    tongues: 4,
    depth: 0.2,
    gloss: 1,
    phase: 0,
  },
  glsl: `float bustR(float y) {
  float r = mix(0.74, 0.28, smoothstep(0.34, 0.66, y));
  r = mix(r, 0.255, smoothstep(0.58, 0.86, y));
  r = mix(r, 0.565, smoothstep(0.86, 1.42, y));
  r = mix(r, 0.49, smoothstep(1.84, 2.16, y));
  r = mix(r, 0.0, smoothstep(2.16, 2.34, y));
  return max(r, 0.001);
}
vec4 shape(vec2 uv) {
  if (p_layer < -0.5) return vec4(0.0);
  float X = uv.x * 0.80;
  float Y = 1.15 + uv.y * 1.25;
  float RY = bustR(Y);
  float side = abs(X) - RY;
  float wall = max(side, max(Y - 2.34, -Y));
  float a = clamp(X / RY, -1.0, 1.0);
  if (p_layer < 0.5) {
    // ---- the clay: warm thrown form, thumb ridges, a modelled face ----
    float lit = clamp(0.52 - 0.44 * a - 0.11 * (Y - 1.35), 0.04, 0.96);
    vec3 clay = mix(c1, c0, lit);
    float ridge = sin(Y * 42.0 + 2.4 * sin(X * 6.0 + Y * 4.0));
    clay = mix(clay, c1, 0.12 * (0.5 + 0.5 * ridge));
    float rim = 1.0 - smoothstep(0.0, 0.20, -wall);
    clay = mix(clay, c2, 0.40 * rim * smoothstep(-0.3, 0.9, a));
    // brows
    vec2 bp = vec2(abs(X) - 0.20, Y - 1.80);
    float brow = (length(vec2(bp.x / 0.185, bp.y / 0.048)) - 1.0) * 0.048;
    clay = mix(clay, c1, 0.76 * fillw(brow, 0.10));
    // closed eyes with a lid crease
    vec2 ep = vec2(abs(X) - 0.20, Y - 1.65);
    float eye = (length(vec2(ep.x / 0.120, ep.y / 0.054)) - 1.0) * 0.054;
    clay = mix(clay, c1, 0.66 * fillw(eye, 0.08));
    float lid = abs(ep.y - 0.016 * cos(ep.x * 12.0)) - 0.012;
    clay = mix(clay, c1, 0.95 * stroke(lid, 0.014) * fillw(eye + 0.03, 0.08));
    // nose: bridge widening to the tip, lit on the left, shaded on the right
    vec2 np = vec2(X, Y - 1.52);
    float nw = mix(0.050, 0.135, smoothstep(0.22, -0.18, np.y));
    float nose = max(abs(np.x) - nw, max(np.y - 0.21, -0.22 - np.y));
    float nm = fillw(nose, 0.10);
    clay = mix(clay, c0, 0.56 * nm * smoothstep(0.05, -0.05, np.x));
    clay = mix(clay, c1, 0.76 * nm * smoothstep(-0.02, 0.06, np.x));
    clay = mix(clay, c1, 0.66 * fillw((length(vec2(np.x / 0.135, (np.y + 0.185) / 0.030)) - 1.0) * 0.030, 0.08));
    // lips
    vec2 lp = vec2(X, Y - 1.215);
    float lip = (length(vec2(lp.x / 0.145, lp.y / 0.058)) - 1.0) * 0.058;
    clay = mix(clay, c1, 0.80 * fillw(lip, 0.10));
    clay = mix(clay, c0, 0.52 * fillw(lip + 0.022, 0.08) * smoothstep(-0.025, 0.015, lp.y));
    // chin hollow under the lip
    float chin = (length(vec2(X / 0.09, (Y - 1.10) / 0.034)) - 1.0) * 0.034;
    clay = mix(clay, c1, 0.52 * fillw(chin, 0.08));
    return vec4(inked(clay, wall), fillw(wall, 0.24));
  }
  // ---- the cream glaze film advancing from the crown ----
  float bend = 0.055 * a * a;
  float ang = a * 3.14159 * max(p_tongues, 1.0) * 0.5 + p_phase;
  float tongue = 0.5 + 0.5 * cos(ang + 0.62 * sin(ang * 1.7));
  float run = smoothstep(0.22, 0.98, tongue) * (0.62 + 0.38 * sin(ang * 0.7 + p_phase));
  float drop = 1.0 - smoothstep(1.70, 2.30, p_front);
  float wet = p_front - Y + bend - p_depth * run * drop;
  float gwall = wall - 0.014;
  float coat = max(max(gwall, 0.66 - Y), wet);
  float lit = clamp(0.58 - 0.42 * a + 0.10 * (Y - 1.5), 0.08, 1.0);
  vec3 gl = mix(c1, c0, 0.36 + 0.56 * lit);
  float swirl = sin(Y * 16.0 - a * 4.0 + p_phase + 1.5 * sin(Y * 5.0 + a * 2.0));
  gl = mix(gl, c1, 0.12 * (0.5 + 0.5 * swirl));
  // the coat follows the sculpted face: the same reliefs, softened under the thick glaze
  vec2 gp = vec2(abs(X) - 0.20, Y - 1.80);
  float gbrow = (length(vec2(gp.x / 0.185, gp.y / 0.048)) - 1.0) * 0.048;
  gl = mix(gl, c1, 0.34 * fillw(gbrow, 0.10));
  vec2 ge = vec2(abs(X) - 0.20, Y - 1.65);
  float geye = (length(vec2(ge.x / 0.120, ge.y / 0.054)) - 1.0) * 0.054;
  gl = mix(gl, c1, 0.26 * fillw(geye, 0.08));
  float glid = abs(ge.y - 0.016 * cos(ge.x * 12.0)) - 0.012;
  gl = mix(gl, c1, 0.46 * stroke(glid, 0.014) * fillw(geye + 0.03, 0.08));
  vec2 gn = vec2(X, Y - 1.52);
  float gnw = mix(0.050, 0.135, smoothstep(0.22, -0.18, gn.y));
  float gno = max(abs(gn.x) - gnw, max(gn.y - 0.21, -0.22 - gn.y));
  float gnm = fillw(gno, 0.10);
  gl = mix(gl, c0, 0.32 * gnm * smoothstep(0.05, -0.05, gn.x));
  gl = mix(gl, c1, 0.40 * gnm * smoothstep(-0.02, 0.06, gn.x));
  gl = mix(gl, c1, 0.34 * fillw((length(vec2(gn.x / 0.135, (gn.y + 0.185) / 0.030)) - 1.0) * 0.030, 0.08));
  vec2 gl2 = vec2(X, Y - 1.215);
  float glip = (length(vec2(gl2.x / 0.145, gl2.y / 0.058)) - 1.0) * 0.058;
  gl = mix(gl, c1, 0.46 * fillw(glip, 0.10));
  gl = mix(gl, c0, 0.30 * fillw(glip + 0.022, 0.08) * smoothstep(-0.025, 0.015, gl2.y));
  // wet window reflection curving over brow and cheek
  float gu = a + 0.40 + 0.22 * (Y - 1.6) * (Y - 1.6);
  float pane = fillw((abs(gu) - 0.082 * p_gloss) * 0.9, 0.14);
  float strip = fillw((abs(gu + 0.20) - 0.020 * p_gloss) * 0.9, 0.10);
  float bounce = fillw((abs(a - 0.84 + 0.10 * (Y - 1.5)) - 0.028 * p_gloss) * 0.9, 0.14);
  float band = smoothstep(1.14, 1.38, Y) * (1.0 - smoothstep(1.92, 2.16, Y));
  float glint = max(max(pane, strip), bounce * smoothstep(0.96, 1.16, Y)) * band;
  gl = mix(gl, c0, 0.70 * glint);
  // bright wet bead along the advancing front and the bottom lip of the coat
  float frontBead = stroke(wet, 0.024) * smoothstep(0.66, 0.72, Y);
  gl = mix(gl, c1, 0.52 * frontBead);
  gl = mix(gl, c0, 0.55 * stroke(wet + 0.05, 0.012) * smoothstep(0.66, 0.72, Y));
  gl = mix(gl, c1, 0.48 * stroke(Y - 0.695, 0.022));
  gl = mix(gl, c0, 0.40 * stroke(Y - 0.672, 0.010));
  return vec4(inked(gl, coat), fillw(coat, 0.22));
}`,
});

// A glossy pool of cream glaze gathering on the floor around the bust foot.
export const glazePool = defineShape({
  name: 'cream-glaze-pool',
  about: 'A thick cream glaze puddle spreading on the floor with a raised bead rim and soft wet reflections.',
  params: { phase: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = 0.62 + 0.10 * sin(3.4 * uv.x + p_phase) + 0.075 * sin(4.1 * uv.y - 1.3 * p_phase)
    + 0.045 * cos(6.2 * (uv.x + uv.y) + 2.1 * p_phase);
  float d = r - edge;
  float lit = clamp(0.55 - 0.35 * uv.x + 0.25 * uv.y, 0.1, 1.0);
  vec3 pool = mix(c1, c0, 0.52 + 0.44 * lit);
  float swirl = sin(r * 9.0 - 1.8 * p_phase + 2.4 * uv.x);
  pool = mix(pool, c1, 0.14 * (0.5 + 0.5 * swirl));
  // raised bead rim
  float bead = stroke(d + 0.070, 0.050);
  pool = mix(pool, c0, 0.45 * bead);
  pool = mix(pool, c1, 0.45 * stroke(d + 0.135, 0.016));
  // soft wet reflections in the middle of the pool
  vec2 g1 = vec2((uv.x + 0.20) * 0.92 + uv.y * 0.39, (uv.y - 0.17) * 0.92 - uv.x * 0.39);
  float shine = 1.0 - smoothstep(0.55, 1.0, length(g1 / vec2(0.30 * p_gloss, 0.085 * p_gloss)));
  pool = mix(pool, c0, 0.62 * shine * smoothstep(0.05, -0.12, d));
  vec2 g2 = vec2((uv.x - 0.30) * 0.94 - uv.y * 0.34, (uv.y + 0.26) * 0.94 + uv.x * 0.34);
  float rimShine = fillw((abs((uv.x - 0.30) * 0.94 - uv.y * 0.34) - 0.035 * p_gloss) - 0.10, 0.14)
    * smoothstep(0.02, -0.10, d) * smoothstep(-0.7, 0.4, uv.y);
  pool = mix(pool, c0, 0.36 * rimShine);
  vec2 g3 = vec2((uv.x - 0.24) * 0.90 - uv.y * 0.42, (uv.y + 0.20) * 0.90 + uv.x * 0.42);
  float sideShine = 1.0 - smoothstep(0.5, 1.0, length(g3 / vec2(0.12 * p_gloss, 0.05 * p_gloss)));
  pool = mix(pool, c2, 0.30 * sideShine * smoothstep(0.05, -0.10, d));
  return vec4(inked(pool, d), fillw(d, 0.7));
}`,
});
