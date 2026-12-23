// Shapes for light.overhead-projector-transparency: lamp housing with glowing louvers, Fresnel glass dome with filament, and beam corona.
import { defineShape } from '../core/define.ts';

/**
 * The overhead projector lamp housing beneath the glass dome: rounded bevelled square deck, circular stage bezel,
 * cooling louver vent slots along both flanks, and a corner power switch that lights when clicked on.
 */
export const projectorHousing = defineShape({
  name: 'projector-housing',
  about: 'A square overhead projector lamp housing with side cooling vent louvers and a lighted power switch.',
  params: { domeR: 0.72, vents: 5, heat: 0, sw: 0, shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Outer bevelled square projector casing
  vec2 cq = abs(q) - vec2(0.76, 0.74);
  float dCase = (length(max(cq, 0.0)) + min(max(cq.x, cq.y), 0.0) - 0.1) * p_shrink;
  float body = fillw(dCase, 0.45);

  // Inner circular recess bezel around the Fresnel dome
  float r = length(q);
  float bezelR = clamp(p_domeR * 0.72, 0.34, 0.64);
  float dBezel = (abs(r - bezelR) - 0.04) * p_shrink;
  float bezel = fillw(dBezel, 0.3) * body;

  // Side cooling louver vent slots along left and right flanks
  float ventN = max(p_vents, 2.0);
  float inFlankX = step(bezelR + 0.035, abs(q.x)) * step(abs(q.x), 0.81);
  float inFlankY = step(abs(q.y), 0.56);
  float vy = (q.y + 0.56) / 1.12 * ventN;
  float vf = abs(fract(vy) - 0.5);
  float slotMask = (1.0 - smoothstep(0.18, 0.28, vf)) * inFlankX * inFlankY * body;

  // Corner rocker power switch at bottom-right
  vec2 sq = abs(q - vec2(0.66, -0.66)) - vec2(0.085, 0.055);
  float dSwitch = (length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0) - 0.015) * p_shrink;
  float swMask = fillw(dSwitch, 0.25) * body;

  // Subtle brushed metal casing shading (pure role c0 secondary)
  float bevelShade = 0.84 + 0.16 * (1.0 - smoothstep(0.55, 0.86, max(abs(q.x), abs(q.y))));
  vec3 metal = c0 * bevelShade;
  metal = mix(metal, c2, bezel * 0.32);

  // Vent slots glow bright accent (c1) + core (c2) as the filament warms up
  vec3 ventCol = mix(c0 * 0.42, mix(c1, c2, 0.35 * p_heat), 0.25 + 0.75 * p_heat);
  metal = mix(metal, ventCol, slotMask);

  // Power switch lights up in accent/core when flipped on
  vec3 swCol = mix(c0 * 0.6, mix(c1, c2, 0.45), p_sw);
  metal = mix(metal, swCol, swMask);

  vec3 filledRgb = inked(metal, dCase * max(1.2, 0.34 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.2 + 0.22 * p_heat) * halo(max(dCase, 0.0), 0.12) * edgeFade;
  float cover = max(body, bloom);
  vec3 rgb = mix(mix(c0, c1, p_heat * 0.4), filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The overhead projector Fresnel glass dome: concentric etched lens rings, a central glowing coiled filament
 * that ignites on power-up, and an expanding warm glow that steadies into a bright luminous disc.
 */
export const projectorFresnelDome = defineShape({
  name: 'projector-fresnel-dome',
  about: 'A circular Fresnel glass dome with concentric lens grooves, glowing filament and warming disc of light.',
  params: { domeR: 0.72, rings: 6, heat: 0.5, steady: 0, glow: 1, shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  float R = clamp(p_domeR * 0.72, 0.32, 0.66);
  float r = length(q);
  float dDome = (r - R) * p_shrink;
  float body = fillw(dDome, 0.42);

  // Concentric etched Fresnel lens grooves across the circular glass dome
  float rn = r / max(R, 0.05);
  float ringWave = abs(fract(rn * max(p_rings, 2.0)) - 0.5);
  float groove = (1.0 - smoothstep(0.04, 0.14, ringWave)) * body;

  // Coiled filament shape at centre (crisp glowing zig-zag wire under glass)
  float zig = abs(q.y - 0.068 * sin(q.x * 30.0)) - 0.036;
  float dFil = max(zig, abs(q.x) - R * 0.48) * p_shrink;
  float filament = fillw(dFil, 0.26) * body;

  // Expanding lamp disc: starts tight around filament, grows to fill the entire Fresnel dome
  float discR = R * mix(0.22, 0.98, p_heat);
  float discCore = smoothstep(discR + 0.14, max(0.02, discR - 0.16), r) * p_heat;
  float hotCenter = smoothstep(R * (0.28 + 0.58 * p_steady), 0.0, r) * (0.35 + 0.65 * p_steady);

  // Glass specular crescent in upper-left quadrant
  vec2 gp = q - vec2(-R * 0.34, R * 0.34);
  float glassGlint = smoothstep(R * 0.26, 0.02, length(gp)) * 0.32 * body;

  // Colour progression: cold dim c0 -> glowing filament c2 (accent) -> expanding c0 (primary) -> steady bright c1 (core)
  vec3 coldGlass = c0 * 0.48;
  vec3 warmFill = mix(c2, c0, smoothstep(0.15, 0.78, p_heat));
  vec3 col = mix(coldGlass, warmFill, clamp(discCore * 0.95, 0.0, 1.0));
  col = mix(col, c2, filament * (0.85 - 0.45 * p_steady));
  col = mix(col, c1, clamp(hotCenter * 0.88 + glassGlint + filament * p_steady * 0.7, 0.0, 0.95));
  col = mix(col, mix(c0, c1, 0.55), groove * (0.22 + 0.18 * (1.0 - p_steady)));

  if (EDGE < 0.2) {
    float flatDisc = step(r, discR);
    float flatHot = step(r, R * (0.22 + 0.54 * p_steady)) * step(0.25, p_steady);
    vec3 fc = mix(c0 * 0.55, c0, flatDisc);
    fc = mix(fc, c2, max(filament, groove * (1.0 - flatHot) * 0.65));
    fc = mix(fc, c1, flatHot * 0.82);
    return vec4(inked(fc, dDome * max(1.2, 0.34 / max(p_shrink, 0.25))), body);
  }

  vec3 filledRgb = inked(col, dDome * max(1.2, 0.34 / max(p_shrink, 0.25)));
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloom = EDGE * (0.25 + 0.55 * p_heat * p_glow) * halo(max(dDome, 0.0), 0.28 * clamp(p_glow, 0.5, 1.4)) * edgeFade;
  float cover = max(body, bloom);
  vec3 haloRgb = mix(c2, mix(c0, c1, p_steady * 0.7), p_heat);
  vec3 rgb = mix(haloRgb, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Louvered filament light beams spilling outward from the projector's side cooling vents and steady lens corona ring.
 */
export const projectorVentSpill = defineShape({
  name: 'projector-vent-spill',
  about: 'Warm slatted light rays spilling out through both cooling vent flanks of an overhead projector.',
  params: { vents: 5, heat: 0.6, reach: 0.92, width: 0.12 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_heat <= 0.04 || p_width <= 0.005) return vec4(0.0);

  float ventN = max(p_vents, 2.0);
  float ax = abs(uv.x);
  float inY = step(abs(uv.y), 0.58);
  float vy = (uv.y + 0.58) / 1.16 * ventN;
  float vf = abs(fract(vy) - 0.5);

  // Slatted rays extending outward from casing edge (0.64) to p_reach
  float maxX = clamp(p_reach, 0.68, 0.96);
  float xFade = smoothstep(0.58, 0.7, ax) * smoothstep(maxX, 0.68, ax);
  float rayBand = smoothstep(p_width * 2.6, p_width * 0.9, vf) * inY;

  if (EDGE < 0.2) {
    float solidRay = step(vf, p_width * 1.45) * step(0.64, ax) * step(ax, maxX) * inY * step(0.22, p_heat);
    vec3 fc = mix(c0, c1, smoothstep(maxX, 0.64, ax) * 0.45);
    return vec4(fc, solidRay);
  }

  float cover = clamp(rayBand * xFade * p_heat * 0.92, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(maxX, 0.64, ax) * 0.55);
  return vec4(rgb, cover);
}`,
});

/**
 * A crisp stage-beam corona ring that swells smoothly around the Fresnel glass dome as the lamp steadies.
 */
export const projectorBeamCorona = defineShape({
  name: 'projector-beam-corona',
  about: 'A luminous circular beam corona expanding around an overhead projector glass dome.',
  params: { radius: 0.72, width: 0.1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  if (w < 0.003) return vec4(0.0);
  if (EDGE < 0.2 && w < 0.65 * px) return vec4(0.0);

  float r = length(uv);
  float d = abs(r - p_radius) - max(w, 0.65 * PIXEL);
  float solid = fillw(d, 0.35);
  float edgeFade = 1.0 - smoothstep(0.86, 1.0, r);
  float haloA = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width * 2.0 + 0.06) * edgeFade;
  float cover = EDGE < 0.2 ? solid : max(solid, haloA);

  float hot = smoothstep(w, 0.0, abs(r - p_radius));
  vec3 base = mix(c0, c1, 0.25 + 0.5 * hot);
  float inkD = d * max(1.0, 0.14 / max(w, 0.001));
  vec3 rgb = mix(c0, inked(base, inkD), clamp(solid / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
