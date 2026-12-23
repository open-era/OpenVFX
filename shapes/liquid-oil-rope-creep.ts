import { defineShape } from '../core/define.ts';

// A sagging twisted rope seen side-on. X is measured across the quad in half-height units (uv.x * ASPECT),
// Y in half-height units (uv.y). Three helical strands wrap the lit cylinder: grooves use c2, strand body c0
// and lit crests c1. Rounded caps close both ends; `life` thins the rope at the end of the play.
export const twistedRope = defineShape({
  name: 'twisted-rope',
  about: 'A sagging three-strand twisted rope with rounded ends, helical grooves and a lit top.',
  params: { ext: 5.1, rad: 0.578, sag: 0.53, twist: 4.3, wob: 0, life: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float X = uv.x * ASPECT;
  float Y = uv.y;
  float ext = max(p_ext, 0.001);
  float t = clamp(X / ext, -1.0, 1.0);
  float r = max(p_rad * p_life, 0.0005);
  float cy = p_sag * (t * t - 0.5) + p_wob * (0.4 + 0.6 * t * t) * (1.0 + 0.35 * sin(t * 2.6 + 0.7));
  float yy = Y - cy;
  float d = length(vec2(max(abs(X) - ext, 0.0), yy)) - r;
  if (d > 0.35) return vec4(0.0);
  float uy = clamp(yy / r, -1.0, 1.0);
  float theta = asin(uy);
  float ph = 3.0 * theta + X * p_twist + PLAY * 6.28318;
  float ridge = smoothstep(0.12, 0.86, 0.5 + 0.5 * cos(ph));
  float fibre = 0.5 + 0.5 * sin(ph * 9.0 + X * 6.0 + PLAY * 20.0);
  float lit = 0.5 + 0.5 * uy;
  // Grooves sit in accent, strands in the body colour, lit crests in the first colour.
  vec3 body = mix(c2, c0, 0.42 + 0.58 * ridge);
  body = mix(body, c1, ridge * (0.22 + 0.60 * max(uy, 0.0)));
  // Cylindrical falloff: the underside turns to the shadow colour.
  body = mix(c2, body, 0.36 + 0.64 * lit);
  body *= 0.88 + 0.12 * fibre;
  return vec4(inked(body, d * 1.35), fillw(d, max(r * 1.15, 0.09)));
}`,
});

// Glossy oil film that has crept along the twisted rope from the impact point at X = 0. It shares the rope's
// centreline and helix so it hugs the strands: the wet front leads in the grooves and lags on the crests, the
// front edge is a bright lip and the crests carry a sheen. c0 is the oil body, c1 the wet lip and sheen, c2 deep oil.
export const ropeOil = defineShape({
  name: 'rope-oil-film',
  about: 'A glossy oil film creeping from the middle of a twisted rope, leading along the strand grooves with a wet lip.',
  params: { ext: 5.1, rad: 0.578, sag: 0.53, twist: 4.3, wob: 0, life: 1, front: 0, ragged: 0.55, gloss: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_front <= 0.0005 || p_life <= 0.0005) return vec4(0.0);
  float X = uv.x * ASPECT;
  float Y = uv.y;
  float ext = max(p_ext, 0.001);
  float t = clamp(X / ext, -1.0, 1.0);
  float r = max(p_rad * p_life, 0.0005);
  float cy = p_sag * (t * t - 0.5) + p_wob * (0.4 + 0.6 * t * t) * (1.0 + 0.35 * sin(t * 2.6 + 0.7));
  float yy = Y - cy;
  float uy = clamp(yy / r, -1.0, 1.0);
  float theta = asin(uy);
  float ph = 3.0 * theta + X * p_twist + PLAY * 6.28318;
  float ridge = smoothstep(0.12, 0.86, 0.5 + 0.5 * cos(ph));
  float groove = 1.0 - ridge;
  // Wicking front: grooves pull it ahead, crests hold it back, plus a slow ragged noise.
  float n = vnoise(vec2(t * 3.1 + PLAY * 5.0, 2.3)) - 0.5;
  float front = p_front * (1.0 + p_ragged * (0.22 * (groove - 0.42) + 0.30 * n));
  front = clamp(front, 0.0, ext * 1.015);
  float dBand = length(vec2(max(abs(X) - ext, 0.0), yy)) - r;
  float d = max(dBand, abs(X) - front);
  if (d > 0.3) return vec4(0.0);
  float deep = 0.5 - 0.5 * uy;
  vec3 body = mix(c0, c2, 0.20 + 0.55 * deep);
  body = mix(body, c2, 0.68 * groove * (0.55 + 0.45 * deep));
  float lip = 1.0 - smoothstep(0.02, 0.42, front - abs(X));
  float glint = smoothstep(0.52, 0.92, ridge) * smoothstep(0.10, 0.85, uy);
  float wave = 0.5 + 0.5 * sin(ph * 2.0 + X * 1.4 + PLAY * 9.0);
  float sheen = clamp(0.72 * lip + p_gloss * (0.75 * glint + 0.18 * wave * smoothstep(-0.2, 0.7, uy)), 0.0, 1.0);
  body = mix(body, c1, sheen);
  return vec4(inked(body, d * 1.35), fillw(d, max(r * 1.15, 0.09)));
}`,
});

// A glossy oil drop with a round bulb and a tapering tail pointing up along +Y. The upper tail deepens to c1,
// the bulb is c0 and the highlight, main fleck and lower rim carry c2.
export const oilDrop = defineShape({
  name: 'oil-drop-bead',
  about: 'A glossy oil drop or bead with a round bulb, a tapering tail and two highlights.',
  params: { gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 bulbC = vec2(0.0, -0.30);
  float bulb = length(q - bulbC) - 0.52;
  float s = clamp((q.y + 0.30) / 1.12, 0.0, 1.0);
  float tw = 0.46 * pow(1.0 - s, 1.35);
  float tail = max(abs(q.x) - tw, max(q.y - 0.82, -0.34 - q.y));
  float d = min(bulb, tail);
  if (d > 0.25) return vec4(0.0);
  float rr = length(q - bulbC);
  float lit = 1.0 - smoothstep(0.08, 0.56, rr);
  vec3 body = mix(c1, c0, lit);
  body = mix(body, c1, 0.45 * smoothstep(0.25, 0.82, q.y));
  float hl1 = fillw(length(q - vec2(-0.20, -0.12)) - 0.13, 0.14);
  float hl2 = fillw(length(q - vec2(-0.03, -0.30)) - 0.055, 0.07);
  float rim = stroke(abs(length(q - bulbC) - 0.43), 0.045) * (1.0 - smoothstep(-0.5, 0.1, q.x)) * (1.0 - smoothstep(-0.4, 0.1, q.y));
  body = mix(body, c2, clamp(p_gloss * (hl1 + hl2 + 0.55 * rim), 0.0, 1.0));
  return vec4(inked(body, d * 1.1), fillw(d, 0.34));
}`,
});

// An irregular glossy puddle of oil lying on the ground plane, widest across X. The blob edge wobbles by
// noise and lobes; the middle deepens to c1, the outer rim and glossy upper-left glints carry c2.
export const oilPuddle = defineShape({
  name: 'oil-puddle',
  about: 'An irregular glossy oil puddle with a lobed rim, a deep middle and two upper-left glints.',
  params: { radius: 0, lobe: 0.85, gloss: 0.8, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_radius <= 0.002) return vec4(0.0);
  float ang = atan(uv.y, uv.x + 0.00002);
  float rr = length(uv);
  float n1 = vnoise(vec2(cos(ang) * 1.7 + 4.2, sin(ang) * 1.7 + PLAY * 3.0 + p_phase));
  float n2 = vnoise(vec2(cos(ang) * 3.1 + 1.1, sin(ang) * 3.1 + PLAY * 5.0));
  float lob = (n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.18 + sin(ang * 3.0 + p_phase) * 0.07;
  float rad = max(p_radius * (1.0 + p_lobe * lob), 0.001);
  float d = rr - rad;
  if (d > 0.3) return vec4(0.0);
  float k = rr / rad;
  float inner = 1.0 - smoothstep(0.0, 1.0, k);
  vec3 body = mix(c0, c2, 0.18 + 0.72 * inner);
  float rim = smoothstep(0.66, 1.0, k);
  body = mix(body, c1, 0.55 * rim);
  vec2 g = uv / max(rad, 0.02);
  float hl = fillw(length((g - vec2(-0.36, 0.40)) * vec2(1.0, 1.9)) - 0.22, 0.16);
  hl = max(hl, fillw(length(g - vec2(0.56, 0.44)) - 0.075, 0.08));
  body = mix(body, c1, clamp(p_gloss * hl, 0.0, 1.0));
  return vec4(inked(body, d * 1.25), fillw(d, 0.35));
}`,
});
