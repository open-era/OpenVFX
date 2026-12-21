import { defineShape } from '../core/define.ts';

// A wind-scoured hollow in loose sand, laid on the ground plane. The hollow is wider downwind (+x) and its
// far upwind wall sits in shade, while the downwind inner wall catches the light above a piled lee lip.
// c0 is the lit sand body, c1 the shaded basin and scarp, c2 the highlight on the sunlit wall and lip crest.
export const sandCrater = defineShape({
  name: 'sand-crater',
  about: 'A wind-scoured sand bowl on the ground: shadowed upwind wall, lit downwind wall, long scour grooves running along +x and a raised lee lip.',
  params: { depth: 0.7, scour: 0.62, rim: 0.09, grit: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float s = fract(SEED) * 29.0 + 3.0;
  // Slightly wider downwind (+x), with an irregular wind-cut outline.
  vec2 q = vec2(uv.x * 0.95, uv.y * 1.10);
  float r = length(q);
  float nx = r > 1e-4 ? q.x / r : 1.0;
  float ny = r > 1e-4 ? q.y / r : 0.0;
  float ca = clamp(nx, -1.0, 1.0);
  float wob = (vnoise(q * 2.6 + vec2(s, s * 0.63)) - 0.5) * 0.10 + 0.018 * sin(q.x * 4.6 + s * 3.0);
  float rimR = 0.65 + wob;
  float lipW = p_rim * (0.55 + 0.95 * smoothstep(-0.5, 0.72, ca));
  float outer = rimR + lipW;
  float d = r - outer;
  float rr = clamp(r / rimR, 0.0, 1.0);
  float slope = 4.0 * rr * (1.0 - rr);
  // Sky light from above-left: the downwind inner wall catches it, the upwind wall sits in shade.
  float lit = dot(-vec2(nx, ny), vec2(-0.66, 0.75));
  float dp = clamp(p_depth, 0.0, 1.4);
  float shade = clamp((0.26 + 0.74 * pow(max(-lit, 0.0), 1.15)) * (0.24 + 0.76 * slope) * (0.5 + 0.66 * dp) + 0.2 * (1.0 - rr) * dp, 0.0, 0.9);
  float gleam = clamp(pow(max(lit, 0.0), 1.5) * slope * (0.35 + 0.5 * dp), 0.0, 0.46);
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c2, gleam);
  // Long scour grooves pulled downwind through the basin floor and walls.
  float g1 = vnoise(vec2(q.x * 2.0 + s * 0.4, q.y * 11.0 + s));
  float g2 = vnoise(vec2(q.x * 4.6 + s, q.y * 23.0));
  float grain = vnoise(q * 16.0 + s * 2.0);
  float groove = g1 * 0.68 + g2 * 0.32;
  float sc = clamp(p_scour, 0.0, 1.2) * smoothstep(0.02, 0.22, rr) * (1.0 - 0.55 * smoothstep(0.8, 1.0, rr));
  col = mix(col, c1, clamp((0.53 - groove) * 2.2 * sc, 0.0, 0.62));
  col = mix(col, c2, clamp((groove - 0.6) * 2.3 * sc, 0.0, 0.4));
  col *= 1.0 + (grain - 0.5) * 0.14 * clamp(p_grit, 0.0, 1.2) * (1.0 - 0.75 * step(0.001, PIXEL));
  // Lip: a low shaded scarp upwind, a broad bright piled bank downwind.
  float across = smoothstep(-0.012, 0.012, r - rimR);
  float bank = smoothstep(-0.25, 0.72, ca);
  vec3 scarp = mix(c0, c1, 0.72);
  vec3 pile = mix(c0, c2, 0.68);
  col = mix(col, mix(scarp, pile, bank), across);
  // Thin dark seam where the lip meets the upwind wall.
  col = mix(col, c1, 0.34 * across * clamp(-ca, 0.0, 1.0) * (1.0 - smoothstep(0.0, 0.06, r - rimR)));
  float a = fillw(d, 0.42);
  col = inked(col, d);
  return vec4(col, a);
}`,
});

// The ordinary fallback for the dust plume volume: a wind-torn billow with a denser head and a thin tail
// streaming downwind along +x. c0 highlights the top, c1 is the dust body, c2 the shaded underside.
export const scourPlume = defineShape({
  name: 'scour-plume',
  about: 'A wind-torn dust billow with a denser head and a trailing wisp pulled downwind, lit from above.',
  params: { wisp: 0.7, core: 0.5, trail: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float s = fract(SEED) * 23.0 + 5.0;
  float drift = T * 0.5;
  // A wide, low torn billow: a dense head over the lee rim trailing a ragged wisp downwind (+x).
  vec2 hp = vec2((uv.x + 0.2) * 1.05, (uv.y - 0.08) * 1.5);
  float n1 = fbm(hp * 2.0 + vec2(s - drift * 0.5, -drift * 0.24));
  float n2 = fbm(hp * 4.6 + vec2(s * 0.7 + drift * 0.55, s));
  float n3 = fbm(vec2(uv.x * 6.5 + s - drift * 0.7, uv.y * 7.0 + s * 1.3));
  float head = length(hp + (vec2(n1, n2) - 0.47) * p_wisp * 0.5) - 0.5 - (n1 - 0.5) * 0.22 * p_wisp + (n3 - 0.5) * 0.16;
  vec2 tp = vec2((uv.x - 0.26) * 1.42, (uv.y - 0.06) * 1.95);
  float trailR = 0.22 + 0.36 * clamp(p_trail, 0.0, 1.2);
  float tail = length(tp + (vec2(n2, n1) - 0.5) * p_wisp * 0.95) - trailR - (n2 - 0.5) * 0.18 * p_wisp + (n3 - 0.5) * 0.12;
  // Smooth union of the head and the trailing wisp.
  float k = 0.15;
  float h = clamp(0.5 + 0.5 * (tail - head) / k, 0.0, 1.0);
  float d = mix(tail, head, h) - k * h * (1.0 - h);
  float up = clamp(0.55 - uv.y * 0.66, 0.0, 1.0);
  float n = n1 * 0.55 + n2 * 0.45;
  vec3 col = mix(c2, c1, smoothstep(0.1, 0.74, up + (n - 0.5) * 0.85));
  col = mix(col, c0, smoothstep(0.6, 1.0, up + (n - 0.5) * 0.6) * 0.88);
  col = mix(col, c2, clamp(p_core * (0.34 - uv.y) * 0.85, 0.0, 0.45));
  float a = fillw(d, 0.5);
  col = inked(col, d);
  return vec4(col, a);
}`,
});
