// A radial ring of hooked climbing claws on the ground plane: the talons that bite into the anchor rings.
import { defineShape } from '../core/define.ts';

export const clawFan = defineShape({
  name: 'claw-fan',
  about: 'A ring of hooked talons curling outward from the centre, for climbing claws digging into the ground.',
  params: { spikes: 5, spin: 0, place: 0.66, span: 0.3, hook: 0.55, width: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.28318530718 + p_spin / 6.28318530718;
  float n = max(p_spikes, 1.0);
  float f = fract(turn * n);
  float q = (f - 0.5) * 2.0;
  float arc = 3.14159265 / n;
  float outer = max(p_place, 0.05);
  float span = max(p_span, 0.04);
  float inner = max(outer - span, outer * 0.12);
  float rr = clamp((r - inner) / span, 0.0, 1.0);
  float curve = p_hook * pow(rr, 1.8) * 1.05;
  float lateral = abs(q - curve) * max(r, 0.04) * arc;
  float taper = 1.0 - rr;
  float halfW = p_width * (0.16 + 0.84 * taper * taper) * 0.5;
  float dSide = lateral - halfW;
  float dEnd = max(inner - r, r - outer);
  float d = max(dSide, dEnd);
  vec3 col = mix(c1, c0, rr);
  col = mix(col, c2, smoothstep(0.6, 1.0, rr));
  float inkD = d * max(1.0, 0.19 / max(halfW, 1e-4));
  return vec4(inked(col, inkD), fill(d));
}`,
});
