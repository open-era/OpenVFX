import { defineShape } from '../core/define.ts';

export const pleatedLantern = defineShape({
  name: 'pleated-lantern',
  about: 'A folded paper globe stretched between two lacquered collars, with a loop and knotted silk fringe.',
  params: { folds: 9, flame: 1, swing: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = abs(uv.y);
  float bow = 0.062 * uv.x * uv.x;
  float pleat = (uv.y - bow) * p_folds;
  float rib = abs(fract(pleat + 0.5) - 0.5);
  float globe = length(uv * vec2(1.06, 0.93)) - 0.556 + 0.013 * rib;
  float paper = max(globe, y - 0.515);
  float cap = max(x - 0.286 + 0.3 * (y - 0.535), abs(y - 0.533) - 0.052);
  float loopD = max(abs(length(vec2(x * 0.84, uv.y - 0.577)) - 0.187) - 0.027, 0.56 - uv.y);
  float cord = max(x - 0.026, abs(uv.y - 0.852) - 0.091);
  float dropY = -uv.y - 0.578;
  float silk = uv.x - p_swing * dropY * dropY * 4.0;
  float bead = length(vec2(silk, dropY - 0.075)) - 0.058;
  float tie = max(abs(silk) - 0.021, abs(dropY - 0.072) - 0.081);
  float fringe = max(abs(silk) - 0.022 - dropY * 0.189, abs(dropY - 0.234) - 0.099);
  float frame = min(min(cap, loopD), min(cord, tie));
  float d = min(min(frame, paper), min(bead, fringe));
  float light = 1.0 - smoothstep(0.03, 0.6, length(uv - vec2(-0.065, -0.046)));
  vec3 dye = mix(c1, c0, 0.24 + 0.76 * smoothstep(0.0, 0.22, -globe));
  vec3 lit = mix(dye, c2, p_flame * light * 0.92);
  float seam = 1.0 - smoothstep(0.055, 0.116, rib);
  lit = mix(lit, c1 * 0.62, seam * (0.88 - 0.56 * light));
  if (frame < paper) {
    float braid = 1.0 - smoothstep(0.008, 0.014, abs(y - 0.531));
    lit = mix(c1 * 0.65, c0, max(braid, 0.72 * smoothstep(0.56, 0.62, y)));
  }
  if (min(bead, fringe) < frame && uv.y < -0.58) {
    lit = mix(c0, c1, smoothstep(0.0, 0.08, abs(silk)));
    if (bead < 0.0 && silk < -0.006) lit = mix(lit, c2, 0.67);
  }
  return vec4(inked(lit, d * 2.7), fillw(d, 0.21));
}`,
});

export const paperSpill = defineShape({
  name: 'paper-spill',
  about: 'Diffuse lamplight with short scalloped slivers on the sides of the shade in flat styles.',
  params: { strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), abs(uv.y) * 0.93);
  float r = length(q);
  float a = atan(q.y, q.x + 0.0001);
  float gleam = abs(fract(a * 2.7 + 0.2) - 0.5);
  float ray = max(gleam * 0.28 - 0.021, abs(r - 0.662) - 0.09 * p_strength);
  float d = max(ray, a - 0.97);
  if (EDGE <= 0.2) return vec4(c0, fillw(d, 0.08));
  float haze = halo(r, 0.82) * (1.0 - smoothstep(0.74, 0.98, r));
  return vec4(mix(c1, c0, r), p_strength * (0.88 * haze + 0.16 * fillw(d, 0.11)));
}`,
});

export const silkMoth = defineShape({
  name: 'silk-moth',
  about: 'A little night moth with folding forewings, scalloped hindwings and bright wing tips.',
  params: { open: 1, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x) / p_open, uv.y);
  float fore = length(vec2((q.x - 0.42) * 0.7, q.y - 0.53 * q.x - 0.026)) - 0.308;
  float hind = length(vec2(q.x - 0.32, 1.12 * (q.y + 0.217))) - 0.271;
  float body = length(vec2(uv.x, uv.y * 0.326)) - 0.129;
  float wing = min(fore, hind);
  float d = min(body, wing);
  vec3 dye = mix(c0, c2, p_glint * smoothstep(0.46, 0.82, q.x));
  if (hind < fore) dye = mix(dye, c1, 0.32);
  if (body < 0.0) dye = c1 * 0.46;
  return vec4(inked(dye, d), fillw(d, 0.42));
}`,
});
