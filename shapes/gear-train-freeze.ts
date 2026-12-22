// Shapes for a gear train that seizes and drains its colour. The toothed wheel faces and the machine housing
// panel carry the painted colour (derived from the three theme roles) and lose it toward grey luminance as the
// freeze sets in, while frost grows over them from the rims. The floor bloom spreads frost across the ground.
import { defineShape } from '../core/define.ts';

// Colour draining toward grey and frost creeping over a surface, shared by the wheel face and housing panel.
const MACHINE = `float gtfLum(vec3 c) { return dot(c, VFX_LUMA); }
vec3 gtfDrain(vec3 col, float k) {
  float l = gtfLum(col);
  vec3 pale = mix(vec3(l), c0, 0.08) * 0.9;
  return mix(col, pale, clamp(k, 0.0, 1.0));
}
vec3 gtfFrost(vec3 col, float k) {
  float l = gtfLum(col);
  vec3 ice = mix(c0, mix(vec3(l), c0, 0.45), 0.38);
  ice = mix(ice, c2, 0.08);
  return mix(col, ice, clamp(k, 0.0, 1.0));
}
float gtfNoise(vec2 w, float s) { return fbm(w * s + vec2(3.1, 7.7) + PLAY * 5.0); }
`;

export const gearFace = defineShape({
  name: 'gear-face',
  about: 'A toothed wheel face: painted metal with a machined hub and lightening holes, its colour draining to grey and frost creeping in from the tooth rims.',
  params: { outer: 0.78, teeth: 12, root: 0.7, tip: 0.13, flank: 0.17, angle: 0, hub: 0.24, drain: 0, frost: 0 },
  glsl: `${MACHINE}vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float R = max(p_outer, 1e-4);
  float r = length(w);
  float ang = atan(w.y, w.x) - p_angle;
  float pitch = 6.2831853 / max(p_teeth, 3.0);
  float ph = fract(ang / pitch);
  float d0 = abs(ph - 0.5);
  float tooth = 1.0 - clamp((d0 - p_tip) / max(p_flank, 1e-4), 0.0, 1.0);
  float edgeR = R * mix(p_root, 1.0, tooth);
  float dEdge = r - edgeR;
  float face = fillw(dEdge, 0.75);
  vec2 q = w / R;
  // Painted metal: lit from the upper left, a brushed sheen across the disc, accent on the tooth rims.
  vec3 col = mix(c1, c0, clamp(0.34 - 0.28 * q.y + 0.10 * q.x, 0.0, 1.0));
  float sheen = clamp(1.0 - abs(dot(q, vec2(0.60, 0.80)) - 0.16) / 0.36, 0.0, 1.0);
  col = mix(col, c0, sheen * sheen * 0.40);
  float rim = smoothstep(-0.22 * R, -0.02 * R, dEdge);
  col = mix(col, c2, rim * 0.66);
  // Machined hub, hub ring, centre pin and four lightening holes between hub and rim.
  float hubR = min(p_hub, p_root * 0.5) * R;
  col = mix(col, mix(c1, c0, 0.10), (1.0 - smoothstep(-0.03 * R, 0.03 * R, r - hubR)) * 0.72);
  col = mix(col, c2, stroke(r - (hubR + 0.045 * R), 0.018 * R) * 0.85);
  col = mix(col, c0, (1.0 - smoothstep(0.07 * R, 0.10 * R, r)) * 0.9);
  vec2 hq = rot2(-p_angle) * w;
  float orbit = 0.60 * R * clamp(p_root * 1.25, 0.5, 1.0);
  float dHole = min(length(vec2(abs(hq.x) - orbit, hq.y)), length(vec2(hq.x, abs(hq.y) - orbit))) - 0.10 * R;
  float hole = fillw(dHole, 0.35);
  col = mix(col, mix(c1, c0, 0.06) * 0.62, hole * 0.88);
  col = mix(col, c0, stroke(dHole, 0.018 * R) * 0.4 * hole);
  // Lose the colour.
  col = gtfDrain(col, p_drain);
  // Frost creeping in from the tooth rims, with bright crystals on top.
  float fr = clamp(p_frost, 0.0, 1.0);
  float fn = gtfNoise(w, 2.6 / max(R, 0.2));
  float rimBias = 1.0 - clamp(r / max(edgeR, 1e-3), 0.0, 1.0);
  float cover = fr * 1.45 - (fn * 0.78 + rimBias * 0.40);
  float frostK = smoothstep(-0.06, 0.06, cover) * face;
  col = gtfFrost(col, frostK * 0.9);
  float glint = smoothstep(0.55, 0.9, gtfNoise(w, 8.0 / max(R, 0.2)));
  col = mix(col, c0, frostK * glint * 0.55);
  float glowA = EDGE * 0.22 * halo(max(dEdge, 0.0), 0.10 * R) * (1.0 - 0.55 * clamp(p_drain, 0.0, 1.0)) * (1.0 - 0.85 * fr)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  vec4 sp = vec4(inked(col, dEdge), face);
  float aOut = max(sp.a, glowA);
  vec3 rgbOut = mix(c1, sp.rgb, sp.a / max(aOut, 1e-4));
  return vec4(rgbOut, aOut);
}`,
});

export const machinePanel = defineShape({
  name: 'machine-panel',
  about: 'The machine housing plate: painted steel with an inset trim groove and corner rivets, its colour draining to grey as frost creeps up from the base.',
  params: { hw: 1.36, hh: 0.98, rad: 0.16, inset: 0.12, line: 0.045, drain: 0, frost: 0 },
  glsl: `${MACHINE}vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  vec2 half2 = vec2(p_hw, p_hh);
  float rad = min(p_rad, min(p_hw, p_hh) * 0.5);
  vec2 e = abs(w) - (half2 - vec2(rad));
  float dPlate = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - rad;
  float plate = fillw(dPlate, 1.0);
  vec2 n = w / max(half2, vec2(1e-4));
  vec3 col = mix(c1, c0, clamp(0.34 - 0.28 * n.y + 0.08 * n.x, 0.0, 1.0));
  float sheen = clamp(1.0 - abs(dot(n, vec2(0.62, 0.78)) - 0.10) / 0.34, 0.0, 1.0);
  col = mix(col, c0, sheen * sheen * 0.34);
  // Inset trim groove and corner rivets.
  // Painted outer rim band and inset trim groove.
  col = mix(col, c2, smoothstep(-0.11, -0.055, dPlate) * 0.58);
  float dIn = dPlate + p_inset;
  col = mix(col, c2, stroke(dIn, p_line * 0.5) * 0.72);
  vec2 rv = abs(w) - (half2 - vec2(p_inset + 0.11, p_inset + 0.11));
  float dRiv = length(rv) - 0.042;
  float riv = fillw(dRiv, 0.2);
  col = mix(col, c2, riv * 0.9);
  // Lose the colour.
  col = gtfDrain(col, p_drain);
  // Frost creeping up from the base and in from the edges.
  float fr = clamp(p_frost, 0.0, 1.0);
  float fn = gtfNoise(w, 2.0);
  float low = clamp((-n.y + 1.0) * 0.5, 0.0, 1.0);
  float edgeBias = 1.0 - clamp(-dPlate / max(min(p_hw, p_hh) * 0.6, 0.05), 0.0, 1.0);
  float cover = fr * 1.52 - (fn * 0.76 + low * 0.34 + edgeBias * 0.14);
  float frostK = smoothstep(-0.06, 0.06, cover) * plate;
  col = gtfFrost(col, frostK * 0.9);
  float glint = smoothstep(0.55, 0.9, gtfNoise(w, 8.0));
  col = mix(col, c0, frostK * glint * 0.5);
  float glowA = EDGE * 0.14 * halo(max(dPlate, 0.0), 0.09 * min(p_hw, p_hh)) * (1.0 - 0.6 * clamp(p_drain, 0.0, 1.0)) * (1.0 - 0.85 * fr)
    * (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));
  vec4 sp = vec4(inked(col, dPlate), plate);
  float aOut = max(sp.a, glowA);
  vec3 rgbOut = mix(c1, sp.rgb, sp.a / max(aOut, 1e-4));
  return vec4(rgbOut, aOut);
}`,
});

export const frostBloom = defineShape({
  name: 'frost-bloom',
  about: 'A jagged frost patch spreading across the floor from under the machine, with crystalline fingers and a pale feathered rim.',
  params: { spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float sp = clamp(p_spread, 0.0, 1.0);
  // Jagged crystalline front: frost fingers that spread evenly round the base.
  float fingers = 0.62 + 0.17 * sin(ang * 6.0 + 1.7 + SEED * 5.0) + 0.11 * sin(ang * 11.0 - 0.6)
    + 0.07 * sin(ang * 19.0 + 2.3 + SEED * 3.0);
  float reach = max(0.001, fingers * sp);
  float n = fbm(uv * 4.6 + vec2(1.7, 3.4) + SEED * 2.0);
  float d = (r + (n - 0.5) * 0.14 - reach) * min(SIZE.x, SIZE.y);
  float body = fillw(d, 0.8);
  float rays = pow(abs(sin(ang * 5.0 + 0.8 + SEED * 4.0)), 6.0);
  float mott = fbm(uv * 6.5 + vec2(5.3, 2.1));
  vec3 col = mix(c1, c0, clamp(0.48 + 0.34 * mott + 0.30 * rays, 0.0, 1.0));
  col = mix(col, c2, rays * 0.16 * smoothstep(0.2, 0.9, r / max(reach, 0.001)));
  float glowA = EDGE * 0.30 * halo(max(d, 0.0), 0.28 * min(SIZE.x, SIZE.y)) * sp;
  vec4 spx = vec4(inked(col, d), body);
  float aOut = max(spx.a, glowA);
  vec3 rgbOut = mix(c1, spx.rgb, spx.a / max(aOut, 1e-4));
  return vec4(rgbOut, aOut);
}`,
});
