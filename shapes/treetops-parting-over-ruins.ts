// Shapes for the treetops parting over stone ruins effect: leafy bough fans, the descending sun shaft,
// the dappled pool of sunlight on the floor and the canopy shadow that recedes as the crowns open.
import { defineShape } from '../core/define.ts';

/** One side of the overhead canopy: a dense fan of leafy boughs rooted at one edge, pulling back as it parts. */
export const leafyCrown = defineShape({
  name: 'treetop-leafy-crown',
  about: 'A dense fan of leafy boughs rooted at one side, with lumpy foliage clusters, branch ribs and sunlit pointed leaves that pull back as the crown parts.',
  params: { boughs: 5, side: 1, fullness: 1, part: 0, sway: 0, phase: 0, spread: 1 },
  glsl: `float blade(vec2 q, vec2 org, vec2 axis, float len, float wid) {
  vec2 rel = q - org;
  float x = dot(rel, axis);
  float y = dot(rel, vec2(-axis.y, axis.x));
  float t = clamp(x / max(len, 0.001), -1.0, 1.0);
  float w = wid * (1.0 - t * t);
  return max(abs(y) - w, abs(x) - len);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.2;
  q.x *= p_side;
  q.x -= p_sway * (0.2 + 0.65 * clamp((q.y + 0.7) / 1.6, 0.0, 1.0));
  vec2 root = vec2(-0.86, -0.32);
  float pull = 1.0 - 0.24 * p_part;
  float mask = 0.0;
  vec3 col = c1 * 0.5;
  float rootD = length((q - root) * vec2(1.0, 1.25)) - 0.14;
  float rootC = fillw(rootD, 0.25);
  col = mix(col, c1 * 0.6, rootC);
  mask = max(mask, rootC);
  for (int i = 0; i < 8; ++i) {
    float n = float(i);
    float on = step(n, p_boughs - 0.5);
    float f = (n + 0.5) / max(p_boughs, 1.0);
    float r1 = hash21(vec2(n + 1.3, p_phase));
    float r2 = hash21(vec2(n + 5.7, p_phase + 0.7));
    float r3 = hash21(vec2(n + 9.2, p_phase + 1.9));
    float ang = mix(-0.3, 0.98, f) * p_spread + (r1 - 0.5) * 0.2;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 perp = vec2(-dir.y, dir.x);
    float len = mix(0.84, 1.14, r2) * (0.9 + 0.1 * p_fullness) * pull;
    float bend = (r3 - 0.5) * 0.36 * pull;
    vec2 rel = q - root;
    float along = dot(rel, dir);
    float across = dot(rel, perp);
    float s = clamp(along / max(len, 0.001), 0.0, 1.0);
    float sd = abs(across - bend * s * s) - mix(0.05, 0.014, s);
    sd = max(sd, max(-along, along - len));
    float cov = fillw(sd, 0.12) * on;
    col = mix(col, c1 * 0.36, cov);
    mask = max(mask, cov);
  }
  for (int i = 0; i < 8; ++i) {
    float n = float(i);
    float on = step(n, p_boughs - 0.5);
    float f = (n + 0.5) / max(p_boughs, 1.0);
    float r1 = hash21(vec2(n + 1.3, p_phase));
    float r2 = hash21(vec2(n + 5.7, p_phase + 0.7));
    float r3 = hash21(vec2(n + 9.2, p_phase + 1.9));
    float ang = mix(-0.3, 0.98, f) * p_spread + (r1 - 0.5) * 0.2;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 perp = vec2(-dir.y, dir.x);
    float len = mix(0.84, 1.14, r2) * (0.9 + 0.1 * p_fullness) * pull;
    float bend = (r3 - 0.5) * 0.36 * pull;
    for (int j = 0; j < 4; ++j) {
      float m = float(j);
      float sf = m < 0.5 ? 0.24 : (m < 1.5 ? 0.48 : (m < 2.5 ? 0.72 : 0.94));
      float side = (m < 0.5 || (m > 1.5 && m < 2.5)) ? -1.0 : 1.0;
      float s = sf * pull;
      vec2 org = root + dir * (s * len) + perp * (bend * s * s);
      float la = ang + side * (0.5 + 0.3 * hash21(vec2(n + 7.1 + m, p_phase)));
      vec2 axis = vec2(cos(la), sin(la));
      float ll = len * mix(0.24, 0.36, hash21(vec2(n * 2.7 + m + 2.2, p_phase + 1.3))) * (0.85 + 0.15 * p_fullness);
      float lw = ll * mix(0.52, 0.7, r1) * p_fullness;
      float d = blade(q, org, axis, ll, lw) * 2.2;
      float cov = fillw(d, 0.36) * on;
      vec3 mass = mix(c1 * 0.58, c1, 0.3 + 0.6 * hash21(vec2(n * 1.9 + m + 8.4, p_phase)));
      col = mix(col, inked(mass, d), cov);
      mask = max(mask, cov);
    }
  }
  for (int i = 0; i < 8; ++i) {
    float n = float(i);
    float on = step(n, p_boughs - 0.5);
    float f = (n + 0.5) / max(p_boughs, 1.0);
    float r1 = hash21(vec2(n + 1.3, p_phase));
    float r2 = hash21(vec2(n + 5.7, p_phase + 0.7));
    float r3 = hash21(vec2(n + 9.2, p_phase + 1.9));
    float ang = mix(-0.3, 0.98, f) * p_spread + (r1 - 0.5) * 0.2;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 perp = vec2(-dir.y, dir.x);
    float len = mix(0.84, 1.14, r2) * (0.9 + 0.1 * p_fullness) * pull;
    float bend = (r3 - 0.5) * 0.36 * pull;
    for (int j = 0; j < 3; ++j) {
      float m = float(j);
      float sf = m < 0.5 ? 0.32 : (m < 1.5 ? 0.6 : 0.88);
      float side = m < 0.5 ? -1.0 : (m < 1.5 ? 1.0 : 0.0);
      float s = sf * pull;
      vec2 org = root + dir * (s * len) + perp * (bend * s * s);
      float la = ang + side * (0.72 + 0.22 * r3) + (hash21(vec2(n + 3.3 + m, p_phase)) - 0.5) * 0.22;
      vec2 axis = vec2(cos(la), sin(la));
      float ll = mix(0.26, 0.4, hash21(vec2(n * 3.1 + m + 0.7, p_phase + 4.2))) * (0.82 + 0.18 * p_fullness) * pull;
      float lw = ll * mix(0.42, 0.6, r1) * p_fullness;
      float d = blade(q, org, axis, ll, lw) * 2.4;
      float cov = fillw(d, 0.34) * on;
      vec3 lc = mix(c1, c0, 0.35 + 0.65 * hash21(vec2(n * 2.3 + m + 4.1, p_phase + 2.6)));
      lc = mix(lc, c2, 0.32 * smoothstep(0.35, 0.95, hash21(vec2(n * 1.7 + m + 6.3, p_phase))));
      col = mix(col, inked(lc, d), cov);
      mask = max(mask, cov);
    }
  }
  return vec4(col, mask);
}`,
});

/** Descending fan of sun rays from the canopy gap to the floor, with dusty gaps between the rays. */
export const sunShaft = defineShape({
  name: 'treetop-sun-shaft',
  about: 'A fan of slanting rays of dusty sunlight falling from the canopy gap to the ground, with bright cores and gaps between the rays.',
  params: { open: 1, slant: 0.55, rays: 5, phase: 0, sway: 0, bright: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float top = 0.86;
  float bot = -0.94;
  float t = clamp((top - uv.y) / (top - bot), 0.0, 1.0);
  float wTop = 0.07 + 0.05 * p_open;
  float wBot = 0.42 + 0.22 * p_open;
  float fan = p_slant * 0.3 * t + 0.035 * p_sway * (0.5 + t);
  float mask = 0.0;
  vec3 col = c1;
  for (int i = 0; i < 8; ++i) {
    float fn = float(i);
    float on = step(fn, p_rays - 0.5);
    float spread = ((fn + 0.5) / max(p_rays, 1.0)) * 2.0 - 1.0;
    float r = hash21(vec2(fn + 3.1, p_phase));
    float xTop = spread * wTop * 0.55 + (r - 0.5) * 0.03;
    float xBot = fan + spread * wBot * (0.85 + 0.3 * r);
    float cx = mix(xTop, xBot, t);
    float hw = mix(0.016 + 0.012 * p_open, 0.045 + 0.035 * p_open, t) * (0.75 + 0.55 * r);
    float dx = uv.x - cx;
    float d = max(abs(dx) - hw, max(uv.y - top, bot - uv.y));
    float cov = fillw(d, 0.4) * on;
    float lit = min(1.0, smoothstep(hw + 0.02, 0.0, abs(dx)) * (0.8 + 0.2 * (1.0 - t)) * p_bright);
    vec3 rc = mix(c1, mix(c1, c0, 0.68 + 0.28 * (1.0 - t)), lit);
    rc = mix(rc, c2, 0.35 * smoothstep(0.5, 1.0, abs(dx) / max(hw, 0.001)));
    col = mix(col, rc, cov);
    mask = max(mask, cov);
  }
  float ed = max(abs(uv.x - fan) - (wTop + (wBot - wTop) * t + 0.15), max(uv.y - top, bot - uv.y));
  float edgeFade = (1.0 - smoothstep(0.88, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.88, 1.0, abs(uv.y)));
  float bloom = EDGE * 0.4 * p_open * halo(max(ed, 0.0), 0.5) * edgeFade;
  return vec4(col, max(mask, bloom));
}`,
});

/** Warm patch of sunlight on the ground with scalloped leafy edges and leaf-shaped shade dapples. */
export const sunPool = defineShape({
  name: 'treetop-sun-pool',
  about: 'A warm pool of sunlight on the ground with scalloped leafy edges and leaf-shaped shade dapples drifting outward.',
  params: { open: 1, phase: 0, spots: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = vnoise(uv * 3.4 + p_phase);
  float radius = 0.6 + 0.2 * p_open;
  float edge = radius + 0.07 * (n - 0.5) + 0.05 * (vnoise(uv * 7.0 + p_phase * 1.7) - 0.5)
    + 0.045 * cos(a * 9.0 + p_phase * 3.0);
  float d = r - edge;
  float cover = fillw(d, 0.9);
  float g = clamp(1.0 - r / max(edge, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.1, 0.8, g));
  col = mix(col, c2, smoothstep(0.6, 1.0, r / max(edge, 0.001)) * 0.55);
  float spot = 0.0;
  for (int i = 0; i < 8; ++i) {
    float fn = float(i);
    float on = step(fn, p_spots - 0.5);
    float sa = fn * 2.39996 + p_phase;
    float rr = (0.28 + 0.34 * hash21(vec2(fn + 2.3, p_phase))) * (0.5 + 0.55 * p_open);
    vec2 c = vec2(cos(sa), sin(sa)) * rr;
    float ang = sa + 1.1 + 0.7 * (hash21(vec2(fn + 9.1, p_phase)) - 0.5);
    vec2 axis = vec2(cos(ang), sin(ang));
    vec2 rel = uv - c;
    float x = dot(rel, axis);
    float y = dot(rel, vec2(-axis.y, axis.x));
    float len = (0.15 + 0.08 * hash21(vec2(fn + 5.7, p_phase))) * (1.0 - 0.3 * p_open);
    float wid = len * 0.42;
    float tt = clamp(x / max(len, 0.001), -1.0, 1.0);
    float dd = max(abs(y) - wid * (1.0 - tt * tt), abs(x) - len);
    spot = max(spot, fillw(dd * 2.0, 0.3) * on);
  }
  spot *= smoothstep(edge * 0.96, edge * 0.7, r);
  col = mix(col, c2 * 0.45, spot * 0.75);
  return vec4(col, cover);
}`,
});

/** Scalloped canopy shadow on the ground with a lighter rim where stray light leaks through the leaves. */
export const canopyShade = defineShape({
  name: 'treetop-canopy-shade',
  about: 'An irregular scalloped shadow cast by the canopy on the ground, with a lighter rim where light leaks through the leaves.',
  params: { open: 0, phase: 0, lobes: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float lobes = 0.075 * cos(a * p_lobes + p_phase * 4.0) + 0.045 * cos(a * (p_lobes + 3.0) - p_phase * 2.3);
  float n = vnoise(uv * 4.2 + p_phase);
  float radius = mix(0.88, 0.44, p_open) + lobes + 0.07 * (n - 0.5);
  float d = r - radius;
  float cover = fillw(d, 0.9);
  float k = r / max(radius, 0.001);
  vec3 col = mix(c0, c1, smoothstep(0.45, 1.0, k) * 0.55);
  return vec4(col, cover);
}`,
});
