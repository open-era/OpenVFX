import { defineShape } from '../core/define.ts';

// A sector spans one point and the neighbouring valley. Project onto their
// common edge so the inner bevel and the paint use exactly the same cut.
const cut = `float cutEdge(vec2 q) {
  float a = 3.14159265 / p_points;
  float t = abs(mod(atan(q.x, q.y + 0.00001) + a, 2.0*a) - a);
  vec2 v = length(q) * vec2(sin(t), cos(t)) - vec2(0.0, 0.805);
  vec2 side = vec2(sin(a), cos(a)) * p_valley - vec2(0.0, 0.805);
  vec2 delta = v - side * clamp(dot(v, side) / dot(side, side), 0.0, 1.0);
  return length(delta) * sign(v.y*side.x - v.x*side.y);
}`;

export const stencilSheet = defineShape({
  name: 'paint-stencil-sheet',
  about: 'A thin masking sheet with a star aperture, pin holes and a bevel on the cut edge.',
  params: { points: 5, valley: 0.39, peel: 0, grain: 0.4 },
  glsl: `${cut}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  vec2 edge = q - vec2(0.831);
  float outer = length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0) - 0.09;
  float hole = length(q - vec2(0.784)) - 0.055;
  float star = cutEdge(uv);
  float lift = p_peel * 2.25 - 1.13 - uv.x - 0.16*uv.y;
  float d = max(max(outer, -hole), max(-star, lift));
  float grain = vnoise(uv*26.0 + vec2(p_grain));
  vec3 base = mix(c0, c1, 0.08 + 0.11*grain + 0.16*(uv.y+1.0));
  float crease = min(min(star, hole), -lift);
  base = mix(base, c2, 0.72 * fillw(crease-0.038, 0.12));
  float rim = min(abs(outer+0.06), abs(hole-0.047));
  base = mix(base, c1, 0.7*stroke(rim, 0.014));
  return vec4(inked(base, d*2.6), fillw(d, 0.14));
}`,
});

export const stencilPaint = defineShape({
  name: 'stencil-wet-enamel',
  about: 'Successive drops spread into a clipped enamel pool with a raised lip and rounded runs.',
  params: { points: 5, valley: 0.39, pool: 0, run: 0, length: 0.83, thick: 0.045, grain: 0.4, shine: 0.7 },
  glsl: `${cut}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.5;
  vec2 centre = vec2(0.13*(p_grain-0.5), 0.085);
  float grain = vnoise(q*7.0 + vec2(p_grain*13.0));
  float front = length((q-centre)*vec2(1.04, 0.96)) + 0.09*(grain-0.5) - p_pool;
  float d = max(cutEdge(q), front);
  float glint = 0.0;
  for (int i=0; i<5; ++i) {
    float k = float(i);
    float h = hash21(vec2(k+1.2, p_grain*9.0));
    float x = (k-2.0)*min(0.175, p_valley*0.424) + (h-0.5)*0.036;
    float r = p_thick*(0.75 + 0.49*h);
    float flow = clamp((p_run - 0.105*(k+0.5*h)) * 1.6, 0.0, 1.0);
    float l = p_length * (1.0-(1.0-flow)*(1.0-flow)) * (0.72 + 0.59*h + 0.16*cos(k*3.2));
    float top = 0.02 + abs(x)*0.34;
    float y = max(top, l);
    vec2 v = vec2(q.x-x, q.y+y);
    float wet = smoothstep(0.0, 0.15, l-top);
    float thread = length(vec2(v.x, v.y-clamp(v.y, 0.0, y-top))) - r*wet;
    float bead = length(v) - 1.45*r*wet;
    float drip = min(thread, bead);
    if (l > top && p_run > 0.001) {
      d = min(d, max(drip, 0.17-p_run));
      glint = max(glint, fillw(length(v+vec2(0.48,-0.54)*r)-0.45*r, 0.03));
    }
  }
  float lip = fillw(-d-0.043, 0.12);
  float wetBand = stroke(d+0.058, 0.019) * smoothstep(0.22, 0.64, grain);
  float reflection = smoothstep(0.62, 0.79, grain + 0.16*q.y);
  vec3 paint = mix(c0, c1, 0.14 + 0.48*reflection + 0.24*lip);
  paint = mix(paint, c2, p_shine*max(max(wetBand, glint), 0.86*fillw(-front-0.042, 0.12)));
  return vec4(inked(paint, d*2.2), fillw(d/1.5, 0.08));
}`,
});
