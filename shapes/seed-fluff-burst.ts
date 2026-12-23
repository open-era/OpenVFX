import { defineShape } from '../core/index.ts';

// A white feathery seed: a downy vane around a pale quill, with a small seed resting at the quill's foot.
export const seedFeather = defineShape({
  name: 'seed-fluff-feather',
  about: 'A white feathery seed with a downy vane, a pale quill along its middle and a small seed at its base.',
  params: { fan: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float px = PIXEL;
  float soft = smoothstep(0.2, 0.5, EDGE);
  // vane: a soft leaf blade widening from just above the seed to its tip
  float ty = clamp((q.y + 0.15) / 0.99, 0.0, 1.0);
  float w = 0.52 * p_fan * pow(max(sin(3.14159265 * ty), 0.0), 0.58) * (1.0 - 0.24 * ty);
  w += 0.028 * sin(q.y * 42.0 + 1.7) * smoothstep(0.08, 0.45, ty) * (1.0 - smoothstep(0.84, 1.0, ty));
  // two splits cut the vane like a feather's parted barbs
  float cut = (1.0 - smoothstep(0.0, 0.06, abs(q.y - 0.02))) + (1.0 - smoothstep(0.0, 0.055, abs(q.y - 0.34)));
  w *= 1.0 - 0.5 * clamp(cut, 0.0, 1.0) * smoothstep(0.06, 0.2, abs(q.x));
  float vaneD = max(abs(q.x) - w, max(-0.15 - q.y, q.y - 0.84));
  float barb = 0.5 + 0.5 * sin(q.y * 34.0 - abs(q.x) * 24.0);
  float edgeT = smoothstep(0.1, 0.5, abs(q.x) / max(p_fan, 0.2));
  vec3 vaneCol = mix(c0, c1, clamp(0.14 * barb + 0.34 * edgeT, 0.0, 0.68));
  vaneCol = inked(vaneCol, vaneD);
  float vane = fillw(vaneD, 0.3);
  // quill running up the middle from the seed to the tip
  float qw = max(0.085, px * 0.6);
  float quillD = max(abs(q.x) - qw, max(-0.6 - q.y, q.y - 0.84));
  float quill = fillw(quillD, 0.16);
  vec3 quillCol = inked(c1, quillD);
  // seed at the base of the quill
  vec2 sd = (q - vec2(0.0, -0.72)) / vec2(0.15, 0.17);
  float seedD = (length(sd) - 1.0) * 0.15;
  float seed = fillw(seedD, 0.2);
  vec3 seedCol = inked(c2, seedD);
  vec3 col = mix(mix(c0, c1, 0.3), vaneCol, smoothstep(0.0, 0.08, vane));
  col = mix(col, quillCol, quill);
  col = mix(col, seedCol, seed);
  float cover = max(max(vane, quill), seed);
  float glowA = soft * 0.22 * halo(max(vaneD, 0.0), 0.1) * step(-0.2, q.y) * (1.0 - smoothstep(0.9, 0.97, abs(q.y)));
  cover = max(cover, glowA);
  return vec4(col, cover);
}`,
});

// The cushion's burst: a bright heart with a ring of feathery down rays flung out through the mouth.
export const fluffPuff = defineShape({
  name: 'seed-fluff-puff',
  about: 'A quick downy puff at the cushion mouth: a bright heart with feathery rays flung outward.',
  params: { reach: 0.82, density: 12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float n = max(1.0, p_density);
  float t = ang * n;
  float ci = floor(t);
  float da = (fract(t) - 0.5) * (6.2831853 / n);
  float h = hash21(vec2(mod(ci, 16.0) + SEED * 43.0, 7.3));
  float len = p_reach * (0.4 + 0.55 * h);
  float along = r * cos(da);
  float perp = r * abs(sin(da));
  float w = max(mix(0.08, 0.014, clamp(along / max(len, 0.05), 0.0, 1.0)), PIXEL * 0.55);
  float ray = fillw(perp - w, 0.11) * step(0.0, along) * step(along, len) * step(0.0, cos(da));
  float heartD = r - 0.27;
  float heart = fill(heartD);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float glowA = soft * 0.46 * halo(max(heartD, 0.0), 0.55);
  vec3 col = mix(c1, c0, smoothstep(0.1, len * 0.7, along));
  col = mix(col, c2, (1.0 - smoothstep(0.04, 0.26, r)));
  float solid = max(ray, heart);
  col = mix(mix(c0, c2, 0.35), col, smoothstep(0.0, 0.08, solid));
  return vec4(col, max(solid, glowA));
}`,
});

// Contact marks under the cushion on the floor: a scalloped soft shadow and one ripple ring at the burst.
export const cushionContact = defineShape({
  name: 'seed-fluff-contact',
  about: 'The soft shadow under a seed cushion with one ripple ring spreading over the floor at the burst.',
  params: { shadow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float wob = 1.0 + 0.05 * cos(a * 7.0 + SEED * 6.283);
  float shD = r - p_shadow * wob;
  float shadow = fillw(shD, 0.5);
  float k = clamp(U / 0.36, 0.0, 1.0);
  float ringR = mix(0.54, 0.98, sqrt(k));
  float ringW = mix(0.085, 0.016, k);
  float ringD = abs(r - ringR) - ringW * 0.5;
  float ring = fillw(ringD, 0.14) * smoothstep(0.0, 0.05, U) * (1.0 - smoothstep(0.14, 0.4, U));
  float soft = smoothstep(0.2, 0.5, EDGE);
  float glowA = soft * 0.16 * halo(max(shD, 0.0), 0.3);
  vec3 col = mix(c0, c1, 0.32 * smoothstep(p_shadow * 0.35, p_shadow, r));
  col = mix(col, c2, clamp(ring, 0.0, 1.0));
  float solid = max(shadow, ring);
  col = mix(mix(c0, c2, 0.4), col, smoothstep(0.0, 0.1, solid));
  return vec4(col, max(solid, glowA));
}`,
});

// Fallback picture for the cushion where the 3D solid is not drawn: a rounded downy mound with tufts.
export const cushionShape = defineShape({
  name: 'seed-fluff-cushion',
  about: 'A soft rounded seed cushion with a tufted rim and a hollow crown where the fluff bursts out.',
  params: { tufts: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float px = PIXEL;
  float soft = smoothstep(0.2, 0.5, EDGE);
  vec2 c = vec2(q.x / 0.9, (q.y + 0.42) / 0.64);
  float a = atan(c.y, c.x);
  float lump = 1.0 + 0.06 * cos(a * 7.0 + SEED * 6.283) * (1.0 - smoothstep(0.15, 1.0, c.y));
  float d = (length(c) - lump) * 0.58;
  d = max(d, -0.86 - q.y);
  vec3 bodyCol = mix(c1, c0, smoothstep(-0.55, 0.4, q.y));
  bodyCol = inked(bodyCol, d);
  float body = fillw(d, 0.7);
  vec2 hd = (q - vec2(0.0, 0.12)) / vec2(0.36, 0.19);
  float holeD = (length(hd) - 1.0) * 0.19;
  float hole = fillw(holeD, 0.3);
  vec3 holeCol = inked(mix(c1, c0, 0.25), holeD);
  float ta = atan(q.y + 0.36, q.x);
  float fi = floor((ta + 3.14159265) / 6.2831853 * 10.0);
  float th = hash21(vec2(mod(fi, 16.0) + SEED * 29.0, 3.1));
  float ang = -3.14159265 + (fi + 0.5 + (th - 0.5) * 0.35) * (6.2831853 / 10.0);
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 rel = q - vec2(0.0, -0.38);
  float along = dot(rel, dir);
  float perp = abs(rel.x * dir.y - rel.y * dir.x);
  float tl = (0.82 + 0.26 * th) * p_tufts;
  float tw = max(mix(0.06, 0.018, clamp(along / max(tl, 0.05), 0.0, 1.0)), px * 0.5);
  float tuft = fillw(perp - tw, 0.12) * step(0.36, along) * step(along, tl);
  vec3 col = mix(bodyCol, holeCol, hole * 0.85);
  col = mix(col, c2, tuft * 0.9);
  float solid = max(max(body, hole), tuft);
  col = mix(mix(c0, c1, 0.4), col, smoothstep(0.0, 0.08, solid));
  float cover = max(solid, soft * 0.22 * halo(max(d, 0.0), 0.26));
  return vec4(col, cover);
}`,
});
