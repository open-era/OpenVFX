// Ballet shapes: the rings of light a dancer's arms leave as she turns. One quad draws the whole column of rings, so a
// long stack costs one draw item. Units: `uv * SIZE` is in effect units, y up, the quad's centre at its origin.
import { defineShape } from '../core/define.ts';

/**
 * A column of tilted rings of light. Ring k is born when `prog` reaches k and is swept by two bright arcs (one for
 * each arm, opposite each other) over the next unit of `prog`, one full turn. Each arc trails a tail of `tail` half
 * rings behind its head. A finished ring holds where it is, a little dimmer for each turn it has stood, and once `prog` passes `turns` the whole column thins away over the next `fade` units. Each
 * new ring is born at height `y0` and the older ones are lifted by `step`, so while `prog` runs up to `turns` they
 * stack into a column. c0 is the hot head of each arc, c1 its body and c2 its fading tail.
 */
export const lightRings = defineShape({
  name: 'light-rings',
  about: 'A stack of tilted rings, each swept by two comet arcs as it is born and thinning away after; c0 head, c1 body, c2 tail.',
  params: { turns: 5, prog: 0, y0: -1, step: 0.38, reach: 0.9, tilt: 0.28, width: 0.16, tail: 0.7, fade: 1.4 },
  glsl: `vec4 over(vec4 base, vec3 rgb, float cov) {
  float a = cov + base.a * (1.0 - cov);
  vec3 c = (rgb * cov + base.rgb * base.a * (1.0 - cov)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float n = floor(p_turns + 0.5);
  vec4 o = vec4(0.0);
  for (int k = 0; k < 8; k++) {
    float kf = float(k);
    float a = p_prog - kf;
    float live = step(kf + 0.5, n) * step(0.0005, a);
    float alive = (1.0 - smoothstep(n, n + p_fade, p_prog)) * (1.0 - 0.3 * smoothstep(1.0, n, a));
    float yk = p_y0 + p_step * (min(p_prog, n) - kf);
    vec2 e = vec2(q.x / p_reach, (q.y - yk) / (p_reach * p_tilt));
    float len = max(length(e), 1e-4);
    float gr = length(vec2(e.x / p_reach, e.y / (p_reach * p_tilt)));
    float dd = (len - 1.0) * len / max(gr, 1e-4);
    float phi = atan(e.y, e.x);
    float th = clamp(a, 0.0, 1.0) * 6.2831853;
    float lagA = mod(th - phi, 6.2831853);
    float lagB = mod(th + 3.1415927 - phi, 6.2831853);
    float ltail = max(p_tail, 0.05) * 3.1415927;
    float bA = clamp(1.0 - lagA / ltail, 0.0, 1.0) * smoothstep(0.0, 0.22, lagA) * smoothstep(0.0, 0.22, th - lagA + 0.22);
    float bB = clamp(1.0 - lagB / ltail, 0.0, 1.0) * smoothstep(0.0, 0.22, lagB) * smoothstep(0.0, 0.22, th - lagB + 0.22);
    // The far half of the ring is dimmer than the near half.
    float depth = mix(0.6, 1.0, (1.0 - smoothstep(-0.8, 0.8, sin(phi))));
    float b = max(bA, bB) * alive * depth;
    float hw = 0.5 * p_width * (0.2 + 0.8 * b);
    float d = abs(dd) - hw;
    float cov = fillw(d / SIZE.y, 0.08) * step(0.04, b) * live;
    float bloom = EDGE * 0.7 * halo(max(d, 0.0), 0.3) * b * b * live;
    vec3 rgb = b > 0.66 ? mix(c1, c0, (b - 0.66) / 0.34) : mix(c2, c1, b / 0.66);
    o = over(o, rgb, max(cov, bloom));
    // The two arm tips, riding the ring while it is being swept.
    float going = live * step(a, 1.0);
    vec2 pa = vec2(p_reach * cos(th), yk + p_reach * p_tilt * sin(th));
    vec2 pb = vec2(-pa.x, 2.0 * yk - pa.y);
    float dh = min(length(q - pa), length(q - pb)) - 0.075 - 0.25 * p_width;
    o = over(o, c0, fillw(dh / SIZE.y, 0.06) * going);
  }
  return o;
}`,
});
