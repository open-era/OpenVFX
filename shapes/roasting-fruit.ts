import { defineShape } from '../core/define.ts';

// The fruit body, its skin blisters and the syrup pool share one ellipse mapping so blisters ride the skin.
export const roastingFruit = defineShape({
  name: 'roasting-fruit',
  about: 'A plump dimpled fruit that browns in mottled patches as it roasts, with a glazed sheen, a curved stem and a small leaf.',
  params: { bake: 0, toast: 0.8, glaze: 0, seed: 0, leaf: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bx = 0.78;
  float by = 0.70;
  float cy = -0.06;
  float bake = clamp(p_bake, 0.0, 1.0);
  // A shallow cleft at the crown gives the silhouette a stone-fruit shape.
  float cleft = 0.10 * exp(-pow(abs(q.x / 0.17), 2.0)) * smoothstep(0.18, 0.72, q.y - cy);
  vec2 ep = vec2(q.x / bx, (q.y - cy + cleft) / by);
  float dBody = (length(ep) - 1.0) * 0.68;

  // Curved stem and a small leaf at the crown.
  vec2 sa = vec2(0.0, 0.55);
  vec2 sb = vec2(0.10, 0.93);
  vec2 sab = sb - sa;
  float sh = clamp(dot(q - sa, sab) / dot(sab, sab), 0.0, 1.0);
  float dStem = length(q - sa - sab * sh) - 0.05;
  vec2 lp = rot2(-0.62 + p_leaf) * (q - vec2(0.27, 0.84));
  float dLeaf = (length(vec2(lp.x / 0.19, lp.y / 0.085)) - 1.0) * 0.085 + 0.008 * sin(lp.x * 36.0);

  // Sphere-like shading from the upper left.
  vec2 nq = clamp(ep, -1.0, 1.0);
  float dome = sqrt(max(0.06, 1.0 - dot(nq, nq)));
  vec3 nrm = normalize(vec3(nq.x * 0.85, nq.y * 0.90, dome + 0.32));
  float lam = clamp(dot(nrm, normalize(vec3(-0.48, 0.58, 0.66))), 0.0, 1.0);

  // Roast creeps in mottled patches from the underside and rim inward.
  float n = fbm(q * 4.3 + vec2(p_seed, p_seed * 1.7));
  float grit = vnoise(q * 18.0 + p_seed * 3.1);
  float outward = 1.0 - clamp(length(ep), 0.0, 1.0);
  float signal = 0.25 + 0.75 * bake;
  float raw = bake * 1.52 + (0.30 * outward + (n - 0.5) * 0.92 + (grit - 0.5) * 0.22) * signal - 0.16;
  float brown = smoothstep(0.46, 0.94, raw) * p_toast;
  float char = smoothstep(0.86, 1.08, raw) * p_toast;

  vec3 fresh = c0 * (0.66 + 0.52 * lam);
  vec3 roast = mix(c1, c0 * 0.55, 0.28) * (0.58 + 0.66 * lam);
  vec3 skin = mix(fresh, roast, clamp(brown, 0.0, 1.0));
  skin = mix(skin, mix(c1, c0 * 0.30, 0.15) * 0.44, char * 0.72);

  // Drying creases wrinkle the skin as it cooks.
  float crease = smoothstep(0.76, 0.96, vnoise(q * 21.0 + vec2(1.7, 4.3) + p_seed)) * smoothstep(0.34, 0.92, bake);
  skin *= 1.0 - 0.24 * crease;

  // Glaze: a broad cool sheen on the lit side, a crisp highlight and a curved reflection.
  float facing = clamp(dot(nq, normalize(vec2(-0.50, 0.62))), 0.0, 1.0);
  float wash = smoothstep(0.24, 0.88, facing) * clamp(p_glaze, 0.0, 1.3);
  float gl = length(nq - vec2(-0.34, 0.38));
  float spot = (1.0 - smoothstep(0.09, 0.24 + 0.08 * p_glaze, gl)) * clamp(p_glaze, 0.0, 1.4);
  float crescent = stroke(gl - 0.40, 0.055) * smoothstep(0.15, 0.55, dot(nq, vec2(-0.55, 0.68))) * clamp(p_glaze, 0.0, 1.4);
  skin = mix(skin, c2, clamp(wash * 0.68 + spot * 0.78 + crescent * 0.64, 0.0, 1.0));

  // Stem and leaf read as roasted bark and a curled leaf.
  vec3 stem = mix(c1 * 0.72, c0, 0.16);
  vec3 leaf = mix(c1, c0, 0.30 + 0.18 * lam);
  float vein = stroke(lp.y, 0.016) * step(abs(lp.x), 0.17);
  leaf = mix(leaf, c2, vein * 0.46 + smoothstep(0.1, 0.35, lam) * 0.10);

  float d = dBody;
  vec3 col = skin;
  if (dLeaf < d) { d = dLeaf; col = leaf; }
  if (dStem < d) { d = dStem; col = stem; }
  return vec4(inked(col, d), fill(d));
}`,
});

export const skinBlister = defineShape({
  name: 'skin-blister',
  about: 'A patch of skin blisters across the fruit that swell, catch a highlight and pop into a bright ring.',
  params: { progress: 0, density: 0.7, size: 0.14, toast: 0.8, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bx = 0.78;
  float by = 0.70;
  float cy = -0.06;
  float cleft = 0.10 * exp(-pow(abs(q.x / 0.17), 2.0)) * smoothstep(0.18, 0.72, q.y - cy);
  vec2 ep = vec2(q.x / bx, (q.y - cy + cleft) / by);
  float dBody = (length(ep) - 1.0) * 0.68;
  float mask = fillw(dBody, 0.6);

  // One hashed blister per cell of a 4x4 grid laid over the fruit face.
  vec2 g = (q + 0.80) / 0.40;
  vec2 cell = clamp(floor(g), vec2(0.0), vec2(3.0));
  float inGrid = step(0.0, g.x) * step(g.x, 4.0) * step(0.0, g.y) * step(g.y, 4.0);
  vec2 cp = cell + p_seed * 3.7;
  float h = hash21(cp + vec2(1.3, 7.9));
  float ra = hash21(cp + vec2(5.2, 2.4));
  float rb = hash21(cp + vec2(9.1, 3.6));
  float liveCell = inGrid * step(h, p_density);
  vec2 centre = (cell + 0.5 + (vec2(ra, rb) - 0.5) * 0.22) * 0.40 - 0.80;

  float cycle = fract(clamp(p_progress, 0.0, 2.5) * 1.55 + h * 0.85 + ra * 0.55);
  float swell = smoothstep(0.0, 0.60, cycle);
  float popT = clamp((cycle - 0.60) / 0.16, 0.0, 1.0);
  float live = 1.0 - smoothstep(0.78, 0.94, cycle);
  float rad = p_size * mix(0.24, 1.0, swell);
  vec2 off = q - centre;
  float rlm = length(off);
  float ang = atan(off.y, off.x);
  float lump = 1.0 + (0.10 * sin(ang * 4.0 + ra * 8.0) + 0.05 * sin(ang * 7.0 - rb * 5.0)) * mix(0.35, 1.0, swell);
  float rr = rlm * lump;
  float dDome = rr - rad * (1.0 - popT) * live;
  float ringLive = smoothstep(0.60, 0.66, cycle) * (1.0 - smoothstep(0.84, 0.96, cycle));
  float r0 = p_size * (0.72 + 0.62 * popT);
  float ring = (1.0 - ringLive) + abs(rlm - r0) - 0.032 * ringLive;

  float dd = mix(1.0, min(dDome, ring), liveCell);

  // Dome shading, a bright glint and a lit lower rim.
  vec2 dir = off / max(rad, 0.001);
  float lit = clamp(0.5 + 0.5 * dot(dir, vec2(-0.52, 0.72)), 0.0, 1.0);
  float edge = smoothstep(0.38, 1.0, rr / max(rad, 0.001));
  vec3 domeCol = mix(c0, c1, clamp(0.16 + 0.78 * edge + 0.14 * p_toast, 0.0, 1.0));
  domeCol *= 0.62 + 0.56 * lit;
  float hi = 1.0 - smoothstep(0.010, 0.058, length(off - rad * vec2(-0.34, 0.38)));
  domeCol = mix(domeCol, c2, hi * 0.92);
  float rimLight = stroke(rlm / max(rad, 0.001) - 0.80, 0.10) * smoothstep(0.05, 0.55, dot(dir, vec2(0.5, -0.72)));
  domeCol = mix(domeCol, c2, rimLight * 0.48);

  vec3 ringCol = mix(c1, c2, 0.22 + 0.58 * (1.0 - popT));
  vec3 col = mix(domeCol, ringCol, step(ring, dDome));
  return vec4(inked(col, dd * 3.0), fillw(dd, 0.35) * mask);
}`,
});

export const juicePool = defineShape({
  name: 'juice-pool',
  about: 'A glossy amber seep of syrup with bubbling juice that swells, catches a glint and pops in rings.',
  params: { progress: 0, density: 0.65, size: 0.12, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float wob = 0.035 * sin(q.x * 9.0 + p_seed * 6.0 + T * 2.2) + 0.025 * sin(q.x * 15.0 - p_seed * 3.0 - T * 1.6);
  vec2 pq = vec2(q.x / 0.82, (q.y - wob * 0.2) / 0.38);
  float dPool = (length(pq) - 1.0 + wob * 0.35) * 0.36;
  float poolMask = fillw(dPool, 0.5);

  // Glossy amber surface: deeper rim, lighter middle, a curved reflection band and a small glint.
  float rp = clamp(length(pq), 0.0, 1.2);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.18, 0.98, rp)));
  float rip = 0.5 + 0.5 * sin(rp * 17.0 - T * 3.4 + p_seed * 5.0);
  col *= 0.90 + 0.11 * rip;
  float refl = stroke(length(pq - vec2(-0.22, 0.20)) - 0.62, 0.075) * smoothstep(-0.15, 0.45, -q.y - 0.55 * q.x);
  col = mix(col, c2, refl * 0.54);
  float glint = 1.0 - smoothstep(0.03, 0.13, length(pq - vec2(-0.38, 0.42)));
  col = mix(col, c2, glint * 0.62);

  // Bubbles: 4x2 hashed cells inside the pool.
  vec2 g = vec2((q.x + 0.80) / 0.40, (q.y + 0.34) / 0.34);
  vec2 cell = clamp(floor(g), vec2(0.0), vec2(3.0, 1.0));
  float inGrid = step(0.0, g.x) * step(g.x, 4.0) * step(0.0, g.y) * step(g.y, 2.0);
  vec2 cp = cell + p_seed * 5.3;
  float h = hash21(cp + vec2(2.4, 6.1));
  float ra = hash21(cp + vec2(4.7, 1.9));
  float rb = hash21(cp + vec2(8.3, 3.2));
  float liveCell = inGrid * step(h, p_density);
  vec2 centre = vec2((cell.x + 0.5 + (ra - 0.5) * 0.16) * 0.40 - 0.80, (cell.y + 0.5 + (rb - 0.5) * 0.16) * 0.34 - 0.34);

  float cycle = fract(clamp(p_progress, 0.0, 2.5) * 1.75 + h * 0.9 + rb * 0.55);
  float swell = smoothstep(0.0, 0.62, cycle);
  float popT = clamp((cycle - 0.62) / 0.18, 0.0, 1.0);
  float live = 1.0 - smoothstep(0.80, 0.96, cycle);
  float rad = p_size * mix(0.26, 1.0, swell) * (1.0 - popT) * live;
  vec2 off = q - centre;
  float rr = length(off);
  float dB = rr - rad;
  float ringLive = smoothstep(0.62, 0.68, cycle) * (1.0 - smoothstep(0.86, 0.97, cycle));
  float r0 = p_size * (0.72 + 0.72 * popT);
  float ring = (1.0 - ringLive) + abs(rr - r0) - 0.024 * ringLive;
  float db = mix(1.0, min(dB, ring), liveCell * step(dPool, 0.02));

  // Bubble body: amber glass with a dark rim and two bright reflections.
  vec2 dir = off / max(rad, 0.0001);
  float rim = smoothstep(0.55, 1.0, rr / max(rad, 0.0001));
  vec3 bub = mix(c0, c1, 0.20 + 0.70 * rim);
  float hi = 1.0 - smoothstep(0.008, 0.046, length(off - rad * vec2(-0.34, 0.36)));
  float arc = stroke(rr / max(rad, 0.0001) - 0.78, 0.08) * smoothstep(0.10, 0.65, dot(dir, vec2(0.45, -0.80)));
  bub = mix(bub, c2, clamp(hi * 0.90 + arc * 0.52, 0.0, 1.0));
  vec3 ringCol = mix(c1, c2, 0.32 + 0.52 * (1.0 - popT));
  vec3 bubbleCol = mix(bub, ringCol, step(ring, dB));
  col = mix(col, bubbleCol, step(db, 0.0));

  return vec4(inked(col, dPool * 1.8), poolMask);
}`,
});
