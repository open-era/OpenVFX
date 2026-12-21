// Shapes for charge.ballista-gold-ropes: braided torsion cords with travelling gold pulses, the loaded bolt,
// a timber beam fallback for the 3D meshes, and the gold ground ring with its ripples.
import { defineShape } from '../core/define.ts';

/** A taut braided cord along local x: two wound ribs shaded round a cylinder, with golden pulses running to the head. */
export const braidedCord = defineShape({
  name: 'braided-cord',
  about: 'A taut braided rope along the quad, its strands wound in a helix, with gold pulses running toward +x.',
  params: { twists: 3.5, pulses: 2, pulseLen: 0.28, offset: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(vec2(max(abs(uv.x) - 0.10, 0.0), uv.y)) - 0.70;
  float e = clamp(uv.y / 0.70, -1.0, 1.0);
  float xw = clamp(uv.x / 0.80, -1.0, 1.0);
  float pos = 0.5 + 0.5 * xw;
  float ph = (xw * 0.5 + 0.5) * p_twists * 6.2831853 + p_phase;
  float rib1 = 0.5 + 0.5 * sin(ph + e * 2.6);
  float rib2 = 0.5 + 0.5 * sin(ph * 2.0 - e * 2.6 + 1.7);
  float lit = clamp(mix(rib1, rib2, 0.42) * (1.0 - 0.40 * e * e), 0.0, 1.0);
  vec3 rope = mix(c0, c1, 0.12 + 0.92 * lit);
  rope *= 1.0 - 0.22 * e * e;
  float np = max(1.0, p_pulses);
  float mask = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, np);
    float c = fract(pos - U + p_offset + fi / np);
    float hw = max(0.03, p_pulseLen * 0.5);
    float band = clamp(1.0 - abs(c - 0.5) / hw, 0.0, 1.0);
    mask = max(mask, on * band * band * (3.0 - 2.0 * band));
  }
  vec3 col = mix(rope, c2, mask);
  col += c2 * (0.40 * mask * mask);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A rounded timber beam filling its quad, for hosts that draw the mesh fallback instead of the 3D mesh. */
export const woodBeam = defineShape({
  name: 'wood-beam',
  about: 'A rounded solid timber beam with grain and a lit upper face.',
  params: { grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.80, 0.54);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.04;
  float lit = smoothstep(-0.58, 0.58, uv.y);
  float grain = 0.5 + 0.5 * sin(uv.y * 26.0 + sin(uv.x * 6.0) * 1.6 + p_grain * 2.1);
  vec3 col = mix(c1, c0, clamp(0.18 + 0.62 * lit + 0.16 * grain, 0.0, 1.0));
  col = mix(col, c2, 0.16 * smoothstep(0.80, 0.98, -d) * (0.5 + 0.5 * grain));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A loaded siege bolt: timber shaft, flared fletching and a broad steel head pointing along +x. */
export const ballistaBolt = defineShape({
  name: 'ballista-bolt',
  about: 'A loaded heavy bolt lying along the quad, fletched at the tail and tipped at +x.',
  params: { sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float ay = abs(uv.y);
  float dS = max(ay - 0.15, max(-0.78 - x, x - 0.44));
  float hh = 0.38 * clamp((0.84 - x) / 0.44, 0.0, 1.0);
  float dH = max(ay - hh, max(0.40 - x, x - 0.84));
  float fh = 0.17 + 0.40 * clamp((-0.52 - x) / 0.32, 0.0, 1.0);
  float dF = max(ay - fh, max(-0.84 - x, x + 0.52));
  float lit = smoothstep(-0.30, 0.34, uv.y);
  vec3 wood = mix(c1, c0, clamp(0.34 + 0.64 * lit, 0.0, 1.0));
  vec3 steel = mix(c2, c0, clamp(0.25 + 0.55 * lit, 0.0, 1.0));
  steel = mix(steel, c0, 0.38 * (1.0 - smoothstep(0.0, 0.055, ay)) * p_sheen);
  vec3 feather = mix(c2, c1, clamp(0.30 + 0.60 * lit, 0.0, 1.0));
  float d = min(dS, min(dH, dF));
  vec3 col = wood;
  if (dF <= dS + 0.001) col = feather;
  if (dH <= dS + 0.001 && dH <= dF + 0.001) col = steel;
  return vec4(inked(col, d), fill(d));
}`,
});

/** Gold ring and ripples lying on the ground around a charging ballista. The ripple expands and thins every loop. */
export const goldGround = defineShape({
  name: 'gold-ground',
  about: 'A steady gold ring on the ground with a second ripple ring expanding outward and thinning each loop.',
  params: { radius: 0.64, width: 0.12, rippleRadius: 0.34, rippleWidth: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d1 = abs(r - p_radius) - p_width * 0.5;
  float t1 = clamp((r - (p_radius - p_width * 0.5)) / max(p_width, 0.001), 0.0, 1.0);
  vec3 ringCol = mix(c1, c0, t1);
  float grow = 1.0 - (1.0 - U) * (1.0 - U);
  float rr = mix(p_rippleRadius, 0.80, grow);
  float rwRaw = p_rippleWidth * pow(max(0.0, sin(3.14159265 * U)), 0.7);
  float show = step(0.03, rwRaw);
  float rw = max(rwRaw, 0.03);
  float d2 = abs(r - rr) - rw * 0.5;
  float t2 = clamp((r - (rr - rw * 0.5)) / max(rw, 0.001), 0.0, 1.0);
  vec3 ripCol = mix(c2, c0, t2);
  float a1 = fill(d1);
  float a2 = fill(d2) * show;
  float baseA = max(a1, a2);
  // Soft themes get a gentle gold pool and halo (zero in flat themes, where EDGE is 0.02 or less).
  float soft = step(0.2, EDGE);
  float glowA = soft * EDGE * max(0.42 * halo(max(d1, 0.0), 0.14), 0.24 * halo(max(r - p_radius * 0.2, 0.0), p_radius * 1.15));
  float a = max(baseA, glowA);
  float pick = clamp((a1 - a2) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(ripCol, inked(ringCol, d1), pick);
  col = mix(c0, col, baseA / max(a, 0.0001));
  return vec4(col, a);
}`,
});
