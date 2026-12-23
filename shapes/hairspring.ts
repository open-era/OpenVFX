import { defineShape } from '../core/define.ts';

/**
 * A watch hairspring lying flat in the plane: a fine Archimedean spiral wire that shivers and breathes,
 * with shimmering gleams running along its coils and a bright collet pin at its centre.
 * c0 is the bright wire body, c1 its shaded rim, c2 the travelling shimmer highlights.
 */
export const hairspring = defineShape({
  name: 'hairspring',
  about: 'A trembling spiral spring wire with shimmering light running along its coils.',
  params: {
    turns: 4,
    inner: 0.16,
    outer: 0.7,
    width: 0.032,
    tremble: 0.6,
    shimmer: 0.7,
    beads: 3,
    ripple: 1,
    phase: 0,
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float win = 1.0 - smoothstep(0.9, 1.0, rad);
  float ang = atan(uv.y, uv.x);
  if (ang < 0.0) ang += 6.2831853;
  float turns = max(1.0, p_turns);
  float gap = 6.2831853 * turns;
  float r0 = p_inner;
  float r1 = max(r0 + 0.08, p_outer);
  float span = r1 - r0;
  float ph = p_phase * 6.2831853;
  float sd = p_seed * 6.2831853;
  float tr = p_tremble;
  // The whole coil winds and unwinds, shivering as it breathes.
  float twist = 0.12 * tr * (sin(ph * 2.0 + sd) + 0.4 * sin(ph * 5.0 + sd * 2.1) + 0.25 * sin(ph * 7.0 + sd * 1.3));
  float breath = 1.0 + 0.115 * tr * sin(ph * 2.0 + sd + 1.2);
  float angT = ang - twist;
  vec2 q = vec2(cos(angT), sin(angT)) * rad;
  float sGuess = clamp((rad - r0) / max(span * breath, 0.05), 0.0, 1.0);
  float k0 = floor(sGuess * turns - angT / 6.2831853 + 0.5);
  float best = 4.0;
  float bestS = 0.0;
  for (int i = -1; i <= 1; i++) {
    float s = clamp((angT + 6.2831853 * (k0 + float(i))) / gap, 0.0, 1.0);
    float wave = 0.04 * tr * sin(s * 6.2831853 * p_ripple - ph * 3.0 + sd);
    float rs = (r0 + span * s) * breath + wave;
    float d = length(q - vec2(cos(s * gap), sin(s * gap)) * rs);
    if (d < best) { best = d; bestS = s; }
  }
  // Pixel themes keep the wire about two art pixels thick so it never breaks into dots.
  float w = max(p_width, PIXEL * 1.15);
  float d = best - w;
  float across = clamp(best / max(w, 0.0005), 0.0, 1.0);
  float body = fillw(d, max(2.0 * w, 0.018));
  // Shimmer: gleam bands sweeping out along the wire and fine twinkling facets.
  float waveB = 0.5 + 0.5 * sin(6.2831853 * (bestS * p_beads - p_phase * 2.0) + sd);
  float bead = waveB * waveB * waveB;
  float tw = 0.5 + 0.5 * sin(6.2831853 * (bestS * 13.0 + p_phase * 3.0) + sd * 2.3);
  float spark = tw * tw * tw * tw * tw;
  float sh = clamp(p_shimmer * (0.62 * bead + 0.42 * spark), 0.0, 1.2);
  vec3 base = mix(c1, c0, (1.0 - smoothstep(0.05, 0.72, across)));
  float hot = clamp(sh * (0.55 + 0.45 * (1.0 - across)), 0.0, 1.0);
  vec3 col = mix(base, c2, hot);
  // Bright collet pin at the centre where the spring is fixed.
  float pin = 1.0 - smoothstep(0.018, 0.05, rad);
  float pinA = pin * (0.75 + 0.25 * sin(ph * 2.0 + sd));
  body = max(body, pinA);
  col = mix(col, mix(c0, c2, 0.5), pin);
  float a = body;
  if (EDGE > 0.2) {
    float haloA = 0.5 * halo(max(d, 0.0), w * 1.9 + 0.032) * (0.4 + 0.7 * min(sh, 1.0) + 0.25 * (1.0 - across));
    vec3 glowCol = mix(c0, c2, clamp(sh, 0.0, 1.0) * 0.7);
    col = mix(glowCol, col, clamp(body / max(max(body, haloA), 0.0001), 0.0, 1.0));
    a = max(body, haloA);
  }
  return vec4(col, a * win);
}`,
});
