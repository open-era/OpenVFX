import { defineShape } from '../core/define.ts';

/** A taut drum skin seen in the ground plane: spun skin grain, a soft sheen and a live membrane wobble in a hoop. */
export const snowDrum = defineShape({
  name: 'snow-drum',
  about: 'Circular drum skin with spun grain, a sliding sheen, a live ripple and a rolled hoop edge.',
  params: { radius: 0.85, hoop: 0.08, rings: 7, wobble: 0.2, phase: 0, sheen: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = p_radius;
  float outer = R + p_hoop;
  float d = r - outer;
  float t = clamp(r / max(R, 0.001), 0.0, 1.0);
  float ang = atan(uv.y, uv.x);
  vec2 l = uv / max(outer, 0.001);
  float lit = clamp(0.5 - 0.46 * (l.x * 0.72 + l.y * 0.69), 0.0, 1.0);
  float wave = sin(t * 6.2831853 * p_rings - p_phase * 6.2831853);
  float grow = wave * p_wobble * (0.25 + 0.75 * t) * (1.0 - 0.5 * t);
  float grain = 0.5 + 0.5 * sin(r * 34.0 + sin(ang * 3.0) * 1.3);
  float shade = clamp(lit + 0.5 * grow + 0.16 * (grain - 0.5), 0.0, 1.0);
  vec3 skin = mix(c1, c0, shade);
  skin = mix(skin, c0, 0.5 * smoothstep(R - 0.09, R - 0.03, r));
  skin = mix(skin, c2, 0.55 * smoothstep(R - 0.06, R - 0.04, r) * (1.0 - smoothstep(R - 0.04, R, r)));
  skin *= 1.0 - 0.34 * smoothstep(R - 0.05, R, r) * (1.0 - smoothstep(R, R + 0.004, r));
  float band = 1.0 - smoothstep(0.0, 0.4, abs(uv.x * 0.8 + uv.y * 0.6 - (p_sheen - 0.5) * 1.3));
  skin = mix(skin, c0, 0.42 * band * band);
  float ht = clamp((r - R) / max(p_hoop, 0.001), 0.0, 1.0);
  vec3 hoop = c2;
  hoop = mix(hoop, c1, 0.42 * (1.0 - smoothstep(0.0, 0.35, ht)));
  hoop = mix(hoop, c0, 0.6 * smoothstep(0.5, 0.74, ht) * (1.0 - smoothstep(0.74, 1.0, ht)));
  hoop *= 0.86 + 0.2 * lit;
  vec3 paint = mix(hoop, skin, 1.0 - smoothstep(R - 0.004, R, r));
  return vec4(inked(paint, d), fill(d));
}`,
});
