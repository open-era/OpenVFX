import { defineShape } from '../core/define.ts';

/**
 * Camera-jolt framing marks: four corner brackets with outer vibration ticks and two diagonal echo brackets
 * that split apart to show a rattle. Draws nothing once the pulse falls to zero.
 */
export const joltBrackets = defineShape({
  name: 'jolt-brackets',
  about: 'Four corner camera brackets with vibration ticks and a split diagonal echo that rattles around a jolted object.',
  params: { span: 0.78, arm: 0.3, thick: 0.075, wobble: 0, pulse: 1 },
  thin: 'thick',
  glsl: `float barD(vec2 p, vec2 c, vec2 h) {
  vec2 d = abs(p - c) - h;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
float cornerD(vec2 p, float s, float a, float t) {
  vec2 q = abs(p);
  float hArm = barD(q, vec2(s - a * 0.5, s), vec2(a * 0.5, t));
  float vArm = barD(q, vec2(s, s - a * 0.5), vec2(t, a * 0.5));
  return min(hArm, vArm);
}
vec4 shape(vec2 uv) {
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float flatStyle = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float keep = mix(smoothstep(0.0, 0.12, pulse), step(0.16, pulse), flatStyle);
  float t = max(p_thick * 0.5 * mix(0.72 + 0.28 * pulse, 0.5 + 0.5 * pulse, flatStyle), 0.0008);
  float arm = p_arm * mix(0.82 + 0.18 * pulse, clamp(0.35 + 0.65 * pulse, 0.35, 1.0), flatStyle);
  float dMain = cornerD(uv, p_span, arm, t);
  vec2 q = abs(uv);
  float dTick = min(barD(q, vec2(p_span + 0.1, 0.15), vec2(0.06, t * 1.3)),
                    barD(q, vec2(p_span + 0.1, -0.15), vec2(0.06, t * 1.3)));
  float w = clamp(p_wobble, -0.14, 0.14);
  float echoMag = smoothstep(0.012, 0.05, abs(w));
  float echoT = t * 0.7;
  float dEcho = min(cornerD(uv - vec2(w, -w * 0.7), p_span * 0.95, arm * 0.8, echoT),
                    cornerD(uv + vec2(w * 0.85, -w * 0.6), p_span * 0.975, arm * 0.7, echoT * 0.9));
  float softW = max(p_thick * 1.25, 0.035);
  float mainFill = fillw(dMain, softW) * keep;
  float tickFill = fillw(dTick, softW) * keep * 0.85;
  float echoFill = fillw(dEcho, softW * 1.1) * echoMag * keep * 0.65;
  vec2 nearCorner = abs(abs(uv) - vec2(p_span, p_span));
  float hot = smoothstep(arm * 0.9, 0.02, length(nearCorner));
  vec3 mainCol = mix(c0, c1, clamp(hot * 0.9, 0.0, 1.0));
  vec3 col = mix(mainCol, c2, clamp(echoFill * 1.4, 0.0, 1.0));
  float alpha = clamp(max(max(mainFill, tickFill), echoFill), 0.0, 1.0);
  return vec4(col, alpha);
}`,
});
