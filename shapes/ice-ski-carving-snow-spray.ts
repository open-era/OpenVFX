import { defineShape } from '../core/define.ts';

/**
 * Wide asymmetric carved snow-spray fan erupting off a curved ski edge, flaring wide at the top of the arc
 * and dropping back toward the piste in a soft feathered curtain.
 * All geometry stays inside [-0.74, 0.74] of UV so the quad never clips.
 */
export const carveFan = defineShape({
  name: 'carve-fan',
  about:
    'Sculpted wide asymmetric fan of snow spray lifting off a carved ski edge, flaring wide at the arc apex ' +
    'with radial spray ribs (c0 snow body, c1 shaded underside, c2 sunlit crest lip) before dropping into a soft curtain.',
  params: {
    spread: 1,
    height: 1,
    tilt: 0.25,
    ribs: 9,
    flat: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float wScale = clamp(p_spread, 0.58, 1.32);
  float hScale = clamp(p_height, 0.65, 1.25);
  float rise = 1.0 - pow(1.0 - clamp(U / 0.28, 0.0, 1.0), 2.2);
  float settle = smoothstep(0.28, 1.0, U);
  float fadeOut = 1.0 - smoothstep(0.66, 1.0, U);

  // Pivot on the carved ski edge near the bottom of the quad
  vec2 pivot = vec2(0.0, -0.44);
  float ang = -clamp(p_tilt, -0.55, 0.55) * 0.52;
  vec2 q = rot2(ang) * (uv - pivot);

  // Curved ski-carve edge arc along the piste
  float baseY = 0.20 * q.x * q.x;
  float dy = q.y - baseY;

  // Tall dramatic arc that swells wide at the top and then sags into a falling curtain
  float maxH = (0.78 * hScale) * rise * (1.0 - 0.42 * settle);
  float hNorm = clamp(dy / max(maxH, 0.04), 0.0, 1.3);

  // Dramatic asymmetric rooster-tail flare: narrow at the steel edge, sweeping wide at the top of the arc
  float curlX = (0.18 + 0.10 * settle) * pow(clamp(hNorm, 0.0, 1.0), 1.2);
  float flare = 0.14 + 0.44 * pow(clamp(hNorm, 0.0, 1.0), 0.62) * (1.0 + 0.18 * settle);
  float halfW = flare * wScale;
  float nx = (q.x - curlX) / max(halfW, 0.04);

  // Scalloped billowy crest with dynamic sheared snow plumes curling along the fan lip
  float fanAng = atan(max(dy + 0.04, 0.001), q.x - curlX * 0.25);
  float plumeWave = sin(fanAng * p_ribs - U * 5.8) * 0.5 + 0.5;
  float fineWave = sin(fanAng * (p_ribs * 2.0 + 1.0) + U * 4.2) * 0.5 + 0.5;
  float dome = max(0.0, 1.0 - nx * nx);
  float asymPeak = 0.78 + 0.26 * clamp(nx + 0.25, 0.0, 1.0);
  float crestH = maxH * asymPeak * (0.22 + 0.78 * pow(dome, 0.52)) + (0.095 * plumeWave + 0.038 * fineWave) * rise * dome;

  // Signed distance (negative inside the sculpted fan wing)
  float topDist = dy - crestH;
  float botDist = -(dy + 0.025 * rise);
  float sideDist = (abs(nx) - 1.0) * halfW;
  float d = max(max(topDist, botDist), sideDist);

  // Safety envelope well inside the quad so max parameters never clip edges
  float safeD = length(uv) - 0.73;
  d = max(d, safeD);

  // Bold radial snow streaks rising into vertical falling curtain veils
  float streaks = 0.42 + 0.58 * pow(plumeWave, 1.25);
  float curtainStrands = 0.45 + 0.55 * (0.5 + 0.5 * sin(q.x * 26.0 + sin(dy * 9.0 - U * 7.5)));
  float curtainMix = mix(streaks, curtainStrands, settle);

  // Colour zones: shaded snow underside (c1), snow fan face (c0), sunlit top lip & spray ribs (c2)
  float crestBand = smoothstep(0.48, 0.94, hNorm) * dome;
  float troughBand = (1.0 - smoothstep(0.04, 0.42, hNorm));
  float glintStreak = smoothstep(0.52, 0.92, plumeWave) * smoothstep(0.16, 0.88, hNorm);

  if (p_flat > 0.5) {
    float dClosed = d + 0.16 * settle * settle;
    float a = fill(dClosed) * step(0.015, maxH) * step(0.08, fadeOut);
    vec3 cel = c0;
    cel = mix(cel, c1, step(0.54, troughBand));
    cel = mix(cel, c2, step(0.46, crestBand + 0.48 * glintStreak));
    return vec4(inked(cel, dClosed), a);
  }

  float body = fill(d);
  float density = body * (0.48 + 0.52 * curtainMix) * fadeOut;
  // Soft airy curtain lift near the bottom as the spray falls back down
  density *= mix(1.0, smoothstep(-0.02, 0.18, dy), 0.25 + 0.45 * settle);

  vec3 col = mix(c0, c1, troughBand * 0.65);
  col = mix(col, c2, clamp(crestBand * 0.8 + glintStreak * 0.62, 0.0, 1.0));
  float rim = exp(-abs(topDist) * 24.0) * dome * (1.0 - settle * 0.68) * (1.0 - smoothstep(0.68, 0.76, length(uv)));
  col = mix(col, c2 * 1.18, clamp(rim * 0.75, 0.0, 0.85));

  float alpha = clamp(density * 0.92 + rim * 0.26 * fadeOut, 0.0, 1.0);
  return vec4(inked(col, d), alpha);
}
`,
});
