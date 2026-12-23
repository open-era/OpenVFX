// Shapes for the wooden clay disc launcher: a baked clay target disc that spins, the billowing dust clouds and
// ground rings of its launch and crash, a jagged clay chip, and a timber beam for hosts that draw no 3D mesh.
import { defineShape } from '../core/define.ts';

// The clay disc itself, seen face-on. Painted wedges turn with phase so the spin reads, a raised rim catches the
// light from the upper left and a small boss marks the centre. c0 is the clay body, c1 its shade and c2 the paint.
export const clayDisc = defineShape({
  name: 'clay-launcher-disc',
  about: 'A baked clay target disc with a raised rim, pressed groove and painted wedges that turn with phase.',
  params: { phase: 0, notches: 3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.94;
  float a = atan(uv.y, uv.x + 0.00001) + p_phase;
  float w = cos(a * p_notches);
  float deck = smoothstep(0.34, 0.40, r) * (1.0 - smoothstep(0.70, 0.76, r));
  float paint = smoothstep(-0.02, 0.16, w) * deck;
  float groove = smoothstep(0.27, 0.3, r) * (1.0 - smoothstep(0.32, 0.35, r));
  float rim = smoothstep(0.76, 0.81, r);
  float lam = 0.5 + 0.5 * dot(uv / max(r, 0.0001), vec2(-0.52, 0.85));
  vec3 col = mix(c0, c1, 0.22 + 0.34 * smoothstep(0.15, 0.78, r));
  col = mix(col, c2, paint * 0.94);
  col = mix(col, c1, groove * 0.8);
  col = mix(col, mix(c1, c0, 0.25 + 0.6 * lam), rim);
  col = mix(col, c2, (1.0 - smoothstep(0.09, 0.16, r)) * 0.9);
  col = mix(col, c0, (1.0 - smoothstep(0.0, 0.06, abs(r - 0.19))) * 0.55);
  col = mix(col, c1, rim * (1.0 - lam) * 0.45);
  return vec4(inked(col, d), fill(d));
}`,
});

// A billowing dust cloud, used both as a procedural volume body and as its flat fallback. age 0..1 swells the cloud
// and opens a hollow through its middle while the outer lobes drift apart. c0 is the sunlit crest, c1 the body and
// c2 the shade.
export const dustCloud = defineShape({
  name: 'clay-launcher-dust-cloud',
  about: 'A billowing dust cloud with lumpy rolling lobes. Raise age from 0 to 1 to swell it and tear it open.',
  params: { age: 0.3, drift: 0, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float age = clamp(p_age, 0.0, 1.0);
  vec2 q = uv;
  q.x += p_drift * age * 0.5;
  float r = length(q);
  float ph = fract(PLAY + p_turn) * 6.2831853;
  float dirA = atan(q.y, q.x + 0.00001);
  float lobes = 0.12 * sin(dirA * 3.0 + ph) + 0.075 * sin(dirA * 5.0 - ph * 2.0 + 1.1) + 0.04 * cos(dirA * 7.0 + ph * 3.0);
  float swirl = fbm(q * 2.2 + vec2(ph * 0.7, -age * 1.3));
  float silhouette = 0.64 + lobes + 0.26 * (swirl - 0.5) + 0.14 * age;
  float d = r - silhouette;
  float hollow = smoothstep(0.5, 1.0, age) * (fbm(q * 2.7 - vec2(ph * 0.4, age * 2.1)) + 0.36 - 1.3 * r);
  d = max(d, hollow);
  vec2 dir = q / max(r, 0.0001);
  float lam = 0.5 + 0.5 * dot(dir, vec2(-0.48, 0.88));
  float billow = fbm(q * 2.9 + vec2(2.7 + ph * 0.2, 3.1 - age * 1.6) + lam * 0.85);
  float shade = lam * 0.8 + (billow - 0.5) * 0.6 - 0.14 * age;
  float soft = 0.05 + 0.16 * EDGE;
  vec3 col = mix(c1, c2, smoothstep(0.22 - soft, 0.54 + soft, shade));
  col = mix(col, c0, smoothstep(0.58 - soft, 0.82 + soft, shade));
  col = mix(col, c1, smoothstep(-0.16, -0.01, d) * 0.6);
  return vec4(col, fillw(d, 0.9));
}`,
});

// A ragged ring of dust rolling outward along the floor. radius grows, width thins and ragged tears gaps through it.
// c0 is the lit inner crest, c1 the rolling body and c2 the dark outer edge.
export const dustRing = defineShape({
  name: 'clay-launcher-dust-ring',
  about: 'A ragged ring of dust kicked outward along the floor. radius grows, width narrows, ragged tears gaps.',
  params: { radius: 0.4, width: 0.16, ragged: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float noise = fbm(vec2(cos(a) * 1.8 + PLAY * 5.0, sin(a) * 1.8 + r * 1.5));
  float edge = r + (noise - 0.5) * 0.2 * p_ragged;
  float off = abs(edge - p_radius);
  float halfW = max(p_width * 0.5, 0.0001);
  float d = off - halfW;
  float torn = smoothstep(0.2, 0.62, noise + 0.4 * (1.0 - p_ragged));
  float crest = 1.0 - clamp(off / halfW, 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.05, 0.62, crest));
  col = mix(col, c0, smoothstep(0.58, 0.95, crest));
  float cover = fillw(d, 0.6) * torn;
  float soft = EDGE * 0.36 * halo(max(d, 0.0), halfW * 1.5) * torn;
  return vec4(col, max(cover, soft));
}`,
});

// A rounded timber beam drawn along x, used as the fallback of each wooden column on hosts without a 3D mesh.
// c0 is the lit top face, c1 the underside and c2 the warm grain streak.
export const woodBar = defineShape({
  name: 'clay-launcher-wood-bar',
  about: 'A rounded timber beam with a lit top, shaded underside and a grain streak. Used on flat hosts.',
  params: { grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(max(abs(uv.x * ASPECT) - max(ASPECT - 1.0, 0.0), 0.0), uv.y);
  float d = length(q) - 0.94;
  float streak = sin(uv.y * 13.0 + fbm(vec2(uv.x * 2.2, uv.y * 6.0 + PLAY * 8.0)) * 5.0);
  float top = smoothstep(-0.15, 0.55, uv.y);
  vec3 col = mix(c1, c0, top);
  col = mix(col, c2, smoothstep(0.35, 0.95, top + streak * 0.22) * 0.42 * p_grain);
  col = mix(col, c1, (1.0 - smoothstep(-0.85, -0.2, uv.y)) * 0.65);
  col = mix(col, c0, smoothstep(0.55, 0.95, uv.y) * 0.22);
  return vec4(col, fill(d));
}`,
});

// A jagged shard of baked clay for the flat fallback of the tumbling chip meshes. c0 is the lit face, c1 the broken
// underside and c2 the painted stripe that shows which face is up as it tumbles.
export const clayChip = defineShape({
  name: 'clay-launcher-chip',
  about: 'A jagged shard of baked clay with a lit face, a dark underside and a painted stripe.',
  params: { seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001) + p_seed + PLAY * 6.2831853;
  float k = floor(a / 6.2831853 * 5.0 + 0.5);
  float side = 0.48 + 0.34 * hash21(vec2(k, 2.5 + PLAY * 13.0));
  float r = length(uv);
  float d = r - side;
  float top = smoothstep(-0.35, 0.45, uv.y);
  vec3 col = mix(c1, c0, top);
  col = mix(col, c2, smoothstep(0.08, 0.42, uv.x) * 0.55);
  col = mix(col, c1, (1.0 - smoothstep(0.14, 0.16, r)) * 0.4);
  return vec4(inked(col, d), fill(d));
}`,
});
