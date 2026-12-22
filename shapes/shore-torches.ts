import { defineShape } from '../core/index.ts';

/** An upright wind-bent torch flame with a split tip, a hot wick and a soft warm halo. */
export const shoreFlame = defineShape({
  name: 'shore-flame',
  about: 'A leaning torch flame with a forked tip, a bright wick and a warm halo around it.',
  params: { sway: 0.9, speed: 1, halo: 0.55, fork: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float t = T * p_speed + SEED * 6.2831853;
  // Soft halo around the burning head, only in the soft themes: flat themes draw the solid flame alone.
  vec2 hq = uv - vec2(0.0, -0.02);
  hq.y *= 1.08;
  float rr = length(hq);
  float soft = smoothstep(0.15, 0.4, EDGE);
  float glowA = soft * p_halo * pow(clamp(1.0 - rr, 0.0, 1.0), 2.0) * (1.0 - smoothstep(0.78, 1.0, rr));
  // The flame body rises from just below the wick.
  float raw = (uv.y + 0.45) / 1.3;
  float h = clamp(raw, 0.0, 1.0);
  float x = uv.x - p_sway * (0.10 * h * sin(5.5 * h - t) + 0.055 * h * sin(8.5 * h - 1.7 * t + 1.3));
  float body = 0.66 * pow(clamp(h + 0.04, 0.0, 1.0), 0.42) * pow(max(0.0, 1.0 - h), 0.58)
    * (1.0 + 0.09 * sin(11.0 * h - 2.0 * t));
  float d = abs(x) - body;
  // A split tongue licking off to one side near the tip.
  float side = p_fork * (0.23 + 0.06 * sin(t * 1.3));
  vec2 fq = vec2((x - side) / 0.09, (uv.y - 0.20) / 0.32);
  float fd = length(fq) - 1.0;
  float edge = min(d, fd * 0.10);
  edge = max(edge, max(-(uv.y + 0.45), uv.y - 0.85));
  float heat = -edge + 0.2 - 0.56 * h;
  float s = 0.03 + 0.16 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(-s, s, heat));
  rgb = mix(rgb, c0 * 1.15 + c1 * 0.18, smoothstep(0.22 - s, 0.22 + s, heat));
  float bodyA = fillw(edge, 0.24);
  vec3 col = mix(mix(c2, c1, 0.42), rgb, bodyA);
  float a = max(bodyA, glowA);
  return vec4(inked(col, edge), a);
}`,
});
