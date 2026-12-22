import { defineShape } from '../core/define.ts';

// A patch of loose grit shoved forward under pushing feet: a narrowing claw-scored trail behind and a piled-up
// granular berm at the leading edge, with bright grit flecks sliding forward with the shove.
export const gritBed = defineShape({
  name: 'shifting-grit-bed',
  about: 'A pushed patch of loose grit with scored drag furrows behind and a bright piled berm at its front.',
  params: { aspect: 0.56, origin: -0.24, crest: 0.8, shift: 0, berm: 1, claws: 5, erode: 0, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float salt = p_salt * 6.2831853;
  float a = clamp(uv.y, -1.0, 1.0);
  float qy = uv.y * p_aspect;
  float crestX = mix(p_origin, p_crest, p_shift);
  float xFront = crestX - 0.20 * a * a;
  float xRear = p_origin - 0.52 + 0.28 * a * a;
  // The trail narrows toward the rear and fans out into the pushed berm at the front.
  float within = clamp((uv.x - xRear) / max(xFront - xRear, 0.05), 0.0, 1.0);
  float wK = mix(0.5, 0.84, smoothstep(0.0, 0.72, within));
  float dLat = (wK - abs(a)) * p_aspect;
  float insideBed = min(min(dLat, uv.x - xRear), xFront - uv.x);
  float tB = p_berm * (0.14 + 0.07 * (1.0 - a * a));
  float xBack = xFront - tB;
  float insideBerm = min(min(dLat * 1.02, uv.x - xBack), xFront - uv.x);
  // ragged granular edge
  vec2 gq = vec2(uv.x * 13.0, qy * 21.0) + vec2(p_salt * 7.1, p_salt * 3.3);
  float rough = 0.075 * (fbm(gq) - 0.5) + 0.03 * (vnoise(vec2(uv.x * 41.0, qy * 63.0) + salt) - 0.5);
  float inside = max(insideBed, insideBerm) + rough;
  // Patchy granular erosion at the end.
  float eN = fbm(vec2(uv.x * 10.0 + p_shift * 3.0, qy * 18.0) + salt);
  float insideE = inside - p_erode * 0.58 + (eN - 0.55) * (0.08 + 0.42 * p_erode);
  float alpha = fillw(-insideE, 0.16);
  if (alpha <= 0.0) return vec4(c0, 0.0);
  // Granular grit slides forward with the shove.
  vec2 cell = floor(vec2(uv.x * 17.0 - p_shift * 6.0, qy * 29.0) + vec2(p_salt * 11.0, salt));
  float fleck = hash21(cell);
  float speck = vnoise(vec2(uv.x * 44.0 - p_shift * 14.0, qy * 72.0) + salt);
  float streak = fbm(vec2(uv.x * 3.2 - p_shift * 1.4, qy * 17.0) + salt);
  float isBerm = smoothstep(0.0, 0.028, insideBerm - insideBed) * step(0.0, insideBerm);
  // Dragged bed: mottled sand, narrow claw furrows with lit lips, shaded toward the tail.
  float depthK = smoothstep(0.0, 0.45, uv.x - xRear);
  vec3 bedC = mix(c1, c0, 0.22 + 0.58 * streak);
  bedC = mix(bedC, c1 * 0.72, 0.55 * (1.0 - depthK));
  bedC = mix(bedC, c2, 0.44 * smoothstep(0.68, 0.95, speck));
  bedC = mix(bedC, c1, 0.36 * (1.0 - smoothstep(0.2, 0.7, speck)));
  float wy = a + 0.045 * sin(uv.x * 11.0 + p_salt * 5.0);
  float gc = (wy * 0.5 + 0.5) * p_claws;
  float gf = abs(fract(gc + 0.5) - 0.5);
  float grooveMask = smoothstep(0.02, 0.12, min(insideBed, 0.30)) * smoothstep(0.06, 0.40, 1.0 - abs(a)) *
    (0.35 + 0.65 * vnoise(vec2(uv.x * 6.0 - p_shift * 2.0, gc * 3.0) + salt));
  float coreG = 1.0 - smoothstep(0.02, 0.07, gf);
  float lipG = 1.0 - smoothstep(0.06, 0.15, abs(gf - 0.15));
  bedC = mix(bedC, c1 * 0.55, 0.8 * coreG * grooveMask);
  bedC = mix(bedC, c2, 0.62 * lipG * grooveMask * (0.35 + 0.65 * streak));
  bedC = mix(bedC, c2, 0.86 * smoothstep(0.8, 0.94, fleck));
  // Pushed-up berm: shaded at the back, bright along the piled front crest, broken by grit specks.
  float inBerm = clamp((uv.x - xBack) / max(tB, 0.02), 0.0, 1.0);
  float crestK = smoothstep(0.5, 0.95, inBerm);
  float bump = fbm(vec2(uv.x * 8.0 - p_shift * 2.8, qy * 26.0) + salt);
  vec3 bermC = mix(c1, c0, 0.12 + 0.5 * inBerm + 0.2 * bump);
  bermC = mix(bermC, c2, 0.92 * crestK * (0.66 + 0.34 * bump));
  bermC = mix(bermC, c2, 0.82 * smoothstep(0.74, 0.92, fleck));
  bermC = mix(bermC, c1, 0.32 * (1.0 - smoothstep(0.2, 0.7, speck)));
  vec3 col = mix(bedC, bermC, isBerm);
  return vec4(inked(col, -insideE), alpha);
}`,
});
