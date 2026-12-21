import { defineShape } from '../core/define.ts';

export const pennant = defineShape({
  name: 'rain-pennant',
  about: 'Folded triangular cloth with a bound hem, a stitched stripe and a sloping sleeve.',
  params: { slope: 0, lean: 0, open: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = (0.78 + p_slope * uv.x - uv.y) / 1.56;
    float v = t / max(0.001, p_open);
    float x = uv.x - p_lean * v;
    float side = abs(x) - 0.78 * (1.0 - v);
    float d = max(side * 0.88, -t * 1.56);
    float fold = sin(6.8 * x + p_phase + 1.9 * v);
    float lit = 0.31 + 0.19 * fold + 0.14 * x - 0.12 * v;
    vec3 cloth = mix(c0, c1, lit);
    float trim = max(stroke(side + 0.105, 0.042), stroke(t - 0.082, 0.025));
    cloth = mix(cloth, c2, 0.72 * trim);
    cloth = mix(cloth, c1, 0.7 * fillw(t - 0.058, 0.05));
    return vec4(inked(cloth, d), fillw(d, 0.34));
  }`,
});

export const pennantBead = defineShape({
  name: 'pennant-bead',
  about: 'A rounded drop with a pinched top, a reflected rim and a four-point sun glint.',
  params: { glint: 0, elongation: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x, (uv.y + 0.08) / p_elongation);
    q.x *= 1.0 + 1.15 * max(0.0, q.y);
    float d = length(q) - 0.32;
    float rim = stroke(d + 0.064, 0.07);
    vec3 bead = mix(c0, c1, smoothstep(-0.26, 0.24, -q.y));
    bead = mix(bead, c2, rim * smoothstep(-0.1, 0.24, -q.y));
    vec2 p = abs(uv - vec2(-0.095, 0.066));
    float ray = min(p.x, p.y) + 0.23 * max(p.x, p.y) - 0.21 * p_glint;
    float spec = max(fillw(length(p) - 0.135, 0.08), fillw(ray, 0.07) * smoothstep(0.12, 0.58, p_glint));
    return vec4(mix(inked(bead, d), c2, spec), max(fillw(d, 0.18), spec));
  }`,
});
