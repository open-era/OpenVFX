import { defineShape } from '../core/define.ts';

/** A glowing star of any point count, with a hot core, a soft halo and thin rays along its tips and valleys. */
export const glowStar = defineShape({
  name: 'glow-star',
  about: 'A glowing many-pointed star with a hot core, a soft halo and rays along its tips and valleys.',
  params: { points: 5, inner: 0.36, reach: 0.72, spin: 1.5708, rays: 0.7, rayLen: 0.97, halo: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float PI = 3.14159265;
  float n = max(3.0, floor(p_points + 0.5));
  float a = PI / n;
  float ang = atan(uv.y, uv.x) - p_spin;
  float t = mod(ang + a, 2.0 * a) - a;
  float r = length(uv);
  // Fold the angle onto its own side of the star tip: one triangle per sector, never its mirror below the axis.
  vec2 fp = r * vec2(cos(t), abs(sin(t)));
  float R = clamp(p_reach, 0.2, 0.86);
  float k = clamp(p_inner, 0.15, 0.85);
  vec2 A = vec2(R, 0.0);
  vec2 B = k * R * vec2(cos(a), sin(a));
  vec2 e = B - A;
  float el = max(1e-4, length(e));
  vec2 en = e / el;
  float proj = clamp(dot(fp - A, en), 0.0, el);
  float dist = length(fp - (A + en * proj));
  float side = dot(fp - A, vec2(en.y, -en.x));
  float d = side > 0.0 ? dist : -dist;
  float flatStyle = step(EDGE, 0.2);
  float body = fillw(d, 0.5);
  float hot = smoothstep(R * 0.6, 0.0, r);
  float t1 = smoothstep(0.0, R * 0.5, r);
  float t2 = smoothstep(R * 0.55, R, r);
  vec3 bodyCol = mix(c2, c1, t1);
  bodyCol = mix(bodyCol, c0, t2);
  float haloR = clamp((0.97 - R) * 0.82, 0.06, 0.22);
  float haloA = EDGE * p_halo * halo(max(d, 0.0), haloR);
  float zt = abs(t) * n * 1.35;
  float tipRay = exp(-zt * zt);
  float zv = (a - abs(t)) * n * 2.1;
  float valRay = exp(-zv * zv);
  float rl = clamp(p_rayLen, R + 0.05, 0.99);
  float rf = clamp(1.0 - r / rl, 0.0, 1.0);
  rf = rf * rf;
  float rayMask = (tipRay + 0.5 * valRay) * rf;
  float raySoft = clamp(rayMask * p_rays * EDGE * 1.9, 0.0, 1.0);
  float rayFlat = step(0.32, rayMask * (0.40 + 0.60 * p_rays));
  float rayA = mix(raySoft, rayFlat, flatStyle);
  float aOut = max(body, max(haloA, rayA));
  vec3 rayCol = mix(c1, c2, clamp(tipRay * rf * 0.7 + hot * 0.5 + 0.2, 0.0, 1.0));
  vec3 glowCol = mix(c1, c2, clamp(rayMask * 0.9 + hot * 0.6, 0.0, 1.0));
  vec3 outer = mix(glowCol, rayCol, clamp(rayMask * 0.7, 0.0, 1.0));
  vec3 col = mix(outer, inked(bodyCol, d), body);
  return vec4(col, clamp(aOut, 0.0, 1.0));
}`,
});
