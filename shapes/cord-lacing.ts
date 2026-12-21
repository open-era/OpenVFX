import { defineShape } from '../core/define.ts';

// A thick plaited ring seen face-on: a chevron braid wraps the band, glints ride its crests and a soft rim glow
// reaches into the hole. In flat themes it draws a hard band with an ink outline and no soft halo.
export const lacedRing = defineShape({
  name: 'laced-ring',
  about: 'A thick ring with a braided plait pattern, crest glints and a soft rim glow.',
  params: { radius: 0.667, width: 0.28, braid: 1, twists: 14, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float halfW = max(p_width * 0.5, 0.0001);
  float d = abs(r - p_radius) - halfW;
  float band = clamp((r - (p_radius - halfW)) / max(p_width, 0.0001), 0.0, 1.0);
  float ang = atan(uv.y, uv.x + 0.00002);
  float count = max(1.0, floor(p_twists + 0.5));
  // V-shaped chevrons cross the band like strands of a plaited rope.
  float plait = 0.5 + 0.5 * cos(ang * count + abs(band - 0.5) * 12.566371);
  float ridge = smoothstep(0.28, 0.84, plait);
  float weave = mix(1.0, ridge, clamp(p_braid, 0.0, 1.0));
  vec3 body = mix(c1, c0, weave);
  // Rounded rim: both edges fall back toward the groove colour.
  float round = smoothstep(0.0, 0.24, band) * (1.0 - smoothstep(0.76, 1.0, band));
  body = mix(c1, body, mix(1.0, round, 0.8));
  // Glints ride the crests, plus one sheen patch low on the ring.
  float crest = smoothstep(0.8, 0.98, plait) * clamp(p_braid, 0.0, 1.0)
    * smoothstep(0.2, 0.66, band) * (1.0 - smoothstep(0.72, 1.0, band));
  float sheen = pow(max(cos(ang - 0.75), 0.0), 3.0) * round;
  body = mix(body, c2, clamp(0.72 * crest + 0.38 * sheen, 0.0, 1.0));
  float inkD = d * max(1.0, 0.14 / max(p_width, 0.0001));
  float cov = max(fillw(d, p_width), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width * 0.62 + 0.01));
  return vec4(inked(body, inkD), cov);
}`,
});

// A curling tongue of flame or vapour rising from a narrow base: it sways with curl, breaks up with noise at
// the edges and is hottest at its heart. Flat themes get a solid inked silhouette.
export const cordFlame = defineShape({
  name: 'cord-flame',
  about: 'A curling flame tongue or vapour wisp that rises from a point and sways as it climbs.',
  params: { curl: 0.3, width: 0.62, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float v = clamp((uv.y + 0.78) / 1.6, 0.0, 1.0);
  float n1 = vnoise(vec2(v * 2.6 + p_phase * 1.7, p_phase * 0.9)) - 0.5;
  float n2 = vnoise(vec2(v * 4.3 - p_phase * 1.1, p_phase * 1.3 + 3.1)) - 0.5;
  float cx = sin(v * 3.1 + p_phase) * p_curl * v * 0.62 + (n1 * 0.6 + n2 * 0.24) * v;
  float taper = pow(max(1.0 - v, 0.0), 0.72);
  float waist = 0.42 + 0.58 * sin(3.14159 * pow(v, 0.62));
  float hwid = max(p_width * taper * waist * (0.82 + 0.36 * n1), 0.0001);
  float d = abs(uv.x - cx) - hwid;
  d = max(d, max(-0.78 - uv.y, uv.y - 0.82) * 2.0);
  float hx = clamp(abs(uv.x - cx) / hwid, 0.0, 1.0);
  vec3 body = mix(c2, c0, smoothstep(0.0, 0.34, v));
  body = mix(body, c1, 0.86 * (1.0 - smoothstep(0.14, 0.72, hx)) * (1.0 - 0.55 * v));
  body = mix(body, c2, 0.4 * smoothstep(0.78, 1.0, v));
  if (EDGE < 0.2) {
    return vec4(inked(body, d * 1.4), fillw(d, 0.24));
  }
  float a = fillw(d, 0.2) * (0.72 + 0.28 * clamp(0.5 + n2 * 1.6, 0.0, 1.0));
  return vec4(body, a);
}`,
});

// A wide bank of mist with scalloped cloud lobes, warmer light toward the top and darker billows at the edge.
// Flat themes draw it as a solid inked cloud bank so no soft alpha reaches a flat style.
export const mistVeil = defineShape({
  name: 'mist-veil',
  about: 'A broad soft bank of drifting mist with scalloped lobes and a pale inner light.',
  params: { phase: 0, puff: 1, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ang = atan(q.y, q.x + 0.00002);
  float r = length(q);
  float lobes = 0.5 + 0.5 * cos(ang * 7.0 + p_phase * 1.3 + 1.8 * sin(ang * 3.0 - p_drift));
  float billow = fbm(vec2(q.x * 2.4 + p_drift, q.y * 2.1 - 0.35 * p_phase));
  float edge = 0.6 + 0.17 * p_puff * (lobes - 0.5) + 0.28 * p_puff * (billow - 0.5);
  float d = r - edge;
  float lit = clamp(0.55 - 0.42 * q.y + 0.35 * (billow - 0.5) + 0.12 * (lobes - 0.5), 0.0, 1.0);
  vec3 tint = mix(c1, c0, lit);
  float heart = (1.0 - smoothstep(0.0, 0.55, r)) * smoothstep(0.2, 0.8, lit);
  tint = mix(tint, c2, 0.55 * heart);
  if (EDGE < 0.2) {
    return vec4(inked(tint, d * 2.2), fillw(d, 0.24));
  }
  float fall = clamp(1.0 - r / 0.97, 0.0, 1.0);
  float a = 0.78 * pow(fall, 1.2) * (0.5 + 0.5 * billow);
  return vec4(tint, a);
}`,
});
