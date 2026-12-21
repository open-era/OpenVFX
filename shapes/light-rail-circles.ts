import { defineShape } from '../core/define.ts';

export const railLight = defineShape({
  name: 'rail-light', about: 'A bright annulus, a small contact point and a soft fringe in one circle.',
  params: { rim: 0.12, hub: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float band = abs(r - 0.48) - 0.5 * p_rim;
    float pin = r - p_hub;
    float d = min(band, pin);
    float hot = 1.0 - smoothstep(0.0, p_rim * 0.6, abs(r - 0.48));
    vec3 edge = mix(c0, c1, hot);
    vec3 hub = mix(c2, c1, 1.0 - smoothstep(0.0, p_hub, r));
    vec3 paint = pin < band ? hub : edge;
    float light = EDGE * 0.68 * halo(max(d, 0.0), 0.23) * (1.0 - smoothstep(0.72, 0.98, r));
    return vec4(inked(paint, d * 1.8), max(fillw(d, 0.42), light));
  }`,
});

export const guideRail = defineShape({
  name: 'circle-guide-rail', about: 'A curved conductor with end caps, or the tapered wakes running over it.',
  params: { span: 0.9, height: 0.4, bend: 0.12, gauge: 0.04, tail: 0.2, trail: 0, a: 0, b: 0, c: 0, d: 0, amount: 1 },
  glsl: `vec4 shape(vec2 uv) {
    if (p_amount <= 0.001) return vec4(0.0);
    uv.y *= p_height;
    float x = clamp(uv.x, -p_span, p_span);
    float angle = 3.14159265 * x / p_span;
    float y = p_bend * sin(angle);
    float slope = p_bend * 3.14159265 / p_span * cos(angle);
    float dist = length(vec2(uv.x - x, (uv.y - y) * inversesqrt(1.0 + slope * slope)));
    float s = x / (2.0 * p_span) + 0.5;
    float band = max(p_gauge, 1.1 * PIXEL * p_height) * p_amount;
    if (p_trail > 0.5) {
      vec4 leads = vec4(p_a, p_b, p_c, p_d);
      vec4 delta = leads - vec4(s);
      vec4 level = (1.0 - smoothstep(vec4(0.0), vec4(p_tail), delta)) * smoothstep(vec4(-0.02), vec4(0.0), delta);
      level *= smoothstep(vec4(0.0), vec4(0.105), min(leads, 1.0 - leads));
      float lit = max(max(level.x, level.y), max(level.z, level.w));
      float line = dist - band * lit;
      return vec4(mix(c0, c1, lit), fillw(line, band) * smoothstep(0.0, 0.22, lit));
    }
    float cap = length(vec2(abs(uv.x) - p_span, uv.y));
    float edge = min(dist - band * 0.5, cap - band);
    float trim = 1.0 - smoothstep(0.12, 0.29, dist / max(band, 0.0001));
    vec3 coat = mix(c0, c1, trim);
    if (cap < band) coat = mix(c2, c0, smoothstep(0.22, 0.82, cap / max(band, 0.0001)));
    return vec4(coat, fillw(edge, band));
  }`,
});
