import { defineShape } from '../core/define.ts';

/** Coordinates are measured along the hand from the pin, in units of its length. */
export const clockBlade = defineShape({
  name: 'clock-bounce-blade',
  about: 'A tapered enamel lozenge and a round counterweight on a metal shaft.',
  params: { width: 0.07, enamel: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 0.8 + vec2(0.32, 0.0);
  float w = p_width;
  float bar = max(abs(q.x - 0.31) - 0.49, abs(q.y) - w);
  float stripe = max(abs(q.x - 0.33) - 0.441, abs(q.y) - 0.63*w);
  float weight = length(q + vec2(0.18, 0.0)) - w;
  float tip = (abs(q.x - 0.74) / 0.26 + abs(q.y) / (1.67*w) - 1.0) * w;
  float gem = (abs(q.x - 0.73) / 0.145 + abs(q.y) / (0.63*w) - 1.0) * w;
  float body = min(bar, min(weight, tip));
  float enamel = min(stripe, min(weight, tip));
  float d = mix(body, enamel, p_enamel);
  vec3 paint = mix(c0, c1, p_enamel);
  paint = mix(paint, c2, p_enamel * fillw(gem, w * 0.6));
  return vec4(inked(paint, d * 2.0), fillw(d, w));
}`,
});

export const clockStrike = defineShape({
  name: 'clock-bounce-strike',
  about: 'A fan of bright flecks and a diamond flash at a clock hand’s contact point.',
  params: { rays: 5, reach: 0.3, grain: 0.05, flash: 0.05, aspect: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float sector = 3.14159265 / max(1., p_rays);
  float angle = clamp(atan(uv.y, uv.x + 0.00001), 0., 3.14159);
  float a = (floor(angle / sector) + 0.5) * sector;
  vec2 axis = vec2(cos(a), sin(a));
  vec2 local = vec2(dot(uv, axis) - p_reach, dot(uv, vec2(-axis.y, axis.x)));
  float ray = abs(local.x) / 2.4 + abs(local.y) - p_grain;
  float flare = abs(uv.x) / p_aspect + abs(uv.y) - p_flash;
  float d = min(flare, p_rays > 0. ? ray : 1.);
  return vec4(inked(d == flare ? c0 : c1, d * 2.), fillw(d, 0.08));
}`,
});

export const clockPivot = defineShape({
  name: 'clock-bounce-pivot',
  about: 'A raised spindle collar with a bright centre pin.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.85;
  vec3 paint = mix(c0, c1, fillw(abs(r - 0.59) - 0.083, 0.12));
  paint = mix(paint, c2, fillw(r - 0.295, 0.25));
  return vec4(inked(paint, d), fillw(d, 0.4));
}`,
});

/** An open clock face: concentric metal lips, engraved minutes and twelve raised hour batons. */
export const clockHandDial = defineShape({
  name: 'clock-hand-dial',
  about: 'A bevelled skeleton dial with lozenge quarter marks and an exposed spindle.',
  params: { rim: 0.09, baton: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float outer = 0.95;
  float inner = outer - p_rim;
  float bevel = (outer - r) / p_rim;
  float band = max(r - outer, inner - r);
  float shine = smoothstep(-0.6, 0.7, sin(2.0 * a + 0.9));
  vec3 metal = mix(c0, c1, 0.15 + 0.72 * shine);
  metal = mix(metal, c2, 0.8 * smoothstep(0.52, 0.61, bevel));
  metal = mix(metal, c1, 1.0 - smoothstep(0.03, 0.14, abs(bevel - 0.27)));
  float rail = abs(r - (inner - 0.038)) - 0.009;
  float q = abs(fract(a * 1.9098593 + 0.5) - 0.5) * 0.5235988;
  float quarter = abs(fract(a * 0.6366198 + 0.5) - 0.5);
  float h = inner - 0.08 - r;
  float stick = max(q * r - 0.026, max(-h, h - p_baton));
  float jewel = abs(h - p_baton * 0.62) + q * r * 1.55 - p_baton * 0.78;
  float hour = quarter < 0.06 ? jewel : stick;
  float minute = abs(fract(a * 9.5492966 + 0.5) - 0.5) * 0.1047198;
  float tick = max(minute * r - 0.009, abs(h - 0.022) - 0.021);
  float stud = min(abs(r - 0.091) - 0.019, r - 0.042);
  float detail = min(min(hour, tick), min(rail, stud));
  float d = min(band, detail);
  vec3 face = quarter < 0.06 && hour < tick ? c1 : c0;
  if (rail < min(hour, tick) || r < 0.12) face = c2;
  vec3 rgb = band < detail ? metal : face;
  return vec4(inked(rgb, d * 4.0), fillw(d, 0.045));
}`,
});
