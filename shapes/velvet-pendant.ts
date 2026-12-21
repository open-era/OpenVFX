import { defineShape } from '../core/define.ts';

export const velvetPad = defineShape({
  name: 'pendant-velvet-pad',
  about: 'A piped display cushion with pinched corners and brushed nap gathering under the setting.',
  params: { folds: 1, shine: 0.5, radius: 0.33 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  vec2 corner = q - vec2(0.73, 0.59) + 0.055 * (1.0 - q.yx * q.yx * 1.4);
  float d = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.18;
  float bevel = smoothstep(-0.22, -0.055, d);
  float piping = stroke(d + 0.055, 0.014);
  float grain = vnoise(uv * vec2(83.0, 133.0) + PLAY * 9.0);
  float fan = q.y - 0.79 * q.x + 0.042 * sin(uv.x * 5.0 + PLAY);
  float pleats = sin(28.0 * fan + 1.3 * sin(7.0 * q.x)) * exp(-9.0 * fan * fan);
  float nap = 0.27 + 0.12 * uv.y + 0.13 * bevel + 0.07 * grain;
  nap += p_folds * (0.13 * pleats + 0.06 * sin(uv.y * 16.0 + uv.x * 6.0));
  float r = length((uv + vec2(-0.025, 0.19)) * vec2(1.18, 0.96)) / p_radius;
  vec3 cloth = mix(c0, c1, clamp(0.26 + 0.2 * pleats + 0.15 * uv.x, 0.0, 1.0)) * nap;
  cloth *= 0.42 + 0.58 * smoothstep(1.08, 1.42, r);
  cloth += c1 * (0.045 + 0.25 * p_shine) * exp(-3.2 * abs(r - 1.18));
  cloth = mix(cloth, mix(c0, c2, 0.42) * (0.6 + 0.2 * uv.y), piping);
  return vec4(inked(cloth, d), fillw(d, 0.35));
}`,
});

export const pearlChain = defineShape({
  name: 'pendant-pearl-chain',
  about: 'A pair of beaded swags with a central bail and alternating polished spacers.',
  params: { radius: 0.33, count: 10, spread: 0.68, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float foot = 1.10 * p_radius - 0.11;
  float rise = 0.635 - foot;
  float t = clamp(x / p_spread, 0.0, 1.0);
  float s = floor(t * p_count + 0.5) / p_count;
  vec2 delta = vec2(x - s * p_spread, uv.y - foot - rise * s * (0.42 + 0.58*s));
  float cord = length(vec2(x - t * p_spread, uv.y - foot - rise * t * (0.42 + 0.58*t))) - 0.014;
  float alternate = mod(floor(t * p_count + 0.5), 2.0);
  float bead = (0.043 - 0.014 * alternate) * (1.0 + 0.12 * p_shine);
  float dist = length(delta) - bead;
  float bail = abs(length((uv - vec2(0.0,foot - 0.039)) * vec2(1.2, 0.85)) - 0.065) - 0.022;
  float d = min(min(cord, dist), bail);
  float gleam = 1.0 - smoothstep(0.0, 1.13, length(delta / bead + vec2(0.33, -0.4)));
  vec3 gold = mix(c0, c1, 0.25 + 0.2 * sin(t * 19.0));
  vec3 pearl = mix(mix(c0, c1, alternate), c2, 0.22 + 0.76 * gleam);
  vec3 metal = mix(gold, pearl, fillw(dist, 0.04));
  return vec4(inked(metal, 5.0 * d), fillw(d, 0.08));
}`,
});

export const stepCut = defineShape({
  name: 'pendant-step-cut',
  about: 'An octagonal step cut with alternating triangular facets, a double bezel and four claws.',
  params: { radius: 0.33, widthRatio: 0.77, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = (uv + vec2(0.0, 0.16)) / (p_radius * vec2(p_widthRatio, 1.0));
  vec2 q = abs(pt);
  float r = max(max(q.x, q.y), (q.x + q.y) / 1.54);
  float d = (r - 1.12) * p_radius;
  float facet = step(q.y, q.x * 0.54) + 2.0 * step(q.x, q.y * 0.54);
  float bright = 0.5 + 0.5 * sin(2.5 * facet + sign(pt.x) + 2.2 * sign(pt.y));
  float angle = (pt.x + pt.y * 0.42) + 0.22 * p_shine;
  float reflection = 1.0 - smoothstep(0.0, 0.19, abs(angle + 0.31));
  float crown = mix(bright, 1.0 - bright, step(0.72, r));
  vec3 gem = mix(c0 * 0.36, c1, crown) * (0.76 + 0.48 * p_shine);
  vec3 table = mix(c0, c1, 0.24 + 0.21 * pt.y) * (0.54 + 0.51 * p_shine);
  gem = mix(gem, table, 1.0 - smoothstep(0.49, 0.52, r));
  gem = mix(gem, c2, reflection * (0.13 + p_shine * 0.44) + 0.24 * stroke((r - 0.51) * p_radius, 0.009));
  float shine = 0.55 + 0.45 * cos(8.0 * pt.x - 4.0 * pt.y);
  vec3 rim = mix(c1, c2, 0.5 + 0.5 * shine) * (0.58 + 0.82 * step(0.99, r));
  vec3 jewel = mix(gem, rim, smoothstep(0.87, 0.90, r));
  vec2 claw = q - vec2(0.77, 0.79);
  float prong = p_radius * (length(claw) - 0.12);
  jewel = mix(jewel, mix(c1, c2, 0.77), fillw(prong, 0.05));
  d = min(d, prong);
  return vec4(inked(jewel, d * 2.9), fillw(d, 0.12));
}`,
});

export const pendantLight = defineShape({
  name: 'pendant-inner-light',
  about: 'A breathing lozenge of reflected light with narrow, curved star points.',
  params: { x: 0, y: -0.16, reach: 0.2, shine: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv - vec2(p_x, p_y)) / p_reach;
  q.x *= 1.23;
  float r = length(q);
  float d = (q.x + q.y + 4.2 * q.x * q.y - 0.87) * p_reach;
  float a = fillw(d, p_reach * 0.4);
  float pool = halo(r, 0.85) * (0.33 + 0.62 * p_shine);
  vec3 body = mix(c0, c1, smoothstep(0.05, 0.84, r));
  body = mix(body, c2, (1.0 - smoothstep(0.0, 0.34, r)) * p_shine);
  return vec4(body, max(a, EDGE * pool));
}`,
});
