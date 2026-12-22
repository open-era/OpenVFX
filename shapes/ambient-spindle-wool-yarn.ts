// Custom shapes for ambient.spindle-wool-yarn: a loose bundle of unspun wool (a rolag of roving) with soft curdy
// lobes and a drawn-out neck fed towards the spinning spindle. c0 is the lit top of the fleece, c1 its body, c2 the
// shaded underside.
import { defineShape } from '../core/define.ts';

export const woolTuft = defineShape({
  name: 'ambient-wool-tuft',
  about: 'A fluffy bundle of loose wool with scalloped fleece lobes and a drawn-out neck towards the spindle.',
  thin: '',
  params: { fray: 1, neck: 0.6, bloom: 0.45 },
  glsl: `float tuftSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float tuftLobe(vec2 uv, vec2 c, float r) {
  return length(uv - c) - r;
}
vec4 shape(vec2 uv) {
  float neck = clamp(p_neck, 0.0, 1.0);
  float fray = clamp(p_fray, 0.0, 2.0);
  // A bunch of loose roving: overlapping soft lobes, fuller on the right where the spinner holds it.
  float d = tuftLobe(uv, vec2(0.14, 0.02), 0.38);
  d = tuftSmin(d, tuftLobe(uv, vec2(-0.20, 0.10), 0.28), 0.16);
  d = tuftSmin(d, tuftLobe(uv, vec2(0.32, -0.08), 0.26), 0.15);
  d = tuftSmin(d, tuftLobe(uv, vec2(0.16, 0.30), 0.23), 0.14);
  d = tuftSmin(d, tuftLobe(uv, vec2(-0.08, -0.28), 0.25), 0.14);
  d = tuftSmin(d, tuftLobe(uv, vec2(0.31, 0.21), 0.16), 0.12);
  // Drawn-out neck towards the drafting strand on the left; p_neck lengthens it as the wool feeds in.
  d = tuftSmin(d, tuftLobe(uv, vec2(-0.34 - 0.16 * neck, 0.20), 0.16 + 0.03 * neck), 0.15);
  d = tuftSmin(d, tuftLobe(uv, vec2(-0.48 - 0.30 * neck, 0.26), 0.09 + 0.02 * neck), 0.12);
  // Curly scalloped fleece edge plus fine noise, stronger with p_fray.
  float ang = atan(uv.y, uv.x);
  float scallop = 0.028 * sin(ang * 7.0 + 1.3) + 0.02 * sin(ang * 11.0 - 0.7);
  float fuzz = vnoise(uv * 4.5 + vec2(3.1, 7.7)) - 0.5;
  d -= fray * (scallop + 0.07 * fuzz);

  // Soft curds of fibre rolling across the bunch, lit from the upper left and shaded dark underneath.
  float lit = clamp(0.45 + 0.9 * (0.55 * uv.y - 0.3 * uv.x), 0.0, 1.0);
  float fold = 0.5 + 0.5 * sin(uv.x * 13.0 + 2.4 * sin(uv.y * 7.0 + 1.1) + 1.1 * fray);
  float body = smoothstep(0.08, 0.62, lit);
  vec3 col = mix(c2, c1, body);
  col = mix(col, c0, clamp(0.62 * smoothstep(0.42, 0.95, lit) + 0.16 * fold * body, 0.0, 1.0));

  float bodyA = fill(d);
  float rim = EDGE * clamp(p_bloom, 0.0, 1.5) * 0.4 * halo(max(d, 0.0), 0.16)
    * (1.0 - smoothstep(0.80, 1.0, length(uv)));
  float a = max(bodyA, rim);
  vec3 rgb = mix(c0, inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
