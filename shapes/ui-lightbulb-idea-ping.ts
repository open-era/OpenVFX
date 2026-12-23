// Custom shapes for ui.lightbulb-idea-ping: a classic cartoon glass idea bulb with threaded screw base,
// inner glowing filament coil and built-in squash-and-stretch, plus a radial fan of comic "Aha!" light rays.
import { defineShape } from '../core/define.ts';

/**
 * A classic glass lightbulb anchored near its screw base so positive `squash` flattens it wide on landing
 * and negative `squash` stretches it tall during the upward pop.
 * c0 is the warm glass globe, c1 the threaded base and glass rim shading, and c2 the lit filament & glint.
 */
export const ideaBulb = defineShape({
  name: 'ui-idea-bulb',
  about: 'A round cartoon glass idea bulb with screw base, glowing filament coil and built-in squash-and-stretch.',
  thin: '',
  params: {
    squash: 0,
    lit: 0,
    bloom: 0.85,
  },
  glsl: `float lbSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float lbSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  // Volume-preserving squash & stretch anchored at the bottom of the screw base (y = -0.54).
  float sq = clamp(p_squash, -0.35, 0.38);
  float sy = 1.0 - sq;
  float sx = 1.0 / max(sy, 0.55);
  vec2 anchor = vec2(0.0, -0.54);
  vec2 q = (uv - anchor) / vec2(sx, sy) + anchor;
  float scaleFix = min(sx, sy);

  // Round glass globe + smooth tapered glass neck.
  float dGlobe = length(q - vec2(0.0, 0.15)) - 0.36;
  float neckW = mix(0.15, 0.225, smoothstep(-0.34, -0.05, q.y));
  vec2 nq = abs(q - vec2(0.0, -0.20)) - vec2(neckW, 0.14);
  float dNeck = length(max(nq, 0.0)) + min(max(nq.x, nq.y), 0.0) - 0.03;
  float dGlass = lbSmin(dGlobe, dNeck, 0.065);

  // Threaded metal screw cap + tiny bottom contact nub.
  float rib = 0.02 * sin(q.y * 86.0) * smoothstep(-0.52, -0.49, q.y) * (1.0 - smoothstep(-0.35, -0.32, q.y));
  vec2 bq = abs(q - vec2(0.0, -0.43)) - vec2(0.15 + rib, 0.10);
  float dCap = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.025;
  float dTip = length(q - vec2(0.0, -0.55)) - 0.068;
  float dBase = lbSmin(dCap, dTip, 0.025);

  float d = min(dGlass, dBase) * scaleFix;
  float isGlass = (1.0 - smoothstep(-0.02, 0.02, dGlass - dBase));
  float lit = clamp(p_lit, 0.0, 1.0);

  // Inner filament wire: two lead stems rising into a bright M-shaped coil inside the glass dome.
  float dF1 = lbSeg(q, vec2(-0.065, -0.22), vec2(-0.09, 0.11));
  float dF2 = lbSeg(q, vec2(0.065, -0.22), vec2(0.09, 0.11));
  float dF3 = lbSeg(q, vec2(-0.09, 0.11), vec2(-0.032, 0.20));
  float dF4 = lbSeg(q, vec2(-0.032, 0.20), vec2(0.0, 0.10));
  float dF5 = lbSeg(q, vec2(0.0, 0.10), vec2(0.032, 0.20));
  float dF6 = lbSeg(q, vec2(0.032, 0.20), vec2(0.09, 0.11));
  float dFil = min(min(dF1, dF2), min(min(dF3, dF4), min(dF5, dF6))) - 0.026;
  float filMask = fillw(dFil * scaleFix, 0.14) * isGlass;

  // Radial warmth inside the glass globe when switched on, plus a glossy upper-left specular crescent.
  float rCenter = length(q - vec2(0.0, 0.13));
  float innerGlow = (1.0 - smoothstep(0.0, 0.37, rCenter)) * (0.24 + 0.76 * lit);
  vec3 glassCol = mix(c1, c0, 0.55 + 0.45 * (1.0 - smoothstep(0.05, 0.38, rCenter)));
  glassCol = mix(glassCol, c2, innerGlow * 0.68);
  glassCol = mix(glassCol, c2, filMask * (0.45 + 0.55 * lit));

  // Crisp glossy specular pill on the upper-left curve of the bulb dome.
  float dGlint = lbSeg(q, vec2(-0.21, 0.25), vec2(-0.12, 0.35)) - 0.038;
  float glint = fillw(dGlint * scaleFix, 0.16) * isGlass;
  glassCol = mix(glassCol, c2, glint * 0.88);

  // Threaded screw base shaded clearly deeper than the glowing glass dome, with metallic ridge bands.
  float groove = 0.5 + 0.5 * sin(q.y * 86.0);
  vec3 baseCol = mix(c1 * 0.68, c1, 0.35 + 0.65 * groove);
  baseCol = mix(baseCol, c2, 0.24 * (1.0 - smoothstep(-0.11, 0.06, q.x)) * groove);

  vec3 col = mix(baseCol, glassCol, isGlass);
  float bodyA = fillw(d, 0.45);
  float rimGlow = EDGE * p_bloom * (0.18 + 0.68 * lit) * halo(max(dGlass * scaleFix, 0.0), 0.25)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(mix(c0, c2, 0.38 * lit), inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A radial fan of comic "Aha!" light rays around the upper arc of the lightbulb.
 * c0 is the ray body, c1 the hot inner tip highlight.
 */
export const ideaRays = defineShape({
  name: 'ui-idea-rays',
  about: 'A radial fan of crisp comic sunbeams fanning around the upper arc of a lit idea bulb.',
  thin: '',
  params: {
    count: 7,
    inner: 0.48,
    outer: 0.9,
    thick: 0.072,
    bloom: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float span = 2.05;
  float n = max(3.0, floor(p_count + 0.5));
  float a = atan(uv.x, uv.y);
  float stepA = (2.0 * span) / max(n - 1.0, 1.0);
  float halfN = 0.5 * (n - 1.0);
  float idx = clamp(floor(a / stepA + 0.5), -halfN, halfN);
  float rayA = idx * stepA;

  float sa = sin(rayA);
  float ca = cos(rayA);
  float along = uv.x * sa + uv.y * ca;
  float across = uv.x * ca - uv.y * sa;

  float len = max(p_outer - p_inner, 0.001);
  float tSeg = clamp((along - p_inner) / len, 0.0, 1.0);
  float clampedY = mix(p_inner, p_outer, tSeg);
  float w = max(p_thick, 0.001) * (0.45 + 0.65 * sin(tSeg * 3.1415926));
  float d = length(vec2(across, along - clampedY)) - w;

  float vis = step(0.03, p_outer - p_inner) * step(0.014, p_thick);
  float bodyA = fillw(d, 0.32) * vis;
  float rimGlow = EDGE * p_bloom * 0.55 * halo(max(d, 0.0), 0.11)
    * (1.0 - smoothstep(0.86, 0.99, length(uv))) * vis;
  float aOut = max(bodyA, rimGlow);

  vec3 col = mix(c1, c0, smoothstep(0.1, 0.85, tSeg));
  float inkD = d * max(1.0, 0.10 / max(p_thick, 0.01));
  vec3 rgb = mix(c0, inked(col, inkD), clamp(bodyA / max(aOut, 1e-4), 0.0, 1.0));
  return vec4(rgb, aOut);
}`,
});
