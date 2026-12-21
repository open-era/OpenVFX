import { defineShape } from '../core/define.ts';

export const streetSpectrum = defineShape({
  name: 'street-spectrum',
  about: 'Perspective street with bowed travelling bands, bright leading edges and dashed lane paint.',
  params: { pass: 0, ridge: 0, perspective: 0.26, waves: 3.2, spread: 0.69, curl: 0.34, travel: 0, sway: 0, dashes: 7, visible: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(0.5 - uv.y / 1.78, 0.0, 1.0);
  float w = 0.84 * mix(p_perspective, 1.0, t);
  float edge = abs(uv.x) - w;
  float ends = max(abs(uv.y) - 0.89, 1.0 - 2.0*p_visible - uv.y);
  float bound = max(edge, ends);
  float x = uv.x / w;
  float z = t / mix(0.46, 1.0, t);

  if (p_pass < 0.5) {
    float sheen = 0.18 + 0.12 * cos(6.7*x) + 0.14 * vnoise(vec2(x*16.0,z*9.0));
    vec3 road = mix(c0, c1, sheen) * (0.24 + 0.12*t);
    return vec4(inked(road, bound), fillw(bound, 0.18));
  }
  if (p_pass > 2.5) {
    float stripe = abs(edge + w*0.12) - max(0.024*w, PIXEL*0.48);
    float curb = abs(edge + w*0.02) - max(0.052*w, PIXEL*0.5);
    float section = fract(z*p_dashes);
    float dash = max(abs(uv.x)-max(0.052*w, PIXEL*0.5), (abs(section-0.5)-0.3)*w*0.42);
    float mark = max(min(dash, min(stripe, curb)), ends);
    vec3 paint = mix(c0, mix(c0,c2,step(0.5,section)), step(curb, min(stripe,dash)));
    vec3 line = mix(paint, 0.16*c1, smoothstep(-0.006, 0.002, mark));
    return vec4(line, fillw(mark-0.007, 0.03));
  }

  float bend = p_curl * (x*x + 0.24*sin(5.0*x + p_sway + z*7.0));
  float phase = fract(z*p_waves + bend - p_travel + 0.5) - 0.5;
  float front = p_spread * 0.5;
  float band = max(phase - front, p_ridge * p_spread - front - phase) * w;
  float h = clamp(phase/p_spread + 0.5, 0.0, 1.0);
  float clipEdge = max(edge + w*0.14, ends);
  if (p_pass < 1.5) {
    vec3 colour = mix(c2, c0, smoothstep(0.0, 0.53, h));
    colour = mix(colour, c1, smoothstep(0.5, 0.95, h));
    float shine = smoothstep(0.1,0.42,abs(x)) * smoothstep(0.03,0.24,0.74-abs(x));
    float shimmer = 0.78 + shine * (0.23 + 0.26 * vnoise(vec2(25.0*x, 6.0*z)));
    return vec4(colour * (0.65+0.43*h)*shimmer, fillw(max(clipEdge,band), 0.18));
  }
  float crest = abs(phase-front+0.024) * w - max(0.023*w, PIXEL*0.46);
  float echo = abs(phase+front-0.06) * w - 0.014*w;
  float broken = abs(abs(x) - 0.5 - 0.1*sin(16.0*z+p_sway)) - 0.12;
  float glint = max(abs(phase-front+0.14)*w-0.024*w, broken*w);
  float d = max(p_ridge > 0.5 ? min(crest, glint) : echo, clipEdge);
  vec3 light = mix(c0, mix(c1,c2,0.5+0.5*x), step(echo,crest));
  return vec4(light, fillw(d,0.04));
}`,
});
