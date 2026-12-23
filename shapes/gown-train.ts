import { defineShape } from '../core/define.ts';

// A pleated fan of satin spread flat on the floor: ridges radiate from the apex under the gown, and an embroidered
// border follows the scalloped hem. Coordinates run from the apex at uv.y = 1 down to the hem at uv.y = -1.
export const gownFan = defineShape({
  name: 'gown-fan',
  about: 'Pleated satin train fanned across the floor with a scalloped embroidered hem and a travelling sheen.',
  params: { spread: 0.95, folds: 7, trim: 0.053, sheen: 0.4, wave: 0, scallop: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y - 1.0);
  float d = length(q);
  float rn = d * 0.5;
  float theta = atan(q.x, -q.y);
  float u = theta / max(p_spread, 0.05);
  float phase = 3.14159265 * p_folds * (u + 1.0) + p_wave;
  float ridge = cos(phase);
  float hemR = 0.922 + 0.024 * p_scallop * ridge;
  float dHem = hemR - rn;
  float dSide = (1.0 - abs(u)) * p_spread * rn;
  float edge = min(dHem, dSide);
  float dUv = -2.0 * edge;
  float flute = 0.5 + 0.5 * ridge;
  float v = clamp(rn / max(hemR, 0.001), 0.0, 1.0);
  vec3 silk = mix(c1, c0, 0.16 + 0.84 * smoothstep(0.0, 0.86, flute));
  silk = mix(silk, c2, 0.36 * pow(abs(flute), 4.0) * (0.35 + 0.65 * v));
  silk *= 0.72 + 0.28 * smoothstep(0.0, 0.34, v);
  float sheen = (1.0 - smoothstep(0.0, 0.22, abs(rn - p_sheen)));
  silk = mix(silk, c0, 0.42 * sheen * (0.35 + 0.65 * flute));
  float bw = max(p_trim, 0.0001);
  float px = max(PIXEL, 0.0015);
  float wLine = max(bw * 0.17, 1.3 * px);
  float lineOut = fillw(abs(2.0 * (dHem - 0.14 * bw)) - wLine, 0.08);
  float lineIn = fillw(abs(2.0 * (dHem - 0.86 * bw)) - wLine * 0.9, 0.08);
  float band = fillw(abs(2.0 * (dHem - 0.50 * bw)) - bw * 0.80, 0.13);
  float tile = abs(fract(u * p_folds * 1.5 + 0.5) - 0.5);
  float gem = tile * 1.7 + abs(dHem - 0.50 * bw) / bw * 1.05;
  float dia = fillw(gem - 0.62, 0.18);
  silk = mix(silk, c2, band);
  silk = mix(silk, c0, band * dia * 0.82);
  silk = mix(silk, c2, max(lineOut, lineIn) * 0.95);
  return vec4(inked(silk, dUv * 1.9), fillw(dUv, 0.22));
}`,
});

// The gathered knot at the waist where the train is bunched before it falls: radially pleated silk with a bright
// centre and a narrow ring of embroidery.
export const gownGather = defineShape({
  name: 'gown-gather',
  about: 'Gathered pleated rosette of silk at the waist with a bright knot and a thin embroidered ring.',
  params: { folds: 7, wave: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ridge = cos(p_folds * ang + p_wave);
  float R = 0.68 + 0.12 * ridge;
  float d = r - R;
  float flute = 0.5 + 0.5 * ridge;
  vec3 silk = mix(c1, c0, 0.16 + 0.84 * smoothstep(-0.3, 0.9, ridge));
  float knot = fillw(r - 0.30, 0.16);
  silk = mix(silk, c0, 0.5 * knot);
  float w = max(0.035, PIXEL * 0.6);
  silk = mix(silk, c2, 0.75 * fillw(abs(r - 0.34) - w, 0.08));
  silk = mix(silk, c2, 0.35 * pow(flute, 3.0) * smoothstep(0.35, 0.65, r));
  return vec4(inked(silk, d * 2.2), fillw(d, 0.28));
}`,
});
