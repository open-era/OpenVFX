import { defineShape } from '../core/define.ts';

export const aerialBeacon = defineShape({
  name: 'aerial-beacon',
  about: 'A bright transmitter bead with a coloured rim and a soft corona.',
  params: { bulb: 0.36 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float d = r - p_bulb;
    vec3 bead = mix(c2, c0, smoothstep(0.12, 1.0, r / p_bulb));
    float face = fillw(d, p_bulb);
    float corona = EDGE * halo(max(0.0, d), (1.0 - p_bulb) * 0.54);
    return vec4(mix(c1, inked(bead, d), face), max(face, corona));
  }`,
});
