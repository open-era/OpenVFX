import { defineShape } from '../core/define.ts';

export const polliwog = defineShape({
  name: 'polliwog',
  about: 'A round larval head with paired eyes and a single tapering, rippling tail membrane.',
  params: { beat: 0, wag: 0.18, curl: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 h = uv - vec2(0.43, 0.0);
    float head = length(h * vec2(0.81, 1.0 - 0.38*h.x)) - 0.297;
    // A travelling wave grows from the neck toward the fine tip.
    float t = clamp((0.29 - uv.x) / 1.18, 0.0, 1.0);
    float phase = p_beat - 7.4*t;
    float mid = p_curl*t*t + p_wag*t*sin(phase);
    float slope = (2.0*p_curl*t + p_wag*(sin(phase) - 7.4*t*cos(phase))) / 1.18;
    float across = abs(uv.y - mid) / sqrt(1.0 + slope*slope);
    float wide = (0.108 + 0.06*sin(3.14*t)) * (1.0 - t*t);
    float tail = max(across - wide, max(-0.89 - uv.x, uv.x - 0.29));
    float joinMask = max(0.095 - abs(head - tail), 0.0);
    float d = min(head, tail) - joinMask*joinMask / 0.38;
    vec3 fin = mix(c2, c0, fillw(across - 0.51*wide, 0.07));
    vec3 body = mix(c1, c0, 0.69*fillw(length(h - vec2(0.055, 0.066)) - 0.224, 0.2));
    vec3 col = mix(fin, body, fillw(head, 0.18));
    vec2 eye = vec2(h.x - 0.14, abs(h.y) - 0.155);
    col = mix(col, c2, fillw(length(eye) - 0.112, 0.07));
    col = mix(col, c1*0.12, fillw(length(eye - vec2(0.012, 0.0)) - 0.077, 0.04));
    col = mix(col, c2, fillw(length((h - vec2(-0.073, 0.126))*vec2(0.63, 1.0)) - 0.038, 0.04));
    return vec4(inked(col, d), fillw(d, 0.2));
  }`,
});
