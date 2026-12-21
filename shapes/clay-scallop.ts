import { defineShape } from '../core/define.ts';

// Work in wheel coordinates. A cell belongs to one press, but both neighbours
// contribute to the shoulder between them so the silhouette stays continuous.
export const crimpedDish = defineShape({
  name: 'crimped-dish',
  about: 'A thrown clay well and a rolled lip with a growing sequence of thumb impressions.',
  params: { rim: 0, count: 9, turn: 0, made: 0, depth: 0.17, breadth: 0.23, bearing: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float a = atan(uv.y, uv.x + 0.00001);
    float stepAngle = 6.2831853 / p_count;
    float wheel = a - p_bearing - p_turn * stepAngle;
    float cell = -wheel / stepAngle;
    float i = floor(cell + 0.5);
    float t = cell - i;
    // Round the quotient away from the division boundary at a full turn.
    vec2 indices = vec2(i, i + sign(t));
    indices -= p_count * floor((indices + 0.5) / p_count);
    float stamp = clamp(p_made - indices.x, 0.0, 1.0);
    float adjacent = clamp(p_made - indices.y, 0.0, 1.0);
    float shoulder = mix(stamp, adjacent, 0.5 * smoothstep(0.2, 0.5, abs(t)));
    float pad = pow(0.5 + 0.5 * cos(6.2831853 * t), 1.42);
    float irregular = 0.009 * sin(3.0 * wheel + p_phase) + 0.006 * sin(7.0 * wheel - p_phase);
    float displacement = p_depth * (0.25 * shoulder - stamp * pad);
    float brim = 0.78 + irregular + displacement;
    float inside = 0.78 - p_breadth + irregular + displacement * 0.38;
    float grain = vnoise(uv * 45.0 + p_phase) - 0.5;
    float sun = dot(uv / max(r, 0.001), vec2(-0.6, 0.8));
    if (p_rim < 0.5) {
      float edge = r - inside - 0.028;
      float slope = smoothstep(0.21, 0.99, r / inside);
      float furrow = sin(r * 86.0 + 0.7 * sin(wheel * 2.0 + p_phase) * slope);
      vec3 body = mix(c0, c1, 0.18 + slope * (0.4 + 0.29 * sun));
      body = mix(body, c2, 0.18 * (1.0 - slope) + 0.06 * (1.0 - sun) * slope);
      body *= 0.86 + 0.07 * grain + 0.045 * furrow * smoothstep(0.06, 0.24, r);
      body *= 1.0 - 0.31 * smoothstep(-0.12, -0.01, edge);
      return vec4(inked(body, edge), fillw(edge, 0.38));
    }
    float h = (r - inside) / (brim - inside);
    float d = max(inside - r, r - brim);
    float groove = stamp * pad;
    float side = sin(6.2831853 * t) * stamp;
    float key = 0.53 + sun * (h - 0.45) + side * 0.21 - groove * 0.17;
    float roll = smoothstep(0.0, 0.43, h) * (1.0 - smoothstep(0.68, 1.0, h));
    vec3 lip = mix(c1, c0, clamp(key + 0.24 * roll, 0.0, 1.0));
    lip = mix(lip, c2, roll * (0.53 + 0.22 * sun - 0.32 * groove));
    float shine = stroke(h - 0.54 - 0.16 * sun, 0.095) * smoothstep(0.02, 0.7, key);
    lip = mix(lip, c2, 0.65 * shine);
    lip *= 0.76 + 0.22 * roll + 0.07 * grain - 0.15 * groove;
    return vec4(inked(lip, 2.7 * d), fillw(d, 0.16));
  }`,
});

export const potterThumb = defineShape({
  name: 'potter-thumb',
  about: 'A rounded thumb with a broad nail, cuticle and bent joint pressing into the rim.',
  params: { press: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv;
    q.y -= 0.12 * q.x * q.x;
    q.y /= 1.0 + 0.13 * p_press;
    float w = 0.45 - 0.075 * smoothstep(-0.25, 0.37, q.x) + 0.052 * smoothstep(0.38, 0.62, q.x);
    float d = length(vec2(q.x - clamp(q.x, -0.42, 0.54), q.y)) - w;
    float lightSide = smoothstep(-0.47, 0.34, q.y);
    vec3 skin = mix(c1, c0, 0.18 + 0.68 * lightSide);
    skin = mix(skin, c2, 0.24 * lightSide);
    vec2 n = (q - vec2(-0.37, 0.045)) / vec2(0.323, 0.286);
    float nail = (pow(pow(abs(n.x), 2.65) + pow(abs(n.y), 2.65), 1.0 / 2.65) - 1.0) * 0.29;
    skin *= 1.0 - 0.43 * stroke(nail - 0.006, 0.055);
    vec3 plate = mix(c0, c2, 0.54 + 0.26 * smoothstep(-0.6, 0.8, n.y));
    plate = mix(plate, c2, 0.86 * smoothstep(0.52, 0.81, -n.x));
    skin = mix(skin, plate, fillw(nail, 0.16));
    float crease = q.x - 0.23 + 0.64 * q.y * q.y;
    skin *= 1.0 - 0.36 * (stroke(crease, 0.04) + stroke(crease - 0.095, 0.024)) * (1.0 - smoothstep(0.13, 0.31, abs(q.y)));
    return vec4(inked(skin, d), fillw(d, 0.32));
  }`,
});
