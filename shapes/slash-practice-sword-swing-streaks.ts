// Shapes for slash.practice-sword-swing-streaks: a curved wooden practice blade (bokken) and a crisp air-cut snap mark.
import { defineShape } from '../core/define.ts';

/**
 * A curved wooden practice sword (bokken) oriented along +x, from hilt butt (-0.88) through the guard (-0.35) to the
 * chisel tip (+0.88). Curves gently toward +y (the spine) so the cutting edge faces -y (clockwise swing).
 * Uses c0 for main wood body, c1 for deeper grain and wrapped grip, c2 for the guard collar and lit edge bevel.
 */
export const bokkenBlade = defineShape({
  name: 'bokken-blade',
  about: 'A curved wooden practice sword silhouette with wood grain, wrapped grip, guard collar and lit cutting edge.',
  thin: 'thickness',
  params: {
    thickness: 1,
    curve: 0.15,
    edgeGlow: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float th = max(p_thickness, 0.0);
  if (th < 0.025) return vec4(0.0);

  float s = clamp((uv.x + 0.88) / 1.76, 0.0, 1.0);
  float sc = s - 0.30;
  float centerline = p_curve * sc * sc;
  float ly = uv.y - centerline;

  // Smooth profile: wrapped hilt, small practice guard collar at s = 0.30, gently tapered wooden blade to tip.
  float butt = smoothstep(0.0, 0.045, s);
  float tip = (1.0 - smoothstep(0.86, 1.0, s));
  float hiltW = 0.165 * butt;
  float bladeW = mix(0.235, 0.155, smoothstep(0.32, 0.88, s)) * tip;
  float bodyW = mix(hiltW, bladeW, smoothstep(0.27, 0.33, s));
  float gdx = (s - 0.30) / 0.028;
  float guardW = exp(-gdx * gdx) * 0.21;
  float hw = (bodyW + guardW) * th;

  float dx = max(-0.88 - uv.x, uv.x - 0.88);
  float dy = abs(ly) - hw;
  vec2 outQ = vec2(max(dx, 0.0), max(dy, 0.0));
  float d = length(outQ) + min(max(dx, dy), 0.0);

  // Longitudinal wood grain on the blade, woven cord on the hilt, bright accent collar at the guard.
  float grainNoise = fbm(vec2(s * 5.5, ly * 6.5 + fract(SEED * 7.3) * 4.0));
  float grain = 0.5 + 0.5 * sin(ly * 34.0 / max(th, 0.35) + grainNoise * 4.2);
  vec3 wood = mix(c0, c1, 0.22 + 0.34 * grain);

  // Cutting edge (-y side) catches a pale highlight bevel along the blade.
  float bladeZone = smoothstep(0.30, 0.35, s);
  float edgeBevel = smoothstep(0.05 * hw, -0.78 * hw, ly) * bladeZone;
  vec3 bladeCol = mix(wood, c2, 0.58 * edgeBevel);

  // Wrapped hilt grip: darker secondary tone with diamond cord texture.
  float wrap = 0.5 + 0.5 * sin(s * 96.0) * sin(ly * 32.0 / max(th, 0.35));
  vec3 hiltCol = mix(c1, c0, 0.25 + 0.22 * wrap);

  vec3 col = mix(hiltCol, bladeCol, bladeZone);
  float guardMask = (1.0 - smoothstep(0.014, 0.038, abs(s - 0.30)));
  col = mix(col, c2, 0.85 * guardMask);

  float inkD = d * max(1.0, 0.09 / max(hw, 0.015));
  float bodyA = fill(d);
  float glowA = EDGE * 0.42 * p_edgeGlow * halo(max(d, 0.0), 0.13) * smoothstep(0.24, 0.55, s);
  float a = max(bodyA, glowA);
  vec3 outCol = mix(c2, inked(col, inkD), smoothstep(0.0, 0.6, bodyA));
  return vec4(outCol, a);
}`,
});

/**
 * A crisp calligraphic air-cut crescent mark placed at the stopping point of a downward sword stroke.
 * Oriented so the wave bows forward along +x, tapering cleanly to sharp points at its tips.
 */
export const airCutSnap = defineShape({
  name: 'air-cut-snap',
  about: 'A curved air-cut slipstream crescent bowing forward along +x, thinning cleanly to nothing.',
  params: {
    offset: 0,
    width: 0.14,
    span: 0.78,
    bend: 0.42,
  },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_width, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (w < 0.7 * px || w < 0.004) return vec4(0.0);

  float yNorm = clamp(abs(uv.y) / max(p_span, 0.1), 0.0, 1.0);
  float taper = (1.0 - yNorm * yNorm) * (1.0 - smoothstep(0.78, 1.0, yNorm));
  float curveX = p_offset - p_bend * (uv.y * uv.y);

  // Leading main air-cut crescent.
  float dx1 = uv.x - curveX;
  float hw1 = max(w * 0.5 * taper, 0.0);
  float d1 = max(abs(dx1) - hw1, abs(uv.y) - p_span);

  // Finer echo ripple trailing slightly behind the leading cut.
  float dx2 = uv.x - (curveX - 0.24 - 0.4 * w);
  float hw2 = max(w * 0.28 * taper * (1.0 - smoothstep(0.4, 0.9, yNorm)), 0.0);
  float d2 = max(abs(dx2) - hw2, abs(uv.y) - p_span * 0.8);

  float d = min(d1, d2);
  float inkD = d * max(1.0, 0.11 / max(w * 0.5, 0.01));
  float bodyA = max(fill(d1), fill(d2) * 0.85);
  float glowA = EDGE * 0.45 * halo(max(d1, 0.0), w * 1.4 + 0.04) * taper;
  float a = max(bodyA, glowA);

  float coreMix = smoothstep(hw1 * 0.85, 0.0, abs(dx1)) * smoothstep(0.0, 0.35, taper);
  vec3 base = mix(c0, c1, 0.62 * coreMix);
  return vec4(inked(base, inkD), a);
}`,
});
