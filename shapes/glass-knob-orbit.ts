// Shapes for a clear glass rotary knob with highlight reflections orbiting it.
import { defineShape } from '../core/define.ts';

export const glassKnob = defineShape({
  name: 'glass-knob',
  about: 'A clear glass rotary knob with a polished bevel, refractive bands and a moulded indicator.',
  params: { bevel: 0.2, dome: 0.62, pointer: 1.15 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.72;
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float du = (r - 1.0) * 0.72;
  float inner = 1.0 - p_bevel;
  float db = (r - inner) * 0.72;

  vec2 l = vec2(-0.55, 0.83);

  // Clear dome: bright in the upper-left, deepening toward the lower-right rim, thin and light at the centre.
  float shade = clamp(0.5 + 0.5 * dot(q, l) / max(inner, 0.2), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.24 + 0.76 * shade * shade);
  float clear = 1.0 - smoothstep(0.0, 0.6, r);
  col = mix(col, c0, 0.3 * clear);

  // Refraction rings and a soft band in the thickness of the glass.
  float ringR = 0.42 + 0.1 * p_dome;
  col = mix(col, c0, 0.36 * fillw((r - ringR) * 0.72, 0.16));
  col = mix(col, c2, 0.7 * stroke((r - ringR) * 0.72, 0.014));
  col = mix(col, c2, 0.5 * stroke((r - (ringR + 0.18)) * 0.72, 0.011));

  // Thin curved reflections just inside the bevel: cool at the upper-left, bright at the lower-right.
  float arc1 = pow(max(0.0, cos(a - 2.16)), 10.0) * smoothstep(0.62, 0.74, r) * (1.0 - smoothstep(inner - 0.02, inner + 0.005, r));
  col = mix(col, c2, 0.9 * arc1);
  float arc2 = pow(max(0.0, cos(a - 5.42)), 10.0) * smoothstep(0.66, 0.76, r) * (1.0 - smoothstep(inner - 0.02, inner + 0.005, r));
  col = mix(col, c2, 0.65 * arc2);

  // Polished bevel ring, faceted, brightest at the upper-left.
  float facet = 0.5 + 0.5 * cos(a * 2.0 - 4.32);
  vec3 rim = mix(c1, c0, 0.3 + 0.6 * facet);
  rim = mix(rim, c2, 0.75 * pow(max(0.0, cos(a - 2.16)), 8.0));
  rim = mix(rim, c1, 0.4 * pow(max(0.0, cos(a - 5.42)), 6.0));
  col = mix(col, rim, fillw(db, 0.2));
  col = mix(col, c2, 0.6 * stroke((r - inner) * 0.72, 0.01));
  col = mix(col, c1, 0.55 * stroke((r - 0.985) * 0.72, 0.008));

  // The glass stem seen down the middle of the knob.
  col = mix(col, mix(c1, c0, 0.65), 0.8 * fillw((r - 0.2) * 0.72, 0.12));
  col = mix(col, c2, 0.75 * stroke((r - 0.2) * 0.72, 0.013));
  col = mix(col, c0, 0.5 * fillw((r - 0.085) * 0.72, 0.08));

  // Moulded indicator ridge.
  vec2 dir = vec2(cos(p_pointer), sin(p_pointer));
  float along = dot(q, dir);
  float perp = abs(dot(q, vec2(-dir.y, dir.x)));
  float groove = max(perp - 0.088, max(0.32 - along, along - (inner - 0.06)));
  col = mix(col, c1, 0.85 * fillw(groove * 0.72, 0.1));
  float bar = max(perp - 0.044, max(0.34 - along, along - (inner - 0.08)));
  col = mix(col, c2, fillw(bar * 0.72, 0.08));

  return vec4(inked(col, du), fill(du));
}`,
});

export const glassSweep = defineShape({
  name: 'glass-sweep',
  about: 'A travelling crescent of specular light along a glass rim with a finer reflection on the far lip.',
  params: { angle: 0, span: 1.5, radius: 0.88, width: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.62;
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float soft = smoothstep(0.22, 0.7, EDGE);

  // Main crescent trailing the head angle.
  float d1 = mod(p_angle - a + 3.14159265, 6.2831853) - 3.14159265;
  float f1 = clamp(d1 / p_span, 0.0, 1.0);
  float w1 = p_width * (0.22 + 0.78 * pow(1.0 - f1, 0.65));
  float rr = p_radius - 0.05 * f1;
  float rad = abs(r - rr) - w1 * 0.5;
  float arc = max(-d1, d1 - p_span) * max(r, 0.2);
  float d = max(rad, arc) * 0.62;
  float cov = fillw(d, 0.14);
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.78, f1));

  // Finer counter reflection on the opposite lip.
  float d2 = mod(p_angle + 3.14159265 - a + 3.14159265, 6.2831853) - 3.14159265;
  float f2 = clamp(d2 / (p_span * 0.55), 0.0, 1.0);
  float w2 = p_width * 0.38 * (0.18 + 0.82 * pow(1.0 - f2, 0.75));
  float rr2 = p_radius - 0.085 - 0.035 * f2;
  float rad2 = abs(r - rr2) - w2 * 0.5;
  float arc2 = max(-d2, d2 - p_span * 0.55) * max(r, 0.2);
  float d2v = max(rad2, arc2) * 0.62;
  float cov2 = fillw(d2v, 0.1);
  vec3 col2 = mix(c0, c1, 0.4 + 0.5 * f2);

  // Hot spot where the highlight meets the rim.
  float head = length(vec2((r - p_radius) * 0.62, d1 * p_radius * 0.62));
  float hot = mix(fillw(head - p_width * 0.42 * 0.62, 0.1), halo(head, p_width * 0.85 * 0.62), soft);
  col = mix(col, c0, hot);
  col2 = mix(col2, c0, hot * 0.5);
  float body = max(cov, cov2);
  vec3 outCol = cov2 > cov ? col2 : col;
  if (hot > body) outCol = mix(outCol, c0, hot * 0.65);
  float glow = halo(head, p_width * 2.6 * 0.62) * soft * 0.4;
  return vec4(outCol, max(max(body, hot), glow));
}`,
});

export const glassStar = defineShape({
  name: 'glass-star',
  about: 'A sharp four-rayed sparkle with a hot core, the glint at the head of the orbiting highlight.',
  params: { angle: 0, radius: 0.84, reach: 0.34, turn: 0.4 },
  glsl: `float knobRay(vec2 p, float len, float wid) {
  float t = clamp(p.x / max(len, 0.0001), 0.0, 1.0);
  return max(abs(p.y) - wid * (1.0 - t), p.x - len);
}
vec4 shape(vec2 uv) {
  vec2 q = uv / 0.62;
  vec2 h = vec2(cos(p_angle), sin(p_angle)) * p_radius;
  vec2 v = q - h;
  float soft = smoothstep(0.22, 0.7, EDGE);
  float reach = p_reach;
  vec2 u = rot2(p_turn) * v;
  float core = length(u) - reach * 0.17;
  float h1 = knobRay(vec2(abs(u.x), abs(u.y)), reach, reach * 0.115);
  float h2 = knobRay(vec2(abs(u.y), abs(u.x)), reach * 0.74, reach * 0.1);
  vec2 w = rot2(0.785398) * u;
  float dg = knobRay(vec2(abs(w.x), abs(w.y)), reach * 0.44, reach * 0.075);
  float d = min(min(core, h1), min(h2, dg)) * 0.62;
  float cov = fillw(d, 0.14);
  float hot = fillw(core * 0.62, 0.1);
  float t = clamp(length(u) / max(reach, 0.0001), 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(hot + 0.45 * (1.0 - t), 0.0, 1.0));
  float glow = halo(length(u) * 0.62, reach * 1.8 * 0.62) * soft * 0.5;
  float total = max(cov, glow);
  vec3 outCol = cov >= glow ? col : mix(c0, c1, 0.45);
  return vec4(outCol, total);
}`,
});

export const glassCaustic = defineShape({
  name: 'glass-caustic',
  about: 'Refracted light pooled on the floor around the knob, with a beaded caustic ring, trailing fan and a focused lens.',
  params: { angle: 0, spokes: 5, ring: 0.72, width: 0.05, trail: 2.1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float soft = smoothstep(0.22, 0.7, EDGE);
  float rel = a - p_angle;
  float wave = 0.5 + 0.5 * cos(rel * p_spokes);
  float ringR = p_ring + 0.045 * wave;

  // Wavy caustic ring that turns with the orbiting light.
  float ring = stroke(r - ringR, p_width * (0.32 + 0.78 * wave * wave));
  // Thin inner echo, broken into arcs.
  float arcs = smoothstep(0.25, 0.8, 0.5 + 0.5 * cos(rel * p_spokes * 2.0));
  arcs = mix(step(0.45, arcs), arcs, soft);
  float echo = stroke(r - (ringR - 0.115 + 0.02 * cos(rel * p_spokes * 2.0)), p_width * 0.28) * arcs;

  // Refracted fan trailing behind the light head.
  float back = mod(p_angle - a + 3.14159265, 6.2831853) - 3.14159265;
  float fan = pow(0.5 + 0.5 * cos(rel * p_spokes), 5.0);
  float fanMask = smoothstep(0.08, 0.5, back) * (1.0 - smoothstep(p_trail * 0.55, p_trail, back));
  float band = smoothstep(p_ring - 0.09, p_ring + 0.06, r) * (1.0 - smoothstep(0.8, 0.98, r));
  float fanBody = fan * fanMask * band;
  float fanCov = mix(step(0.28, fanBody), fanBody, soft);

  // Focused lens of light cast on the floor at the head direction.
  vec2 hd = vec2(cos(p_angle), sin(p_angle));
  vec2 lv = uv - hd * (p_ring + 0.11);
  vec2 lb = vec2(dot(lv, hd), dot(lv, vec2(-hd.y, hd.x)));
  float lensD = (length(vec2(lb.x / 0.15, lb.y / 0.06)) - 1.0) * 0.06;
  float lens = fillw(lensD, 0.16);
  float coreD = (length(vec2(lb.x / 0.065, lb.y / 0.027)) - 1.0) * 0.027;
  float core = fillw(coreD, 0.1);

  // Wide soft pool in soft themes only.
  float pool = (1.0 - smoothstep(0.18, 0.98, r)) * soft * 0.22;
  float body = max(max(ring, echo), max(fanCov * 0.9, lens));
  float total = max(body, pool);
  vec3 col = mix(c1, c0, clamp(ring + fanCov * 0.8 + echo, 0.0, 1.0));
  col = mix(col, c2, clamp(lens * 0.75 + core + ring * wave * wave * 0.55, 0.0, 1.0));
  vec3 outCol = pool > body ? mix(c0, c1, 0.4) : col;
  return vec4(outCol, total);
}`,
});
