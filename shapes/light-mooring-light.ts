// Custom WGSL-portable shapes for light.mooring-light:
// 1. mooringBuoy: floating maritime mooring buoy with flared waterline hull collar, painted channel band,
//    tapered lattice beacon tower, and open lantern guard cage.
// 2. mooringLamp: blinking Fresnel navigation lens orb with hot core filament and 4-point optical glint.
// 3. mooringHalo: blinking radial signal bloom and horizontal-dominant anamorphic Fresnel flare rays.
// 4. mooringReflection: shimmering wave-chopped column of reflected blinking light dancing across dark water.
// 5. mooringRipples: staggered perspective-foreshortened concentric waterline ripples expanding around the buoy.
import { defineShape } from '../core/define.ts';

/**
 * Floating maritime mooring buoy sitting at the waterline (uv.y = -0.78) and rising to the lantern hood (uv.y = +0.84).
 * c0 = secondary (steel hull & struts), c1 = primary (painted channel stripe & lit hood), c2 = accent (highlights & collar).
 */
export const mooringBuoy = defineShape({
  name: 'mooring-buoy',
  about: 'A floating maritime mooring buoy with a flared waterline collar, painted band, tapered lattice tower, and lantern hood.',
  thin: '',
  params: {
    /** Current blink brightness, 0..1, casting a crisp top-down catchlight on the hood and hull collar. */
    blink: 0,
    /** Overall scale inside the quad, 0..1. */
    scale: 1,
  },
  glsl: `float sdBoxR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_scale < 0.02) return vec4(c0, 0.0);
  float sc = max(p_scale, 0.02);
  vec2 p = uv / sc;
  float px = max(PIXEL, 0.7071 * length(fwidth(p)));

  // 1. Wide floating steel hull drum resting on the waterline (y = -0.76..-0.28), tapered toward deck.
  float hullTaper = clamp((p.y + 0.72) / 0.46, 0.0, 1.0);
  float hullHalfW = mix(0.66, 0.46, hullTaper * hullTaper);
  float dHull = sdBoxR(p - vec2(0.0, -0.51), vec2(hullHalfW, 0.23), 0.065);
  // Wide waterline bumper flange right along the water surface.
  float dFlange = sdBoxR(p - vec2(0.0, -0.68), vec2(0.74, 0.075), 0.038);
  float dFloat = min(dHull, dFlange);

  // 2. Bold tapered A-frame / lattice beacon tower rising from the hull collar to the lantern deck.
  float strutW = max(0.064, px * 0.85);
  float dLeftLeg = sdSeg(p, vec2(-0.35, -0.32), vec2(-0.17, 0.36)) - strutW;
  float dRightLeg = sdSeg(p, vec2(0.35, -0.32), vec2(0.17, 0.36)) - strutW;
  float dCenterPost = sdSeg(p, vec2(0.0, -0.32), vec2(0.0, 0.36)) - max(0.044, px * 0.7);
  float braceW = max(0.044, px * 0.72);
  float dCross1 = sdSeg(p, vec2(-0.27, -0.04), vec2(0.27, -0.04)) - braceW;
  float dCross2 = sdSeg(p, vec2(-0.21, 0.18), vec2(0.21, 0.18)) - braceW;
  float dTower = min(min(dLeftLeg, dRightLeg), min(dCenterPost, min(dCross1, dCross2)));

  // 3. Upper lantern deck platform and top weather hood cap (open glass bay centered at y = 0.56 for the lamp).
  float dDeck = sdBoxR(p - vec2(0.0, 0.37), vec2(0.28, 0.055), 0.025);
  float dCageL = sdSeg(p, vec2(-0.18, 0.40), vec2(-0.16, 0.74)) - max(0.034, px * 0.65);
  float dCageR = sdSeg(p, vec2(0.18, 0.40), vec2(0.16, 0.74)) - max(0.034, px * 0.65);
  float dCap = sdBoxR(p - vec2(0.0, 0.76), vec2(0.25, 0.058), 0.03);
  float dFinial = sdBoxR(p - vec2(0.0, 0.84), vec2(0.08, 0.045), 0.025);
  float dTop = min(min(dDeck, min(dCageL, dCageR)), min(dCap, dFinial));

  float dFull = min(dFloat, min(dTower, dTop));

  // Colour regions: steel body (c0 = secondary), bold painted channel band & upper deck (c1 = primary),
  // bright blink-lit rim catchlights & waterline flange sheen (c2 = accent).
  float stripeMask = (1.0 - smoothstep(-0.02, 0.02, abs(p.y + 0.48) - 0.09)) * (1.0 - smoothstep(-0.02, 0.02, dHull));
  float deckMask = 1.0 - smoothstep(-0.02, 0.02, min(dDeck, dCap));
  float topBounce = smoothstep(-0.18, 0.72, p.y) * (0.26 + 0.64 * p_blink);
  float sideRim = smoothstep(0.02, 0.48, -p.x) * 0.32;
  float flangeGlow = (1.0 - smoothstep(-0.02, 0.02, dFlange)) * (0.34 + 0.48 * p_blink);

  vec3 col = mix(c0 * 0.86, c0, 0.55 + sideRim);
  col = mix(col, c1, clamp(stripeMask * 0.94 + deckMask * 0.52, 0.0, 0.96));
  col = mix(col, c2, clamp(topBounce * 0.68 + flangeGlow * 0.54, 0.0, 0.92));

  float a = fill(dFull * sc);
  if (EDGE > 0.2) {
    // Subtle crisp metallic rim lift in soft themes so the buoy reads boldly against both dark and light backdrops.
    float rim = halo(max(dFull * sc, 0.0), 0.05) * EDGE * (0.14 + 0.16 * p_blink);
    return vec4(col, clamp(max(a, rim), 0.0, 1.0));
  }
  return vec4(inked(col, dFull * sc), a);
}`,
});

/**
 * Blinking Fresnel beacon lamp orb seated in the buoy's lantern cage.
 * c0 = primary (Fresnel glass body), c1 = core (hot center filament), c2 = accent (outer lens corona & glint).
 */
export const mooringLamp = defineShape({
  name: 'mooring-lamp',
  about: 'A blinking Fresnel beacon lamp orb: hot c1 core, c0 glass lens body, and c2 outer optical glint.',
  params: {
    /** Outer lens radius in quad uv. */
    radius: 0.52,
    /** Current blink level, 0..1. */
    blink: 0,
    /** Subtle constant angle offset per play. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float r = length(uv);
  float b = clamp(p_blink, 0.0, 1.0);

  // Compact pilot lens between blinks, expanding sharply when the beacon flashes ON.
  float outerR = p_radius * (0.52 + 0.48 * b);
  float lensR = outerR * (0.74 + 0.10 * b);
  float coreR = outerR * (0.26 + 0.32 * b);

  float dOuter = r - outerR;
  float dLens = r - lensR;
  float dCore = r - coreR;

  // Crisp 4-point optical Fresnel cross-glint that flares on each blink.
  vec2 q = rot2(p_phase * 0.12) * uv;
  float glintH = outerR * (0.92 + 0.88 * b);
  float glintV = outerR * (0.68 + 0.60 * b);
  float glintThick = max(outerR * (0.13 + 0.06 * b), PIXEL * 0.75);
  float dGlint = min(
    max(abs(q.x) - glintH, abs(q.y) - glintThick),
    max(abs(q.y) - glintV, abs(q.x) - glintThick)
  );

  float bodyA = fill(min(dOuter, dGlint));
  float lensMask = fillw(dLens, max(outerR * 0.55, 0.04));
  float coreMask = fillw(dCore, max(coreR * 0.8, 0.03));

  // Subtle horizontal Fresnel lens ribbing across the glass body.
  float ribs = 0.86 + 0.14 * cos(uv.y * 28.0);
  vec3 col = mix(c2, c0 * ribs, lensMask);
  col = mix(col, c1, coreMask * (0.60 + 0.40 * b));
  col = inked(col, min(dOuter, dGlint));

  float edgeFade = 1.0 - smoothstep(0.82, 0.99, r);
  float glowA = soft * (0.20 + 0.76 * b) * halo(max(dOuter, 0.0), 0.22 + 0.24 * b) * edgeFade;
  float cover = max(bodyA, glowA);
  vec3 glowCol = mix(c2, c0, smoothstep(outerR + 0.25, outerR, r));
  vec3 outCol = mix(glowCol, col, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Blinking signal halo and horizontal-dominant nautical lens flare around the lamp.
 * c0 = accent (flare rays & outer corona), c1 = primary (luminous bloom), c2 = core (inner spine highlight).
 */
export const mooringHalo = defineShape({
  name: 'mooring-halo',
  about: 'A blinking radial signal halo and nautical anamorphic cross-flare around a mooring lamp.',
  params: {
    /** Current blink level, 0..1. */
    blink: 0,
    /** Reach of the flare arms, 0..1 in quad uv. */
    reach: 0.86,
    /** Constant subtle play phase. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float flatMask = 1.0 - soft;
  float r = length(uv);
  float b = clamp(p_blink, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, r);

  // Horizontal-dominant maritime anamorphic flare + crisp vertical & diagonal starburst arms.
  float hLen = p_reach * (0.30 + 0.70 * b);
  float vLen = p_reach * (0.22 + 0.46 * b);
  float dLen = p_reach * (0.16 + 0.36 * b);

  float hx = abs(uv.x);
  float hy = abs(uv.y);
  float hTaper = clamp(1.0 - hx / max(hLen, 0.02), 0.0, 1.0);
  float hW = max((0.042 + 0.064 * b) * pow(hTaper, 1.25), PIXEL * 0.7 * step(0.12, hTaper));
  float dHorz = max(hy - hW, hx - hLen);

  float vTaper = clamp(1.0 - hy / max(vLen, 0.02), 0.0, 1.0);
  float vW = max((0.034 + 0.048 * b) * pow(vTaper, 1.3), PIXEL * 0.65 * step(0.14, vTaper));
  float dVert = max(hx - vW, hy - vLen);

  // 45-degree diagonal secondary spokes for a classic navigation beacon star.
  vec2 dq = rot2(0.785398 + p_phase * 0.08) * uv;
  float dx = abs(dq.x);
  float dy = abs(dq.y);
  float dT1 = clamp(1.0 - dx / max(dLen, 0.02), 0.0, 1.0);
  float dT2 = clamp(1.0 - dy / max(dLen, 0.02), 0.0, 1.0);
  float dDiag1 = max(dy - max((0.024 + 0.034 * b) * dT1, PIXEL * 0.6 * step(0.18, dT1)), dx - dLen);
  float dDiag2 = max(dx - max((0.024 + 0.034 * b) * dT2, PIXEL * 0.6 * step(0.18, dT2)), dy - dLen);

  float dRays = min(min(dHorz, dVert), min(dDiag1, dDiag2));
  float rayBody = fillw(dRays, 0.06);

  // Flat themes: crisp solid starburst rays + compact 4-lobed diamond star corona (reads as a flare, not a flat coin).
  float ang = atan(uv.y, uv.x);
  float starLobe = 0.76 + 0.24 * cos(ang * 4.0);
  float coronaR = p_reach * (0.14 + 0.17 * b) * starLobe;
  float dCorona = r - coronaR;
  float coronaBody = flatMask * fill(dCorona);

  // Soft themes: rich radial signal bloom swelling outward cleanly on each blink.
  float bloomR = max(0.22, p_reach * (0.34 + 0.64 * b));
  float bloomFall = clamp(1.0 - r / bloomR, 0.0, 1.0);
  float bloomA = soft * (0.14 + 0.68 * b) * pow(bloomFall, 1.85) * edgeFade;
  float rayGlow = soft * (0.24 + 0.62 * b) * halo(max(dRays, 0.0), 0.07 + 0.09 * b) * edgeFade;

  float solidA = max(rayBody, coronaBody);
  float glowA = max(bloomA, rayGlow);
  float cover = max(solidA, glowA);

  float spine = clamp(1.0 - r / max(hLen * 0.55, 0.05), 0.0, 1.0);
  vec3 rayCol = mix(c0, c2, spine * (0.35 + 0.45 * b));
  vec3 solidCol = mix(inked(c1, dCorona), inked(rayCol, dRays * 1.4), clamp(rayBody / max(solidA, 1e-4), 0.0, 1.0));
  vec3 bloomCol = mix(c0, c1, smoothstep(bloomR * 0.85, bloomR * 0.16, r));
  vec3 glowCol = mix(bloomCol, c2, clamp(rayGlow * spine * 0.55, 0.0, 0.85));
  vec3 outCol = mix(glowCol, solidCol, clamp(solidA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});

/**
 * Shimmering wave-chopped vertical reflection column on the water surface beneath the mooring light.
 * c0 = primary (reflected light bars), c1 = accent (sparkling wave crests), c2 = secondary (dark water shimmer body).
 */
export const mooringReflection = defineShape({
  name: 'mooring-reflection',
  about: 'A shimmering column of wave-chopped light bars reflected on dark water beneath a blinking mooring lamp.',
  thin: '',
  params: {
    /** Current blink level, 0..1. */
    blink: 0,
    /** Lateral sway offset matching the bobbing lamp top, -1..1. */
    sway: 0,
    /** Integer wave cycles per loop period for seamless looping. */
    waves: 2,
    /** Per-play random wave phase, 0..TAU. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float b = clamp(p_blink, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Vertical depth t: 0 right at the waterline (uv.y = +1), 1 at the bottom tail (uv.y = -1).
  float depth = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
  float cycles = max(1.0, floor(p_waves + 0.5));
  float tPhase = U * 6.2831853 * cycles + p_phase;

  // Lateral sway tracks the lamp near the top and dampens with wave wobble toward the bottom.
  float swayX = p_sway * (1.0 - 0.52 * depth);
  float waveShear = sin(depth * 18.0 - tPhase) * (0.085 + 0.055 * depth)
                  + cos(depth * 27.0 + tPhase) * 0.04;
  float x = uv.x - swayX - waveShear;

  // Reflection column envelope: starts right under the buoy collar, fans gently in upper-mid water, tapers to shimmering tip.
  float reachY = 0.62 + 0.36 * b;
  float vEnv = smoothstep(0.01, 0.11, depth) * (1.0 - smoothstep(reachY * 0.56, reachY, depth));
  float colHalfW = mix(0.34, 0.70, smoothstep(0.0, 0.30, depth)) * (1.0 - 0.54 * depth) * (0.58 + 0.42 * b);

  // Horizontal wave-chop slats travelling smoothly downward across the water surface.
  float slatWave = 0.5 + 0.5 * sin(depth * 34.0 - tPhase);
  float slatWave2 = 0.5 + 0.5 * cos(depth * 21.0 + tPhase + x * 4.0);
  float slat = mix(slatWave, slatWave * slatWave2, 0.42);
  float barHalfW = colHalfW * (0.50 + 0.58 * slat);
  float dBarX = abs(x) - barHalfW;

  // Crisp horizontal bar slices so both soft and flat themes read unmistakably as broken water reflections.
  float slice = smoothstep(0.24 - 0.12 * b, 0.72 - 0.10 * b, slatWave);
  float barDist = max(dBarX, (0.34 - slice) * 0.30);

  // Subtle dark water pool cushion behind the shimmering bars on soft themes.
  float poolR = length(vec2(x / max(colHalfW * 1.45, 0.16), (depth - 0.34) / max(reachY * 0.52, 0.15)));
  float poolA = soft * (0.22 + 0.28 * b) * pow(clamp(1.0 - poolR, 0.0, 1.0), 1.55) * smoothstep(0.0, 0.10, depth);

  // Edge fade inside quad borders so glows never clip.
  float borderFade = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));

  // Colours: deep water base (c2 = secondary), main shimmering bars (c0 = primary), hot wave crests (c1 = accent).
  float crest = smoothstep(0.50, 0.94, slat) * smoothstep(colHalfW * 0.76, 0.0, abs(x));
  vec3 barCol = mix(c2, c0, clamp(0.38 + 0.62 * b + 0.24 * slat, 0.0, 1.0));
  barCol = mix(barCol, c1, clamp(crest * (0.38 + 0.62 * b), 0.0, 0.95));

  if (EDGE > 0.2) {
    float barA = (1.0 - smoothstep(-0.045, 0.055, dBarX)) * slice * vEnv * (0.58 + 0.42 * b);
    float shimmerGlow = halo(max(barDist, 0.0), 0.11 + 0.08 * b) * vEnv * (0.32 + 0.50 * b);
    float a = clamp(max(poolA, max(barA, shimmerGlow)) * borderFade, 0.0, 0.96);
    vec3 outCol = mix(mix(c2, c0, 0.45), barCol, clamp(barA / max(a, 1e-4), 0.0, 1.0));
    return vec4(outCol, a);
  }

  // Flat themes (toon, pixel): crisp solid inked horizontal shimmer bars (zero grey haze, zero checker dither).
  float minW = max(px * 0.75, 0.028);
  float flatKeep = step(minW, barHalfW) * step(0.14, vEnv) * step(0.36 - 0.10 * b, slatWave);
  float flatBarD = max(dBarX, abs(depth - 0.5) - 0.46);
  float flatA = fill(flatBarD) * flatKeep * borderFade;
  return vec4(inked(barCol, flatBarD * 1.4), flatA);
}`,
});

/**
 * Staggered perspective-foreshortened concentric water ripples expanding seamlessly around the floating buoy's waterline.
 * Drawn in view space with a wide horizontal quad so it reads as a foreshortened water surface in every camera angle.
 * c0 = secondary (waterline ripple), c1 = primary (lit inner crest), c2 = accent (blink catchlight).
 */
export const mooringRipples = defineShape({
  name: 'mooring-ripples',
  about: 'Two staggered perspective-elliptical water rings expanding smoothly across the water surface around a floating buoy.',
  params: {
    /** Current blink level, 0..1. */
    blink: 0,
    /** Integer expansion cycles per loop period. */
    waves: 2,
    /** Ring line thickness in quad uv. */
    width: 0.095,
    /** Per-play phase offset, 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.4, EDGE);
  float b = clamp(p_blink, 0.0, 1.0);
  float r = length(uv);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);

  float cycles = max(1.0, floor(p_waves + 0.5));
  float f1 = fract(U * cycles + p_phase);
  float f2 = fract(U * cycles + p_phase + 0.5);

  // Smooth ease-out expansion from inner buoy waterline collar (0.26) out to outer margin (0.88).
  float e1 = 1.0 - (1.0 - f1) * (1.0 - f1);
  float e2 = 1.0 - (1.0 - f2) * (1.0 - f2);
  float r1 = mix(0.26, 0.88, e1);
  float r2 = mix(0.26, 0.88, e2);

  // Taper width cleanly to 0 at birth and death so flat/pixel themes dissolve by thinning, never by alpha ghosting!
  float env1 = smoothstep(0.0, 0.14, f1) * (1.0 - smoothstep(0.56, 0.94, f1));
  float env2 = smoothstep(0.0, 0.14, f2) * (1.0 - smoothstep(0.56, 0.94, f2));
  // Subtle perspective thickness compensation: slightly thicker along the foreshortened front/back so pixel art stays continuous.
  float persp = 1.0 + 0.35 * (uv.y * uv.y / max(r * r, 0.04));
  float w1 = p_width * persp * (0.45 + 0.55 * env1) * env1;
  float w2 = p_width * persp * (0.45 + 0.55 * env2) * env2;

  float keep1 = step(0.60 * px, w1);
  float keep2 = step(0.60 * px, w2);
  float d1 = abs(r - r1) - max(w1 * 0.5, PIXEL * 0.6);
  float d2 = abs(r - r2) - max(w2 * 0.5, PIXEL * 0.6);

  float a1 = fill(d1) * keep1;
  float a2 = fill(d2) * keep2;
  float solidA = max(a1, a2) * edgeFade;

  // Soft waterline halo glow synced to the blink on glowing themes only.
  float g1 = soft * env1 * (0.30 + 0.44 * b) * halo(max(d1, 0.0), p_width * 1.3 + 0.04) * edgeFade;
  float g2 = soft * env2 * (0.30 + 0.44 * b) * halo(max(d2, 0.0), p_width * 1.3 + 0.04) * edgeFade;
  float glowA = max(g1, g2);
  float cover = max(solidA, glowA);

  // Inner ripple catches the bright blinking light (c1 primary + c2 accent); outer ripple cools to c0 secondary.
  float lit = clamp((1.0 - smoothstep(0.24, 0.80, r)) * (0.45 + 0.55 * b), 0.0, 1.0);
  vec3 baseCol = mix(c0, c1, lit);
  baseCol = mix(baseCol, c2, lit * b * 0.55);

  float dMin = a1 >= a2 ? d1 : d2;
  float wMin = max(a1 >= a2 ? w1 : w2, 1e-4);
  float inkScale = max(1.0, 0.11 / max(wMin * 0.5, 1e-4));
  vec3 solidCol = inked(baseCol, dMin * inkScale);
  vec3 outCol = mix(baseCol, solidCol, clamp(solidA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
