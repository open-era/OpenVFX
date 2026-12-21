import { defineShape } from '../core/define.ts';

/** A small pond frog peeking out of the water, cut by a rippling waterline along its chest. */
export const frogPeek = defineShape({
  name: 'frog-peek',
  about: 'A small frog with bulging eyes, a wide smile and a pale throat that swells as it breathes above the waterline.',
  params: { height: 0.5, turn: 0, blink: 0, swell: 0, phase: 0 },
  glsl: `float frogOval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  // Frog-local coordinates: the waterline stays fixed in uv and the frog rises through it.
  vec2 q = uv - vec2(0.0, p_height - 0.62);
  float roll = p_turn;
  vec2 f = vec2(q.x - roll * 0.30 * (q.y + 0.12), q.y + roll * 0.05 * q.x);
  vec2 m = vec2(abs(f.x), f.y);

  // Silhouette: narrow shoulders behind, a broad round head and two bulging eyes on top.
  float backD = frogOval(q - vec2(0.0, -0.31), vec2(0.62, 0.33));
  float headD = frogOval(m - vec2(0.0, 0.20), vec2(0.58, 0.45));
  vec2 E = vec2(0.345, 0.60);
  vec2 e = vec2(m.x, f.y) - E;
  float eyeD = length(e) - 0.225;
  float bodyD = min(min(backD, headD), eyeD);
  float skin = fillw(bodyD, 0.24);

  // Throat sac under the chin; it puffs out when the frog breathes.
  vec2 tc = vec2(m.x, f.y) - vec2(0.0, -0.275 - 0.07 * p_swell);
  float throatD = frogOval(tc, vec2(0.34 + 0.045 * p_swell, 0.21 + 0.135 * p_swell));

  // Skin is lit across the brow and deeper toward the cheeks and back.
  vec3 coat = mix(c1, c0, smoothstep(-0.40, 0.46, f.y - 0.26 * m.x));
  vec3 col = mix(coat, mix(c1, c0, 0.42), fillw(backD, 0.24) * (1.0 - fillw(headD, 0.12)));
  // Darker crown spots.
  float spot = min(length(m - vec2(0.205, 0.45)) - 0.060, length(m - vec2(0.405, 0.35)) - 0.044);
  spot = min(spot, length(m - vec2(0.075, 0.335)) - 0.034);
  col = mix(col, c1 * 0.68, fillw(spot, 0.08) * skin * (1.0 - fillw(eyeD + 0.03, 0.10)));
  // Pale throat patch, shaded toward its rim.
  float tr = length(tc / vec2(0.34 + 0.045 * p_swell, 0.21 + 0.135 * p_swell));
  vec3 throat = mix(mix(c0, c2, 0.52), c0, 0.35 * smoothstep(0.15, 0.95, tr));
  throat = mix(throat, c1, 0.3 * smoothstep(0.6, 1.0, tr));
  col = mix(col, throat, fillw(throatD, 0.20) * skin * (1.0 - fillw(eyeD + 0.05, 0.12)));
  // Fold under the chin.
  float fold = max(abs(f.y + 0.30 + 0.015 * p_swell - 0.26 * m.x * m.x) - 0.014, m.x - 0.31);
  col = mix(col, c1 * 0.55, 0.7 * fillw(fold, 0.06) * fillw(throatD - 0.02, 0.14));

  // Wide smile and two nostrils.
  float mouthY = 0.025 + 0.30 * m.x * m.x;
  float mouth = max(abs(f.y - mouthY) - 0.032 * (1.0 - 0.40 * m.x * m.x), m.x - 0.53);
  float nose = length(vec2(m.x - 0.085, f.y - 0.25)) - 0.023;
  col = mix(col, c1 * 0.14, fillw(min(mouth, nose), 0.055) * skin);

  // Eyes: a domed lid, golden iris with a dark pupil, wet glint and a heavy blink.
  float lidY = 0.145 - 0.37 * p_blink;
  float openD = max(eyeD, e.y - lidY);
  vec2 ic = e - vec2(0.0, -0.012);
  float irisD = length(ic) - 0.148;
  vec3 eyeCol = mix(c2, mix(c2, c0, 0.3), smoothstep(-0.1, 0.12, ic.y));
  eyeCol = mix(eyeCol, c1 * 0.35, 0.7 * fillw(abs(irisD + 0.012) - 0.016, 0.05));
  float pupilD = frogOval(ic, vec2(0.082, 0.058));
  eyeCol = mix(eyeCol, c1 * 0.14, fillw(pupilD, 0.06));
  float glint = length(ic - vec2(0.045, 0.06)) - 0.031;
  eyeCol = mix(eyeCol, c0 * 1.32 + c2 * 0.12, fillw(glint, 0.04));
  float wet = max(irisD + 0.04, -(ic.y + 0.095));
  eyeCol = mix(eyeCol, mix(c0, c2, 0.4) * 1.12, 0.6 * fillw(wet, 0.05));
  col = mix(col, eyeCol, fillw(max(openD, irisD), 0.10));
  float lidLine = max(abs(e.y - lidY + 0.022) - 0.017, eyeD);
  col = mix(col, c1 * 0.45, 0.85 * fillw(lidLine, 0.055) * smoothstep(0.3, 0.8, p_blink));
  // Wet sheen on the eye dome and a soft socket crease under it.
  float sheen = max(abs(eyeD + 0.042) - 0.017, 0.05 - e.y);
  col = mix(col, c0 * 1.25 + c2 * 0.1, 0.5 * fillw(sheen, 0.04) * (1.0 - p_blink));
  float socket = max(abs(eyeD + 0.028) - 0.018, e.y + 0.02);
  col = mix(col, c1 * 0.62, 0.55 * fillw(socket, 0.06));

  // Waterline: a gently rippling cut, a wet band and a bright meniscus along it.
  float water = -0.62 + 0.032 * sin(7.0 * uv.x + p_phase) + 0.018 * sin(11.5 * uv.x - 1.7 * p_phase) + 0.05 * uv.x * uv.x;
  float line = water - uv.y;
  col = mix(col, c1 * 0.66, 0.6 * fillw(abs(line - 0.05) - 0.045, 0.10) * skin);
  col = mix(col, mix(c0, c2, 0.55) * 1.16, 0.75 * stroke(line - 0.02, 0.026) * skin);

  return vec4(inked(col, 1.35 * bodyD), fillw(max(line, bodyD), 0.15));
}`,
});
