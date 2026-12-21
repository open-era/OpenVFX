import { defineShape } from '../core/define.ts';

export const teaLinen = defineShape({
  name: 'tea-linen',
  about: 'A quarter of checked kitchen linen, with two bound edges and a double woven stripe.',
  params: { sx: 1, sy: 1, checks: 3, phase: 0, shade: 1, bow: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = 1.25 * uv * vec2(p_sx, p_sy);
    q.x += p_bow * (1.0 - q.y * q.y);
    q.y += 0.014 * sin(5.0*q.x + p_phase) * (q.y + 1.0);
    vec2 edge = abs(q + 0.045) - 0.925;
    float d = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - 0.065;
    vec2 st = (q + 0.98) * 0.52;
    vec2 cloth = st * vec2(1.28, 1.0) * p_checks;
    vec2 line = abs(fract(cloth + 0.5) - 0.5);
    vec2 weave = 1.0 - smoothstep(vec2(0.065), vec2(0.105), line);
    float checker = 0.23 * (weave.x + weave.y) + 0.22 * weave.x * weave.y;
    vec3 rgb = mix(c0, c1, checker);
    float stripe = min(abs(st.x - 0.79) - 0.075, abs(st.x - 0.63) - 0.029);
    rgb = mix(rgb, c2, fillw(stripe, 0.04));
    float hem = max(st.x, st.y);
    rgb = mix(rgb, c1, smoothstep(0.903, 0.92, hem));
    float seam = abs(hem - 0.952) - 0.009;
    rgb = mix(rgb, c0, 0.68 * fillw(seam, 0.02) * step(0.4, fract((st.x + st.y)*23.0)));
    float ridge = 0.94 + 0.055 * cos(11.0*st.x + 2.0*st.y + p_phase) + 0.035 * sin(st.y*23.0 + st.x*4.0);
    return vec4(inked(rgb * ridge * p_shade, d*2.0), fillw(d, 0.12));
  }`,
});
