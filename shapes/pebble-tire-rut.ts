import { defineShape } from '../core/define.ts';

// All three passes share a wheel coordinate and a moving contact patch. The two
// shoulders use different cells, and the stones stop moving once pushed clear.
export const pebbleTireRut = defineShape({
  name: 'pebble-tire-rut',
  about: 'A compressed gravel bed, paired tread cuts and banks of displaced faceted stones.',
  params: { layer: 0, half: 2, span: 1.6, tire: 0.4, bend: 0.25, pitch: 10, stone: 0.12,
    bank: 1, seed: 1, head: 0, wear: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * (p_half + 0.38);
  float t = 0.5 + 0.5 * x / p_half;
  float y = uv.y * p_span - p_bend * (0.5 - 4.0 * (t - 0.5) * (t - 0.5));
  float side = sign(y);
  float edge = abs(y);
  vec2 pt = vec2(x, y);
  float grit = vnoise(pt * 22.0 + p_seed);
  float fleck = hash21(floor(pt * 35.0) + p_seed);
  float arrival = (p_head - t) * 2.0 * p_half;
  float weathering = vnoise(vec2(x * 4.7, p_seed + 2.0));
  float erosion = smoothstep(0.0, 1.0, p_wear * 1.93 - 0.32 * grit - 0.23 * t - 0.18 * weathering);
  float w = p_tire * (1.0 - erosion) + (grit - 0.5) * 0.072;
  float endCap = max(-x - p_half, max(x - p_half, -arrival));
  float cut = max(endCap + 0.13 * pow(min(1.0, edge / p_tire), 3.0), edge - w);
  if (p_layer < 0.5) {
    float wall = edge / p_tire;
    float lip = smoothstep(0.68, 0.99, wall);
    vec3 base = mix(c0, c1, 0.12 + 0.23 * grit + 0.09 * fleck);
    base *= 0.58 + 0.23 * grit - 0.27 * smoothstep(0.55, 0.77, wall);
    vec3 rock = mix(c1, c2, grit) * (0.52 + 0.23 * side + 0.19 * fleck);
    float d = max(cut, (erosion - 0.96) * 0.5) / p_span;
    return vec4(inked(mix(base, rock, lip), d * 2.5), fillw(d, 0.09));
  }
  if (p_layer < 1.5) {
    float lane = edge / p_tire;
    float phase = t * p_pitch + 0.41 * lane + 0.065 * side + 0.06 * (grit - 0.5);
    float lug = abs(fract(phase) - 0.5) - 0.205;
    float blocks = max(lug, abs(lane - 0.415) - 0.35);
    float shoulder = max(abs(fract(phase + 0.21) - 0.5) - 0.19, abs(lane - 0.77) - 0.094);
    float stamp = min(blocks, shoulder) + 0.18 * erosion;
    float d = max(cut + 0.035, stamp * p_tire) / p_span;
    vec3 press = mix(c0, c1, 0.14 + 0.28 * grit) * (0.18 + 0.11 * fleck);
    press = mix(press, mix(c0, c2, 0.42), 0.84 * smoothstep(0.5, 0.61, fract(phase)));
    return vec4(inked(press, d * 5.0), fillw(d, 0.035));
  }
  float closest = 2.0;
  vec3 pebble = c0;
  for (int i = 0; i < 3; i++) {
    float row = float(i);
    float pitch = p_stone * (2.05 - 0.27 * row);
    float key = p_seed + side * 7.3 + row * 2.9;
    float cell = floor(x / pitch + key);
    vec2 id = vec2(cell, key);
    float r = hash21(id);
    float h = hash21(id + 3.29);
    float b = hash21(id + 8.18);
    float cx = (cell + 0.32 + 0.36 * h - key) * pitch;
    float lag = (p_head - 0.5) * 2.0 * p_half - cx;
    float push = smoothstep(-0.08, 0.54, lag);
    float retire = smoothstep(0.0, 0.66, p_wear * 1.42 - 0.46 * r - 0.28 * t);
    float radius = pitch * (0.31 + 0.19 * r) * (1.0 - retire) * smoothstep(-0.16, 0.05, lag);
    float offset = p_stone * (0.38 + row * (0.85 + 0.69 * h) * p_bank + (b - 0.5) * 1.1);
    float cy = p_tire + offset - (1.0 - push) * (0.24 + 0.38 * offset);
    vec2 q = vec2(x - cx, edge - cy);
    q = rot2((b - 0.5) * 2.6 + (1.0 - push) * side) * q;
    q.y *= 1.03 + 0.44 * h;
    vec2 a = abs(q);
    float dist = max(max(a.x, a.y), (a.x + a.y) * (0.66 + 0.13 * h)) - radius;
    if (dist < closest && radius > 0.004 && abs(cx) < p_half + 0.07 && (i < 2 || b < 0.55)) {
      closest = dist;
      float facet = (q.y - 0.45 * q.x) / radius;
      vec3 face = mix(c0, c1, step(0.55, h)) * (0.62 + 0.37 * r);
      face *= 0.55 + 0.45 * step(-0.29, facet);
      pebble = mix(face, c2, (0.35 + 0.38 * b) * step(0.38, facet));
    }
  }
  float d = closest / p_span;
  return vec4(inked(pebble, d * 5.5), fillw(d, 0.045));
}`,
});
