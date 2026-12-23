// Custom shapes for portal.door-in-the-sea-dream:
//  - seaDoorShallows: elliptical knee-deep shallow pool with lapping waves and doorway reflection.
//  - seaDoorSky: surreal "other sky" glowing inside the open timber frame, with horizon & drifting clouds.
//  - seaDoorFrame: freestanding weathered timber doorway (jambs, overhanging lintel, pegs, submerged sill)
//    with driftwood grain and a dynamic sea-soaked wetness line that climbs and glistens with each wave.
//  - seaDoorFoam: front lapping waterline and sliding frothy foam rim clinging to the sill and planks.
//
// All colours come strictly from c0, c1, c2 so game recolours and elements reach every pixel.
// All looping animation reads U (0..1 per period) with whole harmonics so loops close seamlessly.
import { defineShape } from '../core/define.ts';

/** Knee-deep shallow sea basin around the base of the freestanding door. */
export const seaDoorShallows = defineShape({
  name: 'sea-door-shallows',
  about:
    'Elliptical shallow sea pool around a freestanding door base: c0 main shallows, c1 deeper outer water, ' +
    'c2 reflected sky shimmer in the centre.',
  params: {
    /** Wave lap amplitude (0..2.5). */
    lap: 1,
    /** Half-width of the doorway reflection strip in uv.x (0..0.7). */
    doorHalf: 0.34,
    /** Reflection shimmer strength from the other sky (0..2). */
    shimmer: 1,
    /** Wave phase offset in turns (animate during intro to match U=0 at handoff). */
    phase: 0,
    /** Number of wave cycles per period (whole integer for seamless loop; 0 for calm). */
    cycles: 2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float ph = 6.2831853 * (p_cycles * U + p_phase);
  // Gently breathing shoreline edge in ellipse space.
  float wobble = 0.026 * min(p_lap, 2.0) * (sin(ang * 3.0 + ph) * 0.6 + cos(ang * 5.0 - ph) * 0.4);
  float r = length(uv);
  float dPool = r - (0.86 + wobble);
  float inPool = fill(dPool);

  // Concentric shallow wave bands moving gently outward around the submerged sill.
  float waveArg = r * 14.0 - ph + 0.7 * sin(uv.x * 5.0 + PLAY * 6.2831853);
  float wave = 0.5 + 0.5 * sin(waveArg);
  float flatMode = step(EDGE, 0.2);
  float waveBand = mix(smoothstep(0.28, 0.85, wave), step(0.58, wave), flatMode);

  // Base water: brighter c0 shallows around the door, deeper c1 toward the outer edge.
  vec3 waterCol = mix(c0, c1, smoothstep(0.20, 0.88, r) * 0.72);
  waterCol = mix(waterCol, mix(c0, c2, 0.30), waveBand * (0.20 + 0.14 * min(p_lap, 2.0)) * (1.0 - smoothstep(0.55, 0.9, r)));

  // Mirrored strip of the other sky shimmering on the water in front of the sill.
  float reflX = 1.0 - smoothstep(p_doorHalf * 0.68, p_doorHalf * 1.12, abs(uv.x));
  float reflY = (1.0 - smoothstep(-0.08, 0.32, uv.y)) * (1.0 - smoothstep(-0.76, -0.32, uv.y));
  float rippleBar = 0.5 + 0.5 * sin(uv.y * 22.0 - ph + sin(uv.x * 8.0 + PLAY * 5.0) * 0.5);
  float reflMask = reflX * reflY * mix(smoothstep(0.22, 0.85, rippleBar), step(0.48, rippleBar), flatMode);
  waterCol = mix(waterCol, c2, clamp(reflMask * 0.55 * min(p_shimmer, 1.6), 0.0, 0.80));

  // Soft outer water fade on glowing themes; crisp solid shoreline with ink outline on flat themes.
  float softAlpha = max(inPool * (0.82 - 0.18 * smoothstep(0.5, 0.88, r)), EDGE * 0.35 * halo(max(dPool, 0.0), 0.16));
  float alpha = mix(softAlpha, inPool, flatMode);
  return vec4(inked(waterCol, dPool), alpha);
}`,
});

/** Surreal other sky glowing inside the open doorway aperture (shares quad with seaDoorFrame). */
export const seaDoorSky = defineShape({
  name: 'sea-door-sky',
  about:
    'Surreal dream sky filling a doorway opening: c0 upper sky, c1 luminous horizon and drifting cloud strata, ' +
    'c2 lower sea-mist reflection.',
  params: {
    /** Timber jamb thickness in quad uv units (matches seaDoorFrame so the aperture fits with zero gap). */
    plank: 0.18,
    /** Open height scale anchored at the sill (1 standing, 0 sunk into the water). */
    open: 1,
    /** Brightness and contrast of the sky bands (0.2..2.2). */
    glow: 1,
    /** Phase offset in turns (matches looping handoff). */
    phase: 0,
    /** Whole drift cycles per period (0 for calm). */
    cycles: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float sc = p_open;
  if (sc < mix(0.02, 0.14, flatMode)) return vec4(0.0);

  // Anchor rising and sinking strictly at the waterline sill (uv.y = -0.82), with generous margin inside -1..1.
  float sx = mix(0.42, 1.0, clamp(sc, 0.0, 1.0));
  vec2 p = vec2(uv.x / sx, (uv.y + 0.82) / max(sc, 0.001) - 0.82);

  float outerX = 0.70;
  float outerY = 0.80;
  float midY = -0.02;
  float innerX = max(outerX - p_plank * 0.86, 0.18);
  float innerY = max(outerY - p_plank * 0.82, 0.22);
  vec2 q = abs(p - vec2(0.0, midY + 0.02)) - vec2(innerX, innerY);
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float inside = fillw(dBox, 0.30);

  // Normalised interior coordinates: sxn in -1..1, h in 0..1 (sill to lintel).
  float sxn = clamp(p.x / max(innerX, 0.1), -1.0, 1.0);
  float h = clamp((p.y - (midY + 0.02)) / max(innerY * 2.0, 0.2) + 0.5, 0.0, 1.0);

  float ph = 6.2831853 * (p_cycles * U + p_phase);
  float seed = PLAY * 6.2831853;

  // Asymmetric horizontal sweeping cloud strata (organic curves, never diamond grids).
  float drift1 = sxn * 2.2 + ph + seed;
  float drift2 = sxn * 3.1 - ph * 1.0 + seed * 1.7 + 1.9;
  float ridge1 = 0.74 + 0.045 * sin(drift1) + 0.025 * sin(drift1 * 2.0 + 1.1);
  float ridge2 = 0.54 + 0.038 * cos(drift2) + 0.022 * sin(drift2 * 2.0 - 0.8);
  float puff1 = 0.55 + 0.45 * sin(drift1 * 1.0 + 0.6);
  float puff2 = 0.55 + 0.45 * cos(drift2 * 1.0 - 0.4);

  float cloud1 = exp(-pow(abs((h - ridge1) / (0.075 + 0.03 * puff1)), 2.0)) * (0.45 + 0.55 * puff1);
  float cloud2 = exp(-pow(abs((h - ridge2) / (0.065 + 0.025 * puff2)), 2.0)) * (0.40 + 0.60 * puff2);
  float clouds = clamp(max(cloud1, cloud2 * 0.85), 0.0, 1.0);
  float cloudsStyled = mix(clouds, smoothstep(0.36, 0.42, clouds) * 0.82, flatMode);

  // Luminous horizon band around h = 0.26 with a quiet mirrored sea strip below it.
  float horizonGlow = exp(-pow(abs((h - 0.26) / 0.16), 2.0));
  float horizonLine = exp(-pow(abs((h - 0.24) / 0.032), 2.0));
  float horizonStyled = mix(horizonGlow * 0.62 + horizonLine * 0.45, step(abs(h - 0.25), 0.07) * 0.78, flatMode);

  // Shimmering reflection pillar on the distant sea below the horizon (h < 0.24).
  float belowHoriz = 1.0 - smoothstep(0.20, 0.27, h);
  float sunRefl = (1.0 - smoothstep(0.08, 0.55, abs(sxn))) * (0.55 + 0.45 * sin(h * 42.0 - ph * 2.0));
  sunRefl = mix(sunRefl, step(0.45, sunRefl) * 0.75, flatMode);

  // Colour composition: deep c0 zenith, c2 misty sea below horizon, c1 luminous horizon & clouds.
  vec3 sky = mix(c2, c0, smoothstep(0.18, 0.62, h));
  float lum = clamp((horizonStyled + cloudsStyled * 0.72 + belowHoriz * sunRefl * 0.42) * (0.52 + 0.48 * p_glow), 0.0, 0.94);
  sky = mix(sky, c1, lum);

  // Soft outer threshold bloom on soft themes only.
  float outerBloom = EDGE * 0.28 * min(p_glow, 1.6) * halo(max(dBox, 0.0), 0.14);
  float alpha = mix(max(inside * (0.80 + 0.18 * clamp(p_glow * 0.5, 0.0, 1.0)), outerBloom), inside, flatMode);
  return vec4(sky, alpha);
}`,
});

/** Freestanding weathered timber door frame with overhanging lintel, plank grain, and wet tide band. */
export const seaDoorFrame = defineShape({
  name: 'sea-door-frame',
  about:
    'Freestanding weathered timber door frame: c0 dry weathered planks, c1 sea-soaked lower timber, ' +
    'c2 wet sheen gleam and sunlit plank bevels.',
  params: {
    /** Timber jamb/lintel thickness as a share of quad half-size (0.08..0.34). */
    plank: 0.18,
    /** Open height scale anchored at the sill (1 standing, 0 sunk into the water). */
    open: 1,
    /** Height and gloss of the sea-soaked wetness climbing the lower planks (0.1..2.2). */
    wet: 1,
    /** Wave lap surge amplitude moving the wet tide line (0..2.2). */
    lap: 1,
    /** Phase offset in turns. */
    phase: 0,
    /** Wave cycles per period (whole integer; 0 for calm). */
    cycles: 2,
  },
  glsl: `float sdDoorBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float sc = p_open;
  if (sc < mix(0.02, 0.14, flatMode)) return vec4(0.0);

  // Anchor rising and sinking strictly at the waterline sill (uv.y = -0.82) so even overshoot stays inside the quad.
  float sx = mix(0.42, 1.0, clamp(sc, 0.0, 1.0));
  vec2 p = vec2(uv.x / sx, (uv.y + 0.82) / max(sc, 0.001) - 0.82);

  float px = max(PIXEL, 0.004);
  float weather = 0.004 * sin(p.y * 17.0 + PLAY * 6.2831853) + 0.0028 * cos(p.x * 19.0 - PLAY * 4.7);
  float pw = max(p_plank, 2.2 * px);
  float outerX = 0.70;
  float outerY = 0.80;
  float midY = -0.02;
  float topY = midY + outerY;
  float botY = midY - outerY;
  float capOver = 0.14;
  float capH = pw * 0.58;
  float sillOver = 0.10;
  float sillH = pw * 0.56;

  // Main upright posts, proud overhanging lintel cap, broader bottom sill, minus hollow doorway cutout.
  float dMain = sdDoorBox(p - vec2(0.0, midY), vec2(outerX, outerY));
  float dCap = sdDoorBox(p - vec2(0.0, topY - capH * 0.42), vec2(outerX + capOver, capH * 0.56));
  float dSill = sdDoorBox(p - vec2(0.0, botY + sillH * 0.45), vec2(outerX + sillOver, sillH * 0.55));
  float innerX = max(outerX - pw, 0.16);
  float innerY = max(outerY - pw * 0.95, 0.20);
  float dHole = sdDoorBox(p - vec2(0.0, midY + 0.02), vec2(innerX, innerY));
  float dOuter = min(dMain, min(dCap, dSill));
  float dFrame = max(dOuter, -dHole) + weather * (1.0 - flatMode * 0.5);

  float cover = fillw(dFrame, 0.26);

  // Weathered timber grain: vertical along jamb posts, horizontal along lintel and sill.
  float isHoriz = step(innerY - 0.02, abs(p.y - (midY + 0.02)));
  vec2 gUv = mix(vec2(p.x * 28.0 + PLAY * 9.0, p.y * 4.4), vec2(p.y * 28.0 + PLAY * 5.0, p.x * 4.6), isHoriz);
  float grain = vnoise(gUv);
  float grainFine = vnoise(gUv * 2.2 + 3.7);
  float woodTex = mix(0.72 + 0.40 * grain + 0.14 * (grainFine - 0.5), 0.80 + 0.28 * step(0.46, grain), flatMode);

  // Inner rabbet highlight and weathered top-lintel sunlit edge.
  float rabbet = 1.0 - smoothstep(0.0, pw * 0.30, abs(dHole));
  float topEdge = smoothstep(topY - capH * 0.5, topY + 0.02, p.y);
  vec3 dryWood = c0 * woodTex;
  dryWood = mix(dryWood, c2, rabbet * 0.22 + topEdge * 0.24);

  // Subtle wooden mortise pegs at the upper jamb-lintel joints.
  vec2 pegPos = vec2(abs(p.x) - (outerX - pw * 0.5), p.y - (topY - pw * 0.48));
  float pegMask = 1.0 - smoothstep(pw * 0.14, pw * 0.24, length(pegPos));
  dryWood *= 1.0 - 0.28 * pegMask;

  // Dynamic sea-soaked wetness climbing the lower jambs and sill as waves lap.
  float ph = 6.2831853 * (p_cycles * U + p_phase);
  float tideSurge = 0.068 * min(p_lap, 2.2) * sin(ph);
  float wetContour = 0.028 * sin(p.x * 12.0 + PLAY * 6.2831853);
  float wetTop = botY + sillH + p_wet * 0.41 + tideSurge + wetContour;
  float wetMask = 1.0 - smoothstep(wetTop - 0.08, wetTop + 0.045, p.y);
  wetMask = mix(wetMask, step(p.y, wetTop), flatMode);

  // Wet timber deepens and takes on the sea colour (c1), with a crisp wet sheen stripe (c2) peaking on pullback.
  vec3 wetWood = mix(dryWood * 0.50, c1 * (0.58 + 0.28 * grain), 0.64);
  float sheenBand = exp(-pow(abs((p.y - (wetTop - 0.065)) / 0.075), 2.0));
  float pullbackGlint = 0.55 + 0.45 * cos(ph - 1.1);
  float wetSheen = sheenBand * wetMask * pullbackGlint * clamp(p_wet * 0.72, 0.0, 1.0);
  wetSheen = mix(wetSheen, step(0.32, wetSheen) * 0.72, flatMode);
  wetWood = mix(wetWood, c2, clamp(wetSheen * 0.78, 0.0, 0.82));

  vec3 col = mix(dryWood, wetWood, wetMask);

  // Joint shadow line where the lintel rests on the upright jamb posts.
  float seamY = abs(p.y - (topY - pw * 0.95));
  float seamMask = (1.0 - smoothstep(0.0, 0.022, seamY)) * step(innerX - 0.02, abs(p.x));
  col *= 1.0 - 0.26 * seamMask;

  // Scale ink distance slightly on thin frames so narrow jambs keep coloured wood inside their ink outline.
  float inkD = dFrame * max(1.0, 0.14 / max(pw, 0.02));
  return vec4(inked(col, inkD), cover);
}`,
});

/** Lapping front wave crest and sliding frothy foam rim around the door sill and lower jambs. */
export const seaDoorFoam = defineShape({
  name: 'sea-door-foam',
  about:
    'Lapping wave lip and sliding sea-foam rim across a door sill and planks: c0 bright foam crest, ' +
    'c1 frothy foam tint, c2 lapping sea lip.',
  params: {
    /** Wave lap surge height (0..2.4). */
    lap: 1,
    /** Foam rim thickness and froth prominence (0.2..2.4). */
    foam: 1,
    /** Half-width of the doorway sill in uv.x (0.25..0.75). */
    sillHalf: 0.52,
    /** Phase offset in turns. */
    phase: 0,
    /** Wave cycles per period (whole integer; 0 for calm). */
    cycles: 2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float px = max(PIXEL, 0.005);
  float ph = 6.2831853 * (p_cycles * U + p_phase);

  // Wave surges up against the sill, then pulls back; foam clings higher and slides down the planks on pullback.
  float surge = sin(ph);
  float slide = sin(ph - 0.95);
  float lapAmp = 0.17 * min(p_lap, 2.2);

  // Horizontal envelope spanning the doorway sill and tapering smoothly past its outer corners.
  float span = p_sillHalf + 0.25;
  float xEnv = 1.0 - smoothstep(p_sillHalf * 0.78, span, abs(uv.x));
  // Gentle surf arch where water curls up against the left and right timber jambs.
  float postCurl = exp(-pow(abs((abs(uv.x) - p_sillHalf * 0.84) / 0.17), 2.0)) * 0.11;

  // Smooth ocean-lap curve rolling across the sill (stays fluid even at max waveLap).
  float waveShape = 0.052 * sin(uv.x * 4.6 + ph) + 0.024 * cos(uv.x * 8.5 - ph + PLAY * 6.2831853);
  float waveY = -0.06 + lapAmp * 0.88 * surge + waveShape * min(p_lap, 1.8) + postCurl * (0.45 + 0.55 * surge);

  // Main sliding foam rim clinging slightly higher on pullback and breaking into frothy beads.
  float foamY = waveY + 0.065 + 0.10 * lapAmp * max(0.0, slide - surge * 0.45) + postCurl * 0.50;
  float frothNoise = vnoise(vec2(uv.x * 11.0 + PLAY * 7.0, uv.y * 8.5 - ph * 0.35));
  float taper = clamp(xEnv * 1.15, 0.0, 1.0);
  float foamThick = max(0.052 * p_foam * (0.70 + 0.52 * frothNoise) * (0.35 + 0.65 * taper), 1.2 * px);

  float dFoam = abs(uv.y - foamY) - foamThick;
  dFoam = max(dFoam, abs(uv.x) - span + 0.07 * (1.0 - frothNoise));

  // Secondary receding foam thread sliding outward across the shallows during wave pullback.
  float retreat = 0.5 + 0.5 * cos(ph - 1.5);
  float threadY = waveY - 0.21 - 0.18 * retreat + 0.045 * sin(uv.x * 8.0 - ph);
  float threadThick = max(0.032 * p_foam * (0.45 + 0.55 * retreat) * (0.55 + 0.5 * frothNoise) * (0.4 + 0.6 * taper), 1.0 * px);
  float dThread = max(abs(uv.y - threadY) - threadThick, abs(uv.x) - (span + 0.05));

  // Front lapping water band tucking the sill into the sea just beneath the foam rim.
  float lipThick = max((0.085 + 0.04 * min(p_lap, 2.0)) * (0.45 + 0.55 * taper), 1.3 * px);
  float dLip = max(abs(uv.y - (waveY - lipThick * 0.68)) - lipThick, abs(uv.x) - (span + 0.03));

  float aFoam = fillw(dFoam, 0.20);
  float aThread = fillw(dThread, 0.20) * mix(0.85, 1.0, flatMode);
  float aLip = fillw(dLip, 0.26) * mix(0.75, 1.0, flatMode);

  float foamTotal = max(aFoam, aThread);
  float cover = max(foamTotal, aLip);
  float softGlow = EDGE * 0.32 * halo(max(dFoam, 0.0), 0.13);
  cover = max(cover, softGlow);

  vec3 foamCol = mix(c1, c0, clamp(0.45 + 0.55 * frothNoise, 0.0, 1.0));
  vec3 col = mix(c2, foamCol, clamp(foamTotal / max(cover, 1e-4), 0.0, 1.0));
  float dComb = min(min(dFoam, dThread), dLip);
  float inkD = dComb * max(1.0, 0.12 / max(foamThick, 0.02));
  return vec4(inked(col, inkD), clamp(cover, 0.0, 1.0));
}`,
});
