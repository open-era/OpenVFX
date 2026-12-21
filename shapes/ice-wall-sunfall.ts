import { defineShape } from '../core/define.ts';

// Fold the face into adjoining prisms. Both passes intersect the same ridges,
// so the light can travel over a bare game wall as well as the supplied ice.
export const iceLightFoot = defineShape({
  name: 'ice-light-foot',
  about: 'Broken strips of light refracted onto the ground by the prisms above.',
  params: { grain: 1, folds: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x + uv.y * 0.12;
  float pitch = x * p_folds * 0.5 + p_grain;
  float tooth = 1.0 - abs(fract(pitch) * 2.0 - 1.0);
  float reach = (0.27 + 0.48 * tooth + 0.15 * sin(8.0 * x)) * (1.0 - x * x);
  float d = max(abs(x) - 0.87, abs(uv.y + 0.25 * reach) - 0.53 * reach);
  float edge = max(abs(x + 0.12) - 0.52, abs(uv.y + 0.7 - 0.14 * tooth) - 0.068);
  return vec4(mix(c0, c1, tooth * 0.7), fillw(min(d, edge), 0.13));
}`,
});

export const iceEscarpment = defineShape({
  name: 'ice-escarpment',
  about: 'Fractured glacier face and the intersection of a moving plane of sunlight with its relief.',
  params: { grain: 1, folds: 7, relief: 0.6, slope: 0.19, band: 0.19, front: 0, sun: 0, entry: 1, exit: 1, face: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float seed = p_grain;
  float bend = abs(q.y + 0.22) * 0.095 - abs(q.y - 0.33) * 0.052;
  float shear = 0.078 * abs(q.x + 0.46 * q.y - 0.21) + 0.065 * abs(q.x - 0.36 * q.y + 0.32);
  float pitch = (q.x + bend + shear + 0.046 * q.y) * p_folds * 0.5 + seed;
  pitch += 0.14 * sin(pitch * 2.7 + 0.8 * q.y) + 0.055 * abs(q.y - 0.13) * sin(pitch * 4.3);
  float col = floor(pitch);
  float f = fract(pitch);
  float a = hash21(vec2(col, seed));
  float b = hash21(vec2(seed, col + 2.0));
  float crest = 0.32 + 0.37 * b + 0.12 * q.y;
  float ridge = min(f / crest, (1.0 - f) / (1.0 - crest));
  float pitchZ = (0.21 + 0.33 * a) * p_relief;
  float z = pitchZ * ridge;
  float dx = pitchZ * p_folds * 0.5 * (f < crest ? 1.0 / crest : -1.0 / (1.0 - crest));
  vec3 normal = normalize(vec3(-dx, -0.12 * dx + 0.13 * (b - 0.5), 1.0));
  vec3 point = vec3(q, z);
  float facing = max(0.0, dot(normal, normalize(vec3(-0.78, 0.53, 0.44))));
  float cap = min(0.94, 0.52 + a * 0.31 + 0.105 * ridge - 0.14 * q.x + 0.11 * (b - 0.5));
  float foot = -0.89 + 0.065 * abs(q.x) - 0.048 * ridge;
  float flank = abs(q.x + 0.022 * q.y) - 0.882 + 0.046 * q.y + 0.02 * abs(q.y + 0.24);
  float d = max(flank, max(q.y - cap, foot - q.y));
  float cut = q.y + 0.16 * q.x - 0.32 * z + 0.18 * (b - 0.5) + 0.07 * (f - 0.5);
  d = max(d, max(1.5 - 3.0 * p_entry - cut, cut + 1.5 - 3.0 * p_exit));
  float split = abs(f - crest);
  float seam = fillw(split * 2.0 / p_folds - 0.009, 0.035);
  float shelf = abs(q.y - 0.48 * q.x + 0.14 * abs(q.x + 0.2) + 0.09 * z + 0.12);
  float chip = abs(f - 0.28 + 0.19 * q.y + 0.14 * abs(q.y - 0.45));
  float sliver = (1.0 - smoothstep(0.01, 0.027, chip)) * smoothstep(0.14, 0.65, q.y + b);
  float snow = fillw(cap - q.y - 0.043 - 0.085 * max(0.0, 1.0 - abs(f - 0.45) * 5.0), 0.06);
  if (p_sun < 0.5) {
    float facet = 0.14 + 0.58 * facing + 0.18 * ridge + 0.14 * q.y;
    facet += 0.14 * step(0.78, ridge - 0.48 * q.y) - 0.13 * step(0.41, shelf);
    float plane = step(0.12 + 0.63 * b, f + 0.42 * q.y - 0.5 * shelf);
    float sheet = smoothstep(0.25, 0.73, ridge + 0.5 * q.y);
    float frost = max(max(seam * 0.72, snow), max(sliver, sheet * plane));
    float pane = smoothstep(0.24, 0.69, facet + 0.15 * plane);
    float value = 0.4 + 0.26 * sheet + 0.23 * facing + 0.1 * plane;
    float crack = (0.18 + 0.6 * sheet) * fillw(shelf - 0.011, 0.035);
    vec3 ice = mix(c0, c1, 0.18 + 0.22 * pane) * value;
    float cover = 1.0;
    if (p_face > 0.5) {
      ice = mix(c0, c1, 0.18 * (1.0 - sheet)) * value;
      cover = pane;
    }
    if (p_face > 1.5) {
      ice = mix(c0, c2, max(max(seam, snow), crack));
      cover = max(crack, max(frost, smoothstep(0.62, 0.92, ridge + 0.25 * q.y)));
    }
    if (EDGE < 0.2) cover = step(0.48, cover);
    return vec4(inked(ice, d * 2.8), fillw(d, 0.09) * cover);
  }
  // The lit edge kinks where it crosses a protruding prism. Internal
  // reflections run deeper into clear ridges than across shadowed facets.
  float level = dot(point, vec3(p_slope, 1.0, -0.44)) - p_front;
  float span = p_band * (0.63 + 0.50 * facing + 0.34 * ridge);
  float line = abs(level) - span;
  float hot = 1.0 - smoothstep(0.0, span * 0.86, abs(level + span * 0.34));
  float bounce = 0.45 * seam + 0.33 * sliver + 0.32 * snow;
  vec3 light = mix(c0, c2, 0.26 * (1.0 - facing));
  light = mix(light, c1, clamp(hot * (0.44 + 0.46 * facing) + bounce, 0.0, 1.0));
  float da = max(d, line - p_band * bounce);
  float mask = fillw(da, 0.09);
  float aura = halo(max(line, 0.0), p_band * 1.65) * fillw(d, 0.09);
  return vec4(light, max(mask, EDGE * 0.54 * aura));
}`,
});
