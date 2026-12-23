// Custom shapes for ice.ice-race-studded-tyres: a plunging tungsten carbide rally stud
// and a jagged cracked packed-snow crater with long radiating fracture rays.
import { defineShape } from '../core/define.ts';

const SDF_GLSL = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}`;

/** Tungsten carbide rally tyre stud: wide rubber tread flange, steel jacket and pointed carbide pin tip. */
export const carbideStud = defineShape({
  name: 'carbide-stud',
  about: 'A tungsten carbide rally stud: c0 steel jacket, c1 bevelled flange and edge rim, c2 carbide tip glint.',
  params: {
    /** Contact glint strength on impact, 0..1. */
    glint: 0.5,
  },
  glsl: `${SDF_GLSL}
vec4 shape(vec2 uv) {
  // Generous margin inside quad so neon halos never clip the border.
  vec2 q = uv * 1.36;

  // Bold rally stud silhouette: top tread collar flange, stepped steel jacket, pointed tungsten carbide pin.
  float dFlange = sdRoundBox(q - vec2(0.0, 0.38), vec2(0.50, 0.15), 0.05);
  float dCollar = sdRoundBox(q - vec2(0.0, 0.12), vec2(0.35, 0.17), 0.04);
  float dPin = sdTaper(q, vec2(0.0, 0.02), vec2(0.0, -0.60), 0.19, 0.048);

  float dHead = smin(dFlange, dCollar, 0.05);
  float dStud = smin(dHead, dPin, 0.045);
  float dUv = dStud / 1.36;

  // Metallic rally-stud shading: c0 deep steel body, c1 bright bevelled collar/flange, c2 carbide tip glint.
  float flangeZone = smoothstep(0.14, 0.32, q.y);
  float sideHighlight = smoothstep(-0.34, 0.24, -q.x) * 0.45;
  vec3 col = mix(c0, c1, clamp(max(flangeZone * 0.86, sideHighlight), 0.0, 1.0));

  // Crisp metallic specular bar down the left flank and gleaming carbide pin tip.
  float dStreak = sdTaper(q, vec2(-0.12, 0.36), vec2(-0.04, -0.48), 0.045, 0.024);
  float streakA = fillw(dStreak / 1.36, 0.12);
  float tipHot = (1.0 - smoothstep(-0.58, -0.20, q.y)) * (0.48 + 0.52 * clamp(p_glint, 0.0, 1.0));
  col = mix(col, c2, clamp(max(streakA * 0.8, tipHot), 0.0, 1.0));

  float a = max(fill(dUv), EDGE * 0.34 * halo(max(dUv, 0.0), 0.10));
  return vec4(inked(col, dUv), a);
}`,
});

/** Cracked packed-snow crater opening beneath the biting stud, with long jagged radiating ice fracture rays. */
export const iceCrater = defineShape({
  name: 'ice-crater',
  about: 'A cracked snow crater: c0 recessed bite pit, c1 raised fractured ice crust rim, c2 sharp fracture rays.',
  params: {
    /** Opening expansion progress, 0..1. */
    open: 1,
    /** Number of jagged radial crack rays (4..9). */
    rays: 6,
    /** Depth/intensity of the pit and rim, 0.2..1.5. */
    depth: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.01) return vec4(0.0);

  // Generous quad margin so long radiating fracture cracks and neon halos never clip the quad border.
  vec2 q = uv * 1.36;
  float r = length(q);
  float ang = atan(q.y, q.x) + SEED * 6.2831853;
  float rays = clamp(floor(p_rays + 0.5), 4.0, 9.0);
  float depth = clamp(p_depth, 0.2, 1.5);

  // Jagged snow-crust crater rim + recessed central bite pit.
  float jag = 0.08 * sin(ang * rays + 0.8) + 0.045 * cos(ang * (rays * 2.0 - 1.0));
  float outerR = (0.34 + 0.20 * depth * 0.75) * open + jag * open;
  float pitR = outerR * 0.52;
  float dRim = r - outerR;
  float dPit = r - pitR;

  // Bold, crisp jagged fracture cracks splitting past the crater rim without sub-pixel dotted tips in toon.
  float sector = abs(fract((ang / 6.2831853) * rays) - 0.5) * 2.0;
  float raySpan = (0.62 + 0.34 * open) * (0.8 + 0.2 * depth * 0.65);
  float zig = 0.06 * sin(r * 15.0 + floor((ang / 6.2831853) * rays) * 3.1);
  float tRay = clamp(r / max(raySpan, 0.1), 0.0, 1.0);
  float crackW = mix(0.068, 0.026, tRay);
  float crackDist = abs(sector * r * 1.32 + zig * r) - crackW;
  float dCrack = max(crackDist, r - raySpan);
  float inRay = smoothstep(pitR * 0.35, pitR * 0.85, r);

  float dAll = min(dRim, dCrack) / 1.36;
  float rimA = fill(dRim / 1.36);
  float crackA = fill(dCrack / 1.36) * inRay;
  float glowA = EDGE * 0.36 * halo(max(dAll, 0.0), 0.10);

  float a = clamp(max(max(rimA, crackA), glowA), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  // c0 deep bite pit -> c1 pale packed-snow crater rim -> c2 crisp luminous fracture lines.
  float onRim = smoothstep(-0.08, 0.14, dPit);
  vec3 col = mix(c0, c1, onRim);
  col = mix(col, c2, clamp(max(crackA * 0.9, (1.0 - smoothstep(-0.02, 0.06, abs(dRim))) * 0.55), 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.13 / max(outerR / 1.36, 0.15));
  return vec4(inked(col, inkD), a);
}`,
});
