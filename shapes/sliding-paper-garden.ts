import { defineShape } from '../core/define.ts';

// A sliding paper screen: backlit translucent paper in a wooden lattice. The
// warm sun spot sits in world space, so the caller shifts sunX as the panel slides.
export const paperDoor = defineShape({
  name: 'screen-paper-door',
  about: 'A wooden lattice paper screen with warm sunlight glowing through the paper.',
  params: { cols: 3, rows: 4, sunX: -0.1, sunY: 0.16, sunR: 0.85, lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x), ay = abs(uv.y);
  float dOuter = max(ax - 0.95, ay - 0.95);
  float dInner = max(ax - 0.86, ay - 0.885);
  // Lattice bars clipped to the inner sheet.
  float spX = 1.72 / max(p_cols, 1.0);
  float ux = (uv.x + 0.86) / spX;
  float dV = abs(fract(ux + 0.5) - 0.5) * spX - max(0.024, PIXEL * 0.55);
  float spY = 1.77 / max(p_rows, 1.0);
  float uy = (uv.y + 0.885) / spY;
  float dH = abs(fract(uy + 0.5) - 0.5) * spY - max(0.021, PIXEL * 0.55);
  float dBars = max(dInner, min(dV, dH));
  // Backlit paper with sun glow showing through.
  float sun = halo(length((uv - vec2(p_sunX, p_sunY)) * vec2(0.92, 1.06)), max(p_sunR, 0.2)) * p_lit;
  float fibre = vnoise(uv * vec2(44.0, 62.0) + PLAY * 17.0);
  float weave = vnoise(uv * vec2(9.0, 13.0) + PLAY * 6.0);
  vec3 paper = mix(c0, c2, 0.42 + 0.12 * weave);
  paper = mix(paper, c1, clamp(0.90 * sun + 0.08 * fibre, 0.0, 1.0));
  // Wooden lattice bars.
  float grain = vnoise(vec2(uv.x * 9.0, uv.y * 40.0) + PLAY * 11.0);
  vec3 wood = mix(c2, c0, 0.10 + 0.18 * grain) * 0.8;
  wood = mix(wood, c1, 0.22 * smoothstep(-0.014, 0.0, max(dV, dH)));
  vec3 col = mix(paper, wood, fillw(dBars, 0.16));
  // Stiles and rails.
  float fgrain = vnoise(uv * vec2(5.0, 36.0) + PLAY * 5.0);
  vec3 woodF = mix(c2, c0, 0.12 + 0.18 * fgrain) * 0.86;
  woodF = mix(woodF, c1, 0.35 * (1.0 - smoothstep(0.0, 0.035, -dInner)));
  woodF = mix(woodF, c0, 0.22 * smoothstep(0.0, 0.03, -dOuter));
  col = mix(col, woodF, fillw(max(dOuter, -dInner), 0.16));
  return vec4(inked(col, dOuter), fillw(dOuter, 0.2));
}`,
});

// The fixed casing around the doorway: wooden frame, a slim left post and the
// static paper wall the sliding door comes to rest against on the right.
export const paperCasing = defineShape({
  name: 'screen-paper-casing',
  about: 'A wooden door casing with a paper wall beside the opening.',
  params: { openL: -0.93, openR: 0.05, colsRight: 3, rows: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x), ay = abs(uv.y);
  float dOuter = max(ax - 0.95, ay - 0.95);
  float dInner = max(ax - 0.925, ay - 0.905);
  float dFrame = max(dOuter, -dInner);
  float dLeft = max(max(-0.925 - uv.x, uv.x - p_openL), ay - 0.905);
  float dWood = min(dFrame, dLeft);
  // Right-hand static paper wall.
  float dSheet = max(max(p_openR - uv.x, uv.x - 0.925), ay - 0.905);
  float spanX = max(0.925 - p_openR, 0.01);
  float spX = spanX / max(p_colsRight, 1.0);
  float ux = (uv.x - p_openR) / spX;
  float dV = abs(fract(ux + 0.5) - 0.5) * spX - max(0.024, PIXEL * 0.55);
  float spY = 1.81 / max(p_rows, 1.0);
  float uy = (uv.y + 0.905) / spY;
  float dH = abs(fract(uy + 0.5) - 0.5) * spY - max(0.021, PIXEL * 0.55);
  float dBars = max(dSheet, min(dV, dH));
  float lit = 1.0 - smoothstep(0.0, 0.6, uv.x - p_openR);
  float fibre = vnoise(uv * vec2(40.0, 56.0) + PLAY * 13.0);
  vec3 paper = mix(c0, c1, clamp(0.50 + 0.16 * lit + 0.10 * fibre, 0.0, 1.0));
  vec3 bwood = mix(c1, c0, 0.14 + 0.18 * vnoise(vec2(uv.x * 9.0, uv.y * 38.0) + PLAY * 7.0)) * 0.82;
  vec3 sheet = mix(paper, bwood, fillw(dBars, 0.16));
  // Wooden frame, left post and track groove.
  float fgrain = vnoise(uv * vec2(6.0, 42.0) + PLAY * 3.0);
  vec3 wood = mix(c1, c0, 0.12 + 0.20 * fgrain) * 0.88;
  wood = mix(wood, c0, 0.30 * (1.0 - smoothstep(0.0, 0.04, -dInner)));
  float groove = fillw(abs(ay - 0.947) - 0.008, 0.08) * step(uv.y, 0.0);
  wood = mix(wood, c2, 0.85 * groove);
  vec3 col = mix(sheet, wood, fillw(dWood, 0.2));
  float dAll = min(dWood, dSheet);
  return vec4(inked(col, dAll * 0.75), fillw(dAll, 0.25));
}`,
});

// The garden revealed by the opening: a mound of foliage, grass blades, three
// flowering stems with leaves, and five-lobed blossoms that grow as it opens.
export const gardenBed = defineShape({
  name: 'screen-garden-bed',
  about: 'Sunlit grass, leafy stems and five-petalled blossoms that grow and bloom.',
  params: { grow: 1, bloom: 1, vigor: 1, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  if (g <= 0.001) return vec4(0.0);
  float vg = clamp(p_vigor, 0.4, 1.6);
  float sd = p_seed;
  float tall = 0.72 + 0.30 * vg;
  float ground = -0.74 + 0.07 * sin(uv.x * 2.7 + sd * 6.3) + 0.03 * sin(uv.x * 6.1 + 1.7);
  float dBase = max((length(vec2(uv.x / 0.88, (uv.y + 0.78) / 0.16)) - 1.0) * 0.16, uv.y - ground);
  vec3 col = mix(c1, c0, 0.14 + 0.22 * vnoise(uv * vec2(14.0, 26.0) + sd * 7.0));
  float fleck = smoothstep(0.62, 0.85, vnoise(uv * vec2(8.0, 21.0) + sd * 3.0));
  col = mix(col, c2, 0.30 * fleck * fillw(dBase + 0.05, 0.2));
  // Grass blades.
  float dGrass = 1.0e3;
  vec3 grassCol = c0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi + 1.3, sd * 31.0));
    float h2 = hash21(vec2(fi + 8.7, sd * 17.0 + 2.0));
    float x0 = -0.7 + 1.4 * (fi + 0.5) / 8.0 + 0.05 * (h1 - 0.5);
    float baseY = ground + 0.02;
    float H = min((0.5 + 0.8 * h2) * tall * g, 0.9 - baseY);
    float t = clamp((uv.y - baseY) / max(H, 0.02), 0.0, 1.0);
    float lean = (hash21(vec2(fi + 4.1, sd * 43.0)) - 0.5) * 0.32;
    float cx = x0 + lean * t * t + 0.05 * sin(t * 4.2 + h1 * 6.3) * t;
    float w = max(0.07 * (1.0 - 0.82 * t), PIXEL * 0.55);
    float d = max(abs(uv.x - cx) - w, max(uv.y - (baseY + H), baseY - uv.y));
    if (d < dGrass) {
      dGrass = d;
      grassCol = mix(c1, c0, 0.18 + 0.36 * h1);
    }
  }
  col = mix(col, grassCol, fillw(dGrass, 0.16));
  // Flowering stems, leaves and blossoms.
  float dPlant = 1.0e3;
  vec3 plantCol = c0;
  float dBloom = 1.0e3;
  vec3 bloomCol = c2;
  float dCentre = 1.0e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi + 21.7, sd * 23.0));
    float h2 = hash21(vec2(fi + 33.1, sd * 13.0));
    float x0 = -0.42 + 0.84 * (fi + 0.5) / 4.0 + 0.06 * (h1 - 0.5);
    float baseY = ground + 0.01;
    float openR = clamp((g - 0.3) / 0.7, 0.0, 1.0);
    float R = (0.19 + 0.05 * h2) * p_bloom * (0.85 + 0.15 * vg) * openR;
    float H = min((0.92 + 0.58 * h2) * tall * g, max(0.9 - R * 1.1 - baseY, 0.05));
    float lean = (h1 - 0.5) * 0.2;
    float t = clamp((uv.y - baseY) / max(H, 0.02), 0.0, 1.0);
    float cx = x0 + lean * t * t;
    float sw = max(0.034 * (1.0 - 0.36 * t), PIXEL * 0.55);
    float dS = max(abs(uv.x - cx) - sw, max(uv.y - (baseY + H), baseY - uv.y));
    if (dS < dPlant) {
      dPlant = dS;
      plantCol = mix(c1, c0, 0.22);
    }
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      float tk = 0.36 + 0.28 * fk;
      float side = mix(-1.0, 1.0, step(0.5, mod(fi + fk, 2.0)));
      float lx = x0 + lean * tk * tk + side * 0.15;
      float ly = baseY + H * tk + 0.04;
      vec2 q = rot2(side * 0.55) * (uv - vec2(lx, ly));
      float dl = (length(q / vec2(0.2, 0.078)) - 1.0) * 0.078;
      if (dl < dPlant) {
        dPlant = dl;
        plantCol = mix(c1, c0, 0.30 + 0.20 * fk);
      }
    }
    vec2 q2 = uv - vec2(x0 + lean, baseY + H);
    float r = length(q2);
    float ang = atan(q2.y, q2.x);
    if (R > 0.01) {
      float lobe = 0.58 + 0.42 * abs(cos(2.5 * (ang + h1 * 6.2831)));
      float db = r - R * lobe;
      if (db < dBloom) {
        dBloom = db;
        bloomCol = mix(c2, c0, 0.08 + 0.22 * h1);
      }
      float dc = r - R * 0.26;
      if (dc < dCentre) dCentre = dc;
    }
  }
  col = mix(col, plantCol, fillw(dPlant, 0.12));
  col = mix(col, bloomCol, fillw(dBloom, 0.14));
  col = mix(col, mix(c0, c2, 0.35), fillw(dCentre, 0.1));
  float dAll = min(min(dBase, dGrass), min(min(dPlant, dBloom), dCentre));
  return vec4(col, fillw(dAll, 0.25));
}`,
});

// A warm pool of sunlit ground spilling through the open doorway, dappled with
// the leaf shadows of the garden.
export const sunPool = defineShape({
  name: 'screen-sun-pool',
  about: 'A sunlit patch on the ground with soft dappled leaf shadows.',
  params: { dapple: 1, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = (r - 0.94) * 0.7;
  float n = vnoise(uv * 4.4 + p_seed * 9.0) * 0.62 + vnoise(uv * 10.5 + p_seed * 3.0) * 0.38;
  float shade = smoothstep(0.44, 0.64, n) * p_dapple;
  vec3 col = mix(c1, c0, clamp(0.85 - r * 0.75, 0.0, 1.0) * 0.72);
  col = mix(col, c0, 0.22 * (1.0 - smoothstep(0.0, 0.5, r)));
  col = mix(col, c2, 0.34 * shade);
  return vec4(col, fillw(d, 0.5));
}`,
});

// The low sun behind the garden, a rayed bloom that shows through the opening
// and backlights the paper while the door is still closed.
export const sunBloom = defineShape({
  name: 'screen-sun-bloom',
  about: 'A rayed sun bloom that backlights the garden opening.',
  params: { rays: 8, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = max(abs(uv.x), abs(uv.y)) - 0.95;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ray = 0.84 + 0.16 * pow(abs(cos(0.5 * p_rays * (ang + p_seed * 6.2831))), 2.0);
  float core = clamp(1.25 - r * 1.1, 0.0, 1.0) * ray;
  vec3 col = mix(c1, c0, clamp(core * 0.85, 0.0, 1.0));
  col = mix(col, c2, clamp(smoothstep(0.2, 0.85, r) * 0.9, 0.0, 1.0));
  return vec4(col, fillw(edge, 0.3));
}`,
});
