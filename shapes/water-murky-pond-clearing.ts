// Shapes for water.murky-pond-clearing: a top-down murky pond patch whose murk is eaten away from the centre by a
// ragged clearing front, the clean bright water the front opens up, wavy clearing ripples and floating lily pads.
import { defineShape } from '../core/define.ts';

// Shared pond outline and ragged clearing front, so the murk, the clear water and the ripples all line up.
const POND_COMMON = `
float quant(float v, float steps) {
  return EDGE < 0.2 ? floor(v * steps + 0.5) / steps : v;
}
float pondRim(vec2 uv, float ph) {
  float ang = atan(uv.y, uv.x);
  float wob = 0.045 * sin(ang * 3.0 + ph * 2.0) + 0.03 * sin(ang * 5.0 - ph * 1.7) + 0.016 * sin(ang * 8.0 + ph * 0.6);
  return 0.88 + wob;
}
float frontR(vec2 uv, float clear, float rough, float ph) {
  vec2 q = uv * 2.1 + vec2(ph * 1.7, -ph * 2.3);
  float ang = atan(uv.y, uv.x);
  float n1 = vnoise(q) - 0.5;
  float n2 = vnoise(q * 2.3 + 4.7) - 0.5;
  float lobes = 0.085 * sin(ang * 3.0 + ph * 2.0) + 0.048 * sin(ang * 5.0 - ph * 1.4) + 0.026 * sin(ang * 9.0 + ph * 0.9);
  return clear + rough * (0.16 * n1 + 0.085 * n2 + lobes);
}
`;

/** 1. Murky pond water: deep mottled water, thick sediment swirls, floating scum mats and a frothy churned front. */
export const pondMurk = defineShape({
  name: 'murky-pond-murk',
  about: 'Muddy pond water full of floating scum mats and sediment swirls, with a ragged clearing front eating into it.',
  params: { clear: 0.15, murk: 0.78, edge: 0.55, swirl: 0.7, phase: 0.3 },
  glsl: `${POND_COMMON}
vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float r = length(uv);
  float bodyD = r - pondRim(uv, ph);
  float edge = frontR(uv, p_clear, p_edge, ph);
  float dMurk = max(bodyD, edge - r);
  float ang = atan(uv.y, uv.x);
  // Slow swirl and outward churn of the murk as the clearing spreads.
  float spin = p_swirl * (0.35 + 1.45 * U);
  float cs = cos(spin), sn = sin(spin);
  vec2 rq = vec2(cs * uv.x - sn * uv.y, sn * uv.x + cs * uv.y) * (1.0 - 0.16 * p_swirl * U);
  // Streaked coordinates give the sediment and scum films a winding current across the pond.
  vec2 st = rq * 1.15 + vec2(ph * 0.7, -ph * 0.4);
  vec2 st2 = vec2(st.x * 1.3, st.y * 3.4) + vec2(3.1, -2.4);
  float w1 = fbm(st * 2.3 + 3.0);
  float w2 = fbm(st2 * 1.1 + w1 * 1.5 + 7.0);
  float mott = quant(fbm(st * 3.6 + vec2(w1 * 1.8, -w2 * 1.4)), 4.0);
  float streak = quant(fbm(st2 + w1 * 1.2 + 1.7), 5.0);
  float fine = fbm(st * 12.0 + w2 * 2.2 + 5.0);
  // Deep murky water: secondary mottled with primary, winding sediment bands.
  vec3 col = mix(c1, c0, 0.2 + 0.24 * mott + 0.3 * (1.0 - p_murk));
  float sediment = quant(smoothstep(0.42, 0.72, streak) * (0.55 + 0.45 * p_murk), 3.0);
  col = mix(col, c1 * 0.78, sediment * 0.55);
  // Floating scum film winding round the swirls, with flecks of duckweed.
  float filmField = fbm(st2 * 0.9 - vec2(w2 * 1.6, 0.0) + 12.0);
  float mats = quant(smoothstep(0.5 - 0.12 * p_murk, 0.68 - 0.06 * p_murk, filmField), 5.0);
  float flecks = quant(smoothstep(0.63, 0.78, fine), 3.0);
  vec3 scumCol = mix(c2, c0, 0.08 + 0.25 * mats);
  col = mix(col, scumCol, clamp(mats * 0.85 + flecks * 0.6 * mats, 0.0, 1.0));
  // Lighter frothy margin around the pond edge.
  float margin = smoothstep(-0.11, -0.02, bodyD);
  col = mix(col, mix(c0, c2, 0.42), margin * 0.32);
  // Churned frothy band just ahead of the clearing front.
  float frothField = 0.5 + 0.5 * sin(ang * 8.0 - spin * 2.0 + w2 * 6.0);
  float froth = 1.0 - smoothstep(0.015, 0.16, r - edge);
  float frothMix = quant(froth * (0.55 + 0.45 * frothField), 4.0);
  col = mix(col, mix(c0, c2, 0.28 + 0.38 * frothField), frothMix * 0.72);
  return vec4(inked(col, dMurk), fill(dMurk));
}`,
});

/** 2. Clean bright water inside the clearing front, with moving caustic light, ripple rings and a foamy front line. */
export const pondClear = defineShape({
  name: 'murky-pond-clear',
  about: 'Bright clean water inside the clearing front, with moving caustic light, ripple rings and a foamy front.',
  params: { clear: 0.15, edge: 0.55, phase: 0.3, churn: 1 },
  thin: '',
  glsl: `${POND_COMMON}
vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float r = length(uv);
  float bodyD = r - pondRim(uv, ph);
  float edge = frontR(uv, p_clear, p_edge, ph);
  float dClear = max(bodyD, r - edge - EDGE * 0.06);
  float ang = atan(uv.y, uv.x);
  vec2 q = uv * 2.6 + vec2(ph * 1.3, -ph * 0.9);
  float warp = fbm(q * 1.2 + vec2(U * p_churn * 0.7, -U * 0.5));
  float caust = fbm(q * 1.9 + vec2(warp * 1.3, -warp * 1.1));
  float fine = fbm(q * 3.4 - vec2(U * p_churn * 0.6, 0.0) + 4.0);
  // Clean water: bright core toward the middle of the opening, primary toward the front.
  float inner = smoothstep(0.05, 0.95, r / max(edge, 0.05));
  vec3 col = mix(mix(c0, c1, 0.36), mix(c0, c1, 0.8), inner);
  float glowA = quant(smoothstep(0.34, 0.78, caust), 4.0);
  col = mix(col, c0, glowA * 0.3);
  // Caustic light net in accent.
  float lines = quant(smoothstep(0.56, 0.8, caust) * smoothstep(0.42, 0.68, fine), 4.0);
  col = mix(col, mix(c2, c0, 0.45), lines * 0.58);
  // Moving ripple rings spreading outward across the clear water.
  float rip = 0.5 + 0.5 * sin(r * 15.0 - U * p_churn * 18.0 + warp * 7.0 - ph);
  float ring = quant(smoothstep(0.7, 0.94, rip), 4.0);
  col = mix(col, mix(c0, c2, 0.3), ring * 0.3);
  // Bright churned foam line along the clearing front.
  float dFront = edge - r;
  float foamField = 0.5 + 0.5 * sin(ang * 9.0 + ph * 3.0 + warp * 5.0);
  float foam = quant((1.0 - smoothstep(0.0, 0.13, dFront)) * (0.55 + 0.45 * foamField), 4.0);
  col = mix(col, mix(c0, c2, 0.25 + 0.35 * foamField), foam * 0.7);
  return vec4(inked(col, dClear), fill(dClear));
}`,
});

/** 3. A wavy, broken ring of churned water spreading outward across the pond. */
export const clearRipple = defineShape({
  name: 'clear-ripple',
  about: 'A wavy broken ring of churned water spreading outward across the pond.',
  params: { radius: 0.4, width: 0.06, wobble: 0.03, phase: 0, breaks: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float wob = 0.62 * sin(ang * 4.0 + ph) + 0.38 * sin(ang * 7.0 - ph * 1.4) + 0.22 * sin(ang * 11.0 + ph * 0.8);
  float x = r - p_radius + p_wobble * wob;
  float notch = 0.5 + 0.5 * sin(ang * 5.0 - ph * 1.7 + r * 6.0);
  float w = max(PIXEL, p_width * (1.0 - 0.5 * p_breaks * notch));
  float d = abs(x) - 0.5 * w;
  float across = clamp(x / max(w, 0.001) + 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c1, across);
  col = mix(col, c2, (1.0 - across) * 0.3 + 0.3 * notch);
  float alive = step(0.008, p_width);
  float cover = fill(d) * alive;
  if (EDGE > 0.2) {
    // Keep the soft glow inside the quad: the halo reach is capped so a wide band near the rim is not clipped.
    cover = max(cover, 0.4 * halo(abs(x), min(w * 1.5 + 0.02, 0.1)) * alive);
  }
  // A thin ring inside a large quad would be swallowed by the ink outline, so the band is painted plain.
  return vec4(col, cover);
}`,
});

/** 4. A floating lily pad seen from above: round leaf, wedge notch and veins fanning away from the notch. */
export const pondLilyPad = defineShape({
  name: 'pond-lily-pad',
  about: 'A floating lily pad seen from above, with a wedge notch and fine veins.',
  params: { radius: 0.84, notch: 0.55, notchW: 0.5, veins: 6 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float c = cos(p_notch), s = sin(p_notch);
  vec2 v = vec2(c * uv.x + s * uv.y, -s * uv.x + c * uv.y);
  float h = p_notchW;
  float inner = p_radius * 0.12;
  float dNotch = max(inner - v.x, abs(v.y) * cos(h) - (v.x - inner) * sin(h));
  float d = max(r - p_radius, -dNotch);
  // Leaf face: brighter toward the middle, deeper toward the rim, with a raised rim band.
  float shade = smoothstep(0.1 * p_radius, p_radius, r);
  vec3 col = mix(c1, c0, 0.42 + 0.42 * (1.0 - shade));
  col = mix(col, c1, smoothstep(0.84 * p_radius, p_radius, r) * 0.55);
  // Veins fanning out on the side opposite the notch.
  float va = atan(v.y, v.x) - 3.14159265;
  va = atan(sin(va), cos(va));
  float n = max(1.0, floor(p_veins + 0.5));
  float spread = 2.5;
  float t = (va + spread) / (2.0 * spread) * n;
  float f = fract(t) - 0.5;
  float vein = abs(f) * (2.0 * spread / n) * r;
  float inFan = step(abs(va), spread) * step(inner, r) * step(r, p_radius * 0.84);
  float vmask = (1.0 - smoothstep(0.008, 0.055, vein)) * inFan;
  col = mix(col, c2, vmask * 0.78);
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.14 * p_radius, r)) * 0.5);
  return vec4(inked(col, d), fill(d));
}`,
});
