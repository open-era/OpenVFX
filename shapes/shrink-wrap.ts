import { defineShape } from '../core/define.ts';

// Map the surface artwork from a view-facing quad onto the pack in local units.
const surface = `
#ifdef SHADER_TYPE
uniform vec4 uPos;
uniform vec3 uU;
uniform vec3 uV;
vec3 packRay(vec2 uv, out vec3 point) {
  float unit = max(0.00001, length(uU));
  point = (uU * uv.x + uV * uv.y) / unit;
  vec3 back = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  return isOrthographic ? -back : normalize(point + (uPos.xyz - cameraPosition) / unit);
}
#endif
`;

export const packCans = defineShape({
  name: 'pack-cans',
  about: 'A row of cans with rolled rims, recessed lids and pull tabs, closing the gaps between them.',
  params: { n: 3, h: 0.38, span: 0.55, air: 0.24 },
  glsl: `${surface}
  vec4 shape(vec2 uv) {
    float r = p_span / p_n;
#ifdef SHADER_TYPE
    vec3 point;
    vec3 ray = packRay(uv, point);
    point *= 0.7;
    float a = max(dot(ray.xz, ray.xz), 0.00001);
    float b = dot(point.xz, ray.xz);
    float disc = b*b - a * (dot(point.xz, point.xz) - 0.947 * r*r);
    vec3 side = point - ray * ((b + sqrt(max(0.0, disc))) / a);
    if (ray.y < -0.001 && (side.y > p_h || a < 0.0001)) {
      vec2 lidPoint = point.xz + ray.xz * ((p_h - point.y) / ray.y);
      float edge = length(lidPoint) - 0.9 * r;
      float pull = length(lidPoint * vec2(1.9, 0.92)) - r * 0.31;
      vec3 topMetal = mix(c1, c0, 0.43 + 0.18 * lidPoint.x / r);
      topMetal = mix(topMetal, c2, stroke(edge + 0.018, 0.015));
      return vec4(mix(topMetal, c1, fillw(pull, 0.04)), fillw(edge, 0.04));
    }
    if (disc < 0.0 || abs(side.y) > p_h) return vec4(0.0);
    float stripe = abs(side.y / p_h - 0.17 * side.x / r + 0.05);
    float border = stroke((stripe - 0.49) * p_h, 0.018);
    float printMask = fillw((stripe - 0.39) * p_h, 0.1);
    float glint = clamp((side.z - 0.34 * side.x) / r, 0.0, 1.0);
    vec3 label = mix(c2 * (0.55 + 0.45 * glint), c1, border);
    return vec4(label, max(printMask, border));
#else
    uv *= 0.7;
    float pitch = 2.0 * r + 0.36 * p_air / max(1.0, p_n - 1.0);
    float column = floor(uv.x / pitch + 0.5 * p_n);
    float x = uv.x - (clamp(column, 0.0, p_n - 1.0) - (p_n - 1.0) * 0.5) * pitch;
    float q = x / r;
    float cap = 0.34 * r;
    float curve = sqrt(max(0.0, 1.0 - q * q));
    float y = uv.y + cap * curve;
    float neck = smoothstep(p_h - 0.06, p_h - 0.012, abs(y));
    float wall = max(abs(x) - r * (0.973 - 0.105 * neck), abs(y) - p_h);
    float lid = (length(vec2(x / 0.9, (uv.y - p_h) / 0.34)) - r) * 0.42;
    float base = max(abs(y + p_h) - 0.015, abs(x) - 0.9 * r);
    float d = min(wall, min(base, lid));
    float sun = clamp(curve - 0.34 * q, 0.0, 1.0);
    vec3 metal = mix(c1, c0, 0.18 + 0.78 * sun);
    float band = abs(y / p_h - 0.17 * q + 0.05);
    vec3 rgb = mix(metal, c2 * (0.55 + 0.45 * sun), fillw((band - 0.39) * p_h, 0.1));
    rgb = mix(rgb, c1, stroke((band - 0.49) * p_h, 0.018));
    rgb = mix(rgb, c0, 0.35 * stroke(x + r * 0.55, 0.022));
    rgb = mix(rgb, mix(c1, c2, sun), fillw(base, 0.05));
    vec3 top = mix(c1, c0, 0.43 + 0.18 * q);
    top = mix(top, c2, stroke(lid + 0.011, 0.015));
    float tab = length(vec2(x * 1.9, (uv.y - p_h) * 2.7)) - r * 0.31;
    top = mix(top, c1, fillw(tab, 0.04));
    rgb = mix(rgb, top, fillw(lid, 0.1));
    return vec4(inked(rgb, d * 3.0), fillw(d, 0.09));
#endif
  }`,
});

export const shrinkFilm = defineShape({
  name: 'shrink-film',
  about: 'A loose transparent sleeve, the pleats along its welds and a sweeping reflection as the film stretches flat.',
  params: { n: 3, h: 0.38, span: 0.55, air: 0.24, folds: 4, phase: 0, travel: 0, gloss: 1, pass: 0 },
  glsl: `${surface}
  vec4 shape(vec2 uv) {
    float r = p_span / p_n;
    float w = p_span + 0.03 + p_air;
    float h = p_h + 0.34 * r + 0.028 + 0.76 * p_air;
#ifdef SHADER_TYPE
    vec3 point;
    vec3 ray = packRay(uv, point);
    float depth = r + 0.02 + 0.62 * p_air;
    h -= 0.34 * r;
    vec3 bounds = vec3(w, h, depth);
    vec3 inv = mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), ray)) / max(abs(ray), vec3(0.00001));
    vec3 entry = -point * inv - abs(inv) * bounds;
    vec3 exitAt = -point * inv + abs(inv) * bounds;
    float start = max(max(entry.x, entry.y), entry.z);
    if (start > min(min(exitAt.x, exitAt.y), exitAt.z)) return vec4(0.0);
    vec3 hit = point + ray * start;
    uv = hit.xy;
    if (entry.x > max(entry.z, entry.y)) {
      uv.x = hit.z;
      w = depth;
    } else if (entry.y > entry.z) {
      uv.y = hit.z;
      h = depth;
    }
#endif
    vec2 st = uv / vec2(w, h);
    float pleat = st.x * p_folds * 3.14159 + p_phase + 0.9 * st.y;
    pleat += 0.52 * sin(4.7 * st.x + 2.4 * st.y + p_phase);
    float wave = (sin(pleat) + 0.34 * sin(2.0 * pleat + p_phase)) * (0.72 + 0.28 * cos(7.0 * st.x - st.y));
    float drawIn = 1.0 - smoothstep(0.0, 0.18, p_air);
    float groove = pow(abs(sin(1.5707963 * (uv.x / r + p_n - 1.0))), 6.0);
    vec2 gap = abs(uv) - vec2(w, h);
    gap.x += p_air * (0.105 * cos(st.y * 4.6 + p_phase) + 0.11 * (1.0 - st.y * st.y));
    gap.y += 0.105 * p_air * wave + drawIn * 0.023 * groove;
    float corner = 0.065 + 0.22 * p_air;
    vec2 b = gap + corner;
    float d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - corner;
    float clipFilm = fillw(d, 0.065);
    if (p_pass < 0.5) {
      float rim = stroke(d + 0.009, 0.023);
      float seal = stroke(d + 0.045, 0.012) * smoothstep(0.68, 0.86, abs(st.y));
      float haze = EDGE > 0.2 ? 0.1 + 0.13 * smoothstep(0.5, 1.0, abs(st.x)) : 0.0;
      vec3 edge = mix(c1, c2, smoothstep(-0.68, 0.61, st.y - st.x + wave * 0.22));
      vec3 weld = mix(edge, c1 * 0.58, seal);
      return vec4(mix(c0, weld, max(rim, seal)), max(max(rim, seal), haze * clipFilm));
    }
    if (p_pass < 1.5) {
      float reach = (1.0 - abs(st.y)) / (0.22 + 0.94 * p_air);
      float f = sin(pleat - reach * (0.6 + 0.8 * st.x));
      float taper = 1.0 - smoothstep(0.16, 1.0, reach);
      float crimp = fillw((abs(f) - 0.32 * taper) * w / (p_folds * 3.14), 0.025) * taper;
      float pinch = abs(gap.x - abs(gap.y) * -0.63 + 0.039);
      float fold = stroke(pinch, 0.026) * (1.0 - smoothstep(0.04, 0.26 + p_air * 0.52, -gap.y));
      return vec4(mix(c1, c0, smoothstep(-0.16, 0.12, f)), max(crimp, fold) * clipFilm);
    }
    float sweep = st.x - 0.36 * st.y - mix(-1.12, 0.64, p_travel);
    sweep += 0.16 * p_air * wave + 0.055 * sin(4.0 * st.y + p_phase);
    float streak = 1.0 - smoothstep(0.18, 0.84, abs(st.y - 0.13));
    float wide = stroke(sweep * w, (EDGE > 0.2 ? 0.086 : 0.039) * p_gloss * streak) * streak;
    float line = stroke((sweep + 0.14 * p_gloss) * w, 0.016 * p_gloss) * smoothstep(0.12, 0.35, -st.y);
    float bend = stroke(d + 0.072, 0.024 * p_gloss) * smoothstep(0.72, 0.9, abs(st.x));
    float reflection = max(bend, max(wide, line) * (1.0 - smoothstep(0.54, 0.95, abs(st.y))));
    return vec4(mix(c0, c2, 0.14 * wide), reflection * clipFilm * (EDGE > 0.2 ? 0.68 : 1.0));
  }`,
});
