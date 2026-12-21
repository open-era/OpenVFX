// Shapes for a localized patch on the ground whose irregular boundary flashes three times.
// The boundary is a lobed polar curve (three harmonics) held still while its brightness and thickness pulse.
import { defineShape } from '../core/index.ts';

const PATCH = `
float patchBase(float th) {
  float c = abs(cos(th));
  float s = abs(sin(th));
  return mix(1.0, pow(pow(c, 6.0) + pow(s, 6.0), -0.16666667) / 1.259921, 0.9);
}
float patchRadius(float th, float rad, float wob, float ph) {
  return rad * patchBase(th) * (1.0 + wob * (0.50 * sin(3.0 * th + ph) + 0.28 * sin(5.0 * th + 1.7 * ph) + 0.15 * sin(2.0 * th + 2.4 * ph) + 0.07 * sin(7.0 * th + 0.7 * ph)));
}
float patchSigned(vec2 uv, float rad, float wob, float ph) {
  float th = atan(uv.y, uv.x);
  float r = length(uv);
  float R = patchRadius(th, rad, wob, ph);
  float R1 = patchRadius(th + 0.012, rad, wob, ph);
  float R2 = patchRadius(th - 0.012, rad, wob, ph);
  float k = (R1 - R2) / (0.024 * max(R, 1e-4));
  return (r - R) / sqrt(1.0 + k * k);
}
float patchCrest(float th, float cr) {
  float da = mod(th - cr + 3.14159265, 6.2831853) - 3.14159265;
  return exp(-da * da * 1.45);
}
`;

export const patchEdge = defineShape({
  name: 'patch-edge',
  about: 'A luminous line along the boundary of an irregular ground patch, with a hot core and a travelling crest.',
  params: { radius: 0.54, wobble: 0.26, phase: 0, width: 0.017, heat: 0.8, crest: 0 },
  glsl: `${PATCH}
vec4 shape(vec2 uv) {
  float on = step(max(0.0006, 0.5 * PIXEL), p_width) * step(0.004, p_heat);
  if (on < 0.5) return vec4(0.0);
  float th = atan(uv.y, uv.x);
  float d = patchSigned(uv, p_radius, p_wobble, p_phase);
  float cr = patchCrest(th, p_crest);
  float hot = clamp(p_heat * (0.55 + 0.45 * cr), 0.0, 1.0);
  float body = stroke(d, p_width);
  float core = stroke(d, p_width * 0.44);
  float inkD = (abs(d) - p_width) * max(1.0, 0.12 / max(p_width, 1e-4));
  vec3 col = mix(c1, c0, 0.30 + 0.70 * hot);
  col = mix(col, c2, core * (0.45 + 0.55 * hot));
  return vec4(inked(col, inkD), body);
}`,
});

export const patchHalo = defineShape({
  name: 'patch-halo',
  about: 'A soft halo band hugging the patch boundary, with a crisp outer band in flat themes.',
  params: { radius: 0.54, wobble: 0.26, phase: 0, width: 0.02, reach: 0.18, heat: 0.8, crest: 0 },
  glsl: `${PATCH}
vec4 shape(vec2 uv) {
  float on = step(0.004, p_heat);
  if (on < 0.5) return vec4(0.0);
  float th = atan(uv.y, uv.x);
  float d = patchSigned(uv, p_radius, p_wobble, p_phase);
  float cr = patchCrest(th, p_crest);
  float hot = clamp(p_heat * (0.5 + 0.5 * cr), 0.0, 1.0);
  float soft = smoothstep(0.2, 0.6, EDGE);
  float reach = max(p_reach, 1e-4);
  float glowA = halo(abs(d), reach) * (0.45 + 0.55 * hot) * p_heat;
  float flatOn = step(max(0.0006, 0.5 * PIXEL), p_width);
  float flatA = stroke(d, p_width) * flatOn;
  float a = clamp(mix(flatA, glowA, soft), 0.0, 1.0) * on;
  vec3 col = mix(c0, c1, 0.20 + 0.45 * hot);
  col = mix(col, c2, cr * hot * 0.35);
  return vec4(col, a);
}`,
});

export const patchFill = defineShape({
  name: 'patch-fill',
  about: 'An inner wash that swells inward from the patch boundary with each pulse.',
  params: { radius: 0.54, wobble: 0.26, phase: 0, depth: 0.1, fill: 0.45, heat: 0.8, crest: 0 },
  glsl: `${PATCH}
vec4 shape(vec2 uv) {
  float on = step(0.004, p_heat);
  if (on < 0.5) return vec4(0.0);
  float th = atan(uv.y, uv.x);
  float d = patchSigned(uv, p_radius, p_wobble, p_phase);
  float cr = patchCrest(th, p_crest);
  float hot = clamp(p_heat * (0.55 + 0.45 * cr), 0.0, 1.0);
  float soft = smoothstep(0.2, 0.6, EDGE);
  float depth = max(p_depth, 1e-4);
  float x = clamp(1.0 + d / depth, 0.0, 1.0);
  float wash = pow(x, 1.5) * fill(d) * p_fill * p_heat * 1.25;
  float band = depth * p_heat * (0.55 + 0.45 * cr) * 0.22;
  float inner = fill(max(d, -d - band)) * step(0.0008, band);
  float a = clamp(mix(inner, wash, soft), 0.0, 1.0) * on;
  vec3 col = mix(c0, c1, 0.25 + 0.65 * hot);
  col = mix(col, c2, cr * hot * smoothstep(0.35, 0.95, x) * 0.8);
  return vec4(col, a);
}`,
});

export const patchBeads = defineShape({
  name: 'patch-beads',
  about: 'Bright beads seated along the patch boundary that flare with each pulse.',
  params: { radius: 0.54, wobble: 0.26, phase: 0, count: 7, beadPhase: 0, size: 0.04, cap: 0.03, heat: 0.8 },
  glsl: `${PATCH}
vec4 shape(vec2 uv) {
  float on = step(0.004, p_heat);
  if (on < 0.5) return vec4(0.0);
  float th = atan(uv.y, uv.x);
  float cnt = max(p_count, 1.0);
  float cell = 6.2831853 / cnt;
  float base = floor((th - p_beadPhase) / cell + 0.5);
  float best = 1e5;
  for (int k = -1; k <= 1; k++) {
    float id = base + float(k);
    float jit = (hash21(vec2(mod(id, 64.0), 7.3)) - 0.5) * 0.34 * cell;
    float ba = p_beadPhase + id * cell + jit;
    vec2 bp = patchRadius(ba, p_radius, p_wobble, p_phase) * vec2(cos(ba), sin(ba));
    best = min(best, length(uv - bp));
  }
  float soft = smoothstep(0.2, 0.6, EDGE);
  float raw = p_size * p_heat * (0.75 + 0.25 * p_heat);
  float br = mix(min(raw, max(p_cap, 0.001)), raw, soft);
  float keep = step(max(0.0004, 0.5 * PIXEL), br);
  if (keep < 0.5) return vec4(0.0);
  float coreA = fill(best - br);
  float glowA = soft * 0.75 * halo(max(best - br, 0.0), br * 1.9) * p_heat;
  float a = clamp(max(coreA, glowA), 0.0, 1.0) * on;
  float x = clamp(best / max(br, 1e-5), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.52, x));
  col = mix(col, c2, smoothstep(0.68, 1.0, x));
  return vec4(col, a);
}`,
});
