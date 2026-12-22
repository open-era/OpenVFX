import { defineShape } from '../core/define.ts';

/**
 * An upright billowing steam plume for a looping volume: a stack of overlapping lobes rising from the vent mouth,
 * swaying and swelling as the loop runs. Its slots follow the thinning law: c0 is the dense shade at the core and
 * folds, c1 the body of the cloud and c2 the bright lit crown.
 */
export const steamPlume = defineShape({
  name: 'steam-plume',
  about: 'An upright billowing steam plume: stacked lobes that sway, swell and thin out over the layer.',
  params: { phase: 0, lean: 0, thin: 1 },
  thin: 'thin',
  glsl: `vec4 shape(vec2 uv) {
  float a = fract(U);
  // The plume lives inside the middle of its quad so its ink edge and lobes never touch the quad's border.
  vec2 q = vec2(uv.x * 1.37, uv.y * 1.37 - 0.12);
  float d = 10.0;
  float h = 0.0;
  float rim = 0.0;
  for (int i = 0; i < 6; i++) {
    float f = (float(i) + 0.4) / 6.0;
    float pulse = 0.5 + 0.5 * sin(6.2831853 * (a + float(i) * 0.17) + p_phase);
    float y = -0.80 + f * 1.64 + 0.05 * sin(6.2831853 * (a * 2.0 + float(i) * 0.23) + p_phase);
    float x = p_lean * (0.35 + 0.65 * f) * f + 0.11 * f * sin(6.2831853 * (a + float(i) * 0.31) + p_phase * 1.7);
    float r = (0.50 - 0.29 * f) * (0.88 + 0.16 * pulse) * p_thin;
    vec2 rel = q - vec2(x, y);
    float ang = atan(rel.y, rel.x);
    float lump = 0.07 * sin(ang * 4.0 + float(i) * 1.9 + p_phase) + 0.05 * sin(ang * 3.0 - float(i) * 2.3 + 6.2831853 * a);
    float di = length(rel) - (r + lump);
    if (di < d) { d = di; h = f; rim = length(rel) / max(r, 0.08); }
  }
  float light = clamp(0.55 + 0.38 * (q.x * 0.7 - q.y * 0.25) + 0.28 * h - 0.26 * rim, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.08, 0.60, light));
  rgb = mix(rgb, c2, smoothstep(0.60, 0.98, light));
  return vec4(inked(rgb, d), fill(d));
}`,
});
