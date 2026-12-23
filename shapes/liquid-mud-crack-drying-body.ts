// Shapes for liquid.mud-crack-drying-body: cupped mud-coated hands whose wet ochre sheen dulls, contracts inward
// and fractures into bold polygonal drying mud cracks, plus an overhead desert sunlight sheen bathing the lifted palms.
// Both stay strictly inside their quads, scale ink outlines cleanly for flat themes, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Cupped mud-coated palm lifted toward the sun: organic cupped palm bowl with sculpted curved finger tips and
 * inner palm hollow. Glistens with a sweeping wet ochre specular sheen early, then visibly contracts inward and
 * opens bold polygonal drying mud-crack plates as it shifts to flat dusty matte clay.
 * p_side: -1 for left hand, +1 for right hand (mirrored symmetrically into an open upward-cupped vessel).
 * c0 = primary wet ochre clay, c1 = secondary dry matte baked earth, c2 = accent sunlit wet sheen & crack rim glint.
 */
export const mudPalmCrust = defineShape({
  name: 'mud-palm-crust',
  about: 'A cupped mud-coated palm whose wet ochre sheen dulls, tightens inward and opens bold polygonal mud cracks.',
  thin: '',
  params: {
    side: 1,
    gloss: 1,
    tighten: 1,
    cracks: 1,
    solid: 0,
  },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// Voronoi edge distance (difference between 2nd-nearest and nearest cell centres) for bold polygonal mud-crack plates.
float mudCrackField(vec2 p) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 h = vec2(
        hash21(n + g + vec2(11.3, 4.7)),
        hash21(n + g + vec2(37.1, 19.9))
      );
      vec2 o = 0.16 + 0.68 * h;
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return sqrt(d2) - sqrt(d1);
}

vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.08, u);
  float clear = (1.0 - smoothstep(0.78, 0.95, u));
  float env = rise * clear;

  // Drying & surface-tightening progress controlled by tighteningSpeed (p_tighten).
  float dry = clamp((u - 0.12) * (0.9 + 0.85 * p_tighten), 0.0, 1.0);
  float dryEase = dry * dry * (3.0 - 2.0 * dry);

  // Surface visibly contracts inward as moisture evaporates; flat themes also shrink cleanly on exit (zero ghosts).
  float contract = 1.0 - 0.16 * dryEase;
  float flatExit = p_solid > 0.5 ? (0.14 + 0.86 * env) : 1.0;
  float scl = contract * flatExit;

  // Mirror horizontally by p_side so left & right cupped hands open symmetrically upward toward the sun.
  vec2 p = vec2(uv.x * (p_side >= 0.0 ? 1.0 : -1.0), uv.y) / max(scl, 0.06);

  // Sculpted cupped human hand silhouette: rounded palm heel + broad palm bowl + 4 graceful upper fingers + outer thumb.
  float heel = length(vec2((p.x + 0.06) * 1.28, (p.y + 0.34) * 1.2)) - 0.34;
  float midPalm = length(vec2((p.x + 0.02) * 1.12, (p.y + 0.04) * 1.05)) - 0.42;
  float f1 = length(vec2((p.x + 0.24) * 2.15, (p.y - 0.44) * 0.92)) - 0.2;
  float f2 = length(vec2((p.x + 0.08) * 2.15, (p.y - 0.51) * 0.88)) - 0.21;
  float f3 = length(vec2((p.x - 0.09) * 2.15, (p.y - 0.49) * 0.9)) - 0.2;
  float f4 = length(vec2((p.x - 0.24) * 2.25, (p.y - 0.38) * 0.98)) - 0.18;
  float thumb = length(vec2((p.x - 0.38) * 1.48, (p.y - 0.02) * 1.08)) - 0.21;
  float fAll = smin(smin(f1, f2, 0.08), smin(f3, f4, 0.08), 0.08);
  float dPalm = smin(smin(smin(heel, midPalm, 0.18), fAll, 0.13), thumb, 0.12);

  // Recessed palm bowl shading (darker hollow in the cup centre, brighter wet ridge along raised finger tips).
  float hollow = (1.0 - smoothstep(0.04, 0.46, length(p - vec2(-0.04, -0.02))));

  // Sweeping sunlit wet specular sheen across the raised cupped mud (bright early, dulls as mud dries).
  float sheenSweep = -0.62 + 1.38 * clamp(u * 1.4, 0.0, 1.0);
  float glossBand = exp(-pow(abs((p.x * 0.58 + p.y * 0.82 - sheenSweep) / 0.24), 2.0));
  float wetRim = smoothstep(-0.18, -0.02, dPalm) * (1.0 - smoothstep(-0.05, 0.05, dPalm));
  float wetLevel = (1.0 - dryEase) * clamp(p_gloss, 0.3, 1.9);
  float sheen = clamp((glossBand * 0.95 + wetRim * 0.62) * wetLevel, 0.0, 1.3);

  // Bold polygonal drying mud cracks: spread outward across the cupped palm as dryEase climbs.
  float crackScale = 2.1 + 1.5 * clamp(p_cracks, 0.4, 1.9);
  float cd = mudCrackField(p * crackScale + vec2(p_side * 1.9, 1.4));
  float crackReach = smoothstep(0.06, 0.78, dryEase) * (1.0 - smoothstep(0.18, 0.95, length(p) - dryEase * 0.55));
  float crackW = (0.055 + 0.065 * dryEase) * crackReach;
  float inCrack = smoothstep(crackW + 0.032, max(crackW - 0.02, 0.0), cd) * crackReach;
  float crackLip = smoothstep(crackW + 0.12, crackW + 0.025, cd) * (1.0 - inCrack) * crackReach;

  // Base clay shifts from glossy wet primary ochre (c0) to flat dusty matte secondary clay (c1).
  vec3 clayCol = mix(c0, c1, clamp(dryEase * 0.86 + hollow * 0.18, 0.0, 1.0));
  clayCol = mix(clayCol, c1 * 0.26, inCrack * 0.92);
  clayCol = mix(clayCol, c2, clamp(sheen * 0.86 + crackLip * 0.65, 0.0, 1.0));

  if (p_solid > 0.5) {
    float cut = step(0.16, env);
    float m = fill(dPalm) * cut;
    float celWet = step(0.38, sheen) * m;
    float celCrack = step(0.42, inCrack) * m;
    float celLip = step(0.38, crackLip) * (1.0 - celCrack) * m;
    vec3 col = mix(c0, c1, step(0.45, dryEase + hollow * 0.22));
    col = mix(col, c2, clamp(max(celWet, celLip * 0.9), 0.0, 1.0));
    col = mix(col, c1 * 0.24, celCrack * 0.92);
    float inkD = dPalm * 1.15;
    return vec4(inked(col, inkD), m);
  }

  float quadSafe = (1.0 - smoothstep(0.78, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.98, abs(uv.y)));
  float bodyA = (1.0 - smoothstep(-0.025, 0.06, dPalm));
  float rimGlow = exp(-max(dPalm, 0.0) * 9.0) * 0.42 * (0.3 + 0.7 * wetLevel);
  float a = clamp((bodyA * 0.95 + rimGlow) * env * quadSafe, 0.0, 0.98);
  return vec4(clayCol, a);
}`,
});

/**
 * Overhead desert sun-glaze & radiating drying heat crown above the lifted cupped palms: warm solar disc glow
 * and delicate sunbeam fan that gleams brightly over wet mud and softens as the clay turns flat and dusty.
 * c0 = accent bright solar core & rays, c1 = primary warm ochre haze, c2 = secondary desert sky rim.
 */
export const dryingSunArc = defineShape({
  name: 'drying-sun-arc',
  about: 'A radiant overhead desert sun-glaze and ray fan drying the lifted wet hands, fading as the clay cures.',
  thin: '',
  params: {
    gloss: 1,
    tighten: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.09, u);
  float dry = clamp((u - 0.14) * (0.8 + 0.75 * p_tighten), 0.0, 1.0);
  float clear = (1.0 - smoothstep(0.72, 0.94, u));
  float env = rise * clear;

  // Solar centre sits high above the cupped hands, casting rays gently downward toward the lifted palms.
  vec2 sp = vec2(uv.x, uv.y - 0.22);
  float r = length(sp);
  float ang = atan(sp.y, sp.x);
  float g = clamp(p_gloss, 0.3, 1.9);

  // Soft sunbeam fan pointing predominantly downward into the cupped hands.
  float rays = 0.5 + 0.5 * cos(ang * 9.0 + u * 1.4);
  float downFan = (1.0 - smoothstep(-0.55, 0.35, sin(ang)));
  float rayLen = (0.58 + 0.18 * g) * (1.0 - 0.36 * dry);
  float sunR = (0.2 + 0.06 * g) * (1.0 - 0.3 * dry);

  if (p_solid > 0.5) {
    float scl = env * (1.0 - 0.28 * dry);
    float cut = step(0.18, scl);
    float dSun = r - sunR * (0.45 + 0.55 * scl);
    float mSun = fill(dSun) * cut;
    // Crisp cel-shaded downward sun-ray petals radiating toward the palms.
    float rayTip = rayLen * (0.55 + 0.45 * scl);
    float rayMask = step(0.62, rays) * step(0.18, downFan) * fill(r - rayTip) * (1.0 - fill(r - sunR * 1.2)) * cut;
    float a = clamp(max(mSun, rayMask), 0.0, 1.0);
    vec3 col = mix(c1, c0, mSun);
    col = mix(col, c0, rayMask * step(0.75, rays));
    float dAll = min(dSun, max(r - rayTip, sunR * 1.2 - r));
    return vec4(inked(col, dAll * 1.2), a);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float sunGlow = exp(-pow(r / max(sunR * 1.45, 0.1), 2.0)) * (0.65 + 0.28 * g) * (1.0 - 0.48 * dry);
  float beam = exp(-pow(r / max(rayLen, 0.15), 2.0)) * (0.35 + 0.65 * rays) * (0.28 + 0.72 * downFan) * (0.48 + 0.24 * g) * (1.0 - 0.45 * dry);
  float a = clamp((sunGlow + beam * 0.78) * env * quadSafe, 0.0, 0.92);
  vec3 col = mix(c2, c1, clamp(beam * 1.4, 0.0, 1.0));
  col = mix(col, c0, clamp(sunGlow * 1.15 + beam * 0.5, 0.0, 1.0));
  return vec4(col, a);
}`,
});
