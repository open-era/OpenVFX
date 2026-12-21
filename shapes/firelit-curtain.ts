import { defineShape } from '../core/define.ts';

// A firelight spill reaching over a rain curtain from the right side: soft, uneven warm lobes that gutter and sway
// on whole harmonics of the layer's own loop, so every period closes cleanly. Flat themes get solid lobes instead.
export const firelitCurtain = defineShape({
  name: 'firelit-curtain',
  about: 'A warm firelight spill reaching across a curtain from one side in flickering soft lobes.',
  params: { reach: 0.62, flicker: 0.75, sway: 0.07, phase: 0, scale: 1, light: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = 6.283185 * U;
  float ph = p_phase;
  float drift = p_sway * (0.62 * sin(2.0 * a + ph) + 0.38 * sin(5.0 * a + 1.7 * ph));
  float edgeX = 1.0 - 2.0 * p_reach;
  float across = uv.x + drift;
  float span = max(0.3, 2.0 * p_reach);
  float xr = across - edgeX;
  float lit = smoothstep(-0.18 * span, 0.12 * span, xr);
  float low = mix(0.52, 1.0, 0.5 - 0.5 * uv.y);
  float gut = 0.62 + 0.38 * (0.46 * sin(3.0 * a + ph) + 0.31 * sin(7.0 * a + 2.3 * ph) + 0.23 * sin(11.0 * a + 0.7 * ph));
  float flick = mix(0.9, gut, p_flicker);
  float wob = 0.16 * sin(2.0 * a + ph) + 0.09 * sin(3.0 * a + 2.1 * ph);
  vec2 q = vec2(xr * 1.08, (uv.y + wob) * 0.92) / p_scale;
  q = rot2(0.36 + 0.18 * sin(a + ph)) * q;
  q += vec2(1.7 + 0.55 * cos(a + ph), 0.85 * sin(a + 2.0 * ph));
  float n = fbm(q * 1.85);
  if (EDGE <= 0.2) {
    float thr = 0.72 - 0.26 * flick - 0.06 * p_light;
    float inLit = fillw((edgeX - 0.03) - across, 0.2);
    float boxF = fillw(abs(uv.x) - 0.94, 0.2) * fillw(abs(uv.y) - 0.88, 0.2);
    float body = fill(thr - n) * inLit * boxF;
    float hot = fill(thr + 0.13 - n) * inLit * boxF;
    vec3 col = mix(c2, c0, fill(thr + 0.07 - n));
    col = mix(col, c1, hot);
    return vec4(col, max(body, hot));
  }
  float lvl = n * (0.72 + 0.28 * flick);
  float body = smoothstep(0.34, 0.62, lvl);
  float hot = smoothstep(0.56, 0.78, lvl);
  float box = (1.0 - smoothstep(0.78, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.72, 1.0, abs(uv.y)));
  float boost = mix(1.0, 1.55, p_light);
  float alpha = body * lit * low * box * (0.55 + 0.45 * flick) * 0.95 * boost;
  vec3 col = mix(c2, c0, smoothstep(0.25, 0.68, lvl));
  col = mix(col, c1, hot * 0.85);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
