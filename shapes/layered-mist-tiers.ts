import { defineShape } from '../core/define.ts';

// One shelf of mist: a wavy band whose crown billows up and whose foot feathers down into
// the next tier. Every motion is a whole number of cycles in U, so a looping play has no
// seam. c0 sits at the dense foot, c2 catches the thinning crown. A soft border mask keeps
// the halo inside the quad, and a flat theme draws the bands solid with an ink rim.
export const mistTier = defineShape({
  name: 'mist-tier',
  about: 'A wide horizontal tier of mist with a billowing crown and a feathered base.',
  params: { billow: 1, crest: 0.5, drift: 1, phase: 0, thick: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float mass = clamp(p_thick, 0.35, 1.8);
  float lift = 0.7 + 0.3 * mass;
  float x = uv.x;
  // Periodic lateral drift: the noise field comes back to where it started at the loop seam.
  vec2 tide = vec2(sin(t), cos(t)) * 0.5 + vec2(sin(2.0 * t + 1.1), cos(2.0 * t - 0.7)) * 0.25;
  vec2 q = vec2(x * 2.15, uv.y * 1.6 + 3.4) + tide * p_drift + vec2(p_phase * 11.0, p_phase * 5.0);
  float fold = fbm(q);
  float lace = fbm(q * 1.85 + vec2(2.3, -1.7) - tide * p_drift * 1.4);
  float eddy = vnoise(q * vec2(2.4, 3.0) + vec2(fold * 1.6, -lace * 0.9));
  float ripple = 0.028 * sin(t + x * 2.7) + 0.018 * sin(2.0 * t - x * 5.1 + 0.9);
  float taper = 1.0 - 0.42 * smoothstep(0.42, 0.99, abs(x));
  float crown = (0.4 + 0.1 * p_crest) * taper * lift + (fold - 0.5) * 0.3 * p_billow + ripple;
  float foot = (-0.36 - 0.1 * p_crest) * taper * lift + (eddy - 0.5) * 0.22 * p_billow - ripple * 0.6;
  float d = max(uv.y - crown, foot - uv.y);
  d = max(d, abs(x) - 0.985);
  float hf = clamp((uv.y - foot) / max(crown - foot, 0.14), 0.0, 1.0);
  if (EDGE < 0.2) {
    vec3 bands = mix(c0, c1, step(0.38, hf + 0.18 * (fold - 0.5)));
    bands = mix(bands, c2, step(0.68, hf + 0.16 * (lace - 0.5)));
    return vec4(inked(bands, d * 1.6), fill(d));
  }
  float body = 1.0 - smoothstep(-0.17, 0.15, d);
  vec3 tint = mix(c0, c1, smoothstep(0.08, 0.5, hf + 0.18 * (fold - 0.5)));
  tint = mix(tint, c2, smoothstep(0.48, 0.92, hf + 0.16 * (lace - 0.5)));
  float dens = clamp(body * (0.42 + 0.46 * p_crest + 0.36 * lace), 0.0, 1.0);
  float haze = halo(max(d, 0.0), 0.3) * (0.3 + 0.26 * p_crest);
  float a = clamp(dens * 0.78 + haze, 0.0, 1.0) * (0.5 + 0.5 * p_crest);
  a *= min(1.0, 0.35 + 0.65 * mass);
  a *= (1.0 - smoothstep(0.84, 0.99, abs(x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  return vec4(tint, a);
}`,
});
