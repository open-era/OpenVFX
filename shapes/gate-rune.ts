import { defineShape } from '../core/define.ts';

/**
 * A single rotating rune seal for a gate: a circular seal with three irregular gaps, an inner hairline and a pointer
 * bar, around one angular doorway rune (a pointed arch outline with a diamond at its heart). `turn` spins it and
 * `pulse` heats and swells it with each light pulse.
 */
export const gateRune = defineShape({
  name: 'gate-rune',
  about: 'A circular seal with irregular gaps around one angular gateway rune that turns and pulses hot.',
  params: { turn: 0, pulse: 0 },
  glsl: `float runeSeg(vec2 q, vec2 a, vec2 b) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  // The whole seal swells slightly as the pulse peaks.
  vec2 q = rot2(p_turn) * uv / (1.0 + 0.045 * p_pulse);
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);

  // The gateway rune: a pointed-arch doorway outline with a diamond at its heart.
  float dg = runeSeg(q, vec2(-0.23, -0.42), vec2(-0.23, 0.07));
  dg = min(dg, runeSeg(q, vec2(0.23, -0.42), vec2(0.23, 0.07)));
  dg = min(dg, runeSeg(q, vec2(-0.23, 0.07), vec2(0.0, 0.47)));
  dg = min(dg, runeSeg(q, vec2(0.23, 0.07), vec2(0.0, 0.47)));
  dg = min(dg, runeSeg(q, vec2(-0.23, -0.42), vec2(0.23, -0.42)));
  float w = 0.056 + 0.010 * p_pulse;
  float glyphA = stroke(dg, w);

  // The diamond sigil inside the arch.
  vec2 dq = vec2(abs(q.x), abs(q.y + 0.04));
  float dDia = (dq.x / 0.088 + dq.y / 0.13 - 1.0) / 13.72;
  float diaA = fillw(dDia, 0.16);

  // Circular seal ring cut by three irregular gaps, so its turn reads at a glance.
  float dSeal = abs(r - 0.78) - (0.050 + 0.008 * p_pulse);
  float g0 = 1.0996;
  float g1 = 3.6128;
  float g2 = 5.4035;
  float ad0 = abs(mod(a - g0 + 3.14159265, 6.2831853) - 3.14159265);
  float ad1 = abs(mod(a - g1 + 3.14159265, 6.2831853) - 3.14159265);
  float ad2 = abs(mod(a - g2 + 3.14159265, 6.2831853) - 3.14159265);
  dSeal = max(dSeal, (0.082 - min(ad0, min(ad1, ad2))) * r);
  float sealA = fillw(dSeal, 0.15);

  // Inner hairline circle.
  float circA = stroke(abs(r - 0.645), 0.017 + 0.005 * p_pulse);

  // A pointer bar sits in the first gap and reaches out past the seal.
  vec2 e0 = vec2(cos(g0), sin(g0));
  float along = dot(q, e0);
  float across = abs(dot(q, vec2(-e0.y, e0.x)));
  float dHandle = max(max(0.82 - along, along - 0.92), across - 0.038);
  float handleA = fillw(dHandle, 0.12);

  // Colours: the rune warms from its own colour toward the hot core, the seal stays accent and catches the pulse.
  vec3 runeCol = mix(c0, c1, 0.10 + 0.80 * p_pulse);
  vec3 diaCol = mix(c0, c1, 0.30 + 0.55 * p_pulse);
  vec3 sealCol = mix(c2, c1, 0.12 + 0.55 * p_pulse);

  vec3 col = sealCol;
  float sealCov = max(sealA, max(circA, handleA));
  col = mix(col, runeCol, glyphA);
  col = mix(col, diaCol, diaA);
  float solidCov = max(sealCov, max(glyphA, diaA));

  // Soft halo only on glowing themes; flat themes draw crisp strokes on their own.
  float softOn = step(0.2, EDGE);
  float glowA = 0.0;
  if (softOn > 0.0) {
    float gA = halo(max(dg - w, 0.0), 0.13 + 0.05 * p_pulse) * (0.26 + 0.62 * p_pulse);
    float sA = halo(max(abs(r - 0.78) - 0.05, 0.0), 0.12) * (0.18 + 0.40 * p_pulse);
    float pA = halo(r, 0.86) * (0.12 + 0.34 * p_pulse);
    glowA = clamp(max(gA, max(sA, pA)), 0.0, 0.9) * EDGE;
    vec3 hotCol = mix(c2, c1, 0.35 + 0.5 * p_pulse);
    col = mix(hotCol, col, smoothstep(0.0, 0.35, solidCov));
  }
  return vec4(col, max(solidCov, glowA));
}`,
});
