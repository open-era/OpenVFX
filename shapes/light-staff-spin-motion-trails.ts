// Shapes for light.staff-spin-motion-trails: a long horizontal varnished oak bo staff with rolling
// wood grain, pale worn grip patches, a sliding varnish glint, and an overhead dojo hall lamp.
import { defineShape } from '../core/define.ts';

/**
 * Long horizontal turned oak bo staff with subtle end taper, rolling cylindrical oak grain,
 * two pale worn hand-grip patches near the middle that flare as the sliding varnish highlight crosses them.
 * c0: seasoned oak wood & dark grain (secondary), c1: sunlit varnished wood & worn grip sheen (primary),
 * c2: thin bright white varnish highlight & worn-patch flare (core).
 */
export const oakBoStaff = defineShape({
  name: 'oak-bo-staff',
  about:
    'A horizontal turned oak bo staff with rolling wood grain, pale worn grip patches near the middle, and a sliding varnish highlight. ' +
    'c0 is the oak wood and grain, c1 the warm varnished surface, c2 the sliding white sheen.',
  params: {
    glintX: 0,
    sheenW: 1,
    grain: 1,
    wearFlare: 1,
    roll: 0,
    solid: 0,
    chunk: 1,
    phase: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Quad aspect is wide (~4.5:1); work in aspect-correct coordinates p.x in -ASPECT..+ASPECT, p.y in -1..1.
  vec2 p = vec2(uv.x * ASPECT, uv.y);

  // Authentic rokushaku bo staff: substantial turned shaft spanning x = -halfL..+halfL, subtly tapered near ends.
  float halfL = ASPECT * 0.88;
  float nx = clamp(p.x / max(halfL, 0.1), -1.0, 1.0);
  float taper = 1.0 - 0.18 * nx * nx;
  float halfH = 0.44 * taper;

  // Rounded capsule-like wooden shaft SDF with softly bevelled flat ends.
  vec2 q = vec2(max(abs(p.x) - (halfL - halfH * 0.65), 0.0), p.y);
  float dStaff = length(vec2(q.x * 1.15, q.y)) - halfH;
  float bodyMask = fillw(dStaff, 0.36);

  // Cylindrical vertical coordinate ny in -1..+1 across the round wooden shaft.
  float ny = clamp(p.y / max(halfH, 0.05), -1.0, 1.0);
  float cylZ = sqrt(max(1.0 - ny * ny, 0.0));
  // Cylindrical angle wraps smoothly as the staff turns slowly (p_roll in radians).
  float cylAng = asin(ny) + p_roll;

  // Procedural oak wood grain running along the shaft, rolling smoothly as the staff turns.
  vec2 gCoord = vec2(nx * 4.2 + p_phase * 3.0, cylAng * 2.2);
  float warp = vnoise(mod(gCoord * vec2(1.4, 1.8), 32.0)) * 1.45;
  float rings = sin(cylAng * 6.8 + warp * 3.6 + nx * 2.4);
  float fineFibres = vnoise(mod(vec2(nx * 20.0, cylAng * 8.0 + p_phase * 5.0), 48.0));
  float grainPat = 0.5 + 0.5 * rings * 0.68 + (fineFibres - 0.5) * 0.42;
  grainPat = mix(grainPat, step(0.45, grainPat), S * 0.72);
  float gStr = clamp(p_grain, 0.2, 2.0);

  // Two pale worn grip patches near the middle (nx = -0.26 and +0.26) rubbed smooth by years of hands.
  float wearL = exp(-pow(abs((nx + 0.26) / 0.15), 2.0));
  float wearR = exp(-pow(abs((nx - 0.26) / 0.15), 2.0));
  float wearZone = clamp(wearL + wearR, 0.0, 1.0);

  // Thin bright varnish highlight sliding along the grain from one end to the other (p_glintX in -1..+1).
  float sw = clamp(p_sheenW, 0.35, 2.1);
  // Highlight sits along the upper lamp-facing curve of the cylinder (ny ≈ +0.38) and ripples subtly with grain.
  float ridgeY = 0.36 + 0.08 * sin(nx * 5.0 + cylAng * 2.0);
  float ridgeDist = abs(ny - ridgeY);
  float acrossSheen = exp(-pow(ridgeDist / (0.14 * (0.65 + 0.35 * sw)), 2.0));
  float alongDist = abs(nx - p_glintX);
  float slideWave = exp(-pow(alongDist / (0.20 * sw), 2.0));
  float thinLine = (1.0 - smoothstep(0.05 * sw, 0.18 * sw, ridgeDist)) * (0.28 + 0.72 * slideWave);

  // Worn grip patches flare brightly whenever the sliding highlight crosses them!
  float flareL = wearL * exp(-pow(abs((p_glintX + 0.26) / (0.24 * sw + 0.12)), 2.0));
  float flareR = wearR * exp(-pow(abs((p_glintX - 0.26) / (0.24 * sw + 0.12)), 2.0));
  float gripFlare = clamp((flareL + flareR) * clamp(p_wearFlare, 0.2, 2.0), 0.0, 1.4);

  // Cylindrical lighting from overhead hall lamp (bright top, shaded underside).
  float topLight = clamp(0.45 + 0.55 * ny * 0.85 + 0.22 * cylZ, 0.0, 1.0);
  float topBand = mix(topLight, floor(topLight * 3.0 + 0.3) / 3.0, S * 0.75);

  // Seasoned oak base colour (c0 secondary) with wood grain contrast & sunlit varnished warmth (c1 primary).
  vec3 woodDark = c0 * mix(0.44, 0.64, S);
  vec3 woodMid = mix(c0 * mix(0.76, 0.90, S), c1, 0.38);
  vec3 woodCol = mix(woodDark, woodMid, clamp(0.5 + (grainPat - 0.5) * gStr * 0.85, 0.0, 1.0));
  woodCol = mix(woodCol * 0.72, mix(woodCol, c1, 0.42), topBand);

  // Pale worn patches near the middle lighten the wood subtly even at rest, then flare bright when lit.
  woodCol = mix(woodCol, mix(c1, c2, 0.42), wearZone * 0.38 * clamp(p_wearFlare * 0.6 + 0.35, 0.3, 1.2));
  woodCol = mix(woodCol, c2, clamp(gripFlare * 0.78 * (0.55 + 0.45 * cylZ), 0.0, 0.95));

  // Sliding thin white varnish highlight along the grain.
  float sheenMask = mix(acrossSheen * (0.35 + 0.85 * slideWave) + thinLine * 0.45, step(0.42, thinLine), S);
  woodCol = mix(woodCol, c2, clamp(sheenMask * 0.92, 0.0, 0.96));

  // Subtle decorative grip-bound trim rings near the outer ends (nx = ±0.88).
  float endRing = stroke(abs(abs(nx) - 0.88) * halfL, max(0.032 * p_chunk, 0.85 * px));
  woodCol = mix(woodCol, mix(c1, c2, 0.55), endRing * 0.65);

  // Soft warm varnish aura around the staff on soft themes.
  float haloA = (1.0 - S) * EDGE * halo(max(dStaff, 0.0), 0.22) * (0.28 + 0.38 * slideWave + 0.35 * gripFlare);
  float a = clamp(max(bodyMask, haloA), 0.0, 1.0);
  vec3 finalCol = mix(mix(c1, c2, 0.45), inked(woodCol, dStaff), bodyMask);

  return vec4(finalCol, a);
}`,
});

/**
 * Sliding optical varnish flare & worn-patch star glint riding along the top edge of the turning staff.
 * c0: accent flare rays (accent), c1: bright star core (core), c2: trailing sheen halo (primary).
 */
export const staffGlintFlare = defineShape({
  name: 'staff-glint-flare',
  about:
    'An optical 4-point star glint and stretched sheen halo sliding along the bo staff varnish. ' +
    'c0 is the accent flare, c1 the bright core, c2 the outer primary sheen.',
  params: {
    strength: 1,
    sheenW: 1,
    solid: 0,
    rot: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 q = rot2(p_rot) * uv;
  float st = clamp(p_strength, 0.2, 2.0);
  float sw = clamp(p_sheenW, 0.4, 2.0);
  float r = length(uv);
  float quadGuard = 1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y)));

  // Horizontally stretched optical varnish glint along the staff grain + crisp 4-point star cross.
  float horizRay = exp(-abs(uv.y) * (14.0 / (0.65 + 0.35 * sw)) - abs(uv.x) * (2.6 / (0.65 + 0.35 * sw)));
  float vertRay = exp(-abs(q.x) * 16.0 - abs(q.y) * 4.5);
  float coreDisc = exp(-r * r * 14.0);
  float haloGlow = halo(r, 0.72 * clamp(sw * 0.5 + 0.5, 0.6, 1.25));

  float softA = clamp((horizRay * 0.85 + vertRay * 0.68 + coreDisc * 0.8 + haloGlow * 0.42) * st * quadGuard, 0.0, 0.96);
  vec3 softCol = mix(c2, c0, clamp(0.45 + 0.45 * (horizRay + vertRay), 0.0, 0.92));
  softCol = mix(softCol, c1, clamp(coreDisc * 0.92 + horizRay * 0.45, 0.0, 0.96));

  // Flat themes (toon / pixel): crisp opaque 4-point elongated varnish diamond star in vivid accent + core.
  float sx = 0.58 * clamp(st * 0.45 + 0.45, 0.45, 1.15) * clamp(sw * 0.35 + 0.65, 0.65, 1.2);
  float sy = 0.36 * clamp(st * 0.45 + 0.45, 0.45, 1.15);
  vec2 aUv = abs(uv) / vec2(max(sx, 0.08), max(sy, 0.08));
  float dStar = (pow(max(aUv.x, 1e-4), 0.58) + pow(max(aUv.y, 1e-4), 0.58) - 1.0) * min(sx, sy) * 0.55;
  float starM = fillw(dStar, 0.3);
  float innerM = fillw(length(uv) - 0.14 * clamp(st, 0.45, 1.2), 0.25);
  vec3 flatCol = mix(c0, c1, innerM * 0.85);
  flatCol = inked(flatCol, dStar * 1.8);

  return vec4(mix(softCol, flatCol, S), mix(softA, starM, S));
}`,
});

/**
 * Overhead dojo hall pendant lantern casting a warm wide light wash down onto the horizontal bo staff.
 * c0: warm overhead wash (primary), c1: lantern frame & accent rays (accent), c2: bright paper-lamp core (core).
 */
export const dojoHallLamp = defineShape({
  name: 'dojo-hall-lamp',
  about:
    'An overhead dojo hall lantern and descending warm light wash illuminating the bo staff below. ' +
    'c0 is the warm light pool, c1 the accent rays and lantern rim, c2 the bright lantern core.',
  params: {
    glow: 1,
    solid: 0,
    chunk: 1,
    shimmer: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = vec2(uv.x * ASPECT, uv.y);

  // Hanging dojo paper lantern centred near (0.0, +0.44) leaving generous halo headroom above it.
  vec2 lampC = vec2(0.0, 0.44);
  float gK = clamp(p_glow, 0.3, 1.9);

  // Wide descending warm hall light wash fanning down from the lantern onto the staff below.
  float along = clamp((0.44 - p.y) / 1.32, 0.0, 1.0);
  float halfW = mix(0.28, 1.25 * clamp(gK * 0.35 + 0.65, 0.65, 1.25), along);
  float tCross = abs(p.x) / max(halfW, 0.1);
  float quadGuard = (1.0 - smoothstep(0.76, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float wash = exp(-tCross * tCross * 1.5) * smoothstep(-0.92, -0.22, p.y) * (1.0 - smoothstep(0.34, 0.62, p.y)) * quadGuard;
  float rays = 0.84 + 0.16 * cos(tCross * 6.2831853 + p_shimmer);

  // Soft glowing shoji/paper lantern box at top centre.
  vec2 qLan = abs(p - lampC) - vec2(0.24, 0.15);
  float dLan = length(max(qLan, 0.0)) + min(max(qLan.x, qLan.y), 0.0) - 0.04;
  float lanMask = fillw(dLan, 0.35);
  float lanHalo = halo(max(dLan, 0.0), 0.38) * quadGuard;

  float softA = clamp(max(lanMask, (wash * rays * 0.38 + lanHalo * 0.56) * clamp(gK * 0.75 + 0.25, 0.35, 1.35)), 0.0, 0.92);
  vec3 softCol = mix(c0, c1, clamp(tCross * 0.55 + (1.0 - along) * 0.25, 0.0, 0.85));
  softCol = mix(softCol, c2, clamp(lanMask * 0.88 + lanHalo * 0.38, 0.0, 0.95));

  // Flat themes (toon / pixel): crisp opaque hanging shoji lantern hood, ceiling cord + 3 bold accent light rays.
  float dCap = max(abs(p.y - 0.62) - 0.052, abs(p.x) - 0.32);
  float capM = fillw(dCap, 0.3);
  float dCord = max(abs(p.x) - max(0.028 * p_chunk, 0.9 * px), max(0.64 - p.y, p.y - 0.88));
  float cordM = fillw(dCord, 0.3);
  float raySpan = smoothstep(-0.56, -0.36, p.y) * (1.0 - smoothstep(0.22, 0.30, p.y));
  float rayW = max(0.078 * clamp(gK, 0.55, 1.35), 1.4 * px);
  float dR0 = abs(p.x) - rayW * 0.55;
  float dR1 = abs(p.x - (0.44 - p.y) * 0.70) - rayW * 0.46;
  float dR2 = abs(p.x + (0.44 - p.y) * 0.70) - rayW * 0.46;
  float dRays = min(dR0, min(dR1, dR2));
  float raysFlat = fillw(dRays, 0.32) * raySpan;

  float flatA = clamp(max(max(lanMask, max(capM, cordM)), raysFlat), 0.0, 1.0);
  vec3 flatCol = mix(c1, c0, step(dR0, min(dR1, dR2)) * 0.38);
  flatCol = mix(flatCol, mix(c0, c2, 0.72), lanMask);
  flatCol = mix(flatCol, c1, max(capM, cordM));
  float dFlat = min(min(dLan, min(dCap, dCord * 2.2)), mix(1.0, dRays * 2.8, raySpan));
  flatCol = inked(flatCol, dFlat);

  return vec4(mix(softCol, flatCol, S), mix(softA, flatA, S));
}`,
});
