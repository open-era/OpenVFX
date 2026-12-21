import { defineShape } from '../core/define.ts';

/** A standing striped egg: painted bands around the shell, shaded from a sun direction given in the egg's own frame. */
export const stripedEgg = defineShape({
  name: 'striped-egg',
  about: 'An upright egg with painted bands around its shell, lit from one side; roll it by rotating the quad.',
  params: { stripes: 5, band: 0.46, phase: 0, sun: 0.95, turn: 0 },
  glsl: `
#ifdef SHADER_TYPE
float shellDistance(vec3 p) {
  float y = p.y / 0.88;
  float w = 0.64 * (1.0 - 0.28 * y);
  return dot(p.xz, p.xz) - w * w * (1.0 - y * y);
}
#endif
vec4 shape(vec2 uv) {
#ifdef SHADER_TYPE
  // Undo the quad rotation, then project the view ray into the rotating lathe's frame.
  float turn = p_turn;
  mat3 toWorld = transpose(mat3(viewMatrix));
  vec3 origin = toWorld * vec3(rot2(-turn) * uv, 0.0);
  vec3 ray = toWorld[2];
  origin.xy = rot2(turn) * origin.xy;
  ray.xy = rot2(turn) * ray.xy;
  // The shell is convex. Find its closest approach, then bisect the near intersection.
  float lo = -0.93, hi = 0.93;
  for (int i = 0; i < 8; ++i) {
    float a = mix(lo, hi, 0.333333), b = mix(lo, hi, 0.666667);
    if (shellDistance(origin + a * ray) < shellDistance(origin + b * ray)) hi = b;
    else lo = a;
  }
  lo = (lo + hi) * 0.5;
  float silhouette = shellDistance(origin + lo * ray);
  hi = 0.93;
  for (int i = 0; i < 8; ++i) {
    float mid = (lo + hi) * 0.5;
    if (shellDistance(origin + mid * ray) < 0.0) lo = mid;
    else hi = mid;
  }
  float inside = shellDistance(origin + lo * ray);
  float outside = shellDistance(origin + hi * ray);
  float hit = mix(lo, hi, clamp(-inside / max(0.000001, outside - inside), 0.0, 1.0));
  vec3 surface = origin + hit * ray;
  uv = surface.xy;
#endif
  // Egg profile: blunt at the bottom, narrow at the top. y runs -0.88..0.88; the widest half-width is 0.64.
  float y = uv.y / 0.88;
  float widen = 0.64 * (1.0 - 0.28 * y);
  float qx = uv.x / widen;
  float qy = y;
  float G = qx * qx + qy * qy - 1.0;
  float d = G * 0.31;
  // Painted bands wrap the shell with a gentle wave, in the egg's own frame so they roll with it.
  float s = uv.y * p_stripes / 1.76 + p_phase + 0.08 * sin(uv.x * 6.0 + p_phase * 6.2831853);
  float f = abs(fract(s) - 0.5) * 2.0;
  float edge = p_band;
  float aa = max(0.035, PIXEL * 0.8);
  float stripe = 1.0 - smoothstep(edge - aa, edge + aa, f);
  float tw = max(0.045, PIXEL * 0.7);
  float trim = 1.0 - smoothstep(tw, tw * 1.9, abs(f - edge));
  vec3 col = mix(c0, c1, stripe);
  col = mix(col, c2, clamp(trim * 0.85, 0.0, 1.0));
  // Rounded shell shading: normal on the egg, lit from p_sun measured in the shell's own turning frame.
  float z = sqrt(max(0.0, 1.0 - qx * qx - qy * qy));
#ifdef SHADER_TYPE
  d = silhouette * 0.78;
  z = surface.z / max(widen, 0.01);
#endif
  vec3 n = normalize(vec3(qx, qy, z + 0.02));
  vec3 L = normalize(vec3(cos(p_sun) * 0.86, sin(p_sun) * 0.86, 0.78));
  float diff = clamp(dot(n, L), 0.0, 1.0);
  float limb = smoothstep(0.0, 0.34, z);
  col *= 0.36 + 0.84 * diff;
  col *= 0.62 + 0.38 * limb;
  float rim = pow(1.0 - z, 2.4) * clamp(dot(n, L) + 0.25, 0.0, 1.0);
  col = mix(col, c2, clamp(rim * 0.5, 0.0, 0.75));
#ifdef SHADER_TYPE
  return vec4(inked(col, d), fillw(d, 0.3) * max(stripe, trim));
#else
  return vec4(inked(col, d), fillw(d, 0.3));
#endif
}`,
});

/** A soft elliptical ground shadow under the rolling egg: feathered in soft themes, crisp in flat ones. */
export const eggShadow = defineShape({
  name: 'egg-shadow',
  about: 'A soft oval ground shadow, feathered in soft themes and crisp in flat ones.',
  params: { width: 0.74, height: 0.32, bloom: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
#ifdef SHADER_TYPE
  uv.y *= 0.46;
#endif
  float r = length(uv / vec2(p_width, p_height));
  float d = (r - 1.0) * p_height;
  float px = fwidth(length(uv));
  float soft = EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.12);
  soft *= clamp((0.95 - px - length(uv)) / 0.25, 0.0, 1.0);
  float a = max(fillw(d, 0.6), soft);
  vec3 col = mix(c1, c0, clamp(1.0 - r, 0.0, 1.0)) * 0.42;
  return vec4(col, a);
}`,
});

/** A many-rayed sun wash behind the glint, with a bright core the rays spill out from. */
export const sunBurst = defineShape({
  name: 'sun-burst',
  about: 'A sun wash of narrow rays around a bright core, crisp in flat themes and glowing in soft ones.',
  params: { rays: 8, sharp: 1.5, inner: 0.34, bloom: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  // Keep the whole sun and its halo inside the quad.
  float r = length(uv) / 0.86;
  float a = atan(uv.y, uv.x);
  float lobes = pow(max(cos(a * p_rays), 0.0), p_sharp);
  float reach = p_inner + (1.0 - p_inner) * lobes;
  float d = r - reach;
  float cover = fillw(d, 0.35);
  vec3 col = mix(c2, c0, clamp(lobes * (1.0 - r * 0.7), 0.0, 1.0));
  col = mix(col, c1, clamp((1.0 - r) * 0.9 * lobes, 0.0, 0.75));
  float px = fwidth(length(uv));
  float glow = EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.22);
  glow *= clamp((0.95 - px - length(uv)) / 0.25, 0.0, 1.0);
  return vec4(col, max(cover, glow));
}`,
});

/** A four-point sun glint with a long sheen streak, a hot core and a soft bloom in soft themes. */
export const sunGlint = defineShape({
  name: 'sun-glint',
  about: 'A four-point sun glint laid over a long sheen streak, hot at the centre and soft-haloed in soft themes.',
  params: { angle: 0.55, sheen: 0.66, width: 0.34, star: 0.78, turn: 0.5, inner: 0.13, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Long sheen streak tilted along the shell.
  vec2 s0 = rot2(-p_angle) * uv;
  float r1 = length(s0 / vec2(p_sheen, p_width));
  float d1 = (r1 - 1.0) * p_width;
  float sheenCover = fillw(d1, 0.5);
  // Four-point star turned off the streak.
  float rr = length(uv);
  float a = atan(uv.y, uv.x) - p_turn;
  float lobes = pow(abs(cos(2.0 * a)), 5.0);
  float reach = p_star * (p_inner + (1.0 - p_inner) * lobes);
  float d2 = rr - reach;
  float starCover = fillw(d2, 0.16);
  vec3 col = mix(c2, c1, clamp(1.0 - r1, 0.0, 1.0));
  float hot = 1.0 - smoothstep(0.04, 0.30, rr);
  col = mix(col, c0, clamp(starCover * 0.75 + hot, 0.0, 1.0));
  float cover = max(sheenCover, starCover);
  float px = fwidth(length(uv));
  float glow = EDGE * 0.5 * p_bloom * max(halo(max(d1, 0.0), 0.55), halo(max(d2, 0.0), 0.22));
  glow *= clamp((0.95 - px - length(uv)) / 0.25, 0.0, 1.0);
  return vec4(col, max(cover, glow));
}`,
});

/** A small four-point twinkle star for sun sparkles on the shell. */
export const sparkStar = defineShape({
  name: 'spark-star',
  about: 'A four-point twinkle star with a hot centre and a soft halo in soft themes.',
  params: { points: 4, sharp: 4, inner: 0.1, radius: 0.68, bloom: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float lobes = pow(abs(cos(a * p_points * 0.5)), p_sharp);
  float reach = p_radius * (p_inner + (1.0 - p_inner) * lobes);
  float d = r - reach;
  float cover = fillw(d, 0.14);
  vec3 col = mix(c2, c1, clamp(lobes * (1.0 - r * 0.5), 0.0, 1.0));
  col = mix(col, c0, clamp((1.0 - r / p_radius) * 1.5, 0.0, 0.95));
  float px = fwidth(length(uv));
  float glow = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.16);
  glow *= clamp((0.95 - px - length(uv)) / 0.25, 0.0, 1.0);
  return vec4(col, max(cover, glow));
}`,
});
