// Shapes for ambient.cuckoo-clock-carving: timber workbench, pale linden carving block with cut groove, and woodcarving knife.
import { defineShape } from '../core/define.ts';

/**
 * A solid workshop workbench plank with a bench-dog stop block on the left edge and subtle plank seams.
 */
export const carvingWorkbench = defineShape({
  name: 'carving-workbench',
  about: 'A sturdy timber workbench surface plank with a carved bench-dog stop and subtle wood seams.',
  params: { shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Wide horizontal bench slab well inside quad bounds
  vec2 bq = abs(q - vec2(0.0, -0.05)) - vec2(0.78, 0.34);
  float dBench = (length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.06) * p_shrink;

  // Small rectangular bench-dog stop peg on left edge holding the linden blank steady
  vec2 pq = abs(q - vec2(-0.68, 0.34)) - vec2(0.08, 0.14);
  float dPeg = (length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.025) * p_shrink;

  float dAll = min(dBench, dPeg);
  float body = fillw(dAll, 0.45);

  // Subtle horizontal bench plank grain & front bevel trim in accent (c1)
  float grain = 0.86 + 0.14 * sin(q.y * 28.0 + sin(q.x * 5.0) * 1.4);
  float seam = stroke((q.y + 0.06) * p_shrink, 0.02 * p_shrink) * body;
  float frontTrim = (1.0 - smoothstep(-0.38, -0.28, q.y)) * body;
  float topSheen = smoothstep(0.2, 0.34, q.y) * body;

  vec3 plank = c0 * grain;
  plank = mix(plank, c1, clamp(frontTrim * 0.65 + seam * 0.45, 0.0, 0.85));
  plank = mix(plank, c2, topSheen * 0.3);

  vec3 filledRgb = inked(plank, dAll * max(1.2, 0.34 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.24 * halo(max(dAll, 0.0), 0.12) * edgeFade;
  float cover = max(body, bloom);
  vec3 rgb = mix(c0, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A bevelled pale linden wood carving block (subtle cuckoo-clock chalet gable top) with fine woodgrain
 * and a clean, glowing V-groove opening along the face as the knife cuts across.
 */
export const lindenCarvingBlock = defineShape({
  name: 'linden-carving-block',
  about: 'A pale linden wood block with woodgrain and a fresh luminous carved groove opening along its face.',
  params: { cut: 0.5, depth: 1, glow: 1, grain: 8, shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Classic linden clock-blank rectangle with subtle chalet peak at top
  vec2 bq = abs(q - vec2(0.0, -0.08)) - vec2(0.7, 0.44);
  float dRect = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.05;
  // Subtle pitched chalet roof gable peak on top of the blank
  float gableY = 0.54 - abs(q.x) * 0.36;
  float dGable = max(q.y - gableY, max(abs(q.x) - 0.68, -q.y - 0.1));
  float dBlock = min(dRect, dGable) * p_shrink;
  float body = fillw(dBlock, 0.45);

  // Flowing pale linden woodgrain contours
  float wave = sin(q.x * 3.5 + sin(q.y * 4.2)) * 0.14;
  float grainRings = sin((q.y * p_grain + wave) * 6.2831853) * 0.5 + 0.5;
  float shade = 0.8 + 0.22 * smoothstep(-0.5, 0.45, q.y - q.x * 0.25);

  // Subtle pencilled cuckoo-arch carving guideline in accent (c2)
  float archR = length(vec2(q.x * 1.15, (q.y + 0.12) * 1.15));
  float dGuide = abs(archR - 0.28) - 0.018;
  float guide = fillw(dGuide * p_shrink, 0.24) * body * step(-0.22, q.y);

  // Freshly carved clean groove opening from left (-0.64) to right (+0.64) as p_cut advances
  float cutX = mix(-0.62, 0.64, clamp(p_cut, 0.0, 1.0));
  float gx = (q.x + 0.64) / 1.28;
  float grooveY = -0.02 + 0.14 * sin(gx * 3.14159);
  float halfW = 0.045 + 0.048 * p_depth;
  float dGroove = abs(q.y - grooveY) - halfW;
  float inCut = step(-0.62, q.x) * step(q.x, cutX) * body;
  float grooveCov = fillw(dGroove * p_shrink, 0.25) * inCut;
  float grooveBevel = stroke(dGroove * p_shrink, 0.032 * p_shrink) * inCut;
  float grooveCenter = smoothstep(halfW, 0.0, abs(q.y - grooveY)) * grooveCov;

  // Base pale linden wood (c0 primary), luminous fresh inner cut (c1 core), bevel & guideline (c2 accent)
  vec3 wood = c0 * (0.86 + 0.16 * grainRings) * shade;
  wood = mix(wood, c2, guide * 0.45);
  vec3 cutInner = mix(c2, c1, clamp(0.45 + 0.5 * grooveCenter * p_glow, 0.0, 0.96));
  wood = mix(wood, cutInner, grooveCov * 0.95);
  wood = mix(wood, c2, grooveBevel * 0.88);

  vec3 filledRgb = inked(wood, dBlock * max(1.2, 0.34 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.24 + 0.28 * clamp(p_glow, 0.3, 1.5)) * halo(max(dBlock, 0.0), 0.14) * edgeFade;
  float cover = max(body, bloom);
  vec3 haloRgb = mix(c0, c1, 0.32 * clamp(p_glow, 0.3, 1.4));
  vec3 rgb = mix(haloRgb, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A sloyd woodcarving knife: turned wooden handle, brass bolster ferrule, and short sharp angled steel blade.
 */
export const woodCarvingKnife = defineShape({
  name: 'wood-carving-knife',
  about: 'A short sloyd woodcarving knife with turned handle, ferrule bolster and sharp angled blade.',
  params: { shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Turned ergonomic wooden handle on left (x: -0.78 .. -0.06)
  float hx = clamp((q.x + 0.78) / 0.72, 0.0, 1.0);
  float handleR = 0.17 + 0.08 * sin(hx * 3.14159);
  float dHandle = max(abs(q.y) - handleR, max(-q.x - 0.78, q.x + 0.06)) * p_shrink;

  // Short sharp sloyd carving blade on right (x: -0.06 .. +0.76)
  float bx = clamp((q.x + 0.06) / 0.82, 0.0, 1.0);
  float bladeH = mix(0.21, 0.025, bx * bx);
  float dBlade = max(abs(q.y - 0.04 * sin(bx * 3.14159)) - bladeH, max(-q.x - 0.06, q.x - 0.76)) * p_shrink;

  float dKnife = min(dHandle, dBlade);
  float body = fillw(dKnife, 0.4);
  float isBlade = 1.0 - smoothstep(-0.01, 0.01, dBlade - dHandle);

  // Brass bolster ferrule in accent (c2) and bright steel bevel gleam in core (c1)
  float ferrule = (1.0 - smoothstep(0.04, 0.11, abs(q.x + 0.08))) * body;
  float bevel = (1.0 - smoothstep(-0.08, 0.08, q.y)) * isBlade;

  vec3 handleCol = c0 * (0.8 + 0.24 * smoothstep(-0.18, 0.18, q.y));
  vec3 bladeCol = mix(mix(c0, c1, 0.5), c1, 0.42 + 0.55 * bevel);
  vec3 col = mix(handleCol, bladeCol, isBlade);
  col = mix(col, c2, ferrule * 0.9);

  vec3 filledRgb = inked(col, dKnife * max(1.25, 0.36 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.28 * halo(max(dKnife, 0.0), 0.14) * edgeFade;
  float cover = max(body, bloom);
  vec3 rgb = mix(c1, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
