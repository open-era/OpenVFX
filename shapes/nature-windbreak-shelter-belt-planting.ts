// Shapes for nature.windbreak-shelter-belt-planting (Bare-Root Sapling Clay Dip).
// All shapes are pure SDF GLSL ES 3.00 written to convert cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * An elliptical basin of swirling clay slurry with a smooth shallow bucket lip underneath.
 * c0: main pale clay swirl; c1: deeper clay slurry and bucket lip; c2: glossy wet meniscus highlight.
 */
export const claySlurryPool = defineShape({
  name: 'clay-slurry-pool',
  about: 'A foreshortened basin of swirling clay slurry with a shallow bucket lip and glossy meniscus.',
  params: { open: 1, swirl: 1, agitate: 0, rim: 0.14 },
  thin: '',
  glsl: `float poolSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.12, hard)) return vec4(0.0);

  // Shift liquid surface slightly up so the shallow bucket lip curves cleanly beneath it.
  vec2 qTop = uv - vec2(0.0, 0.06 * open);
  vec2 e = qTop / vec2(0.74 * open, 0.36 * open);
  float r = length(e);
  float ang = atan(e.y, e.x);
  float wave = p_agitate * 0.022 * (0.65 * sin(ang * 3.0 + T * 8.0 + SEED * 6.28318) + 0.35 * sin(ang * 5.0 - T * 5.0));
  float dTop = (r - 1.0 - wave) * 0.36 * open;

  // Smooth shallow bucket wall beneath the elliptical slurry surface (same horizontal width: no side notches).
  vec2 qWall = uv - vec2(0.0, -0.045 * open);
  vec2 eWall = qWall / vec2(0.74 * open, 0.37 * open);
  float dWallEll = (length(eWall) - 1.0) * 0.37 * open;
  float dWall = max(dWallEll, qTop.y - 0.02 * open);

  float dAll = poolSmin(dTop, dWall, 0.022 * open);
  // Use fillw so the basin silhouette stays solid and crisp even in soft-edge neon themes.
  float bodyA = fillw(dAll, 0.42);
  float softHalo = EDGE * 0.34 * halo(max(dAll, 0.0), 0.11 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Swirling clay streaks inside the liquid surface.
  float swirlAng = ang + r * 2.8 * p_swirl - T * 1.5;
  float n = vnoise(vec2(cos(swirlAng) * r * 2.5 + SEED * 17.0, sin(swirlAng) * r * 2.5 + T * 0.5));
  float ringBand = 0.5 + 0.5 * sin(r * 9.5 - T * 5.2 * (0.4 + p_agitate) + n * 3.0);
  float rimMask = smoothstep(1.0 - p_rim - 0.12, 1.0 - p_rim * 0.3, r);
  vec3 liquid = mix(c1, c0, clamp(0.40 + 0.50 * ringBand * (1.0 - rimMask * 0.6) + 0.2 * (n - 0.5), 0.0, 1.0));

  // Glossy wet crescent highlight on the front-upper liquid and agitation centre.
  float sheen = (1.0 - smoothstep(0.10, 0.58, length(e - vec2(-0.20, 0.22)))) * 0.72
    + (1.0 - smoothstep(0.04, 0.38, r)) * (0.35 + 0.48 * p_agitate);
  float sheenBand = mix(clamp(sheen, 0.0, 1.0), step(0.46, sheen), hard);
  vec3 topCol = mix(liquid, c2, sheenBand * 0.75);
  topCol = mix(topCol, c1, rimMask * 0.55);

  // Deeper bucket lip colour with subtle curved rim highlight.
  float lipLight = (1.0 - smoothstep(0.0, 0.65, abs(eWall.x + 0.25))) * 0.24;
  vec3 wallCol = mix(c1, c0, lipLight);

  float isTop = (1.0 - smoothstep(-0.02, 0.02, dTop));
  vec3 col = mix(wallCol, topCol, isTop);
  float crease = smoothstep(0.032 * open, 0.0, abs(dTop)) * (1.0 - step(0.02 * open, qTop.y));
  col = mix(col, c1, crease * 0.45);

  vec3 finalRgb = mix(c0, inked(col, dAll), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * A bare-root sapling: upright slender stem with fresh upper leaf buds and five clearly splayed rootlets
 * that emerge visibly coated in thick pale clay with heavy teardrop clay beads clinging to the tips.
 * c0: pale clay slurry coat; c1: sapling wood and uncoated bare roots; c2: fresh buds and wet clay sheen.
 */
export const saplingRoots = defineShape({
  name: 'sapling-roots',
  about: 'A bare-root sapling with five splayed rootlets that thicken with wet clay coat and clinging beads.',
  params: { open: 1, coat: 0, thick: 1, spread: 1, surf: -1.5, sway: 0 },
  thin: '',
  glsl: `float segDist(vec2 p, vec2 a, vec2 b, out float t) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t);
}

float smin2(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.14, hard)) return vec4(0.0);
  // Keep geometry inside 0.84 of the quad so soft glow halos never clip against the quad border.
  float scale = open * 0.84;
  vec2 q = uv / scale;
  float swayW = clamp((q.y + 0.05) * 0.75, 0.0, 1.0);
  q.x -= p_sway * swayW * swayW;

  float coat = clamp(p_coat, 0.0, 1.0);
  float thick = max(p_thick, 0.25);
  float spread = max(p_spread, 0.4);
  float coatExtra = coat * (0.015 + 0.013 * thick);

  // Main upright stem from root collar (0, 0.0) up to apex (0.02, 0.72).
  float tStem = 0.0;
  float dStemRaw = segDist(q, vec2(0.0, 0.0), vec2(0.02, 0.72), tStem);
  float stemBend = sin(tStem * 3.14159) * 0.032;
  vec2 qStem = vec2(q.x - stemBend, q.y);
  dStemRaw = segDist(qStem, vec2(0.0, 0.0), vec2(0.02, 0.72), tStem);
  float wStem = mix(0.058, 0.030, tStem);
  float dStem = dStemRaw - wStem;

  // Two young side twigs branching cleanly from the upper stem.
  float tL = 0.0;
  float dTwigL = segDist(q, vec2(0.01, 0.24), vec2(-0.28, 0.49), tL) - mix(0.032, 0.018, tL);
  float tR = 0.0;
  float dTwigR = segDist(q, vec2(0.02, 0.35), vec2(0.29, 0.59), tR) - mix(0.030, 0.017, tR);
  float dWood = smin2(dStem, min(dTwigL, dTwigR), 0.022);

  // Three graceful leaf buds seated directly on the twig tips and crown apex, aligned along each shoot.
  vec2 bL = rot2(0.78) * (q - vec2(-0.31, 0.52));
  float dBudL = length(bL * vec2(1.55, 0.72)) - 0.078;
  vec2 bR = rot2(-0.76) * (q - vec2(0.32, 0.62));
  float dBudR = length(bR * vec2(1.55, 0.72)) - 0.074;
  vec2 bT = q - vec2(0.02, 0.77);
  float dBudT = length(bT * vec2(1.50, 0.74)) - 0.084;
  float dBuds = min(dBudT, min(dBudL, dBudR));

  // Five widely splayed bare rootlets fanning down from the root collar with clear separation.
  float dRoots = 1e3;
  float dGlobs = 1e3;
  for (int i = 0; i < 5; i++) {
    float fi = float(i) - 2.0; // -2, -1, 0, 1, 2
    float jitter = (hash21(vec2(float(i) * 3.7 + 1.0, SEED * 41.0)) - 0.5) * 0.06;
    float fanX = (fi * 0.25 + jitter) * spread;
    float midX = fanX * 0.62 + sin(float(i) * 2.1 + SEED * 6.28) * 0.04;
    float midY = -0.34 - (2.0 - abs(fi)) * 0.04;
    float tipX = fanX * 1.12;
    float tipY = -0.68 - (2.0 - abs(fi)) * 0.075 - coat * 0.03;

    float t1 = 0.0;
    float s1 = segDist(q, vec2(fi * 0.028, -0.02), vec2(midX, midY), t1);
    float w1 = mix(0.038, 0.025, t1) + coatExtra * smoothstep(0.05, 0.7, t1);
    float d1 = s1 - w1;

    float t2 = 0.0;
    float s2 = segDist(q, vec2(midX, midY), vec2(tipX, tipY), t2);
    float w2 = mix(0.025, 0.016, t2) + coatExtra * (0.9 + 0.3 * sin(t2 * 3.14159));
    float d2 = s2 - w2;

    float dr = smin2(d1, d2, 0.022);
    dRoots = smin2(dRoots, dr, 0.016);

    // Distinct teardrop clay globule clinging near each coated rootlet tip.
    vec2 gPos = vec2(tipX, tipY + 0.02);
    vec2 gRel = (q - gPos) * vec2(1.30, 0.72);
    float globR = (0.014 + 0.028 * thick) * coat;
    float dg = length(gRel) - globR;
    dGlobs = min(dGlobs, dg);
  }

  // Root collar swelling with clay coat.
  float dCollar = length((q - vec2(0.0, -0.04)) * vec2(0.85, 1.35)) - (0.066 + 0.018 * coat * thick);
  float dRootMass = smin2(dRoots, dCollar, 0.022);
  if (coat > 0.05) {
    dRootMass = smin2(dRootMass, dGlobs, 0.018);
  }
  float rootCoatW = (1.0 - smoothstep(-0.10, 0.06, q.y)) * coat;

  float dAll = min(min(dWood, dBuds), dRootMass);

  // Submersion below the slurry surface line p_surf (curved gently like the pool ellipse).
  float surfLine = p_surf - 0.06 * q.x * q.x;
  float subMask = smoothstep(surfLine - 0.04, surfLine + 0.03, q.y);
  float nearSurf = exp(-pow(abs((q.y - surfLine) / 0.065), 2.0)) * step(-1.05, p_surf);
  float dClipped = max(dAll, (surfLine - q.y) * 0.85);

  float dScaled = dClipped * scale;
  // Use fillw(..., 0.22) so fine stem and rootlets stay crisp, opaque, and luminous in soft-edge neon themes!
  float bodyA = fillw(dScaled, 0.22) * subMask;
  float softHalo = EDGE * 0.34 * halo(max(dScaled, 0.0), 0.11 * open) * subMask;
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Vivid, balanced colour roles across dark and light backdrops:
  // - Stem & bare roots: c1 (secondary) with bright c0 (primary) rim light.
  // - Leaf buds: crisp c2 (accent).
  // - Coated roots: thick pale clay c0 (primary) with glossy c2 (accent) sheen on tips & clay beads.
  float budMask = (1.0 - smoothstep(-0.015, 0.022, dBuds - min(dWood, dRootMass)));
  float globHighlight = (1.0 - smoothstep(-0.015, 0.05, dGlobs)) * coat;
  float stemRim = (1.0 - smoothstep(-0.025, 0.035, q.x)) * 0.50 + 0.22;
  vec3 woodCol = mix(c1, c0, clamp(stemRim, 0.0, 0.72));
  vec3 clayCol = mix(c0, c2, clamp(0.32 + 0.55 * globHighlight + 0.35 * nearSurf, 0.0, 1.0));
  vec3 col = mix(woodCol, clayCol, clamp(rootCoatW * 1.15, 0.0, 1.0));
  col = mix(col, c2, budMask);
  col = mix(col, c2, nearSurf * 0.55);

  float inkD = dScaled * 1.6;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * A foreshortened elliptical surface ripple on the clay slurry.
 * c0: outer ripple crest; c1: inner ripple highlight.
 */
export const slurryRipple = defineShape({
  name: 'nature-windbreak-shelter-belt-planting-slurry-ripple',
  about: 'A foreshortened elliptical ripple spreading across a slurry surface.',
  params: { radius: 0.72, width: 0.11, squash: 0.48, wobble: 0.018 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sq = max(p_squash, 0.18);
  vec2 q = vec2(uv.x, uv.y / sq);
  float ang = atan(q.y, q.x);
  float wob = p_wobble * (0.65 * sin(ang * 3.0 + SEED * 6.28318 + T * 3.5) + 0.35 * sin(ang * 5.0 - SEED * 9.1 - T * 2.5));
  float r = (length(q) - p_radius - wob) * sq;
  float w = p_width * 0.5;
  float d = abs(r) - w;
  float inkD = d * max(1.0, 0.11 / max(w, 1e-4));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float keep = mix(1.0, step(0.75 * px, w), hard);
  float body = stroke(r, max(w, 0.75 * PIXEL)) * keep;
  float glowA = EDGE * 0.46 * halo(max(d, 0.0), p_width * 1.1 + 0.015);
  float a = max(body, glowA);
  if (a < 0.002) return vec4(0.0);
  vec3 col = mix(c1, c0, clamp(r / max(w * 2.0, 0.001) + 0.5, 0.0, 1.0));
  vec3 finalRgb = mix(c0, inked(col, inkD), body / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});
