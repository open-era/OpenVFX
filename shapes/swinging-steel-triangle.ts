import { defineShape } from '../core/define.ts';

/**
 * Shared outline of the open steel triangle rod, as a fallback drawing for hosts that draw the mesh as a
 * silhouette. Local units: apex at (0, 1), base at y = -0.5, rounded bends and an open gap at the lower right.
 * Coordinates match the 3D rod solid built in the effect.
 */
export const steelTriangle = defineShape({
  name: 'steel-triangle',
  about: 'An open triangular steel rod with rounded bends and a gap at one lower corner, shaded as a polished bar.',
  params: { rod: 0.085, quad: 1.22, glow: 0.25 },
  glsl: `
float sdBar(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdBend(vec2 p, vec2 c, vec2 mid) {
  vec2 q = p - c;
  float r = length(q);
  vec2 d0 = r > 1e-5 ? q / r : mid;
  if (dot(d0, mid) >= 0.5) return abs(r - 0.14);
  vec2 side = vec2(-mid.y, mid.x);
  vec2 a = c + 0.14 * (mid * 0.5 + side * 0.8660254);
  vec2 b = c + 0.14 * (mid * 0.5 - side * 0.8660254);
  return min(length(p - a), length(p - b));
}
float rodLine(vec2 p) {
  float d = sdBar(p, vec2(0.506025, -0.5), vec2(-0.623538, -0.5));
  d = min(d, sdBar(p, vec2(-0.744782, -0.29), vec2(-0.121244, 0.79)));
  d = min(d, sdBar(p, vec2(0.121244, 0.79), vec2(0.686025, -0.188231)));
  d = min(d, sdBend(p, vec2(-0.623538, -0.36), vec2(-0.8660254, -0.5)));
  d = min(d, sdBend(p, vec2(0.0, 0.72), vec2(0.0, 1.0)));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 p = uv * p_quad;
  float dc = rodLine(p);
  float d = dc - p_rod;
  float body = fillw(d, 0.22);
  float e = 0.02;
  vec2 g = vec2(rodLine(p + vec2(e, 0.0)) - rodLine(p - vec2(e, 0.0)),
                rodLine(p + vec2(0.0, e)) - rodLine(p - vec2(0.0, e)));
  g = normalize(g + vec2(1e-5));
  float lit = dot(g, vec2(-0.5, 0.8660254));
  // Shaded underside in secondary, the bar's main face in primary, the polished lit shoulder in accent.
  vec3 col = mix(c1, c0, smoothstep(-0.8, -0.1, lit));
  col = mix(col, c2, smoothstep(0.1, 0.62, lit));
  // A fine bright line along the shoulder gives the bar its rolled-steel glint.
  float line = fillw(abs(dc - p_rod * 0.6) - p_rod * 0.1, 0.3) * smoothstep(0.25, 0.85, lit);
  col = mix(col, c0, clamp(line * 0.5, 0.0, 1.0));
  float inkD = d * max(1.0, 0.2 / max(p_rod * 2.0, 1e-4));
  col = inked(col, inkD);
  float border = 1.0 - smoothstep(0.78, 0.99, max(abs(uv.x), abs(uv.y)));
  float aura = EDGE * p_glow * halo(max(d, 0.0), max(p_rod * 2.0, 0.12)) * border;
  return vec4(col, clamp(max(body, aura * 0.6), 0.0, 1.0));
}`,
});

/** A four-point star glint: a long thin horizontal streak, a shorter upright ray and a hot core. */
export const steelGlint = defineShape({
  name: 'steel-glint',
  about: 'A four-point star glint with a long thin horizontal streak, a shorter upright ray and a hot core.',
  params: { core: 0.2, thin: 0.14, ray: 0.86, short: 0.62, aura: 0.26 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) / 0.92;
  float thin = max(p_thin, 0.05);
  float ray = max(p_ray, 0.12);
  float horiz = pow(q.x / ray, 1.55) + q.y / thin - 1.0;
  float vert = pow(q.y / max(ray * p_short, 0.1), 1.55) + q.x / thin - 1.0;
  float core = length(q) - p_core;
  float d = min(min(horiz, vert), core) * 0.55;
  float body = fillw(d, 0.2);
  float r = length(q);
  vec3 col = mix(c0, c1, smoothstep(p_core * 0.5, ray, r));
  col = mix(col, c2, smoothstep(ray * 0.55, ray * 1.05, r) * 0.65);
  float border = 1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y)));
  float aura = EDGE * p_aura * halo(max(d, 0.0), 0.26) * border;
  return vec4(col, clamp(max(body, aura * 0.72), 0.0, 1.0));
}`,
});
