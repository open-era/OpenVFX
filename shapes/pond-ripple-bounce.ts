import { defineShape } from '../core/define.ts';

export const pondRipple = defineShape({
  name: 'pond-ripple',
  about: 'A wavy crest of pond water carrying broken bright refractions along its ring.',
  params: { radius: 0.82, width: 0.06, wobble: 0.018, phase: 0, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.0001);
  float swell = p_wobble * (sin(a * 5.0 + p_phase + U * 1.9) + 0.52 * sin(a * 8.0 - p_phase * 1.3));
  float crest = r - (p_radius + swell);
  float glint = 0.55 + 0.25 * sin(a * 4.0 + p_phase + U * 2.6) + 0.2 * sin(a * 7.0 - p_phase * 0.8);
  float thick = max(PIXEL * 1.15, p_width * (0.76 + 0.52 * glint));
  float d = abs(crest) - thick * 0.5;
  vec3 tone = mix(c0, c1, clamp(0.5 - crest / max(thick, 0.001), 0.0, 1.0));
  tone = mix(tone, c2, smoothstep(0.64, 0.9, glint));
  float body = fillw(d, 0.12);
  float softness = EDGE * 0.42 * p_soft * halo(max(d, 0.0), 0.1);
  float rim = 1.0 - smoothstep(0.9, 0.995, r);
  return vec4(inked(tone, d * 2.6), max(body, softness) * rim);
}`,
});

export const rockBounce = defineShape({
  name: 'rock-bounce',
  about: 'A curved train of reflected ripples fanning back from a rock, with two trailing crests.',
  params: { radius: 0.4, width: 0.06, arc: 0.8, dir: 0, phase: 0, wobble: 0.015, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.0001);
  float da = atan(sin(a - p_dir), cos(a - p_dir));
  float ridge = 0.55 + 0.27 * sin(da * 7.0 - p_phase + U * 2.4) + 0.16 * sin(da * 11.0 + p_phase);
  float thick = max(PIXEL * 1.1, p_width * (0.72 + 0.5 * ridge));
  float wob = p_wobble * sin(da * 8.0 + p_phase + U * 3.1) * smoothstep(0.0, 0.25, p_radius);
  float lead = r - (p_radius + wob);
  float mid = r - p_radius * 0.66;
  float tail = r - p_radius * 0.37;
  float d = min(abs(lead) - thick * 0.5,
            min(abs(mid) - thick * 0.32, abs(tail) - thick * 0.22));
  float sector = (abs(da) - p_arc) * max(r, 0.05);
  d = max(d, sector);
  vec3 tone = mix(c0, c1, clamp(0.5 - lead / max(thick, 0.001), 0.0, 1.0));
  tone = mix(tone, c2, smoothstep(0.62, 0.9, ridge));
  float body = fillw(d, 0.12);
  float softness = EDGE * 0.4 * p_soft * halo(max(d, 0.0), 0.1);
  float rim = 1.0 - smoothstep(0.92, 0.995, r);
  return vec4(inked(tone, d * 2.6), max(body, softness) * rim);
}`,
});

export const boulder = defineShape({
  name: 'boulder',
  about: 'A faceted standing stone seen upright, with a lit face, a shaded flank and a pale mineral seam.',
  params: { lean: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.x += p.y * p_lean;
  float side = 0.78 - 0.16 * p.y + 0.06 * sin(p.y * 5.0 + p_seed);
  float cap = 0.86 - 0.5 * p.x * p.x - 0.04 * cos(p.x * 6.0 + p_seed);
  float d = max(max(abs(p.x) - side, p.y - cap), -(p.y + 0.8));
  float lit = clamp(0.5 + 0.62 * p.x - 0.36 * p.y, 0.0, 1.0);
  float ridge = 0.5 + 0.5 * sin(p.x * 5.5 - p.y * 2.8 + p_seed);
  vec3 tone = mix(c1 * 0.58, c0, lit);
  tone = mix(tone, c2, 0.36 * smoothstep(0.7, 0.95, ridge) * smoothstep(-0.4, 0.5, p.y));
  return vec4(inked(tone, d * 1.4), fillw(d, 0.16));
}`,
});
