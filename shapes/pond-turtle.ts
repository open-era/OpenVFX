import { defineShape } from '../core/define.ts';

/** A swimming turtle facing +x, seen from a raised three-quarter view: domed scuted shell, head and neck, three visible flippers and a short tail. */
export const pondTurtle = defineShape({
  name: 'pond-turtle',
  about: 'A turtle seen from a raised three-quarter angle, paddling with its flippers.',
  params: { paddle: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float sw = clamp(p_paddle, -1.0, 1.0);
  // Shell: wide oval, a little behind the head.
  vec2 q = (p - vec2(-0.08, 0.02)) / vec2(0.68, 0.5);
  float qr = length(q);
  float dShell = (qr - 1.0) * 0.5;
  // Head and neck reaching forward (+x).
  vec2 hp = p - vec2(0.68 + 0.018 * sw, 0.03 - 0.012 * sw);
  float dHead = (length(hp / vec2(0.26, 0.19)) - 1.0) * 0.19;
  vec2 np = p - vec2(0.45, 0.012 * sw);
  float dNeck = (length(np / vec2(0.23, 0.13)) - 1.0) * 0.13;
  // Short pointed tail trailing behind.
  vec2 tp = p - vec2(-0.8, -0.05);
  float dTail = (length(tp / vec2(0.17, 0.06)) - 1.0) * 0.06;
  // Near front flipper sweeps widely with the paddling stroke.
  float a1 = -0.62 + 0.45 * sw;
  vec2 c1f = vec2(0.28, -0.36) + vec2(cos(a1), sin(a1)) * 0.18;
  float dFl1 = (length((rot2(-a1) * (p - c1f)) / vec2(0.42, 0.12)) - 1.0) * 0.12;
  // Near rear flipper, smaller, trails with the opposite phase.
  float a2 = 0.55 - 0.3 * sw;
  vec2 c2f = vec2(-0.5, -0.3);
  float dFl2 = (length((rot2(-a2) * (p - c2f)) / vec2(0.3, 0.1)) - 1.0) * 0.1;
  // Far front flipper peeks out past the top of the shell.
  float a3 = 0.85 - 0.35 * sw;
  vec2 c3f = vec2(0.2, 0.36);
  float dFl3 = (length((rot2(-a3) * (p - c3f)) / vec2(0.34, 0.09)) - 1.0) * 0.09;

  float d = min(min(dShell, dTail), min(min(dFl1, dFl2), min(dFl3, min(dNeck, dHead))));

  // Flippers: shaded from c2 above to c1 underneath.
  vec3 flipper = mix(c1, c2, smoothstep(-0.03, 0.02, p.y + 0.3 * p.x));
  // Shell: c0 lit on the upper dome, c1 in the lower shade and rim, c2 scute seams.
  vec3 shell = mix(c1, c0, smoothstep(-0.75, 0.55, q.y + 0.22 * q.x));
  shell = mix(shell, c1, smoothstep(0.68, 0.93, qr));
  shell = mix(shell, c2, stroke(abs(qr - 0.64) * 0.5, 0.024));
  float s1 = (length(q / vec2(0.4, 0.48)) - 1.0) * 0.22;
  float s2 = (length((q - vec2(-0.56, 0.04)) / vec2(0.26, 0.38)) - 1.0) * 0.22;
  float s3 = (length((q - vec2(0.56, 0.04)) / vec2(0.26, 0.38)) - 1.0) * 0.22;
  float seams = max(stroke(abs(s1), 0.024), max(stroke(abs(s2), 0.02), stroke(abs(s3), 0.02)));
  shell = mix(shell, c2, seams * 0.9);
  // Head: c0 brow, c1 jaw, a dark eye with a small c2 glint.
  vec3 head = mix(c1, c0, smoothstep(-0.35, 0.55, hp.y / 0.175 + 0.6));
  head = mix(head, c1, fillw(length(hp - vec2(0.09, 0.035)) - 0.052, 0.07));
  head = mix(head, c2, fillw(length(hp - vec2(0.104, 0.052)) - 0.02, 0.03));

  vec3 col = flipper;
  col = mix(col, c2, fillw(dFl3, 0.12) * 0.65);
  col = mix(col, c0, fillw(min(dHead, dNeck), 0.28));
  col = mix(col, head, fillw(dHead, 0.22) * 0.9);
  col = mix(col, shell, fillw(dShell, 0.55));
  return vec4(inked(col, d), fill(d));
}`,
});
