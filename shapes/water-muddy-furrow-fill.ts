import { defineShape } from '../core/define.ts';

// The tilled furrow soil and the turbid water that floods its trenches share one row layout:
// a meandering row coordinate, a staggered wet front per furrow, and a rising water width.

export const furrowSoil = defineShape({
  name: 'furrow-soil',
  about: 'Tilled soil ridges and furrow trenches darkening behind an advancing wet front.',
  params: { rows: 4, meander: 0.5, front: -1.1, level: 0.72, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float meander = p_meander * (0.055 * sin(uv.x * 2.3 + p_phase * 6.2831853) + 0.028 * sin(uv.x * 5.1 - p_phase * 12.5663706));
  float yw = uv.y + meander;
  float P = 1.72 / max(p_rows, 1.0);
  float ph = fract(yw / P);
  float dy = (ph - 0.5) * P;
  float m = abs(ph - 0.5);
  float rowId = floor(yw / P);
  float rowOff = 0.11 * (hash21(vec2(rowId + 2.0, p_phase * 37.0)) - 0.5) * 2.0;
  float wob = 0.035 * (vnoise(vec2(yw * 8.0, rowId * 3.0 + p_phase * 19.0)) - 0.5);
  float tongue = 0.085 * (1.0 - smoothstep(0.0, 0.42, m));
  float behind = uv.x - (p_front + rowOff + wob + tongue);

  // Ragged rounded patch boundary of the tilled field.
  vec2 hb = vec2(0.94, 0.88);
  vec2 q = abs(uv) - (hb - 0.10);
  float dField = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.10;
  dField += 0.022 * (vnoise(uv * 9.0 + p_phase * 13.0) - 0.5);

  float ridge = smoothstep(0.24, 0.47, m);
  float crest = smoothstep(0.40, 0.50, m);
  float grit = vnoise(uv * vec2(17.0, 24.0) + vec2(p_phase * 21.0, 4.0));
  float clod = hash21(floor(uv * vec2(10.0, 15.0)) + p_phase * 7.0);

  vec3 dry = mix(c0, c2, 0.10 + 0.18 * (grit - 0.5) + 0.34 * crest * smoothstep(0.55, 0.90, grit) + 0.26 * smoothstep(0.84, 0.96, clod));
  dry *= mix(0.66, 1.10, smoothstep(0.02, 0.48, m)) * (0.86 + 0.24 * grit);

  // Darkening and gloss where the water has passed, with a damp band along the bank.
  float wet = 1.0 - smoothstep(-0.05, 0.06, behind);
  float waterHalf = P * (0.10 + 0.30 * clamp(p_level, 0.0, 1.0));
  float bank = 1.0 - smoothstep(0.0, 0.085, abs(dy) - waterHalf);
  vec3 rgb = mix(dry, c0 * 0.56, 0.78 * wet);
  rgb = mix(rgb, c2, 0.38 * wet * bank * ridge);
  rgb = mix(rgb, c1 * 0.72, 0.24 * wet * (1.0 - ridge));

  return vec4(inked(rgb, dField), fillw(dField, 0.28));
}`,
});

export const furrowWater = defineShape({
  name: 'furrow-water',
  about: 'Turbid water streaming along furrow trenches behind a bright rolling crest, with silt flecks and glints.',
  params: { rows: 4, meander: 0.5, front: -1.1, level: 0.72, murk: 0.6, flow: 1, glint: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float meander = p_meander * (0.055 * sin(uv.x * 2.3 + p_phase * 6.2831853) + 0.028 * sin(uv.x * 5.1 - p_phase * 12.5663706));
  float yw = uv.y + meander;
  float P = 1.72 / max(p_rows, 1.0);
  float ph = fract(yw / P);
  float dy = (ph - 0.5) * P;
  float m = abs(ph - 0.5);
  float rowId = floor(yw / P);
  float rowOff = 0.11 * (hash21(vec2(rowId + 2.0, p_phase * 37.0)) - 0.5) * 2.0;
  float wob = 0.035 * (vnoise(vec2(yw * 8.0, rowId * 3.0 + p_phase * 19.0)) - 0.5);
  float tongue = 0.085 * (1.0 - smoothstep(0.0, 0.42, m));
  float behind = uv.x - (p_front + rowOff + wob + tongue);

  vec2 hb = vec2(0.94, 0.88);
  vec2 q = abs(uv) - (hb - 0.10);
  float dField = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.10;
  dField += 0.022 * (vnoise(uv * 9.0 + p_phase * 13.0) - 0.5);

  // Water fills the trench behind the front; the tongue narrows at its leading tip.
  float waterHalf = P * (0.10 + 0.30 * clamp(p_level, 0.0, 1.0));
  float taper = mix(0.35, 1.0, smoothstep(0.0, 0.28, -behind));
  float wetHalf = waterHalf * taper;
  float dw = abs(dy) - wetHalf;
  float dW = max(dw, max(behind, dField));

  float depth = clamp(-dw / max(wetHalf, 0.001), 0.0, 1.0);
  float fade = smoothstep(0.0, 0.30, -behind);
  float depthFade = depth * mix(0.35, 1.0, fade);

  // Flowing silt streaks stretched along the trench.
  vec2 f1 = vec2(uv.x * 2.8 - U * 3.0 * p_flow, yw * 11.0 + rowId * 2.7);
  vec2 f2 = vec2(uv.x * 5.7 - U * 5.2 * p_flow, yw * 23.0 + 4.3);
  float n1 = vnoise(f1);
  float n2 = vnoise(f2 + 5.0);
  float silt = clamp(p_murk, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, 0.32 + 0.26 * (1.0 - silt) * (0.35 + 0.65 * n1));
  float swirl = clamp(n1 * 0.65 + n2 * 0.55 - 0.25, 0.0, 1.0);
  rgb = mix(rgb, c2, (0.14 + 0.60 * silt) * smoothstep(0.18, 0.72, swirl));
  rgb = mix(rgb, c2 * 0.74, 0.34 * silt * smoothstep(0.55, 0.92, n2));
  rgb *= 1.0 - 0.22 * depthFade;

  // Sediment clots and flecks drifting with the current.
  vec2 flUv = vec2(uv.x * 9.0 - U * 7.0 * p_flow, yw * 16.0 + rowId * 2.9);
  vec2 fc = floor(flUv);
  float fleck = step(0.82, hash21(vec2(mod(fc.x, 23.0), mod(fc.y, 31.0)) + p_phase * 23.0));
  rgb = mix(rgb, mix(c2, c0, 0.35) * 0.85, 0.5 * fleck * (0.35 + 0.65 * silt) * smoothstep(0.10, 0.42, depth));

  // Bright rolling crest ahead of the advancing front.
  float lU = clamp((-behind - 0.01) / 0.30, 0.0, 1.0);
  float surge = (1.0 - smoothstep(0.0, 1.0, lU * lU)) * fade;
  float foam = vnoise(vec2(uv.x * 12.0 - U * 9.0 * p_flow, yw * 26.0));
  rgb = mix(rgb, mix(c1, c0, 0.26), 0.78 * surge * (0.42 + 0.58 * foam));

  // Short sheen dashes sliding along the surface of filled furrows.
  float t = floor(U * 8.0 + p_phase * 5.0);
  vec2 guv = vec2(uv.x * 4.8 - U * 3.8 * p_flow, yw * 6.0 + rowId * 1.7);
  vec2 gc = floor(guv);
  vec2 gf = fract(guv) - 0.5;
  float gh = hash21(vec2(mod(gc.x, 19.0) + t * 0.31, mod(gc.y, 37.0) + p_phase * 41.0));
  float dash = (1.0 - smoothstep(0.08, 0.16, abs(gf.y))) * (1.0 - smoothstep(0.22, 0.42, abs(gf.x)));
  float glint = step(0.58, gh) * dash * smoothstep(0.28, 0.80, depth) * clamp(p_glint, 0.0, 1.0);
  rgb = mix(rgb, c1, 0.85 * glint * (1.0 - 0.5 * surge));

  float inkW = dW * max(1.0, 0.075 / max(wetHalf, 0.01));
  return vec4(inked(rgb, inkW), fillw(dW, 0.24));
}`,
});
