// Faint drifting ash haze for atmospheric volcanic or burning-sky scenes.
// Loops seamlessly over U (0..1) by blending two half-cycle-offset fbm fields, and reads PLAY (never SEED)
// so consecutive periods never jump. Uses c0 (dark), c1 (secondary) and c2 (primary) with a soft rounded-box
// envelope that reaches zero cleanly inside the quad border.
import { defineShape } from '../core/define.ts';

export const ashHaze = defineShape({
  name: 'ash-haze',
  about: 'Organic wind-drifting volcanic ash haze that loops seamlessly over one period.',
  params: {
    /** Horizontal wind slant, positive drifting right. */
    wind: 0.35,
    /** How fast the haze drifts across one loop period; 0 holds the cloud still. */
    drift: 1,
    /** Spatial frequency of the wispy smoke clouds. */
    scale: 2.3,
    /** Overall haze thickness, 0..1. */
    density: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Broad rounded-box envelope that hits 0 well inside the quad edge so the border never clips.
  vec2 q = abs(uv);
  float boxD = length(max(q - vec2(0.32, 0.28), vec2(0.0))) / 0.62;
  float env = (1.0 - smoothstep(0.14, 0.95, boxD)) * (1.0 - smoothstep(0.62, 0.97, max(q.x, q.y)));
  // Subtle gentle vertical weight: denser smoky veil higher up, airier near the bottom.
  float skyWeight = mix(0.65, 1.05, smoothstep(-0.8, 0.65, uv.y));
  float u1 = U;
  float u2 = fract(U + 0.5);
  float w1 = 0.5 - 0.5 * cos(u1 * 6.2831853);
  float w2 = 1.0 - w1;
  vec2 flow = vec2(p_wind * 0.9, -0.35) * p_drift;
  vec2 origin = vec2(fract(PLAY * 3.7) * 5.0, fract(PLAY * 7.1) * 5.0);
  // Mild diagonal tilt along the wind so wisps read as drifting ash plumes instead of horizontal stripes.
  vec2 sheared = rot2(clamp(p_wind * 0.22, -0.35, 0.35)) * uv;
  vec2 stretch = vec2(p_scale * 0.85, p_scale * 1.15);
  vec2 s1 = (sheared - flow * u1 * 1.45) * stretch + origin;
  vec2 s2 = (sheared - flow * u2 * 1.45) * stretch + origin + vec2(4.1, 2.7);
  float n = fbm(s1) * w1 + fbm(s2) * w2;
  // Secondary finer curl breaks up any repetitive bands.
  float detail = fbm(s1 * 1.85 + vec2(1.9, -2.4)) * w1 + fbm(s2 * 1.85 + vec2(1.9, -2.4)) * w2;
  float wisp = smoothstep(0.24, 0.82, n * 0.72 + detail * 0.28);
  float skyGlow = smoothstep(-0.3, 0.85, uv.y);
  vec3 col = mix(c0, c1, 0.28 + 0.45 * wisp);
  col = mix(col, c2, 0.24 * skyGlow * wisp);
  float a = env * skyWeight * (0.18 + 0.82 * wisp) * p_density;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
